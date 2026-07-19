export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import db from "../../../../lib/db_connec";
import validateServerToken from "../../server_validation";
import isValidRequestFromClient from "../../client_validation";

// ─── Helpers ────────────────────────────────────────────────────────────────

/**
 * Deduct quantity from stock (used for Source products on save/converted products on reverse).
 * type = "convert" for source deductions, "converted" for reversed additions.
 */
async function deductStockHistory(connection, moduleId, productPackageId, warehouseId, quantity, userId, type) {
  const qty = Number(quantity);
  const warehouseKey = String(warehouseId);
  const productKey = String(productPackageId);

  const [prodRows] = await connection.execute(
    `SELECT product_json, total_remaining_quantity
     FROM product_stock_history
     WHERE product_package_category_id = ?
     ORDER BY id DESC LIMIT 1`,
    [productPackageId]
  );

  const [wareRows] = await connection.execute(
    `SELECT warehouse_json
     FROM product_stock_history
     WHERE warehouse_id = ?
     ORDER BY id DESC LIMIT 1`,
    [warehouseId]
  );

  let prodJson = {};
  let totalRemaining = 0;
  if (prodRows.length > 0 && prodRows[0].product_json) {
    prodJson = typeof prodRows[0].product_json === "string"
      ? JSON.parse(prodRows[0].product_json)
      : prodRows[0].product_json;
    totalRemaining = Number(prodRows[0].total_remaining_quantity) || 0;
  }
  prodJson[warehouseKey] = Math.max(0, (Number(prodJson[warehouseKey]) || 0) - qty);
  totalRemaining = Math.max(0, totalRemaining - qty);

  let wareJson = {};
  if (wareRows.length > 0 && wareRows[0].warehouse_json) {
    wareJson = typeof wareRows[0].warehouse_json === "string"
      ? JSON.parse(wareRows[0].warehouse_json)
      : wareRows[0].warehouse_json;
  }
  wareJson[productKey] = Math.max(0, (Number(wareJson[productKey]) || 0) - qty);
  const warehouseRemaining = Object.values(wareJson).reduce((acc, val) => acc + Number(val || 0), 0);

  await connection.execute(
    `INSERT INTO product_stock_history
       (type, module_id, product_package_category_id, product_json, warehouse_id, warehouse_json,
        initial_quantity, sale_stock_quantity, warehouse_remaing_quantity, total_remaining_quantity,
        updated_at, updated_by, created_at, created_by)
     VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?, ?, NOW(), ?, NOW(), ?)`,
    [type, moduleId, productPackageId, JSON.stringify(prodJson), warehouseId, JSON.stringify(wareJson),
     qty, warehouseRemaining, totalRemaining, userId, userId]
  );
}

/**
 * Add quantity to stock (used for Converted products on save/source products on reverse).
 * type = "converted" for converted additions, "convert" for reversed deductions.
 */
async function addStockHistory(connection, moduleId, productPackageId, warehouseId, quantity, userId, type) {
  const qty = Number(quantity);
  const warehouseKey = String(warehouseId);
  const productKey = String(productPackageId);

  const [prodRows] = await connection.execute(
    `SELECT product_json, total_remaining_quantity
     FROM product_stock_history
     WHERE product_package_category_id = ?
     ORDER BY id DESC LIMIT 1`,
    [productPackageId]
  );

  const [wareRows] = await connection.execute(
    `SELECT warehouse_json
     FROM product_stock_history
     WHERE warehouse_id = ?
     ORDER BY id DESC LIMIT 1`,
    [warehouseId]
  );

  let prodJson = {};
  let totalRemaining = 0;
  if (prodRows.length > 0 && prodRows[0].product_json) {
    prodJson = typeof prodRows[0].product_json === "string"
      ? JSON.parse(prodRows[0].product_json)
      : prodRows[0].product_json;
    totalRemaining = Object.values(prodJson).reduce((acc, val) => acc + Number(val || 0), 0);
  }
  prodJson[warehouseKey] = (Number(prodJson[warehouseKey]) || 0) + qty;
  totalRemaining = totalRemaining + qty;

  let wareJson = {};
  if (wareRows.length > 0 && wareRows[0].warehouse_json) {
    wareJson = typeof wareRows[0].warehouse_json === "string"
      ? JSON.parse(wareRows[0].warehouse_json)
      : wareRows[0].warehouse_json;
  }
  wareJson[productKey] = (Number(wareJson[productKey]) || 0) + qty;
  const warehouseRemaining = Object.values(wareJson).reduce((acc, val) => acc + Number(val || 0), 0);

  await connection.execute(
    `INSERT INTO product_stock_history
       (type, module_id, product_package_category_id, product_json, warehouse_id, warehouse_json,
        initial_quantity, sale_stock_quantity, warehouse_remaing_quantity, total_remaining_quantity,
        updated_at, updated_by, created_at, created_by)
     VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?, ?, NOW(), ?, NOW(), ?)`,
    [type, moduleId, productPackageId, JSON.stringify(prodJson), warehouseId, JSON.stringify(wareJson),
     qty, warehouseRemaining, totalRemaining, userId, userId]
  );
}

