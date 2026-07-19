export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import db from "../../../../lib/db_connec";
import validateServerToken from "../../server_validation";
import isValidRequestFromClient from "../../client_validation";

export async function POST(req) {
  const connection = await db.getConnection();
  try {
    // Validate client request token
    const clientValidation = isValidRequestFromClient(req);
    if (!clientValidation.valid) {
      return NextResponse.json({
        status: 401,
        success: false,
        message: clientValidation.message,
      });
    }

    // Validate server token
    await validateServerToken();

    // Parse form data
    const formData = await req.json();

    const {
      remarks,
      created_by,
      updated_by,
      manufacture_cost,
      general_cost,
      stock_all_products,
      production_id,
    } = formData;

    if (
      !production_id ||
      !stock_all_products ||
      !Array.isArray(stock_all_products) ||
      stock_all_products.length === 0
    ) {
      return NextResponse.json({
        status: 400,
        success: false,
        message: "No products found in the sale request.",
      });
    }

    // Check the production with production id
    const [production] = await connection.execute(
      "SELECT * FROM production WHERE id = ?",
      [production_id]
    );
    if (production.length === 0) {
      return NextResponse.json({
        status: 400,
        success: false,
        message: "Production not found.",
      });
    }

    // Update production record
    const updateProduction = `
      UPDATE production
      SET
        remarks = ?, 
        manufacture_cost = ?,
      general_cost = ?,
        is_production = ?, 
        updated_by = ?, 
        updated_at = CURRENT_TIMESTAMP
      WHERE id = ?`;

    const [saleResult] = await connection.execute(updateProduction, [
      remarks,
      manufacture_cost,
      general_cost,
      1,
      updated_by,
      production_id,
    ]);

    const runId = saleResult.affectedRows;

    // Loop through products
    for (const product of stock_all_products) {
      const [fullInfoProWare] = await db.execute(`
        SELECT(
          SELECT 
            psh.product_json
          FROM product_stock_history AS psh
          WHERE psh.product_package_category_id = ${product.product_package_id}
          ORDER BY psh.id DESC LIMIT 1) AS product_data,
          (SELECT 
            psh.warehouse_json
          FROM product_stock_history AS psh
          WHERE psh.warehouse_id = ${product.warehouse_id}
          ORDER BY psh.id DESC LIMIT 1) AS warehouse_data`);

      let prodJson = {};
      let wareJson = {};
      let productBl = 0;
      let warehouseBl = 0;
      let totalProductBl = 0;
      let totalWarehouseBl = 0;

      const quantity = Number(product.quantity);
      const warehouseId = String(product.warehouse_id);
      const productPackageId = String(product.product_package_id);

      // Product info
      if (fullInfoProWare.length > 0 && fullInfoProWare[0].product_data) {
        prodJson = typeof fullInfoProWare[0].product_data === "string"
          ? JSON.parse(fullInfoProWare[0].product_data)
          : fullInfoProWare[0].product_data;

        totalProductBl = Object.values(prodJson).reduce(
          (acc, val) => acc + Number(val),
          0
        );
        totalProductBl += quantity;

        warehouseBl = Number(prodJson[warehouseId]) || 0;
        warehouseBl += quantity;
        prodJson[warehouseId] = warehouseBl;
      } else {
        prodJson[warehouseId] = quantity;
        totalProductBl = quantity;
      }

      // Warehouse info
      if (fullInfoProWare.length > 0 && fullInfoProWare[0].warehouse_data) {
        wareJson = typeof fullInfoProWare[0].warehouse_data === "string"
          ? JSON.parse(fullInfoProWare[0].warehouse_data)
          : fullInfoProWare[0].warehouse_data;

        totalWarehouseBl = Object.values(wareJson).reduce(
          (acc, val) => acc + Number(val),
          0
        );
        totalWarehouseBl += quantity;

        productBl = Number(wareJson[productPackageId]) || 0;
        productBl += quantity;
        wareJson[productPackageId] = productBl;
      } else {
        wareJson[productPackageId] = quantity;
        totalWarehouseBl = quantity;
      }

      // Insert history
      const insertHistoryQuery = `
        INSERT INTO product_stock_history (
          type,
          module_id,
          product_package_category_id,
          product_json,
          warehouse_id,
          warehouse_json,
          initial_quantity,
          sale_stock_quantity,
          warehouse_remaing_quantity,
          total_remaining_quantity,
          updated_at,
          updated_by,
          created_at,
          created_by
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP(6), ?, CURRENT_TIMESTAMP(6), ?)
      `;

      const historyValues = [
        "product_stock",
        production_id,
        product.product_package_id,
        JSON.stringify(prodJson),
        product.warehouse_id,
        JSON.stringify(wareJson),
        0,
        quantity,
        totalWarehouseBl,
        totalProductBl,
        updated_by,
        created_by,
      ];

      await connection.execute(insertHistoryQuery, historyValues);

      // Insert into product_stock
      const productQuery = `
        INSERT INTO product_stock 
        (
          production_chalan, 
          product_package_category, 
          warehouse_id, 
          quantity,
          remaining_quantity,
          product_cost,
          is_deleted, 
          updated_by, 
          created_by
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`;

      const stockValues = [
        production_id,
        product.product_package_id ?? null,
        product.warehouse_id ?? null,
        quantity,
        totalProductBl,
        product.product_cost,
        0,
        updated_by ?? null,
        created_by ?? null,
      ];

      await connection.execute(productQuery, stockValues);
      
      // update the supply_product_package_category with new unit price
      await connection.execute(`UPDATE product_package_category SET package_wise_unit_price = ?, updated_at = NOW() WHERE id = ?`, [product.product_cost, product.product_package_id]);
    }

    return NextResponse.json({
      status: 200,
      success: true,
      message: "Product record created successfully",
      saleId: runId,
    });
  } catch (error) {
    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while creating the product record.",
      error: error.message,
    });
  } finally {
    connection.release();
  }
}

