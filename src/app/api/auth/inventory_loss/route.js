export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import db from "../../../lib/db_connec";
import validateServerToken from "../server_validation";
import isValidRequestFromClient from "../client_validation";

// Deduct from stock — follows sale POST pattern:
//   product_json key = warehouse_id
//   warehouse_json key = product_package_id
//   warehouseRemaining = Object.values(wareJson).reduce(...)
async function deductLossStock(connection, lossId, productPackageId, warehouseId, quantity, userId) {
  const qty = Number(quantity);

  // Get current total remaining for this product
  const [prodRows] = await connection.execute(
    `SELECT product_json, total_remaining_quantity
     FROM product_stock_history
     WHERE product_package_category_id = ? ORDER BY id DESC LIMIT 1`,
    [productPackageId]
  );

  // Get current warehouse_json for this warehouse
  const [wareRows] = await connection.execute(
    `SELECT warehouse_json
     FROM product_stock_history
     WHERE warehouse_id = ? ORDER BY id DESC LIMIT 1`,
    [warehouseId]
  );

  let prodJson = {};
  let totalRemaining = 0;
  if (prodRows.length > 0) {
    totalRemaining = Number(prodRows[0].total_remaining_quantity || 0);
    if (prodRows[0].product_json) {
      prodJson = typeof prodRows[0].product_json === "string"
        ? JSON.parse(prodRows[0].product_json)
        : prodRows[0].product_json;
    }
  }
  // product_json key = warehouse_id (matches sale POST)
  prodJson[String(warehouseId)] = Math.max(0, (Number(prodJson[String(warehouseId)]) || 0) - qty);
  const totalRemainingNew = Math.max(0, totalRemaining - qty);

  let wareJson = {};
  if (wareRows.length > 0 && wareRows[0].warehouse_json) {
    wareJson = typeof wareRows[0].warehouse_json === "string"
      ? JSON.parse(wareRows[0].warehouse_json)
      : wareRows[0].warehouse_json;
  }
  // warehouse_json key = product_package_id (matches sale POST)
  wareJson[String(productPackageId)] = Math.max(0, (Number(wareJson[String(productPackageId)]) || 0) - qty);
  const warehouseRemaining = Object.values(wareJson).reduce((acc, val) => acc + Number(val || 0), 0);

  await connection.execute(
    `INSERT INTO product_stock_history
      (type, module_id, product_package_category_id, product_json, warehouse_id, warehouse_json,
       initial_quantity, sale_stock_quantity, warehouse_remaing_quantity, total_remaining_quantity,
       updated_at, updated_by, created_at, created_by)
     VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?, ?, CURRENT_TIMESTAMP(6), ?, CURRENT_TIMESTAMP(6), ?)`,
    [
      "inventory_loss", lossId, productPackageId,
      JSON.stringify(prodJson), warehouseId, JSON.stringify(wareJson),
      qty, warehouseRemaining, totalRemainingNew,
      userId, userId,
    ]
  );
}