// ─── GET ─────────────────────────────────────────────────────────────────────

export async function GET(req) {
  try {
    const clientValidation = isValidRequestFromClient(req);
    if (!clientValidation.valid) {
      return NextResponse.json({ status: 401, success: false, message: clientValidation.message });
    }
    await validateServerToken();

    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    const start_date = searchParams.get("start_date");
    const end_date = searchParams.get("end_date");
    const page = parseInt(searchParams.get("page"), 10) || 1;
    const limit = 10;
    const offset = (page - 1) * limit;

    // Single record (for edit)
    if (id) {
      const [conv] = await db.execute(
        `SELECT pc.*, u.name AS created_by_name
         FROM product_conversion pc
         LEFT JOIN users u ON u.id = pc.created_by
         WHERE pc.id = ? AND pc.is_deleted = 0`,
        [id]
      );
      if (conv.length === 0) {
        return NextResponse.json({ status: 404, success: false, message: "Record not found." });
      }

      const [sources] = await db.execute(
        `SELECT pcs.*, pcat.product_name, w.warehouse_name,
          (SELECT ppc.quantity_in_package FROM product_package_category ppc
           WHERE ppc.product_id = pcs.product_package_id LIMIT 1) AS quantity_in_package
         FROM product_conversion_source pcs
         LEFT JOIN product_category pcat ON pcat.id = pcs.product_package_id
         LEFT JOIN warehouse w ON w.id = pcs.warehouse_id
         WHERE pcs.conversion_id = ? AND pcs.is_deleted = 0`,
        [id]
      );

      const [converted] = await db.execute(
        `SELECT pcc.*, pcat.product_name, w.warehouse_name,
          (SELECT ppc.quantity_in_package FROM product_package_category ppc
           WHERE ppc.product_id = pcc.product_package_id LIMIT 1) AS quantity_in_package
         FROM product_conversion_converted pcc
         LEFT JOIN product_category pcat ON pcat.id = pcc.product_package_id
         LEFT JOIN warehouse w ON w.id = pcc.warehouse_id
         WHERE pcc.conversion_id = ? AND pcc.is_deleted = 0`,
        [id]
      );

      return NextResponse.json({
        status: 200,
        success: true,
        conversion: { ...conv[0], sources, converted },
      });
    }

    // List with pagination and date filter
    await db.query("SET SESSION group_concat_max_len = 1000000;");

    const conditions = ["pc.is_deleted = 0"];
    const params = [];
    if (start_date) { conditions.push("DATE(pc.conversion_date) >= ?"); params.push(start_date); }
    if (end_date)   { conditions.push("DATE(pc.conversion_date) <= ?"); params.push(end_date); }
    const whereClause = "WHERE " + conditions.join(" AND ");

    const [countResult] = await db.execute(
      `SELECT COUNT(*) AS total FROM product_conversion pc ${whereClause}`,
      params
    );
    const total = countResult[0]?.total || 0;

    const [rows] = await db.execute(
      `SELECT
         pc.id,
         pc.conversion_chalan,
         pc.conversion_date,
         pc.remarks,
         pc.created_by,
         pc.created_at,
         u.name AS created_by_name,
         (SELECT JSON_ARRAYAGG(JSON_OBJECT('name', COALESCE(pcat_s.product_name, 'Unknown'), 'qty', pcs.quantity_bag))
          FROM product_conversion_source pcs
          LEFT JOIN product_category pcat_s ON pcat_s.id = pcs.product_package_id
          WHERE pcs.conversion_id = pc.id AND pcs.is_deleted = 0) AS source_products_detail,
         (SELECT JSON_ARRAYAGG(JSON_OBJECT('name', COALESCE(pcat_c.product_name, 'Unknown'), 'qty', pcc.quantity_bag))
          FROM product_conversion_converted pcc
          LEFT JOIN product_category pcat_c ON pcat_c.id = pcc.product_package_id
          WHERE pcc.conversion_id = pc.id AND pcc.is_deleted = 0) AS converted_products_detail
       FROM product_conversion pc
       LEFT JOIN users u ON u.id = pc.created_by
       ${whereClause}
       ORDER BY pc.id DESC
       LIMIT ${limit} OFFSET ${offset}`,
      params
    );

    return NextResponse.json({ status: 200, success: true, conversions: rows, total });
  } catch (error) {
    return NextResponse.json({ status: 500, success: false, message: error.message });
  }
}