export async function GET(req) {
  try {
    // Validate the client request token
    const clientValidation = isValidRequestFromClient(req);

    if (!clientValidation.valid) {
      return NextResponse.json({
        status: 401,
        success: false,
        message: clientValidation.message,
      });
    }

    // Validate the server token
    await validateServerToken();

    const { searchParams } = new URL(req.url);
    const page = parseInt(searchParams.get("page"), 10) || 1;
    const production_chalan = searchParams.get("production_chalan");
    const production_date = searchParams.get("production_date");
    const production_done = searchParams.get("production_done");
    const id = searchParams.get("id");
    const limit = 10;
    const offset = (page - 1) * limit;

    if (isNaN(limit) || isNaN(offset)) {
      throw new Error("Invalid pagination parameters");
    }

    let params = [];
    let conditions = [];

    // First, set the group_concat_max_len to a higher value
    await db.query("SET SESSION group_concat_max_len = 1000000;");

    let query = `
      SELECT 
        p.id,
        p.production_date,
        p.production_chalan,
        p.manufacture_cost,
        p.general_cost,
        p.factory_id,
        f.name AS factory_name,
        p.supply_product_package_category,
        p.total_quantity,
        p.total_bags_count,
        p.total_weight,
        p.remarks,
        p.is_production,
        p.is_deleted,
        p.updated_by,
        p.updated_at,
        p.created_by,
        p.created_at,
        MIN(ps.created_at) AS ps_entry_date,
        u.name AS created_by_name,
        CONCAT('[', 
          GROUP_CONCAT(
            DISTINCT JSON_OBJECT(
              'id', ps.id,
              'product_package_id', ps.product_package_category,
              'supply_product_name', pc.product_name,
              'warehouse_name', w.warehouse_name,
              'quantity', ps.quantity,
              'product_cost', ps.product_cost,
              'warehouse_id', w.id,
              'average_unit_price', IFNULL(sppc_avg.avg_unit_price, 0)
            )
            ORDER BY ps.id ASC
            SEPARATOR ','
          ), 
        ']') AS stock_products_all
      FROM 
        product_stock AS ps
      LEFT JOIN production AS p ON p.id = ps.production_chalan
      LEFT JOIN warehouse AS w ON w.id = ps.warehouse_id
      LEFT JOIN product_category pc ON pc.id = ps.product_package_category
      LEFT JOIN (
        SELECT 
            supply_product_id,
            AVG(unit_price) AS avg_unit_price
        FROM supply_product_package_category
        WHERE is_deleted = 0
        GROUP BY supply_product_id
      ) AS sppc_avg ON sppc_avg.supply_product_id = ps.product_package_category
      LEFT JOIN factory AS f ON f.id = p.factory_id
      LEFT JOIN users u ON u.id = p.created_by
    `;

    // **Filtering Logic**
    if (production_chalan) {
      conditions.push(`p.production_chalan LIKE ?`);
      params.push(`%${production_chalan}%`);
    }
    if (production_date) {
      conditions.push(`DATE(p.production_date) = ?`);
      params.push(production_date);
    }

    if (id) {
      conditions.push(`p.id = ?`);
      params.push(id);
    }

    if (production_done) {
      conditions.push(`p.is_production = ?`);
      params.push(production_done);
    }

    // Always exclude deleted stock and production records
    conditions.push(`ps.is_deleted = 0`);
    conditions.push(`p.is_deleted = 0`);

    // **Apply Conditions**
    if (conditions.length > 0) {
      query += " WHERE " + conditions.join(" AND ");
    }

    // **Complete query with grouping and pagination**
    query += ` GROUP BY p.id ORDER BY MIN(ps.created_at) DESC, p.id DESC LIMIT ? OFFSET ?`;
    params.push(limit, offset);

    const [rows] = await db.query(query, params);

    // Parse the JSON strings in stock_products_all to actual JSON objects
    const processedRows = rows.map(row => {
      try {
        return {
          ...row,
          stock_products_all: row.stock_products_all ? JSON.parse(row.stock_products_all) : []
        };
      } catch (e) {
        console.error("Error parsing stock_products_all JSON:", e);
        return {
          ...row,
          stock_products_all: []
        };
      }
    });

    return NextResponse.json({
      status: 200,
      success: true,
      products: processedRows,
    });
  } catch (error) {
    console.error("Error fetching production data:", error);
    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while fetching production data.",
      error: error.message,
    });
  }
}