// Add back to stock — exact mirror of deductLossStock (same keys, reversed direction):
//   product_json key = warehouse_id
//   warehouse_json key = product_package_id
//   warehouseRemaining = Object.values(wareJson).reduce(...)
async function addBackLossStock(connection, lossId, productPackageId, warehouseId, quantity, userId) {
  const qty = Number(quantity);

  // Same two-query pattern as deductLossStock, reversed
  const [prodRows] = await connection.execute(
    `SELECT product_json, total_remaining_quantity
     FROM product_stock_history
     WHERE product_package_category_id = ? ORDER BY id DESC LIMIT 1`,
    [productPackageId]
  );

  const [wareRows] = await connection.execute(
    `SELECT warehouse_json
     FROM product_stock_history
     WHERE warehouse_id = ? ORDER BY id DESC LIMIT 1`,
    [warehouseId]
  );

  let prodJson = {};
  let totalRemaining = 0;
  if (prodRows.length > 0) {
    totalRemaining = Number(prodRows[0].total_remaining_quantity || 0);
    if (prodRows[0].product_json) {
      prodJson = typeof prodRows[0].product_json === "string"
        ? JSON.parse(prodRows[0].product_json)
        : prodRows[0].product_json;
    }
  }
  // product_json key = warehouse_id (mirrors deductLossStock)
  prodJson[String(warehouseId)] = (Number(prodJson[String(warehouseId)]) || 0) + qty;
  const totalRemainingNew = totalRemaining + qty;

  let wareJson = {};
  if (wareRows.length > 0 && wareRows[0].warehouse_json) {
    wareJson = typeof wareRows[0].warehouse_json === "string"
      ? JSON.parse(wareRows[0].warehouse_json)
      : wareRows[0].warehouse_json;
  }
  // warehouse_json key = product_package_id (mirrors deductLossStock)
  wareJson[String(productPackageId)] = (Number(wareJson[String(productPackageId)]) || 0) + qty;
  const warehouseRemaining = Object.values(wareJson).reduce((acc, val) => acc + Number(val || 0), 0);

  await connection.execute(
    `INSERT INTO product_stock_history
      (type, module_id, product_package_category_id, product_json, warehouse_id, warehouse_json,
       initial_quantity, sale_stock_quantity, warehouse_remaing_quantity, total_remaining_quantity,
       updated_at, updated_by, created_at, created_by)
     VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?, ?, CURRENT_TIMESTAMP(6), ?, CURRENT_TIMESTAMP(6), ?)`,
    [
      "inventory_loss", lossId, productPackageId,
      JSON.stringify(prodJson), warehouseId, JSON.stringify(wareJson),
      qty, warehouseRemaining, totalRemainingNew,
      userId || 1, userId || 1,
    ]
  );
}

// Adjust stock for PUT — delta approach (1 row), like sale PUT.
// Same product: inserts a single delta row.
// Different product: falls back to addBack(old) + deduct(new).
async function adjustLossStock(connection, lossId, oldItem, newProductPackageId, newWarehouseId, newQuantity, userId) {
  const oldProductPackageId = oldItem?.product_package_category;
  const oldWarehouseId = oldItem?.warehouse_id;
  const oldQty = Number(oldItem?.quantity || 0);
  const newQty = Number(newQuantity);

  const sameProduct = oldItem && String(oldProductPackageId) === String(newProductPackageId);
  const sameWarehouse = String(oldWarehouseId ?? "") === String(newWarehouseId ?? "");

  if (!sameProduct || !sameWarehouse) {
    // Different product OR different warehouse: fully reverse old, apply new (2 separate rows)
    if (oldItem) {
      await addBackLossStock(connection, lossId, oldProductPackageId, oldWarehouseId, oldQty, userId);
    }
    await deductLossStock(connection, lossId, newProductPackageId, newWarehouseId, newQty, userId);
    return;
  }

  // Same product AND same warehouse: delta approach — 1 row (like sale PUT)
  const delta = newQty - oldQty;
  if (delta === 0) return; // quantity unchanged, nothing to do

  const [stockRows] = await connection.execute(
    `SELECT * FROM product_stock_history WHERE product_package_category_id = ? ORDER BY id DESC LIMIT 1`,
    [newProductPackageId]
  );
  if (stockRows.length === 0) return;

  const latestStock = stockRows[0];
  const adjustWarehouseId = String(newWarehouseId || oldWarehouseId || latestStock.warehouse_id || "");

  let newProductData = {};
  let newWarehouseData = {};

  if (latestStock.product_json) {
    newProductData = typeof latestStock.product_json === "string"
      ? JSON.parse(latestStock.product_json)
      : latestStock.product_json;
    if (adjustWarehouseId) {
      newProductData[adjustWarehouseId] = Math.max(0,
        Number(newProductData[adjustWarehouseId] || 0) - delta
      );
    }
  }

  if (latestStock.warehouse_json) {
    newWarehouseData = typeof latestStock.warehouse_json === "string"
      ? JSON.parse(latestStock.warehouse_json)
      : latestStock.warehouse_json;
    if (adjustWarehouseId) {
      newWarehouseData[adjustWarehouseId] =
        Number(newWarehouseData[adjustWarehouseId] || 0) - delta;
    }
  }

  const total_remaining = Number(latestStock.total_remaining_quantity || 0) - delta;
  const warehouse_remaining = Number(latestStock.warehouse_remaing_quantity || 0) - delta;

  await connection.execute(
    `INSERT INTO product_stock_history
      (type, module_id, product_package_category_id, product_json, warehouse_id, warehouse_json,
       initial_quantity, sale_stock_quantity, warehouse_remaing_quantity, total_remaining_quantity,
       updated_at, updated_by, created_at, created_by)
     VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?, ?, CURRENT_TIMESTAMP(6), ?, CURRENT_TIMESTAMP(6), ?)`,
    [
      "inventory_loss", lossId, newProductPackageId,
      JSON.stringify(newProductData), adjustWarehouseId || latestStock.warehouse_id,
      JSON.stringify(newWarehouseData),
      newQty, warehouse_remaining, total_remaining,
      userId, userId,
    ]
  );
}