// ─── POST ─────────────────────────────────────────────────────────────────────

export async function POST(req) {
  const connection = await db.getConnection();
  try {
    const clientValidation = isValidRequestFromClient(req);
    if (!clientValidation.valid) {
      return NextResponse.json({ status: 401, success: false, message: clientValidation.message });
    }
    await validateServerToken();

    const formData = await req.json();
    const { conversion_date, remarks, created_by, source_products, converted_products } = formData;

    if (!conversion_date) {
      return NextResponse.json({ status: 400, success: false, message: "Conversion date is required." });
    }
    if (!Array.isArray(source_products) || source_products.length === 0) {
      return NextResponse.json({ status: 400, success: false, message: "At least one source product is required." });
    }
    if (!Array.isArray(converted_products) || converted_products.length === 0) {
      return NextResponse.json({ status: 400, success: false, message: "At least one converted product is required." });
    }

    await connection.beginTransaction();

    // Generate conversion_chalan: PC + year + 6-digit zero-padded number
    const year = new Date().getFullYear();
    const [chalanResult] = await connection.execute(
      `SELECT COALESCE(MAX(CAST(SUBSTRING(conversion_chalan, 7) AS UNSIGNED)), 0) + 1 AS next_num
       FROM product_conversion
       WHERE conversion_chalan LIKE ?`,
      [`PC${year}%`]
    );
    const nextNum = chalanResult[0].next_num;
    const conversion_chalan = `PC${year}${String(nextNum).padStart(6, "0")}`;

    // Insert header
    const [convResult] = await connection.execute(
      `INSERT INTO product_conversion
         (conversion_chalan, conversion_date, remarks, is_deleted, created_by, created_at, updated_by, updated_at)
       VALUES (?, ?, ?, 0, ?, NOW(), ?, NOW())`,
      [conversion_chalan, conversion_date, remarks || null, created_by, created_by]
    );
    const conversionId = convResult.insertId;

    // Source products → insert + deduct stock
    for (const product of source_products) {
      const bagQty = Number(product.quantity) || 0;
      const kgQty = bagQty * (Number(product.quantity_in_package) || 0);
      await connection.execute(
        `INSERT INTO product_conversion_source
           (conversion_id, product_package_id, warehouse_id, quantity_bag, quantity_kg, is_deleted, created_by, created_at, updated_by, updated_at)
         VALUES (?, ?, ?, ?, ?, 0, ?, NOW(), ?, NOW())`,
        [conversionId, product.product_id, product.warehouse_id, bagQty, kgQty, created_by, created_by]
      );
      await deductStockHistory(connection, conversionId, product.product_id, product.warehouse_id, bagQty, created_by, "convert");
    }

    // Converted products → insert + add stock
    for (const product of converted_products) {
      const bagQty = Number(product.quantity) || 0;
      const kgQty = bagQty * (Number(product.quantity_in_package) || 0);
      await connection.execute(
        `INSERT INTO product_conversion_converted
           (conversion_id, product_package_id, warehouse_id, quantity_bag, quantity_kg, is_deleted, created_by, created_at, updated_by, updated_at)
         VALUES (?, ?, ?, ?, ?, 0, ?, NOW(), ?, NOW())`,
        [conversionId, product.product_id, product.warehouse_id, bagQty, kgQty, created_by, created_by]
      );
      await addStockHistory(connection, conversionId, product.product_id, product.warehouse_id, bagQty, created_by, "converted");
    }

    await connection.commit();
    return NextResponse.json({
      status: 200,
      success: true,
      message: "Product conversion created successfully.",
      conversionId,
      conversion_chalan,
    });
  } catch (error) {
    if (connection) await connection.rollback();
    return NextResponse.json({ status: 500, success: false, message: error.message });
  } finally {
    if (connection) connection.release();
  }
}

