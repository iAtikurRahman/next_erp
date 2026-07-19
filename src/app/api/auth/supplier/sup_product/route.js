export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import db from "../../../../lib/db_connec";
import validateServerToken from "../../server_validation";
import isValidRequestFromClient from "../../client_validation";
import { sendModuleSms, fmtSmsAmount } from "../../../../helper/sms";

export async function POST(req) {
  let connection;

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

    // Parse JSON request body
    const formJson = await req.json();

    const {
      serial_no,
      party_no,
      chalan_no,
      chalan_date,
      truck_id,
      other_truck_number = null,
      supplier_id,
      total_quantity,
      total_amount,
      transportion_cost,
      additional_cost,
      discount,
      total_payable_amount,
      remaining_quantity,
      is_deleted = 0,
      updated_by,
      created_by,
      all_products,
      remarks = "",
    } = formJson;

    // Validate required fields
    if (
      (!truck_id && !other_truck_number) ||
      !supplier_id ||
      total_quantity === undefined || total_quantity === null ||
      total_amount === undefined || total_amount === null ||
      total_payable_amount === undefined || total_payable_amount === null ||
      !updated_by ||
      !created_by ||
      !Array.isArray(all_products) ||
      all_products.length === 0
    ) {
      return NextResponse.json({
        status: 400,
        success: false,
        message: "Invalid or missing required fields.",
      });
    }

    // Ensure products contain required fields
    const validProducts = all_products.every(
      (p) =>
        p.supply_product_id &&
        p.package_variant &&
        p.quantity &&
        p.unit_price &&
        p.total_price &&
        p.warehouse_id
    );

    if (!validProducts) {
      return NextResponse.json({
        status: 400,
        success: false,
        message: "Invalid product details in request.",
      });
    }

    // Get a connection
    connection = await db.getConnection();

    // Start MySQL transaction
    await connection.beginTransaction();

    // Get current year
    const currentYear = new Date().getFullYear();
    // Get count of records for the current year for serial_no
    const [yearlyCountResult] = await connection.execute(
      `SELECT COUNT(*) AS count FROM supply_stock WHERE YEAR(created_at) = ?`,
      [currentYear]
    );

    // Insert into supply_stock table
    const saleQuery = `
      INSERT INTO supply_stock (
        truck_id, other_truck_number, serial_no, party_no, chalan_no, chalan_date, supplier_id, supplier_balance,
        total_quantity, total_amount, additional_cost, 
        discount, total_payable_amount, is_deleted, updated_by, 
        created_by, transportion_cost, remaining_quantity, remarks
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;

    const [saleResult] = await connection.execute(saleQuery, [
      truck_id || null,
      other_truck_number || null,
      serial_no,
      party_no,
      chalan_no,
      chalan_date,
      supplier_id,
      0, // initial supplier balance is 0, will be updated below
      total_quantity,
      total_amount,
      additional_cost || 0,
      discount || 0,
      total_payable_amount || 0,
      is_deleted,
      updated_by,
      created_by,
      transportion_cost || 0,
      remaining_quantity || 0,
      remarks || "",
    ]);

    const stockId = saleResult.insertId;

    // Insert products into supply_product_package_category using a for loop
    const productQuery = `
      INSERT INTO supply_product_package_category (
        supply_stock_id, supply_product_id, package_variant, quantity, unit_price, 
        total_price, warehouse_id, bags_count, weight_per_bag, is_deleted, updated_by, created_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;
    //insert into product history
    const productHistoryQuery = `
      INSERT INTO supply_stock_history 
      (type, module_id, supply_product_id, warehouse_id, initial_quantity, supply_production_quantity, supply_production_bags_count, supply_production_weight_per_bag, warehouse_remaining_quantity, warehouse_remaining_bags_count, warehouse_remaining_weight_per_bag, total_remaining_quantity, total_remaining_bags_count, total_remaining_weight_per_bag, updated_at, updated_by, created_at, created_by) 
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), ?, NOW(), ?)`;
    // Get current stock by summing actual delta values from supply_stock_history
    // supply_production_quantity/bags_count = actual delta per transaction (positive=supply, negative=edit/deduction)
    // This is reliable even if stored snapshot columns (warehouse_remaining, total_remaining) are corrupted
    const getCurrentStockFromHistoryQuery = `
      SELECT
        COALESCE(SUM(CASE WHEN warehouse_id = ? THEN supply_production_quantity ELSE 0 END), 0) AS current_warehouse_quantity,
        COALESCE(SUM(supply_production_quantity), 0) AS current_total_quantity,
        COALESCE(SUM(CASE WHEN warehouse_id = ? THEN supply_production_bags_count ELSE 0 END), 0) AS current_warehouse_bags,
        COALESCE(SUM(supply_production_bags_count), 0) AS current_total_bags
      FROM supply_stock_history
      WHERE supply_product_id = ?`;
    for (const product of all_products) {
      const [historyStockResult] = await connection.execute(
        getCurrentStockFromHistoryQuery,
        [
          Number(product.warehouse_id),      // current_warehouse_quantity: warehouse_id
          Number(product.warehouse_id),      // current_warehouse_bags: warehouse_id
          Number(product.supply_product_id), // WHERE supply_product_id
        ]
      );

      const historyStock = historyStockResult[0] || {};

      const productQuantity = Number(product.quantity) || 0;
      const productBags = Number(product.bags_count) || 0;
      const productBagWeight =
        product.weight_per_bag !== undefined &&
        product.weight_per_bag !== null &&
        !isNaN(product.weight_per_bag)
          ? Number(product.weight_per_bag)
          : productBags > 0
          ? productQuantity / productBags
          : 0;

      // warehouse remaining = SUM of all past deltas for this product+warehouse + current supply quantity
      const wareRemainingQuantity = Number(historyStock.current_warehouse_quantity) + productQuantity;
      const wareRemainingBags = Number(historyStock.current_warehouse_bags) + productBags;

      // total remaining = SUM of all past deltas for this product (all warehouses) + current supply quantity
      const totalRemainingQuantity = Number(historyStock.current_total_quantity) + productQuantity;
      const totalRemainingBags = Number(historyStock.current_total_bags) + productBags;

      const wareRemainingBagsWeight = Math.floor(Number(productBagWeight) || 0);
      const totalRemainingBagsWeight = Math.floor(Number(productBagWeight) || 0);

      // Insert into product history
      await connection.execute(productHistoryQuery, [
        "supply",
        stockId,
        Number(product.supply_product_id),
        Number(product.warehouse_id),
        Number(historyStock.current_total_quantity), // initial_quantity: total before this transaction
        Number(productQuantity), // supply_production_quantity: quantity being added
        Number(product.bags_count || 0), // supply_production_bags_count: bags being added
        Number(productBagWeight || 0), // supply_production_weight_per_bag: weight per bag being added
        Number(wareRemainingQuantity), // warehouse_remaining_quantity: new warehouse total quantity
        Number(wareRemainingBags), // warehouse_remaining_bags_count: new warehouse total bags
        Number(wareRemainingBagsWeight), // warehouse_remaining_weight_per_bag: new warehouse total weight
        Number(totalRemainingQuantity), // total_remaining_quantity: new product total quantity
        Number(totalRemainingBags), // total_remaining_bags_count: new product total bags
        Number(totalRemainingBagsWeight), // total_remaining_weight_per_bag: new product total weight
        Number(updated_by),
        Number(created_by),
      ]);

      // Check if there's an existing entry for this product, warehouse, and weight combination
      const [existingEntry] = await connection.execute(
        `
        SELECT id, quantity, bags_count, total_price
        FROM supply_product_package_category 
        WHERE supply_stock_id = ?
        AND supply_product_id = ? 
        AND warehouse_id = ? 
        AND package_variant = ?
        AND weight_per_bag = ?
        AND is_deleted = 0
        ORDER BY created_at DESC
        LIMIT 1
      `,
        [
          stockId,
          product.supply_product_id,
          product.warehouse_id,
          product.package_variant,
          product.weight_per_bag || 0,
        ]
      );

      if (existingEntry.length > 0 && product.weight_per_bag) {
        // Consolidate with existing entry
        const existing = existingEntry[0];
        const newQuantity =
          Number(existing.quantity) + Number(product.quantity);
        const newBagsCount =
          Number(existing.bags_count || 0) + Number(product.bags_count || 0);
        const newTotalPrice =
          Number(existing.total_price) + Number(product.total_price);

        await connection.execute(
          `
          UPDATE supply_product_package_category 
          SET 
            quantity = ?,
            bags_count = ?,
            total_price = ?,
            updated_at = CURRENT_TIMESTAMP,
            updated_by = ?
          WHERE id = ?
        `,
          [newQuantity, newBagsCount, newTotalPrice, updated_by, existing.id]
        );
      } else {
        // Insert as new entry
        await connection.execute(productQuery, [
          stockId,
          product.supply_product_id,
          product.package_variant,
          Number(product.quantity),
          Number(product.unit_price),
          Number(product.total_price),
          product.warehouse_id,
          product.bags_count && !isNaN(product.bags_count)
            ? Number(product.bags_count)
            : null,
          product.weight_per_bag && !isNaN(product.weight_per_bag)
            ? Number(product.weight_per_bag)
            : null,
          is_deleted,
          updated_by,
          created_by,
        ]);
      }
    }

    // Update supplier remaining_balance: add total payable amount of this supply
    await connection.execute(
      `UPDATE supplier SET remaining_balance = remaining_balance + ? WHERE id = ?`,
      [Number(total_payable_amount) || 0, supplier_id]
    );

    // Commit transaction
    await connection.commit();

    // Send SMS to supplier after successful supply
    if (supplier_id) {
      try {
        const [supplierRows] = await db.execute(
          "SELECT supplier_organization_name, phone, remaining_balance FROM supplier WHERE id = ?",
          [supplier_id]
        );
        const supplier = supplierRows[0];
        if (supplier?.phone) {
          sendModuleSms(supplier.phone, "supply", {
            supplier_name: supplier.supplier_organization_name || supplier.owner_name || "",
            chalan_no: chalan_no || "",
            total_amount: fmtSmsAmount(total_payable_amount),
            due_amount: fmtSmsAmount(supplier.remaining_balance),
            date: chalan_date || new Date().toISOString().split("T")[0],
          });
        }
      } catch (smsErr) {
        console.error("[SMS] Error sending supplier supply SMS:", smsErr.message);
      }
    }

    return NextResponse.json({
      status: 200,
      success: true,
      message: "Sale record created successfully.",
      saleId: stockId,
    });
  } catch (error) {
    if (connection) {
      await connection.rollback(); // Rollback transaction on error
    }
    console.error("Sale record creation error:", error);

    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while creating the sale record.",
      error: error.message,
    });
  } finally {
    if (connection) {
      connection.release(); // Ensure DB connection is released
    }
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
    const id = parseInt(searchParams.get("id"), 10);
    const supplier_id = searchParams.get("supplier_id");
    const per_page = parseInt(searchParams.get("per_page"), 10);
    const start_date = searchParams.get("start_date") || searchParams.get("startDate");
    const end_date = searchParams.get("end_date") || searchParams.get("endDate");
    const limit = per_page > 0 ? per_page : 10;
    const offset = (page - 1) * limit;

    if (isNaN(limit) || isNaN(offset)) {
      throw new Error("Invalid pagination parameters");
    }

    await db.query("SET SESSION group_concat_max_len = 1000000");

    const whereConditions = [];
    const whereParams = [];

    if (id) {
      whereConditions.push(`ss.id = ?`);
      whereParams.push(id);
    } else if (supplier_id) {
      whereConditions.push(`ss.supplier_id = ?`);
      whereParams.push(supplier_id);
    }
    whereConditions.push(`ss.is_deleted = 0`);

    if (start_date && end_date) {
      whereConditions.push(`ss.created_at >= ? AND ss.created_at < DATE_ADD(?, INTERVAL 1 DAY)`);
      whereParams.push(start_date, end_date);
    } else if (start_date) {
      whereConditions.push(`ss.created_at >= ?`);
      whereParams.push(start_date);
    } else if (end_date) {
      whereConditions.push(`ss.created_at <= ?`);
      whereParams.push(end_date);
    }

    const whereClause = `WHERE ${whereConditions.join(" AND ")}`;

    // Get total count for this supplier (filtered)
    const countQuery = `SELECT COUNT(*) AS total FROM supply_stock ss ${whereClause}`;
    const [countRows] = await db.query(countQuery, whereParams);
    const total = countRows[0]?.total || 0;

    const query = `
      SELECT 
        ss.id, 
        ss.chalan_no,
        ss.chalan_date,
        ss.party_no,
        ss.serial_no,
        ss.truck_id, 
        ss.other_truck_number,
        ss.supplier_id, 
        ss.supplier_balance, 
        s.owner_name, 
        ss.total_quantity, 
        ss.total_amount, 
        ss.additional_cost, 
        ss.discount, 
        ss.total_payable_amount, 
        ss.is_deleted, 
        ss.updated_by, 
        ss.updated_at, 
        ss.created_by,
        u.name AS created_by_name,
        ss.serial_no, 
        ss.chalan_no,
        ss.party_no,
        ss.transportion_cost,
        ss.remarks,
        t.truck_number,
        ss.created_at,
        CONCAT('[', GROUP_CONCAT(DISTINCT
          JSON_OBJECT(
            'id', sppc.id,
            'product_name', (SELECT supply_product_name FROM supply_product WHERE id = sppc.supply_product_id),
            'product_package_id', sppc.supply_product_id,
            'quantity', sppc.quantity,
            'product_unit_price', sppc.unit_price,
            'package_variant', sppc.package_variant,
            'unit_price', sppc.unit_price,
            'total_price', sppc.total_price,
            'warehouse_id', sppc.warehouse_id,
            'warehouse_name', (SELECT warehouse_name FROM warehouse WHERE id = sppc.warehouse_id),
            'bags_count', sppc.bags_count,
            'weight_per_bag', sppc.weight_per_bag
          )
        ), ']') AS sale_products_all
      FROM 
        supply_stock ss
      LEFT JOIN supply_product_package_category sppc ON sppc.supply_stock_id = ss.id
      LEFT JOIN truck t ON t.id = ss.truck_id
      LEFT JOIN supplier s ON s.id = ss.supplier_id
      LEFT JOIN users u ON u.id = ss.created_by
      ${whereClause}
      GROUP BY ss.id
      ORDER BY ss.id DESC
      LIMIT ? OFFSET ?`;

    const [rows] = await db.query(query, [...whereParams, limit, offset]);

    //this id's previous pacakage
    let previousDate = null;
    if (id) {
      const currentSupplyDate = rows[0].chalan_date;
      const [rows1] = await db.query(
        `SELECT * FROM supply_stock WHERE chalan_date < ? AND supplier_id = ? AND id != ? ORDER BY chalan_date DESC LIMIT 1`,
        [currentSupplyDate, rows[0].supplier_id, id]
      );
      if (rows1.length > 0) {
        previousDate = rows1[0].chalan_date;
      }
    }

    // Get total count of all records for chalan_no
    const [totalCountResult] = await db.execute(
      `SELECT COUNT(*) AS count FROM supply_stock`
    );
    const totalCount = totalCountResult[0].count + 1;
    const chalan_no = `CH-${totalCount.toString().padStart(3, "0")}`;
    // Get current year
    const currentYear = new Date().getFullYear();
    // Get count of records for the current year for serial_no
    const [yearlyCountResult] = await db.execute(
      `SELECT COUNT(*) AS count FROM supply_stock WHERE YEAR(created_at) = ?`,
      [currentYear]
    );
    const yearlyCount = yearlyCountResult[0].count + 1;
    const serial_no = `${currentYear}-${yearlyCount
      .toString()
      .padStart(3, "0")}`;

    return NextResponse.json({
      status: 200,
      success: true,
      products: rows,
      total: total,
      chalan_no: chalan_no || 0,
      serial_no: serial_no || 0,
      previousDate: previousDate || null,
      message: "Products fetched successfully.",
    });
  } catch (error) {
    console.log("Error fetching products:", error);
    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while fetching products.",
      error: error.message,
    });
  }
}