// GET - List inventory loss items (joined with header)
export async function GET(req) {
  let connection = null;
  try {
    connection = await db.getConnection();

    const clientValidation = isValidRequestFromClient(req);
    if (!clientValidation.valid) {
      return NextResponse.json({ status: 401, success: false, message: clientValidation.message }, { status: 401 });
    }
    await validateServerToken();

    const { searchParams } = new URL(req.url);
    const page = parseInt(searchParams.get("page"), 10) || 1;
    const fetchAll = searchParams.get("fetchAll") === "true";
    const product_package = searchParams.get("product_package") || "";
    const start_date = searchParams.get("start_date") || "";
    const end_date = searchParams.get("end_date") || "";
    const limit = 10;
    const offset = (page - 1) * limit;

    let whereConditions = ["il.is_deleted = 0", "ili.is_deleted = 0"];
    let params = [];

    const loss_id_filter = searchParams.get("loss_id") || "";
    if (loss_id_filter) {
      whereConditions.push(`il.id = ?`);
      params.push(parseInt(loss_id_filter, 10));
    }

    if (product_package) {
      whereConditions.push(`pc.product_name LIKE ?`);
      params.push(`%${product_package}%`);
    }
    if (start_date) {
      whereConditions.push(`il.loss_date >= ?`);
      params.push(start_date);
    }
    if (end_date) {
      whereConditions.push(`il.loss_date <= ?`);
      params.push(end_date);
    }

    const whereClause = `WHERE ${whereConditions.join(" AND ")}`;

    const itemSelectSQL = `
      SELECT
        ili.id,
        il.id AS loss_id,
        il.loss_no,
        il.loss_date AS damage_date,
        il.reason,
        il.created_by,
        u.name AS created_by_name,
        ili.product_package_category AS product_package_id,
        pc.product_name AS product_package,
        ili.warehouse_id,
        w.warehouse_name,
        ili.quantity,
        ili.unit_price,
        ili.total_price
      FROM inventory_loss il
      INNER JOIN inventory_loss_items ili ON ili.loss_id = il.id
      LEFT JOIN users u ON u.id = il.created_by
      LEFT JOIN product_category pc ON pc.id = ili.product_package_category
      LEFT JOIN warehouse w ON w.id = ili.warehouse_id
    `;

    // For edit-modal fetch (specific loss_id) or full export: return flat rows
    if (loss_id_filter || fetchAll) {
      const [rows] = await connection.query(
        `${itemSelectSQL} ${whereClause} ORDER BY il.id DESC, ili.id ASC`,
        params
      );
      const total = rows.length;
      return NextResponse.json({ status: 200, success: true, damage_products: rows, total });
    }

    // Paginated list: paginate by loss record (not by item)
    // Build WHERE for the loss-level filter (excluding ili.is_deleted to use the JOIN)
    const lossWhereConditions = ["il.is_deleted = 0"];
    const lossParams = [];
    if (product_package) {
      lossWhereConditions.push(`il.id IN (SELECT loss_id FROM inventory_loss_items ili2 LEFT JOIN product_category pc2 ON pc2.id = ili2.product_package_category WHERE pc2.product_name LIKE ? AND ili2.is_deleted = 0)`);
      lossParams.push(`%${product_package}%`);
    }
    if (start_date) { lossWhereConditions.push(`il.loss_date >= ?`); lossParams.push(start_date); }
    if (end_date) { lossWhereConditions.push(`il.loss_date <= ?`); lossParams.push(end_date); }
    const lossWhereClause = `WHERE ${lossWhereConditions.join(" AND ")}`;

    const [countRows] = await connection.query(
      `SELECT COUNT(*) AS total FROM inventory_loss il ${lossWhereClause}`,
      lossParams
    );
    const total = countRows[0]?.total || 0;

    const [lossIdRows] = await connection.query(
      `SELECT id AS loss_id FROM inventory_loss il ${lossWhereClause} ORDER BY id DESC LIMIT ? OFFSET ?`,
      [...lossParams, limit, offset]
    );

    if (lossIdRows.length === 0) {
      return NextResponse.json({ status: 200, success: true, damage_products: [], total });
    }

    const lossIds = lossIdRows.map((r) => r.loss_id);
    const inPlaceholders = lossIds.map(() => "?").join(",");
    const [rows] = await connection.query(
      `${itemSelectSQL} WHERE il.id IN (${inPlaceholders}) AND ili.is_deleted = 0 ORDER BY il.id DESC, ili.id ASC`,
      lossIds
    );

    return NextResponse.json({ status: 200, success: true, damage_products: rows, total });
  } catch (error) {
    console.error("GET inventory_loss error:", error);
    return NextResponse.json({ status: 500, success: false, message: error.message }, { status: 500 });
  } finally {
    if (connection) connection.release();
  }
}