// ─── PUT ─────────────────────────────────────────────────────────────────────

export async function PUT(req) {
  const connection = await db.getConnection();
  try {
    const clientValidation = isValidRequestFromClient(req);
    if (!clientValidation.valid) {
      return NextResponse.json({ status: 401, success: false, message: clientValidation.message });
    }
    await validateServerToken();

    const formData = await req.json();
    const { id, conversion_date, remarks, updated_by, source_products, converted_products } = formData;

    if (!id) {
      return NextResponse.json({ status: 400, success: false, message: "Conversion ID is required." });
    }
    if (!Array.isArray(source_products) || source_products.length === 0) {
      return NextResponse.json({ status: 400, success: false, message: "At least one source product is required." });
    }
    if (!Array.isArray(converted_products) || converted_products.length === 0) {
      return NextResponse.json({ status: 400, success: false, message: "At least one converted product is required." });
    }

    await connection.beginTransaction();

    // 1. Reverse old source products (add stock back)
    const [oldSources] = await connection.execute(
      `SELECT * FROM product_conversion_source WHERE conversion_id = ? AND is_deleted = 0`,
      [id]
    );
    for (const old of oldSources) {
      await addStockHistory(connection, id, old.product_package_id, old.warehouse_id, old.quantity_bag, updated_by, "convert");
    }
    if (oldSources.length > 0) {
      await connection.execute(
        `UPDATE product_conversion_source
         SET is_deleted = 1, updated_by = ?, updated_at = NOW()
         WHERE conversion_id = ? AND is_deleted = 0`,
        [updated_by, id]
      );
    }

    // 2. Reverse old converted products (deduct stock back)
    const [oldConverted] = await connection.execute(
      `SELECT * FROM product_conversion_converted WHERE conversion_id = ? AND is_deleted = 0`,
      [id]
    );
    for (const old of oldConverted) {
      await deductStockHistory(connection, id, old.product_package_id, old.warehouse_id, old.quantity_bag, updated_by, "converted");
    }
    if (oldConverted.length > 0) {
      await connection.execute(
        `UPDATE product_conversion_converted
         SET is_deleted = 1, updated_by = ?, updated_at = NOW()
         WHERE conversion_id = ? AND is_deleted = 0`,
        [updated_by, id]
      );
    }

    // 3. Update conversion header
    await connection.execute(
      `UPDATE product_conversion
       SET conversion_date = ?, remarks = ?, updated_by = ?, updated_at = NOW()
       WHERE id = ?`,
      [conversion_date, remarks || null, updated_by, id]
    );

    // 4. Insert new source products + deduct stock
    for (const product of source_products) {
      const bagQty = Number(product.quantity) || 0;
      const kgQty = bagQty * (Number(product.quantity_in_package) || 0);
      await connection.execute(
        `INSERT INTO product_conversion_source
           (conversion_id, product_package_id, warehouse_id, quantity_bag, quantity_kg, is_deleted, created_by, created_at, updated_by, updated_at)
         VALUES (?, ?, ?, ?, ?, 0, ?, NOW(), ?, NOW())`,
        [id, product.product_id, product.warehouse_id, bagQty, kgQty, updated_by, updated_by]
      );
      await deductStockHistory(connection, id, product.product_id, product.warehouse_id, bagQty, updated_by, "convert");
    }

    // 5. Insert new converted products + add stock
    for (const product of converted_products) {
      const bagQty = Number(product.quantity) || 0;
      const kgQty = bagQty * (Number(product.quantity_in_package) || 0);
      await connection.execute(
        `INSERT INTO product_conversion_converted
           (conversion_id, product_package_id, warehouse_id, quantity_bag, quantity_kg, is_deleted, created_by, created_at, updated_by, updated_at)
         VALUES (?, ?, ?, ?, ?, 0, ?, NOW(), ?, NOW())`,
        [id, product.product_id, product.warehouse_id, bagQty, kgQty, updated_by, updated_by]
      );
      await addStockHistory(connection, id, product.product_id, product.warehouse_id, bagQty, updated_by, "converted");
    }

    await connection.commit();
    return NextResponse.json({ status: 200, success: true, message: "Product conversion updated successfully." });
  } catch (error) {
    if (connection) await connection.rollback();
    return NextResponse.json({ status: 500, success: false, message: error.message });
  } finally {
    if (connection) connection.release();
  }
}