export async function PUT(req) {
  let connection;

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

    // Parse JSON request body
    const formJson = await req.json();

    const {
      stock_id,
      chalan_date,
      truck_id,
      other_truck_number = null,
      supplier_id,
      total_quantity,
      total_amount,
      additional_cost = 0,
      transportion_cost = 0,
      discount = 0,
      total_payable_amount,
      is_deleted = 0,
      updated_by,
      all_products,
      remarks = "",
    } = formJson;

    // Validate required fields
    if (
      !stock_id ||
      (!truck_id && !other_truck_number) ||
      total_quantity === undefined || total_quantity === null ||
      total_amount === undefined || total_amount === null ||
      total_payable_amount === undefined || total_payable_amount === null ||
      !updated_by ||
      !Array.isArray(all_products) ||
      all_products.length === 0
    ) {
      return NextResponse.json({
        status: 400,
        success: false,
        message: "Invalid or missing required fields.",
      });
    }

    // Ensure products contain required fields
    const validProducts = all_products.every(
      (p) =>
        p.supply_product_id &&
        p.package_variant &&
        p.quantity &&
        p.unit_price &&
        p.total_price &&
        p.warehouse_id
    );

    if (!validProducts) {
      return NextResponse.json({
        status: 400,
        success: false,
        message: "Invalid product details in request.",
      });
    }

    // Get a connection
    connection = await db.getConnection();

    // Start MySQL transaction
    await connection.beginTransaction();

    // Fetch existing supply_stock record to get old total_payable_amount and supplier_id
    const [oldSupplyRecord] = await connection.execute(
      `SELECT supplier_id, total_payable_amount FROM supply_stock WHERE id = ?`,
      [stock_id]
    );
    const oldSupplierId = oldSupplyRecord[0]?.supplier_id;
    const oldPayableAmount = Number(oldSupplyRecord[0]?.total_payable_amount || 0);

    // Update supply_stock table
    let updateSaleQuery = `
  UPDATE supply_stock
  SET truck_id = ?, other_truck_number = ?, chalan_date = ?, total_quantity = ?, total_amount = ?, 
      transportion_cost = ?, additional_cost = ?,  discount = ?, total_payable_amount = ?, 
      is_deleted = ?, updated_by = ?, remarks = ?
`;

    if (supplier_id != "" && supplier_id != null) {
      updateSaleQuery += `, supplier_id = ?`;
    }

    updateSaleQuery += ` WHERE id = ?`;

    const updateParams = [
      truck_id || null,
      other_truck_number || null,
      chalan_date,
      total_quantity,
      total_amount,
      transportion_cost,
      additional_cost,
      discount,
      total_payable_amount,
      is_deleted,
      updated_by,
      remarks || "",
    ];

    if (supplier_id != "" && supplier_id != null) {
      updateParams.push(supplier_id);
    }

    updateParams.push(stock_id);

    await connection.execute(updateSaleQuery, updateParams);

    // --- Create history records for changes (before deleting existing products) ---
    // Get existing products for this stock
    const [existingProducts] = await connection.execute(
      `SELECT supply_product_id, quantity, bags_count, weight_per_bag, warehouse_id
       FROM supply_product_package_category
       WHERE supply_stock_id = ? AND is_deleted = 0`,
      [stock_id]
    );

    // Aggregate existing products by key: product|warehouse (ignore weight/package variant for history deltas)
    const existingMap = new Map();
    for (const p of existingProducts) {
      const key = `${p.supply_product_id}|${p.warehouse_id}`;
      const prev = existingMap.get(key) || {
        quantity: 0,
        bags: 0,
        weight_per_bag: p.weight_per_bag || 0,
      };
      prev.quantity += Number(p.quantity || 0);
      prev.bags += Number(p.bags_count || 0);
      // keep weight_per_bag from last seen (it's per-entry)
      prev.weight_per_bag = p.weight_per_bag || prev.weight_per_bag;
      existingMap.set(key, prev);
    }

    // Aggregate new products from request
    const newMap = new Map();
    for (const p of all_products) {
      const key = `${p.supply_product_id}|${p.warehouse_id}`;
      const prev = newMap.get(key) || {
        quantity: 0,
        bags: 0,
        weight_per_bag: p.weight_per_bag || 0,
      };
      prev.quantity += Number(p.quantity || 0);
      prev.bags += Number(p.bags_count || 0);
      prev.weight_per_bag = p.weight_per_bag || prev.weight_per_bag;
      newMap.set(key, prev);
    }

    // Prepare history insert query (match columns used in POST productHistoryQuery)
    const stockHistoryQuery = `
      INSERT INTO supply_stock_history 
      (type, module_id, supply_product_id, warehouse_id, initial_quantity, supply_production_quantity, supply_production_bags_count, supply_production_weight_per_bag, warehouse_remaining_quantity, warehouse_remaining_bags_count, warehouse_remaining_weight_per_bag, total_remaining_quantity, total_remaining_bags_count, total_remaining_weight_per_bag, updated_at, updated_by, created_at, created_by) 
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), ?, NOW(), ?)`;

    // Build set of all keys
    const allKeys = new Set([...existingMap.keys(), ...newMap.keys()]);

    for (const key of allKeys) {
      const [supply_product_id, warehouse_id] = key.split("|");
      const existing = existingMap.get(key) || {
        quantity: 0,
        bags: 0,
        weight_per_bag: 0,
      };
      const incoming = newMap.get(key) || {
        quantity: 0,
        bags: 0,
        weight_per_bag: 0,
      };

      const oldQty = Number(existing.quantity || 0);
      const oldBags = Number(existing.bags || 0);
      const newQty = Number(incoming.quantity || 0);
      const newBags = Number(incoming.bags || 0);
      const newWeightPerBag = Number(
        incoming.weight_per_bag || existing.weight_per_bag || 0
      );

      const deltaQty = newQty - oldQty;
      const deltaBags = newBags - oldBags;

      // Get current stock by summing actual delta values from supply_stock_history
      // Same SUM-based approach as POST — avoids relying on corrupted snapshot columns
      const [currentStockResult] = await connection.execute(
        `SELECT
          COALESCE(SUM(CASE WHEN warehouse_id = ? THEN supply_production_quantity ELSE 0 END), 0) AS warehouse_quantity,
          COALESCE(SUM(supply_production_quantity), 0) AS product_quantity,
          COALESCE(SUM(CASE WHEN warehouse_id = ? THEN supply_production_bags_count ELSE 0 END), 0) AS warehouse_bags_count,
          COALESCE(SUM(supply_production_bags_count), 0) AS product_bags_count
        FROM supply_stock_history
        WHERE supply_product_id = ?`,
        [
          warehouse_id,
          warehouse_id,
          supply_product_id,
        ]
      );

      const currentStock = currentStockResult[0] || {};
      const warehouseQuantityBefore = Number(currentStock.warehouse_quantity) || 0;
      const productQuantityBefore   = Number(currentStock.product_quantity)   || 0;
      const warehouseBagsBefore     = Number(currentStock.warehouse_bags_count) || 0;
      const productBagsBefore       = Number(currentStock.product_bags_count)   || 0;

      const warehouseQuantityAfter = warehouseQuantityBefore + deltaQty;
      const productQuantityAfter   = productQuantityBefore   + deltaQty;
      const warehouseBagsAfter     = warehouseBagsBefore     + deltaBags;
      const productBagsAfter       = productBagsBefore       + deltaBags;
      const warehouseWeightAfter   = Math.floor(newWeightPerBag);
      const productWeightAfter     = Math.floor(newWeightPerBag);

      // Only insert a history row when there is a change (delta != 0 or bags changed)
      if (deltaQty !== 0 || deltaBags !== 0) {
        await connection.execute(stockHistoryQuery, [
          "supply",
          stock_id,
          Number(supply_product_id),
          Number(warehouse_id),
          productQuantityBefore,
          deltaQty, // can be negative
          deltaBags, // can be negative
          newWeightPerBag,
          warehouseQuantityAfter,
          warehouseBagsAfter,
          warehouseWeightAfter,
          productQuantityAfter,
          productBagsAfter,
          productWeightAfter,
          updated_by,
          updated_by,
        ]);
      }
    }

    // Delete existing products related to this stock_id before inserting updated ones
    const deleteProductQuery = `DELETE FROM supply_product_package_category WHERE supply_stock_id = ?`;
    await connection.execute(deleteProductQuery, [stock_id]);

    // Insert updated products into supply_product_package_category
    const productQuery = `
      INSERT INTO supply_product_package_category (
        supply_stock_id, supply_product_id, package_variant, quantity, unit_price, 
        total_price, warehouse_id, bags_count, weight_per_bag, is_deleted, updated_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;

    for (const product of all_products) {
      // Validate and convert numeric values
      const bagsCount =
        product.bags_count && !isNaN(product.bags_count)
          ? Number(product.bags_count)
          : null;
      const weightPerBag =
        product.weight_per_bag && !isNaN(product.weight_per_bag)
          ? Number(product.weight_per_bag)
          : null;

      await connection.execute(productQuery, [
        stock_id,
        product.supply_product_id,
        product.package_variant,
        Number(product.quantity),
        Number(product.unit_price),
        Number(product.total_price),
        product.warehouse_id,
        bagsCount,
        weightPerBag,
        is_deleted,
        updated_by,
      ]);
    }

    // Update supplier remaining_balance: reverse old amount, apply new amount
    const newSupplierId = (supplier_id != "" && supplier_id != null) ? supplier_id : oldSupplierId;
    const newPayableAmount = Number(total_payable_amount) || 0;

    if (String(oldSupplierId) !== String(newSupplierId)) {
      // Supplier changed: reverse from old supplier, add to new supplier
      await connection.execute(
        `UPDATE supplier SET remaining_balance = remaining_balance - ? WHERE id = ?`,
        [oldPayableAmount, oldSupplierId]
      );
      await connection.execute(
        `UPDATE supplier SET remaining_balance = remaining_balance + ? WHERE id = ?`,
        [newPayableAmount, newSupplierId]
      );
    } else {
      // Same supplier: apply the difference
      const balanceDiff = newPayableAmount - oldPayableAmount;
      if (balanceDiff !== 0) {
        await connection.execute(
          `UPDATE supplier SET remaining_balance = remaining_balance + ? WHERE id = ?`,
          [balanceDiff, newSupplierId]
        );
      }
    }

    // Commit transaction
    await connection.commit();

    return NextResponse.json({
      status: 200,
      success: true,
      message: "Sale record updated successfully.",
      saleId: stock_id,
    });
  } catch (error) {
    if (connection) {
      await connection.rollback(); // Rollback transaction on error
    }
    console.error("Sale record update error:", error);

    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while updating the sale record.",
      error: error.message,
    });
  } finally {
    if (connection) {
      connection.release(); // Ensure DB connection is released
    }
  }
}

export async function DELETE(req) {
  let connection;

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

    if (!productId || isNaN(productId)) {
      return NextResponse.json({
        status: 400,
        success: false,
        message: "Invalid product ID",
      });
    }

    // Get a connection and start transaction
    connection = await db.getConnection();
    await connection.beginTransaction();

    // Check if the supply stock record exists
    const [existingRecord] = await connection.execute(
      `SELECT id, supplier_id, total_payable_amount FROM supply_stock WHERE id = ? AND is_deleted = 0`,
      [productId]
    );

    if (existingRecord.length === 0) {
      await connection.rollback();
      return NextResponse.json({
        status: 404,
        success: false,
        message: "Supply product record not found",
      });
    }

    // Get all products in this supply stock before deletion to create history records
    const [productsToDelete] = await connection.execute(
      `SELECT 
        sppc.supply_product_id, 
        sppc.quantity, 
        sppc.bags_count, 
        sppc.weight_per_bag, 
        sppc.warehouse_id,
        sp.supply_product_name
      FROM supply_product_package_category sppc
      LEFT JOIN supply_product sp ON sp.id = sppc.supply_product_id
      WHERE sppc.supply_stock_id = ?`,
      [productId]
    );

    // Define the stock history query
    const stockHistoryQuery = `
      INSERT INTO supply_stock_history (
        type, module_id, supply_product_id, warehouse_id, initial_quantity,
        supply_production_quantity, supply_production_bags_count, supply_production_weight_per_bag,
        warehouse_remaining_quantity, warehouse_remaining_bags_count, warehouse_remaining_weight_per_bag,
        total_remaining_quantity, total_remaining_bags_count, total_remaining_weight_per_bag,
        created_by, updated_by, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())`;

    // Create history records for each product being deleted
    for (const product of productsToDelete) {
      // Get last snapshot from supply_stock_history for this product/warehouse
      const [lastSnapshotResult] = await connection.execute(
        `SELECT
          COALESCE((SELECT ssh.warehouse_remaining_quantity FROM supply_stock_history ssh
            WHERE ssh.supply_product_id = ? AND ssh.warehouse_id = ?
            ORDER BY ssh.created_at DESC, ssh.id DESC LIMIT 1), 0) AS last_warehouse_remaining_quantity,
          COALESCE((SELECT ssh.warehouse_remaining_bags_count FROM supply_stock_history ssh
            WHERE ssh.supply_product_id = ? AND ssh.warehouse_id = ?
            ORDER BY ssh.created_at DESC, ssh.id DESC LIMIT 1), 0) AS last_warehouse_remaining_bags,
          COALESCE((SELECT ssh.total_remaining_quantity FROM supply_stock_history ssh
            WHERE ssh.supply_product_id = ?
            ORDER BY ssh.created_at DESC, ssh.id DESC LIMIT 1), 0) AS last_total_remaining_quantity,
          COALESCE((SELECT ssh.total_remaining_bags_count FROM supply_stock_history ssh
            WHERE ssh.supply_product_id = ?
            ORDER BY ssh.created_at DESC, ssh.id DESC LIMIT 1), 0) AS last_total_remaining_bags,
          COALESCE((SELECT ssh.warehouse_remaining_weight_per_bag FROM supply_stock_history ssh
            WHERE ssh.supply_product_id = ? AND ssh.warehouse_id = ?
            ORDER BY ssh.created_at DESC, ssh.id DESC LIMIT 1), 0) AS last_warehouse_weight_per_bag,
          COALESCE((SELECT ssh.total_remaining_weight_per_bag FROM supply_stock_history ssh
            WHERE ssh.supply_product_id = ?
            ORDER BY ssh.created_at DESC, ssh.id DESC LIMIT 1), 0) AS last_total_weight_per_bag`,
        [
          product.supply_product_id, product.warehouse_id,
          product.supply_product_id, product.warehouse_id,
          product.supply_product_id,
          product.supply_product_id,
          product.supply_product_id, product.warehouse_id,
          product.supply_product_id,
        ]
      );

      const lastSnapshot = lastSnapshotResult[0];
      const productQuantity = Number(product.quantity) || 0;
      const productBags = Number(product.bags_count || 0);

      // Calculate remaining quantities after deletion (last snapshot - deleted amount)
      const warehouseQuantityAfter =
        Number(lastSnapshot.last_warehouse_remaining_quantity) - productQuantity;
      const productQuantityAfter =
        Number(lastSnapshot.last_total_remaining_quantity) - productQuantity;
      const warehouseBagsAfter =
        Number(lastSnapshot.last_warehouse_remaining_bags) - productBags;
      const productBagsAfter =
        Number(lastSnapshot.last_total_remaining_bags) - productBags;
      const warehouseWeightAfter =
        Number(lastSnapshot.last_warehouse_weight_per_bag);
      const productWeightAfter =
        Number(lastSnapshot.last_total_weight_per_bag);

      // Insert history record showing stock removal (negative quantities for supply deletion)
      await connection.execute(stockHistoryQuery, [
        "supply", // Type: supply (this is a supply operation reversal)
        productId, // module_id: reference to the deleted supply stock
        product.supply_product_id, // supply_product_id
        product.warehouse_id, // warehouse_id
        Number(lastSnapshot.last_total_remaining_quantity), // initial_quantity: stock before deletion
        -productQuantity, // supply_production_quantity: NEGATIVE (removing stock)
        -productBags, // supply_production_bags_count: NEGATIVE (removing bags)
        Number(product.weight_per_bag || 0), // supply_production_weight_per_bag: weight per bag
        warehouseQuantityAfter, // warehouse_remaining_quantity: reduced stock
        warehouseBagsAfter, // warehouse_remaining_bags_count: reduced bags
        warehouseWeightAfter, // warehouse_remaining_weight_per_bag: reduced weight
        productQuantityAfter, // total_remaining_quantity: reduced total stock
        productBagsAfter, // total_remaining_bags_count: reduced total bags
        productWeightAfter, // total_remaining_weight_per_bag: reduced total weight
        1, // created_by (system deletion)
        1, // updated_by (system deletion)
      ]);
    }

    // Delete related products from supply_product_package_category
    await connection.execute(
      `DELETE FROM supply_product_package_category WHERE supply_stock_id = ?`,
      [productId]
    );

    // Delete the main supply_stock record
    const [result] = await connection.execute(
      `DELETE FROM supply_stock WHERE id = ?`,
      [productId]
    );

    // Subtract deleted supply amount from supplier remaining_balance
    const deletedSupplierId = existingRecord[0]?.supplier_id;
    const deletedPayableAmount = Number(existingRecord[0]?.total_payable_amount || 0);
    await connection.execute(
      `UPDATE supplier SET remaining_balance = remaining_balance - ? WHERE id = ?`,
      [deletedPayableAmount, deletedSupplierId]
    );

    await connection.commit();

    if (result.affectedRows === 0) {
      return NextResponse.json({
        status: 404,
        success: false,
        message: "Supply product record not found",
      });
    }

    return NextResponse.json({
      status: 200,
      success: true,
      message: "Supply product deleted successfully",
    });
  } catch (error) {
    if (connection) {
      await connection.rollback();
    }
    console.error("Delete supply product error:", error);
    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while deleting the product.",
      error: error.message,
    });
  } finally {
    if (connection) {
      connection.release();
    }
  }
}