// POST - Create inventory loss with items
export async function POST(req) {
  let connection = null;
  try {
    connection = await db.getConnection();
    await connection.beginTransaction();

    const clientValidation = isValidRequestFromClient(req);
    if (!clientValidation.valid) {
      return NextResponse.json({ status: 401, success: false, message: clientValidation.message }, { status: 401 });
    }
    await validateServerToken();

    const body = await req.json();
    const { damage_date, reason, created_by, items } = body;

    // Branch: add a single item to an existing loss record
    if (body.loss_id && !items) {
      const { loss_id, product_package_id, warehouse_id, quantity, unit_price, total_price } = body;
      await connection.execute(
        `INSERT INTO inventory_loss_items (loss_id, product_package_category, warehouse_id, quantity, unit_price, total_price, created_by) VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [loss_id, product_package_id, warehouse_id || null, quantity, unit_price || 0, total_price || 0, created_by]
      );
      const [[{ new_total }]] = await connection.query(
        `SELECT COALESCE(SUM(total_price), 0) AS new_total FROM inventory_loss_items WHERE loss_id = ? AND is_deleted = 0`,
        [loss_id]
      );
      await connection.execute(
        `UPDATE inventory_loss SET total_amount = ?, loss_date = ?, reason = ? WHERE id = ?`,
        [new_total, damage_date || new Date().toISOString().split("T")[0], reason || null, loss_id]
      );
      await deductLossStock(connection, loss_id, product_package_id, warehouse_id || null, Number(quantity), created_by);
      await connection.commit();
      return NextResponse.json({ status: 201, success: true, message: "Item added to existing loss" });
    }

    if (!items || !Array.isArray(items) || items.length === 0) {
      return NextResponse.json({ status: 400, success: false, message: "No items provided" }, { status: 400 });
    }

    const total_amount = items.reduce((sum, item) => sum + parseFloat(item.total_price || 0), 0);

    const [headerResult] = await connection.execute(
      `INSERT INTO inventory_loss (loss_date, total_amount, reason, created_by) VALUES (?, ?, ?, ?)`,
      [damage_date || new Date().toISOString().split("T")[0], total_amount, reason || null, created_by]
    );
    const loss_id = headerResult.insertId;

    const now = new Date();
    const loss_no = `IL-${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}${String(now.getDate()).padStart(2, "0")}-${String(loss_id).padStart(4, "0")}`;
    await connection.execute(`UPDATE inventory_loss SET loss_no = ? WHERE id = ?`, [loss_no, loss_id]);

    for (const item of items) {
      await connection.execute(
        `INSERT INTO inventory_loss_items (loss_id, product_package_category, warehouse_id, quantity, unit_price, total_price, created_by) VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [loss_id, item.product_package_id, item.warehouse_id || null, item.quantity, item.unit_price || 0, item.total_price || 0, created_by]
      );
      await deductLossStock(connection, loss_id, item.product_package_id, item.warehouse_id || null, Number(item.quantity), created_by);
    }

    await connection.commit();
    return NextResponse.json({ status: 201, success: true, message: "Inventory loss created", loss_id });
  } catch (error) {
    if (connection) await connection.rollback();
    console.error("POST inventory_loss error:", error);
    return NextResponse.json({ status: 500, success: false, message: error.message }, { status: 500 });
  } finally {
    if (connection) connection.release();
  }
}

