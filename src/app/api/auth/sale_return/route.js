export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import db from "../../../lib/db_connec";
import validateServerToken from "../server_validation";
import isValidRequestFromClient from "../client_validation";

// Ensure tables exist
async function ensureTablesExist(connection) {
  await connection.execute(`
    CREATE TABLE IF NOT EXISTS sale_return (
      id INT AUTO_INCREMENT PRIMARY KEY,
      invoice_number VARCHAR(100),
      sale_id INT NOT NULL,
      customer_id INT NOT NULL,
      return_date DATETIME,
      return_reason TEXT,
      total_quantity DECIMAL(15,2) DEFAULT 0,
      total_return_amount DECIMAL(15,2) DEFAULT 0,
      created_by INT,
      updated_by INT,
      flag TINYINT DEFAULT 0,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    )
  `);
  await connection.execute(`
    CREATE TABLE IF NOT EXISTS sale_return_products (
      id INT AUTO_INCREMENT PRIMARY KEY,
      sale_return_id INT NOT NULL,
      product_package_id INT,
      product_package VARCHAR(255),
      quantity DECIMAL(15,2) DEFAULT 0,
      product_unit_price DECIMAL(15,2) DEFAULT 0,
      product_total_price DECIMAL(15,2) DEFAULT 0,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);
}

/**
 * POST - Create a new sale return
 */
export async function POST(req) {
  let connection = null;
  try {
    connection = await db.getConnection();

    const clientValidation = isValidRequestFromClient(req);
    if (!clientValidation.valid) {
      return NextResponse.json({ status: 401, success: false, message: clientValidation.message }, { status: 401 });
    }
    await validateServerToken();

    const formData = await req.json();
    const { sale_id, customer_id, return_date, return_reason, created_by, return_products } = formData;

    if (!sale_id || !customer_id || !created_by) {
      return NextResponse.json({ status: 400, success: false, message: "Missing required fields (sale_id, customer_id, created_by)" }, { status: 400 });
    }

    if (!Array.isArray(return_products) || return_products.length === 0) {
      return NextResponse.json({ status: 400, success: false, message: "No products found in the return request." }, { status: 400 });
    }

    await connection.beginTransaction();
    await ensureTablesExist(connection);

    // Check if sale already has a return
    const [existingReturn] = await connection.execute(
      `SELECT id, invoice_number FROM sale_return WHERE sale_id = ? LIMIT 1`, [sale_id]
    );
    if (existingReturn.length > 0) {
      await connection.rollback();
      return NextResponse.json({
        status: 400,
        success: false,
        message: `এই ইনভয়েসে ইতোমধ্যে রিটার্ন করা হয়েছে (${existingReturn[0].invoice_number})। একই ইনভয়েসে পুনরায় রিটার্ন করা যাবে না।`,
        already_returned: true,
        existing_invoice: existingReturn[0].invoice_number,
      }, { status: 400 });
    }

    // Generate invoice number
    const [rows] = await connection.execute(`SELECT id, UNIX_TIMESTAMP(created_at) AS ts FROM sale_return ORDER BY id DESC LIMIT 1`);
    const lastRecord = rows[0] || { id: 0, ts: Math.floor(Date.now() / 1000) };
    const nextId = lastRecord.id + 1;
    const invoice_number = `SR-${lastRecord.ts || Math.floor(Date.now() / 1000)}-${nextId}`;

    // Calculate totals
    const total_quantity = return_products.reduce((sum, p) => sum + Number(p.quantity || 0), 0);
    const total_return_amount = return_products.reduce((sum, p) => sum + Number(p.product_total_price || 0), 0);

    // Insert sale_return
    const [result] = await connection.execute(
      `INSERT INTO sale_return (invoice_number, sale_id, customer_id, return_date, return_reason, total_quantity, total_return_amount, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [invoice_number, sale_id, customer_id, return_date || new Date(), return_reason || null, total_quantity, total_return_amount, created_by]
    );

    const saleReturnId = result.insertId;

    // Insert return products
    for (const product of return_products) {
      const qty = Number(product.quantity || 0);
      const unitPrice = Number(product.product_unit_price || 0);
      const totalPrice = Number(product.product_total_price || unitPrice * qty);

      await connection.execute(
        `INSERT INTO sale_return_products (sale_return_id, product_package_id, product_package, quantity, product_unit_price, product_total_price)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [saleReturnId, product.product_package_id, product.product_package || null, qty, unitPrice, totalPrice]
      );

      // Update stock: add returned quantity back to product_stock_history
      const [stockRows] = await connection.execute(
        `SELECT * FROM product_stock_history WHERE product_package_category_id = ? ORDER BY id DESC LIMIT 1`,
        [product.product_package_id]
      );

      if (stockRows.length > 0) {
        const latestStock = stockRows[0];
        const total_remaining_quantity = Number(latestStock.total_remaining_quantity || 0) + qty;
        const warehouse_remaing_quantity = Number(latestStock.warehouse_remaing_quantity || 0) + qty;
        let newProductData = {};
        let newWarehouseData = {};
        if (latestStock.product_json) {
          newProductData = typeof latestStock.product_json === "string" ? JSON.parse(latestStock.product_json) : latestStock.product_json;
          newProductData[product.product_package_id] = Number(newProductData[product.product_package_id] || 0) + qty;
        }
        if (latestStock.warehouse_json) {
          newWarehouseData = typeof latestStock.warehouse_json === "string" ? JSON.parse(latestStock.warehouse_json) : latestStock.warehouse_json;
          newWarehouseData[latestStock.warehouse_id] = Number(newWarehouseData[latestStock.warehouse_id] || 0) + qty;
        }
        await connection.execute(
          `INSERT INTO product_stock_history
            (type, module_id, product_package_category_id, product_json, warehouse_id, warehouse_json,
             initial_quantity, sale_stock_quantity, warehouse_remaing_quantity,
             total_remaining_quantity, updated_at, updated_by, created_at, created_by)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP(6), ?, CURRENT_TIMESTAMP(6), ?)`,
          [
            "sale", saleReturnId, product.product_package_id,
            JSON.stringify(newProductData), latestStock.warehouse_id, JSON.stringify(newWarehouseData),
            0, qty, warehouse_remaing_quantity, total_remaining_quantity, created_by, created_by
          ]
        );
      }

      // Update customer balance (reduce the balance by returned amount)
      await connection.execute(
        `UPDATE customer SET remaining_balance = COALESCE(remaining_balance, 0) - ? WHERE id = ?`,
        [totalPrice, customer_id]
      );
    }

    await connection.commit();

    return NextResponse.json({
      status: 201,
      success: true,
      message: "Sale return created successfully.",
      id: saleReturnId,
      invoice_number,
    });
  } catch (error) {
    if (connection) await connection.rollback();
    console.error("Error creating sale return:", error);
    return NextResponse.json({ status: 500, success: false, message: error.message }, { status: 500 });
  } finally {
    if (connection) connection.release();
  }
}

/**
 * GET - Fetch sale returns with filters and pagination
 */
export async function GET(req) {
  try {
    const clientValidation = isValidRequestFromClient(req);
    if (!clientValidation.valid) {
      return NextResponse.json({ status: 401, success: false, message: clientValidation.message });
    }
    await validateServerToken();

    const { searchParams } = new URL(req.url);
    const page = parseInt(searchParams.get("page"), 10) || 1;
    const id = searchParams.get("id");
    const sale_id = searchParams.get("sale_id");
    const customer_id = searchParams.get("customer_id");
    const owner_name = searchParams.get("owner_name");
    const organization_name = searchParams.get("organization_name");
    const start_date = searchParams.get("start_date");
    const end_date = searchParams.get("end_date");
    const fetchAll = searchParams.get("fetchAll") === "true";
    const limit = 10;
    const offset = (page - 1) * limit;

    // Ensure tables exist
    const connection = await db.getConnection();
    await ensureTablesExist(connection);
    connection.release();

    await db.query("SET SESSION group_concat_max_len = 10000000");

    let params = [];
    let whereConditions = [];

    let query = `
      SELECT sr.id, sr.invoice_number, sr.sale_id, sr.customer_id, sr.return_date, 
             sr.return_reason, sr.total_quantity, sr.total_return_amount, sr.flag,
             sr.created_by, u.name AS created_by_name, sr.created_at,
             c.owner_name, c.customer_organization_name, c.address, c.phone,
             s.invoice_number AS sale_invoice_number,
             CONCAT('[', GROUP_CONCAT(DISTINCT
               JSON_OBJECT(
                 'id', srp.id,
                 'product_package_id', srp.product_package_id,
                 'product_package', srp.product_package,
                 'quantity', srp.quantity,
                 'product_unit_price', srp.product_unit_price,
                 'product_total_price', srp.product_total_price
               )
             ), ']') AS return_products_all
      FROM sale_return sr
      LEFT JOIN sale_return_products srp ON srp.sale_return_id = sr.id
      LEFT JOIN customer c ON c.id = sr.customer_id
      LEFT JOIN sale s ON s.id = sr.sale_id
      LEFT JOIN users u ON u.id = sr.created_by
    `;

    if (id) {
      whereConditions.push(`sr.id = ?`);
      params.push(id);
    }
    if (sale_id) {
      whereConditions.push(`sr.sale_id = ?`);
      params.push(sale_id);
    }
    if (customer_id) {
      whereConditions.push(`sr.customer_id = ?`);
      params.push(customer_id);
    }
    if (owner_name) {
      whereConditions.push(`c.owner_name LIKE ?`);
      params.push(`%${owner_name}%`);
    }
    if (organization_name) {
      whereConditions.push(`c.customer_organization_name LIKE ?`);
      params.push(`%${organization_name}%`);
    }
    if (start_date) {
      whereConditions.push(`DATE(sr.return_date) >= ?`);
      params.push(start_date);
    }
    if (end_date) {
      whereConditions.push(`DATE(sr.return_date) <= ?`);
      params.push(end_date);
    }

    if (whereConditions.length > 0) {
      query += ` WHERE ` + whereConditions.join(" AND ");
    }

    const countParams = [...params];
    let countQuery = `SELECT COUNT(DISTINCT sr.id) AS total FROM sale_return sr LEFT JOIN customer c ON c.id = sr.customer_id`;
    if (whereConditions.length > 0) {
      countQuery += ` WHERE ` + whereConditions.join(" AND ");
    }

    query += ` GROUP BY sr.id ORDER BY sr.id DESC`;
    if (!fetchAll) {
      query += ` LIMIT ? OFFSET ?`;
      params.push(limit, offset);
    }

    const [rows] = await db.query(query, params);
    const [countRows] = await db.query(countQuery, countParams);
    const total = countRows?.[0]?.total || 0;

    const returnsWithTotal = rows.map((r) => ({ ...r, total }));

    return NextResponse.json({
      status: 200,
      success: true,
      sale_returns: returnsWithTotal,
      total,
    });
  } catch (error) {
    console.error("Error fetching sale returns:", error);
    return NextResponse.json({ status: 500, success: false, message: error.message });
  }
}

/**
 * PUT - Update a sale return
 */
export async function PUT(req) {
  let connection = null;
  try {
    connection = await db.getConnection();

    const clientValidation = isValidRequestFromClient(req);
    if (!clientValidation.valid) {
      return NextResponse.json({ status: 401, success: false, message: clientValidation.message }, { status: 401 });
    }
    await validateServerToken();

    const formData = await req.json();
    const { id, sale_id, customer_id, return_date, return_reason, updated_by, return_products } = formData;

    if (!id) {
      return NextResponse.json({ status: 400, success: false, message: "Sale return ID is required." }, { status: 400 });
    }

    await connection.beginTransaction();

    // Get old products to reverse stock changes
    const [oldProducts] = await connection.execute(
      `SELECT * FROM sale_return_products WHERE sale_return_id = ?`, [id]
    );
    const [oldReturn] = await connection.execute(
      `SELECT * FROM sale_return WHERE id = ?`, [id]
    );

    if (oldReturn.length === 0) {
      await connection.rollback();
      return NextResponse.json({ status: 404, success: false, message: "Sale return not found." }, { status: 404 });
    }

    // Reverse old stock changes (subtract returned quantity back from stock)
    for (const product of oldProducts) {
      const qty = Number(product.quantity || 0);
      const [stockRows] = await connection.execute(
        `SELECT * FROM product_stock_history WHERE product_package_category_id = ? ORDER BY id DESC LIMIT 1`,
        [product.product_package_id]
      );
      if (stockRows.length > 0) {
        const latestStock = stockRows[0];
        const total_remaining_quantity = Math.max(0, Number(latestStock.total_remaining_quantity || 0) - qty);
        const warehouse_remaing_quantity = Math.max(0, Number(latestStock.warehouse_remaing_quantity || 0) - qty);
        let newProductData = {};
        let newWarehouseData = {};
        if (latestStock.product_json) {
          newProductData = typeof latestStock.product_json === "string" ? JSON.parse(latestStock.product_json) : latestStock.product_json;
          newProductData[product.product_package_id] = Math.max(0, Number(newProductData[product.product_package_id] || 0) - qty);
        }
        if (latestStock.warehouse_json) {
          newWarehouseData = typeof latestStock.warehouse_json === "string" ? JSON.parse(latestStock.warehouse_json) : latestStock.warehouse_json;
          newWarehouseData[latestStock.warehouse_id] = Math.max(0, Number(newWarehouseData[latestStock.warehouse_id] || 0) - qty);
        }
        await connection.execute(
          `INSERT INTO product_stock_history
            (type, module_id, product_package_category_id, product_json, warehouse_id, warehouse_json,
             initial_quantity, sale_stock_quantity, warehouse_remaing_quantity,
             total_remaining_quantity, updated_at, updated_by, created_at, created_by)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP(6), ?, CURRENT_TIMESTAMP(6), ?)`,
          [
            "sale", id, product.product_package_id,
            JSON.stringify(newProductData), latestStock.warehouse_id, JSON.stringify(newWarehouseData),
            0, qty, warehouse_remaing_quantity, total_remaining_quantity, updated_by, updated_by
          ]
        );
      }
      // Reverse customer balance
      await connection.execute(
        `UPDATE customer SET remaining_balance = COALESCE(remaining_balance, 0) + ? WHERE id = ?`,
        [Number(product.product_total_price), oldReturn[0].customer_id]
      );
    }

    // Delete old products
    await connection.execute(`DELETE FROM sale_return_products WHERE sale_return_id = ?`, [id]);

    // Calculate new totals
    const total_quantity = return_products.reduce((sum, p) => sum + Number(p.quantity || 0), 0);
    const total_return_amount = return_products.reduce((sum, p) => sum + Number(p.product_total_price || 0), 0);

    // Update sale_return
    await connection.execute(
      `UPDATE sale_return SET sale_id = ?, customer_id = ?, return_date = ?, return_reason = ?, total_quantity = ?, total_return_amount = ?, updated_by = ? WHERE id = ?`,
      [sale_id, customer_id, return_date || new Date(), return_reason || null, total_quantity, total_return_amount, updated_by, id]
    );

    // Insert new products and update stock
    for (const product of return_products) {
      const qty = Number(product.quantity || 0);
      const unitPrice = Number(product.product_unit_price || 0);
      const totalPrice = Number(product.product_total_price || unitPrice * qty);

      await connection.execute(
        `INSERT INTO sale_return_products (sale_return_id, product_package_id, product_package, quantity, product_unit_price, product_total_price)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [id, product.product_package_id, product.product_package || null, qty, unitPrice, totalPrice]
      );

      const [stockRows] = await connection.execute(
        `SELECT * FROM product_stock_history WHERE product_package_category_id = ? ORDER BY id DESC LIMIT 1`,
        [product.product_package_id]
      );
      if (stockRows.length > 0) {
        const latestStock = stockRows[0];
        const new_total_remaining = Number(latestStock.total_remaining_quantity || 0) + qty;
        const new_warehouse_remaining = Number(latestStock.warehouse_remaing_quantity || 0) + qty;
        let newProductData = {};
        let newWarehouseData = {};
        if (latestStock.product_json) {
          newProductData = typeof latestStock.product_json === "string" ? JSON.parse(latestStock.product_json) : latestStock.product_json;
          newProductData[product.product_package_id] = Number(newProductData[product.product_package_id] || 0) + qty;
        }
        if (latestStock.warehouse_json) {
          newWarehouseData = typeof latestStock.warehouse_json === "string" ? JSON.parse(latestStock.warehouse_json) : latestStock.warehouse_json;
          newWarehouseData[latestStock.warehouse_id] = Number(newWarehouseData[latestStock.warehouse_id] || 0) + qty;
        }
        await connection.execute(
          `INSERT INTO product_stock_history
            (type, module_id, product_package_category_id, product_json, warehouse_id, warehouse_json,
             initial_quantity, sale_stock_quantity, warehouse_remaing_quantity,
             total_remaining_quantity, updated_at, updated_by, created_at, created_by)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP(6), ?, CURRENT_TIMESTAMP(6), ?)`,
          [
            "sale", id, product.product_package_id,
            JSON.stringify(newProductData), latestStock.warehouse_id, JSON.stringify(newWarehouseData),
            0, qty, new_warehouse_remaining, new_total_remaining, updated_by, updated_by
          ]
        );
      }

      await connection.execute(
        `UPDATE customer SET remaining_balance = COALESCE(remaining_balance, 0) - ? WHERE id = ?`,
        [totalPrice, customer_id]
      );
    }

    await connection.commit();

    return NextResponse.json({ status: 200, success: true, message: "Sale return updated successfully." });
  } catch (error) {
    if (connection) await connection.rollback();
    console.error("Error updating sale return:", error);
    return NextResponse.json({ status: 500, success: false, message: error.message }, { status: 500 });
  } finally {
    if (connection) connection.release();
  }
}