export async function PUT(req) {
  const connection = await db.getConnection();
  try {
    // Validate client request token
    const clientValidation = isValidRequestFromClient(req);
    if (!clientValidation.valid) {
      return NextResponse.json({
        status: 401,
        success: false,
        message: clientValidation.message,
      });
    }

    // Validate server token
    await validateServerToken();

    // Parse form data
    const formData = await req.json();

    const {
      remarks,
      updated_by,
      manufacture_cost,
      general_cost,
      stock_all_products,
      production_id,
    } = formData;

    const safeUpdatedBy = updated_by ?? null;
    const safeRemarks = remarks ?? "";

    if (
      !production_id ||
      !stock_all_products ||
      !Array.isArray(stock_all_products) ||
      stock_all_products.length === 0
    ) {
      return NextResponse.json({
        status: 400,
        success: false,
        message: "No products found in the update request.",
      });
    }

    // Check the production with production id
    const [production] = await connection.execute(
      "SELECT * FROM production WHERE id = ? AND is_deleted = 0",
      [production_id]
    );

    if (production.length === 0) {
      return NextResponse.json({
        status: 400,
        success: false,
        message: "Production not found.",
      });
    }

    const supplyProductId = production[0].supply_product_id ?? null;

    // Check the product price
    const [productInfo] = await connection.execute(
      `SELECT 
      supply_product_id,
      AVG(unit_price) AS average_unit_price
    FROM 
      supply_product_package_category
    WHERE 
      is_deleted = 0
      AND supply_product_id = ?
    GROUP BY 
      supply_product_id`,
      [supplyProductId]
    );
    // Unit price
    const unitPrice = productInfo.length > 0 ? (productInfo[0].average_unit_price || 0) : 0;

    await connection.beginTransaction();

    // Update production record
    const updateProduction = `
      UPDATE production
      SET
        remarks = ?, 
        updated_by = ?, 
        updated_at = CURRENT_TIMESTAMP
      WHERE id = ?`;

    await connection.execute(updateProduction, [
      safeRemarks,
      safeUpdatedBy,
      production_id,
    ]);

    //check total quantity of stock_all_products
    const totalQuantity = stock_all_products.reduce(
      (sum, item) => sum + (Number(item.quantity) || 0),
      0
    );

    if (totalQuantity <= 0) {
      await connection.rollback();
      return NextResponse.json({
        status: 400,
        success: false,
        message: "Total quantity must be greater than zero.",
      });
    }

    const perUnitCost =
      (Number(manufacture_cost || 0) + Number(general_cost || 0)) / totalQuantity;
    const netPrice = Number(unitPrice) + perUnitCost;

    // Reverse all existing active stock entries for this production
    const [currentStockData] = await connection.execute(
      "SELECT * FROM product_stock WHERE production_chalan = ? AND is_deleted = 0",
      [production_id]
    );

    for (const currentStock of currentStockData) {
      const [latestHistory] = await connection.execute(
        `SELECT * FROM product_stock_history
        WHERE product_package_category_id = ? AND warehouse_id = ? AND is_deleted = 0
        ORDER BY id DESC LIMIT 1`,
        [currentStock.product_package_category, currentStock.warehouse_id]
      );

      if (latestHistory.length > 0) {
        const history = latestHistory[0];
        let prodJson = {};
        let wareJson = {};

        prodJson =
          typeof history.product_json === "string"
            ? JSON.parse(history.product_json)
            : history.product_json || {};

        wareJson =
          typeof history.warehouse_json === "string"
            ? JSON.parse(history.warehouse_json)
            : history.warehouse_json || {};

        const warehouseId = String(currentStock.warehouse_id);
        const productPackageId = String(currentStock.product_package_category);
        const quantity = Number(currentStock.quantity) || 0;

        prodJson[warehouseId] = (Number(prodJson[warehouseId]) || 0) - quantity;
        if (prodJson[warehouseId] <= 0) {
          delete prodJson[warehouseId];
        }

        wareJson[productPackageId] =
          (Number(wareJson[productPackageId]) || 0) - quantity;
        if (wareJson[productPackageId] <= 0) {
          delete wareJson[productPackageId];
        }

        const totalProductBl = Object.values(prodJson).reduce(
          (acc, val) => acc + Number(val || 0),
          0
        );

        const totalWarehouseBl = Object.values(wareJson).reduce(
          (acc, val) => acc + Number(val || 0),
          0
        );

        const insertReverseHistoryQuery = `
          INSERT INTO product_stock_history (
            type,
            module_id,
            product_package_category_id,
            product_json,
            warehouse_id,
            warehouse_json,
            initial_quantity,
            sale_stock_quantity,
            warehouse_remaing_quantity,
            total_remaining_quantity,
            updated_at,
            updated_by,
            created_at,
            created_by
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP(6), ?, CURRENT_TIMESTAMP(6), ?)
        `;

        await connection.execute(insertReverseHistoryQuery, [
          "sale",
          production_id,
          currentStock.product_package_category,
          JSON.stringify(prodJson),
          currentStock.warehouse_id,
          JSON.stringify(wareJson),
          0,
          quantity,
          totalWarehouseBl,
          totalProductBl,
          safeUpdatedBy,
          safeUpdatedBy,
        ]);
      }
    }

    await connection.execute(
      "UPDATE product_stock SET is_deleted = 1, updated_by = ?, updated_at = CURRENT_TIMESTAMP WHERE production_chalan = ? AND is_deleted = 0",
      [safeUpdatedBy, production_id]
    );

    // Now process the new stock entries
    const updatedProducts = [];

    for (const product of stock_all_products) {
      const productPackageId =
        product.product_package_id ?? product.product_package_category ?? null;
      const warehouseIdNum = product.warehouse_id ?? null;
      const quantity = Number(product.quantity || 0);

      if (!productPackageId || !warehouseIdNum || !Number.isFinite(quantity)) {
        await connection.rollback();
        return NextResponse.json({
          status: 400,
          success: false,
          message: "Each product requires valid product, warehouse and quantity.",
        });
      }

      const [fullInfoProWare] = await connection.execute(
        `SELECT
          (
            SELECT psh.product_json
            FROM product_stock_history AS psh
            WHERE psh.product_package_category_id = ? AND psh.is_deleted = 0
            ORDER BY psh.id DESC LIMIT 1
          ) AS product_data,
          (
            SELECT psh.warehouse_json
            FROM product_stock_history AS psh
            WHERE psh.warehouse_id = ? AND psh.is_deleted = 0
            ORDER BY psh.id DESC LIMIT 1
          ) AS warehouse_data`,
        [productPackageId, warehouseIdNum]
      );

      let prodJson = {};
      let wareJson = {};
      let productBl = 0;
      let warehouseBl = 0;
      let totalProductBl = 0;
      let totalWarehouseBl = 0;

      const warehouseId = String(warehouseIdNum);
      const productPackageKey = String(productPackageId);

      // For product info
      if (fullInfoProWare.length > 0 && fullInfoProWare[0].product_data) {
        if (typeof fullInfoProWare[0].product_data === "string") {
          prodJson = JSON.parse(fullInfoProWare[0].product_data);
        } else {
          prodJson = fullInfoProWare[0].product_data;
        }
        totalProductBl = Object.values(prodJson).reduce(
          (acc, val) => acc + Number(val),
          0
        );
        totalProductBl += quantity;

        warehouseBl = Number(prodJson[warehouseId]) || 0;
        warehouseBl += quantity;
        prodJson[warehouseId] = warehouseBl;
      } else {
        prodJson[warehouseId] = quantity;
        totalProductBl = quantity;
      }

      // For warehouse info
      if (fullInfoProWare.length > 0 && fullInfoProWare[0].warehouse_data) {
        if (typeof fullInfoProWare[0].warehouse_data === "string") {
          wareJson = JSON.parse(fullInfoProWare[0].warehouse_data);
        } else {
          wareJson = fullInfoProWare[0].warehouse_data;
        }
        totalWarehouseBl = Object.values(wareJson).reduce(
          (acc, val) => acc + Number(val),
          0
        );
        totalWarehouseBl += quantity;

        productBl = Number(wareJson[productPackageKey]) || 0;
        productBl += quantity;
        wareJson[productPackageKey] = productBl;
      } else {
        wareJson[productPackageKey] = quantity;
        totalWarehouseBl = quantity;
      }

      const insertHistoryQuery = `
        INSERT INTO product_stock_history (
          type,
          module_id,
          product_package_category_id,
          product_json,
          warehouse_id,
          warehouse_json,
          initial_quantity,
          sale_stock_quantity,
          warehouse_remaing_quantity,
          total_remaining_quantity,
          updated_at,
          updated_by,
          created_at,
          created_by
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP(6), ?, CURRENT_TIMESTAMP(6), ?)
      `;

      const historyValues = [
        "product_stock",
        production_id,
        productPackageId,
        JSON.stringify(prodJson),
        warehouseIdNum,
        JSON.stringify(wareJson),
        0,
        quantity,
        totalWarehouseBl,
        totalProductBl,
        safeUpdatedBy,
        safeUpdatedBy,
      ];

      await connection.execute(insertHistoryQuery, historyValues);

      const productQuery = `
        INSERT INTO product_stock 
        (
          production_chalan, 
          product_package_category, 
          warehouse_id, 
          quantity,
          remaining_quantity,
          product_cost,
          is_deleted, 
          updated_by, 
          created_by
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`;

      const [result] = await connection.execute(productQuery, [
        production_id,
        productPackageId,
        warehouseIdNum,
        quantity,
        totalProductBl,
        product.product_cost,
        0,
        safeUpdatedBy,
        safeUpdatedBy,
      ]);

      updatedProducts.push({
        id: result.insertId,
        product_package_id: productPackageId,
        warehouse_id: warehouseIdNum,
        quantity: quantity
      });

      await connection.execute(
        `UPDATE product_package_category SET package_wise_unit_price = ?, updated_at = NOW() WHERE id = ?`,
        [product.product_cost, productPackageId]
      );
    }

    await connection.commit();

    return NextResponse.json({
      status: 200,
      success: true,
      message: "Product stock updated successfully",
      updatedProducts: updatedProducts
    });
  } catch (error) {
    try {
      await connection.rollback();
    } catch (rollbackError) {
      console.error("Rollback failed:", rollbackError);
    }
    console.error("Product stock update error:", error);

    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while updating the product stock.",
      error: error.message,
    });
  } finally {
    connection.release();
  }
}