// PUT - Update an inventory loss item
export async function PUT(req) {
  let connection = null;
  try {
    connection = await db.getConnection();
    await connection.beginTransaction();

    const clientValidation = isValidRequestFromClient(req);
    if (!clientValidation.valid) {
      return NextResponse.json({ status: 401, success: false, message: clientValidation.message }, { status: 401 });
    }
    await validateServerToken();

    const { id, loss_id, damage_date, product_package_id, warehouse_id, quantity, unit_price, reason, updated_by, updateHeaderOnly } = await req.json();

    if (updateHeaderOnly) {
      if (!loss_id) {
        return NextResponse.json({ status: 400, success: false, message: "loss_id required" }, { status: 400 });
      }
      await connection.execute(
        `UPDATE inventory_loss SET loss_date=?, reason=?, updated_by=? WHERE id=?`,
        [damage_date || new Date().toISOString().split("T")[0], reason || null, updated_by, loss_id]
      );
      await connection.commit();
      return NextResponse.json({ status: 200, success: true, message: "Header updated" });
    }

    if (!id || !loss_id) {
      return NextResponse.json({ status: 400, success: false, message: "id and loss_id required" }, { status: 400 });
    }

    // Fetch old item to reverse its stock entry
    const [[oldItem]] = await connection.execute(
      `SELECT product_package_category, warehouse_id, quantity FROM inventory_loss_items WHERE id = ?`,
      [id]
    );

    const total_price = parseFloat(quantity || 0) * parseFloat(unit_price || 0);

    await connection.execute(
      `UPDATE inventory_loss_items SET product_package_category=?, warehouse_id=?, quantity=?, unit_price=?, total_price=?, updated_by=? WHERE id=?`,
      [product_package_id, warehouse_id || null, quantity, unit_price || 0, total_price, updated_by, id]
    );

    const [sumRows] = await connection.execute(
      `SELECT COALESCE(SUM(total_price), 0) AS total FROM inventory_loss_items WHERE loss_id = ? AND is_deleted = 0`,
      [loss_id]
    );
    const new_total = sumRows[0]?.total || 0;

    await connection.execute(
      `UPDATE inventory_loss SET loss_date=?, total_amount=?, reason=?, updated_by=? WHERE id=?`,
      [damage_date || new Date().toISOString().split("T")[0], new_total, reason || null, updated_by, loss_id]
    );

    // Adjust stock: delta (1 row) for same product, or addBack+deduct for different product
    await adjustLossStock(connection, loss_id, oldItem, product_package_id, warehouse_id || null, Number(quantity), updated_by);

    await connection.commit();
    return NextResponse.json({ status: 200, success: true, message: "Inventory loss updated" });
  } catch (error) {
    if (connection) await connection.rollback();
    console.error("PUT inventory_loss error:", error);
    return NextResponse.json({ status: 500, success: false, message: error.message }, { status: 500 });
  } finally {
    if (connection) connection.release();
  }
}