/**
 * DELETE - Delete a sale return
 */
export async function DELETE(req) {
  let connection = null;
  try {
    connection = await db.getConnection();

    const clientValidation = isValidRequestFromClient(req);
    if (!clientValidation.valid) {
      return NextResponse.json({ status: 401, success: false, message: clientValidation.message }, { status: 401 });
    }
    await validateServerToken();

    const { searchParams } = new URL(req.url);
    const id = parseInt(searchParams.get("id"), 10);

    if (!id) {
      return NextResponse.json({ status: 400, success: false, message: "Sale return ID is required." }, { status: 400 });
    }

    await connection.beginTransaction();

    const [returnRows] = await connection.execute(`SELECT * FROM sale_return WHERE id = ?`, [id]);
    if (returnRows.length === 0) {
      await connection.rollback();
      return NextResponse.json({ status: 404, success: false, message: "Sale return not found." }, { status: 404 });
    }

    // Reverse stock and balance changes
    const [products] = await connection.execute(`SELECT * FROM sale_return_products WHERE sale_return_id = ?`, [id]);
    for (const product of products) {
      const qty = Number(product.quantity || 0);
      const [stockRows] = await connection.execute(
        `SELECT * FROM product_stock_history WHERE product_package_category_id = ? ORDER BY id DESC LIMIT 1`,
        [product.product_package_id]
      );
      if (stockRows.length > 0) {
        const latestStock = stockRows[0];
        const total_remaining_quantity = Math.max(0, Number(latestStock.total_remaining_quantity || 0) - qty);
        const warehouse_remaing_quantity = Math.max(0, Number(latestStock.warehouse_remaing_quantity || 0) - qty);
        let newProductData = {};
        let newWarehouseData = {};
        if (latestStock.product_json) {
          newProductData = typeof latestStock.product_json === "string" ? JSON.parse(latestStock.product_json) : latestStock.product_json;
          newProductData[product.product_package_id] = Math.max(0, Number(newProductData[product.product_package_id] || 0) - qty);
        }
        if (latestStock.warehouse_json) {
          newWarehouseData = typeof latestStock.warehouse_json === "string" ? JSON.parse(latestStock.warehouse_json) : latestStock.warehouse_json;
          newWarehouseData[latestStock.warehouse_id] = Math.max(0, Number(newWarehouseData[latestStock.warehouse_id] || 0) - qty);
        }
        await connection.execute(
          `INSERT INTO product_stock_history
            (type, module_id, product_package_category_id, product_json, warehouse_id, warehouse_json,
             initial_quantity, sale_stock_quantity, warehouse_remaing_quantity,
             total_remaining_quantity, updated_at, updated_by, created_at, created_by)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP(6), ?, CURRENT_TIMESTAMP(6), ?)`,
          [
            "sale", id, product.product_package_id,
            JSON.stringify(newProductData), latestStock.warehouse_id, JSON.stringify(newWarehouseData),
            0, qty, warehouse_remaing_quantity, total_remaining_quantity, 1, 1
          ]
        );
      }
      await connection.execute(
        `UPDATE customer SET remaining_balance = COALESCE(remaining_balance, 0) + ? WHERE id = ?`,
        [Number(product.product_total_price), returnRows[0].customer_id]
      );
    }

    await connection.execute(`DELETE FROM sale_return_products WHERE sale_return_id = ?`, [id]);
    await connection.execute(`DELETE FROM sale_return WHERE id = ?`, [id]);

    await connection.commit();

    return NextResponse.json({ status: 200, success: true, message: "Sale return deleted successfully." });
  } catch (error) {
    if (connection) await connection.rollback();
    console.error("Error deleting sale return:", error);
    return NextResponse.json({ status: 500, success: false, message: error.message }, { status: 500 });
  } finally {
    if (connection) connection.release();
  }
}