export async function DELETE(req) {
  const connection = await db.getConnection();
  try {
    // Validate client request token
    const clientValidation = isValidRequestFromClient(req);
    if (!clientValidation.valid) {
      return NextResponse.json({
        status: 401,
        success: false,
        message: clientValidation.message,
      });
    }

    // Validate server token
    await validateServerToken();

    const { searchParams } = new URL(req.url);
    const productId = parseInt(searchParams.get("id"));

    if (!productId) {
      return NextResponse.json({
        status: 400,
        success: false,
        message: "Product ID is required.",
      });
    }

    // Check if there are active product_stock rows for this production
    const [existingStockRows] = await connection.execute(
      `SELECT
        id,
        production_chalan,
        product_package_category,
        warehouse_id,
        quantity,
        updated_by,
        created_by
      FROM product_stock
      WHERE production_chalan = ? AND is_deleted = 0`,
      [productId]
    );

    if (existingStockRows.length === 0) {
      return NextResponse.json({
        status: 404,
        success: false,
        message: "Product stock record not found or already deleted",
      });
    }

    await connection.beginTransaction();

    for (const stockRow of existingStockRows) {
      const [latestHistoryData] = await connection.execute(
        `SELECT
          (
            SELECT psh.product_json
            FROM product_stock_history AS psh
            WHERE psh.product_package_category_id = ? AND psh.is_deleted = 0
            ORDER BY psh.id DESC LIMIT 1
          ) AS product_data,
          (
            SELECT psh.warehouse_json
            FROM product_stock_history AS psh
            WHERE psh.warehouse_id = ? AND psh.is_deleted = 0
            ORDER BY psh.id DESC LIMIT 1
          ) AS warehouse_data`,
        [stockRow.product_package_category, stockRow.warehouse_id]
      );

      let productJson = {};
      let warehouseJson = {};

      if (latestHistoryData.length > 0 && latestHistoryData[0].product_data) {
        productJson =
          typeof latestHistoryData[0].product_data === "string"
            ? JSON.parse(latestHistoryData[0].product_data)
            : latestHistoryData[0].product_data;
      }

      if (latestHistoryData.length > 0 && latestHistoryData[0].warehouse_data) {
        warehouseJson =
          typeof latestHistoryData[0].warehouse_data === "string"
            ? JSON.parse(latestHistoryData[0].warehouse_data)
            : latestHistoryData[0].warehouse_data;
      }

      const quantityToDelete = Number(stockRow.quantity) || 0;
      const warehouseKey = String(stockRow.warehouse_id);
      const productKey = String(stockRow.product_package_category);

      const oldWarehouseQtyForProduct = Number(productJson[warehouseKey]) || 0;
      const updatedWarehouseQtyForProduct = oldWarehouseQtyForProduct - quantityToDelete;
      if (updatedWarehouseQtyForProduct > 0) {
        productJson[warehouseKey] = updatedWarehouseQtyForProduct;
      } else {
        delete productJson[warehouseKey];
      }

      const oldProductQtyInWarehouse = Number(warehouseJson[productKey]) || 0;
      const updatedProductQtyInWarehouse = oldProductQtyInWarehouse - quantityToDelete;
      if (updatedProductQtyInWarehouse > 0) {
        warehouseJson[productKey] = updatedProductQtyInWarehouse;
      } else {
        delete warehouseJson[productKey];
      }

      const totalRemainingQuantity = Object.values(productJson).reduce(
        (acc, val) => acc + Number(val || 0),
        0
      );

      // For delete flow, this value is the remaining quantity for this product in this warehouse.
      const warehouseRemainingQuantity =
        updatedWarehouseQtyForProduct > 0 ? updatedWarehouseQtyForProduct : 0;

      await connection.execute(
        `INSERT INTO product_stock_history (
          type,
          module_id,
          product_package_category_id,
          product_json,
          warehouse_id,
          warehouse_json,
          initial_quantity,
          sale_stock_quantity,
          warehouse_remaing_quantity,
          total_remaining_quantity,
          updated_at,
          updated_by,
          created_at,
          created_by
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP(6), ?, CURRENT_TIMESTAMP(6), ?)`,
        [
          "product_stock",
          stockRow.id,
          stockRow.product_package_category,
          JSON.stringify(productJson),
          stockRow.warehouse_id,
          JSON.stringify(warehouseJson),
          0,
          quantityToDelete,
          warehouseRemainingQuantity,
          totalRemainingQuantity,
          stockRow.updated_by ?? null,
          stockRow.created_by ?? stockRow.updated_by ?? null,
        ]
      );
    }

    // Soft delete only product_stock rows
    const [result] = await connection.execute(
      "UPDATE product_stock SET is_deleted = 1, updated_at = CURRENT_TIMESTAMP WHERE production_chalan = ? AND is_deleted = 0",
      [productId]
    );

    if (result.affectedRows === 0) {
      await connection.rollback();
      return NextResponse.json({
        status: 404,
        success: false,
        message: "Product stock record not found",
      });
    }

    await connection.commit();

    return NextResponse.json({
      status: 200,
      success: true,
      message: "Product stock deleted successfully",
    });
  } catch (error) {
    try {
      await connection.rollback();
    } catch (rollbackError) {
      console.error("DELETE rollback failed:", rollbackError);
    }
    console.error("DELETE Error:", error);
    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while deleting the product stock record.",
      error: error.message,
    });
  } finally {
    connection.release();
  }
}