// ─── DELETE ───────────────────────────────────────────────────────────────────

export async function DELETE(req) {
  const connection = await db.getConnection();
  try {
    const clientValidation = isValidRequestFromClient(req);
    if (!clientValidation.valid) {
      return NextResponse.json({ status: 401, success: false, message: clientValidation.message });
    }
    await validateServerToken();

    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    const deleted_by = searchParams.get("deleted_by");

    if (!id) {
      return NextResponse.json({ status: 400, success: false, message: "ID is required." });
    }

    await connection.beginTransaction();

    // 1. Add source product stocks back
    const [oldSources] = await connection.execute(
      `SELECT * FROM product_conversion_source WHERE conversion_id = ? AND is_deleted = 0`,
      [id]
    );
    for (const old of oldSources) {
      await addStockHistory(connection, id, old.product_package_id, old.warehouse_id, old.quantity_bag, deleted_by, "convert");
    }
    if (oldSources.length > 0) {
      await connection.execute(
        `UPDATE product_conversion_source
         SET is_deleted = 1, updated_by = ?, updated_at = NOW()
         WHERE conversion_id = ? AND is_deleted = 0`,
        [deleted_by, id]
      );
    }

    // 2. Deduct converted product stocks back
    const [oldConverted] = await connection.execute(
      `SELECT * FROM product_conversion_converted WHERE conversion_id = ? AND is_deleted = 0`,
      [id]
    );
    for (const old of oldConverted) {
      await deductStockHistory(connection, id, old.product_package_id, old.warehouse_id, old.quantity_bag, deleted_by, "converted");
    }
    if (oldConverted.length > 0) {
      await connection.execute(
        `UPDATE product_conversion_converted
         SET is_deleted = 1, updated_by = ?, updated_at = NOW()
         WHERE conversion_id = ? AND is_deleted = 0`,
        [deleted_by, id]
      );
    }

    // 3. Soft delete conversion header
    await connection.execute(
      `UPDATE product_conversion
       SET is_deleted = 1, updated_by = ?, updated_at = NOW()
       WHERE id = ?`,
      [deleted_by, id]
    );

    await connection.commit();
    return NextResponse.json({ status: 200, success: true, message: "Product conversion deleted successfully." });
  } catch (error) {
    if (connection) await connection.rollback();
    return NextResponse.json({ status: 500, success: false, message: error.message });
  } finally {
    if (connection) connection.release();
  }
}