// DELETE - Soft delete an inventory loss item
export async function DELETE(req) {
  let connection = null;
  try {
    connection = await db.getConnection();
    await connection.beginTransaction();

    const clientValidation = isValidRequestFromClient(req);
    if (!clientValidation.valid) {
      return NextResponse.json({ status: 401, success: false, message: clientValidation.message }, { status: 401 });
    }
    await validateServerToken();

    const { id, loss_id } = await req.json();

    // Delete entire loss (all items + header)
    if (!id && loss_id) {
      const [allItems] = await connection.execute(
        `SELECT product_package_category, warehouse_id, quantity FROM inventory_loss_items WHERE loss_id = ? AND is_deleted = 0`,
        [loss_id]
      );
      await connection.execute(`UPDATE inventory_loss_items SET is_deleted = 1 WHERE loss_id = ?`, [loss_id]);
      await connection.execute(`UPDATE inventory_loss SET is_deleted = 1, total_amount = 0 WHERE id = ?`, [loss_id]);
      for (const item of allItems) {
        await addBackLossStock(connection, loss_id, item.product_package_category, item.warehouse_id, Number(item.quantity), null);
      }
      await connection.commit();
      return NextResponse.json({ status: 200, success: true, message: "Inventory loss deleted" });
    }

    if (!id) {
      return NextResponse.json({ status: 400, success: false, message: "ID required" }, { status: 400 });
    }

    // Fetch item before soft-delete to reverse its stock entry
    const [[deletedItem]] = await connection.execute(
      `SELECT product_package_category, warehouse_id, quantity FROM inventory_loss_items WHERE id = ? AND is_deleted = 0`,
      [id]
    );

    await connection.execute(`UPDATE inventory_loss_items SET is_deleted = 1 WHERE id = ?`, [id]);

    if (loss_id) {
      const [sumRows] = await connection.execute(
        `SELECT COALESCE(SUM(total_price), 0) AS total FROM inventory_loss_items WHERE loss_id = ? AND is_deleted = 0`,
        [loss_id]
      );
      await connection.execute(`UPDATE inventory_loss SET total_amount = ? WHERE id = ?`, [sumRows[0]?.total || 0, loss_id]);

      const [cntRows] = await connection.execute(
        `SELECT COUNT(*) AS cnt FROM inventory_loss_items WHERE loss_id = ? AND is_deleted = 0`,
        [loss_id]
      );
      if ((cntRows[0]?.cnt || 0) === 0) {
        await connection.execute(`UPDATE inventory_loss SET is_deleted = 1 WHERE id = ?`, [loss_id]);
      }
    }

    if (deletedItem) {
      await addBackLossStock(connection, loss_id, deletedItem.product_package_category, deletedItem.warehouse_id, Number(deletedItem.quantity), null);
    }

    await connection.commit();
    return NextResponse.json({ status: 200, success: true, message: "Inventory loss item deleted" });
  } catch (error) {
    if (connection) await connection.rollback();
    console.error("DELETE inventory_loss error:", error);
    return NextResponse.json({ status: 500, success: false, message: error.message }, { status: 500 });
  } finally {
    if (connection) connection.release();
  }
}
