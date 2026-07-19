export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import db from "../../../../lib/db_connec";
import validateServerToken from "../../server_validation";
import isValidRequestFromClient from "../../client_validation";

// Helper function to get current stock levels from supply_stock_history
async function getCurrentStockFromHistory(connection, supply_product_id, warehouse_id, weight_per_bag) {
  const [stockHistory] = await connection.execute(`
    SELECT 
      warehouse_remaining_quantity,
      warehouse_remaining_bags_count,
      total_remaining_quantity,
      total_remaining_bags_count
    FROM supply_stock_history 
    WHERE supply_product_id = ? 
    AND warehouse_id = ? 
    AND supply_production_weight_per_bag = ?
    ORDER BY created_at DESC, id DESC
    LIMIT 1
  `, [supply_product_id, warehouse_id, weight_per_bag]);

  if (stockHistory.length > 0) {
    return {
      warehouse_quantity: Number(stockHistory[0].warehouse_remaining_quantity) || 0,
      warehouse_bags: Number(stockHistory[0].warehouse_remaining_bags_count) || 0,
      product_quantity: Number(stockHistory[0].total_remaining_quantity) || 0,
      product_bags: Number(stockHistory[0].total_remaining_bags_count) || 0
    };
  }

  // If no history found, return zeros (new product/warehouse combination)
  return {
    warehouse_quantity: 0,
    warehouse_bags: 0,
    product_quantity: 0,
    product_bags: 0
  };
}

// Helper function to get available stock for production (aggregated from history)
async function getAvailableStockFromHistory(connection, supply_product_id, warehouse_id, weight_per_bag) {
  // Get the latest stock levels for this specific combination
  const [latestStock] = await connection.execute(`
    SELECT 
      warehouse_remaining_quantity as available_quantity,
      warehouse_remaining_bags_count as available_bags,
      total_remaining_quantity as total_quantity
    FROM supply_stock_history 
    WHERE supply_product_id = ? 
    AND warehouse_id = ? 
    AND supply_production_weight_per_bag = ?
    ORDER BY created_at DESC, id DESC
    LIMIT 1
  `, [supply_product_id, warehouse_id, weight_per_bag]);

  if (latestStock.length > 0) {
    return {
      available_quantity: Number(latestStock[0].available_quantity) || 0,
      available_bags: Number(latestStock[0].available_bags) || 0,
      available_total_price: 0 // You might need to track this in history table if needed
    };
  }

  return {
    available_quantity: 0,
    available_bags: 0,
    available_total_price: 0
  };
}

export async function POST(req) {
  const connection = await db.getConnection();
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

    // Parse form data
    const formData = await req.formData();

    // Extract fields from form data
    let production_date = formData.get("production_date");
    if (production_date && production_date.length > 10) {
      production_date = production_date.slice(0, 10);
    }
    let factory_id = formData.get("factory_id");
    if (!factory_id) {
      return NextResponse.json({
        status: 400,
        success: false,
        message: "Factory is required.",
      });
    }
    factory_id = parseInt(factory_id, 10);
    const total_quantity = formData.get("total_quantity");
    const total_bags_count = formData.get("total_bags_count");
    const total_weight = formData.get("total_weight");
    const remarks = formData.get("remarks");
    const updated_by = formData.get("updated_by");
    const created_by = formData.get("created_by");

    // Parse production_all_products JSON
    const production_all_products_raw = formData.get("production_all_products");
    let production_all_products = [];

    if (production_all_products_raw) {
      try {
        production_all_products = JSON.parse(production_all_products_raw);
      } catch (parseError) {
        return NextResponse.json({
          status: 400,
          success: false,
          message: "Invalid production_all_products data format.",
          error: parseError.message,
        });
      }
    }

    // Validate that we have products to process
    if (!production_all_products || production_all_products.length === 0) {
      return NextResponse.json({
        status: 400,
        success: false,
        message: "No products provided for production.",
      });
    }

    // Get the current year
    const currentYear = new Date().getFullYear();

    // Fetch the last production_chalan for the current year
    const [lastChalan] = await connection.execute(
      "SELECT production_chalan FROM production WHERE production_chalan LIKE ? ORDER BY id DESC LIMIT 1",
      [`P${currentYear}%`]
    );

    let serial = 1;
    if (lastChalan.length > 0) {
      const lastSerial = parseInt(
        lastChalan[0].production_chalan.slice(-6),
        10
      );
      serial = lastSerial + 1;
    }

    // Generate the new production_chalan
    const production_chalan = `P${currentYear}${serial
      .toString()
      .padStart(6, "0")}`;

    // Start transaction
    await connection.beginTransaction();

    // Insert main production record
    const productionQuery = `
      INSERT INTO production (
        production_date,
        production_chalan,
        factory_id,
        total_quantity,
        total_bags_count,
        total_weight,
        remarks,
        updated_by,
        created_by,
        updated_at,
        created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
    `;

    const [productionResult] = await connection.execute(productionQuery, [
      production_date,
      production_chalan,
      factory_id,
      total_quantity,
      total_bags_count,
      total_weight,
      remarks,
      updated_by,
      created_by,
    ]);

    const productionId = productionResult.insertId;

    // Process each product
    for (const product of production_all_products) {
      const {
        supply_product_id,
        package_variant,
        quantity,
        bags_count,
        weight_per_bag,
        warehouse_id
      } = product;

      // Get available stock from history instead of supply_product_package_category
      const stockInfo = await getAvailableStockFromHistory(
        connection, 
        supply_product_id, 
        warehouse_id, 
        weight_per_bag
      );

      const availableQuantity = stockInfo.available_quantity;
      const availableBags = stockInfo.available_bags;

      if (availableQuantity < quantity) {
        throw new Error(`Insufficient stock for product ID ${supply_product_id}. Available: ${availableQuantity}kg, Required: ${quantity}kg`);
      }

      if (availableBags < bags_count) {
        throw new Error(`Insufficient bags for product ID ${supply_product_id}. Available: ${availableBags} bags, Required: ${bags_count} bags`);
      }

      // Insert into production_package_category
      const packageQuery = `
        INSERT INTO production_package_category (
          production_id,
          supply_product_id,
          package_variant,
          quantity,
          bags_count,
          weight_per_bag,
          warehouse_id,
          is_deleted,
          updated_by,
          created_by,
          updated_at,
          created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
      `;

      await connection.execute(packageQuery, [
        productionId,
        supply_product_id,
        package_variant,
        quantity,
        bags_count,
        weight_per_bag,
        warehouse_id,
        updated_by,
        created_by,
      ]);

      // Get current stock levels BEFORE deduction using history
      const currentStock = await getCurrentStockFromHistory(
        connection, 
        supply_product_id, 
        warehouse_id, 
        weight_per_bag
      );

      // Calculate new stock levels after consumption
      const warehouseQuantityAfter = Math.max(0, currentStock.warehouse_quantity - quantity);
      const warehouseBagsAfter = Math.max(0, currentStock.warehouse_bags - bags_count);
      const productQuantityAfter = Math.max(0, currentStock.product_quantity - quantity);
      const productBagsAfter = Math.max(0, currentStock.product_bags - bags_count);

      // Insert into supply_stock_history with complete tracking
      const stockHistoryQuery = `
        INSERT INTO supply_stock_history (
          type,
          module_id,
          supply_product_id,
          warehouse_id,
          initial_quantity,
          supply_production_quantity,
          supply_production_bags_count,
          supply_production_weight_per_bag,
          warehouse_remaining_quantity,
          warehouse_remaining_bags_count,
          warehouse_remaining_weight_per_bag,
          total_remaining_quantity,
          total_remaining_bags_count,
          total_remaining_weight_per_bag,
          updated_at,
          updated_by,
          created_at,
          created_by
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), ?, NOW(), ?)
      `;

      await connection.execute(stockHistoryQuery, [
        "production",
        productionId,
        supply_product_id,
        warehouse_id,
        currentStock.product_quantity,   // initial_quantity: what was there before
        quantity,                        // supply_production_quantity: quantity being consumed
        bags_count || 0,                 // supply_production_bags_count: bags being consumed
        weight_per_bag || 0,             // supply_production_weight_per_bag
        warehouseQuantityAfter,          // warehouse_remaining_quantity
        warehouseBagsAfter,              // warehouse_remaining_bags_count
        weight_per_bag || 0,             // warehouse_remaining_weight_per_bag
        productQuantityAfter,            // total_remaining_quantity
        productBagsAfter,                // total_remaining_bags_count
        weight_per_bag || 0,             // total_remaining_weight_per_bag
        updated_by,
        created_by,
      ]);
    }

    // Commit transaction
    await connection.commit();

    return NextResponse.json({
      status: 200,
      success: true,
      message: "Production record created successfully",
      productionId: productionId,
      productionChalan: production_chalan,
    });
  } catch (error) {
    console.error("Production creation error:", error);
    try {
      await connection.rollback();
    } catch (rollbackError) {
      console.error('Rollback error:', rollbackError);
    }
    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while creating the production record.",
      error: error.message,
    });
  } finally {
    connection.release();
  }
}

export async function PUT(req) {
  const connection = await db.getConnection();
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

    // Extract the `id` from the query parameters
    const { searchParams } = new URL(req.url);
    const id = parseInt(searchParams.get("id"), 10);

    if (!id) {
      return NextResponse.json({
        status: 400,
        success: false,
        message: "Production ID is required for update.",
      });
    }

    // Parse form data
    const formData = await req.formData();

    // Extract fields from form data
    let production_date = formData.get("production_date");
    if (production_date && production_date.length > 10) {
      production_date = production_date.slice(0, 10);
    }
    let factory_id = formData.get("factory_id");
    if (!factory_id) {
      return NextResponse.json({
        status: 400,
        success: false,
        message: "Factory is required.",
      });
    }
    factory_id = parseInt(factory_id, 10);
    const total_quantity = formData.get("total_quantity");
    const total_bags_count = formData.get("total_bags_count");
    const total_weight = formData.get("total_weight");
    const remarks = formData.get("remarks");
    const updated_by = formData.get("updated_by");

    // Parse production_all_products JSON
    const production_all_products_raw = formData.get("production_all_products");
    let production_all_products = [];

    if (production_all_products_raw) {
      try {
        production_all_products = JSON.parse(production_all_products_raw);
      } catch (parseError) {
        return NextResponse.json({
          status: 400,
          success: false,
          message: "Invalid production_all_products data format.",
          error: parseError.message,
        });
      }
    }

    // Start transaction
    await connection.beginTransaction();

    // Update main production record
    const productionQuery = `
      UPDATE production 
      SET 
        production_date = ?, 
        factory_id = ?, 
        total_quantity = ?,
        total_bags_count = ?,
        total_weight = ?,
        remarks = ?, 
        updated_by = ?, 
        updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `;

    const [result] = await connection.execute(productionQuery, [
      production_date,
      factory_id,
      total_quantity,
      total_bags_count,
      total_weight,
      remarks,
      updated_by,
      id,
    ]);

    if (result.affectedRows === 0) {
      await connection.rollback();
      return NextResponse.json({
        status: 404,
        success: false,
        message: "No production record found with the given ID.",
      });
    }

    // Get existing production packages before deletion for stock restoration
    const [existingPackages] = await connection.execute(`
      SELECT 
        ppc.supply_product_id,
        ppc.warehouse_id,
        ppc.quantity,
        ppc.bags_count,
        ppc.weight_per_bag
      FROM production_package_category ppc
      WHERE ppc.production_id = ? AND ppc.is_deleted = 0
    `, [id]);

    // Restore stock for existing packages by recording restoration entries
    for (const pkg of existingPackages) {
      const { supply_product_id, warehouse_id, quantity, bags_count, weight_per_bag } = pkg;

      // Get current stock levels from history
      const currentStock = await getCurrentStockFromHistory(
        connection, 
        supply_product_id, 
        warehouse_id, 
        weight_per_bag
      );

      // Calculate new stock levels after restoration (adding back)
      const warehouseQuantityAfter = currentStock.warehouse_quantity + Number(quantity);
      const warehouseBagsAfter = currentStock.warehouse_bags + Number(bags_count || 0);
      const productQuantityAfter = currentStock.product_quantity + Number(quantity);
      const productBagsAfter = currentStock.product_bags + Number(bags_count || 0);

      // Insert restoration history (negative production quantities indicate restoration)
      const stockHistoryQuery = `
        INSERT INTO supply_stock_history (
          type, module_id, supply_product_id, warehouse_id, initial_quantity,
          supply_production_quantity, supply_production_bags_count, supply_production_weight_per_bag,
          warehouse_remaining_quantity, warehouse_remaining_bags_count, warehouse_remaining_weight_per_bag,
          total_remaining_quantity, total_remaining_bags_count, total_remaining_weight_per_bag,
          updated_at, updated_by, created_at, created_by
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), ?, NOW(), ?)
      `;

      await connection.execute(stockHistoryQuery, [
        "production", id, supply_product_id, warehouse_id, currentStock.product_quantity,
        -Number(quantity), -Number(bags_count || 0), Number(weight_per_bag || 0), // Negative values indicate restoration
        warehouseQuantityAfter, warehouseBagsAfter, Number(weight_per_bag || 0),
        productQuantityAfter, productBagsAfter, Number(weight_per_bag || 0),
        updated_by, updated_by
      ]);
    }

    // Delete existing production package categories
    await connection.execute(
      "DELETE FROM production_package_category WHERE production_id = ?",
      [id]
    );

    // Insert updated production package categories and consume stock
    if (production_all_products && production_all_products.length > 0) {
      for (const product of production_all_products) {
        const {
          supply_product_id,
          package_variant,
          quantity,
          bags_count,
          weight_per_bag,
          warehouse_id
        } = product;

        // Insert into production_package_category
        const packageQuery = `
          INSERT INTO production_package_category (
            production_id,
            supply_product_id,
            package_variant,
            quantity,
            bags_count,
            weight_per_bag,
            warehouse_id,
            is_deleted,
            updated_by,
            created_by,
            updated_at,
            created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
        `;

        await connection.execute(packageQuery, [
          id,
          supply_product_id,
          package_variant,
          quantity,
          bags_count,
          weight_per_bag,
          warehouse_id,
          updated_by,
          updated_by,
        ]);

        // Get current stock levels from history
        const currentStock = await getCurrentStockFromHistory(
          connection, 
          supply_product_id, 
          warehouse_id, 
          weight_per_bag
        );

        // Calculate new stock levels after consumption
        const warehouseQuantityAfter = Math.max(0, currentStock.warehouse_quantity - quantity);
        const warehouseBagsAfter = Math.max(0, currentStock.warehouse_bags - bags_count);
        const productQuantityAfter = Math.max(0, currentStock.product_quantity - quantity);
        const productBagsAfter = Math.max(0, currentStock.product_bags - bags_count);

        // Insert consumption history
        const stockHistoryQuery = `
          INSERT INTO supply_stock_history (
            type, module_id, supply_product_id, warehouse_id, initial_quantity,
            supply_production_quantity, supply_production_bags_count, supply_production_weight_per_bag,
            warehouse_remaining_quantity, warehouse_remaining_bags_count, warehouse_remaining_weight_per_bag,
            total_remaining_quantity, total_remaining_bags_count, total_remaining_weight_per_bag,
            updated_at, updated_by, created_at, created_by
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), ?, NOW(), ?)
        `;

        await connection.execute(stockHistoryQuery, [
          "production", id, supply_product_id, warehouse_id, currentStock.product_quantity,
          quantity, bags_count || 0, weight_per_bag || 0, // Positive values indicate consumption
          warehouseQuantityAfter, warehouseBagsAfter, weight_per_bag || 0,
          productQuantityAfter, productBagsAfter, weight_per_bag || 0,
          updated_by, updated_by
        ]);
      }
    }

    // Commit transaction
    await connection.commit();

    return NextResponse.json({
      status: 200,
      success: true,
      message: "Production record updated successfully",
    });
  } catch (error) {
    console.error("Production update error:", error);
    try {
      await connection.rollback();
    } catch (rollbackError) {
      console.error('Rollback error:', rollbackError);
    }
    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while updating the production record.",
      error: error.message,
    });
  } finally {
    connection.release();
  }
}

// GET and DELETE methods remain the same as they don't involve stock calculations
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

    // Extract query parameters
    const { searchParams } = new URL(req.url);
    const id = parseInt(searchParams.get("id"), 10);
    const page = parseInt(searchParams.get("page"), 10) || 1;
    const is_production = searchParams.get("is_production"); // Do not parse yet
    const production_date = searchParams.get("production_date");
    const production_date_end = searchParams.get("production_date_end");
    const chalan = searchParams.get("chalan");
    const product_name = searchParams.get("product_name");
    const quantity = searchParams.get("quantity");

    // If ID is provided, return single record
    if (id && !isNaN(id)) {
      const [rows] = await db.query(`
        SELECT 
            p.id, 
            DATE_FORMAT(p.production_date, '%Y-%m-%d') AS production_date, 
            p.production_chalan, 
            p.factory_id, 
            f.name AS factory_name,
            p.total_quantity,
            p.total_bags_count,
            p.total_weight,
            p.remarks, 
            p.is_production, 
            p.is_deleted, 
            p.updated_by, 
            p.updated_at, 
            p.created_by, 
            p.created_at
        FROM 
            production AS p
        LEFT JOIN 
            factory AS f 
            ON f.id = p.factory_id
        WHERE 
            p.id = ? AND p.is_deleted = 0
      `, [id]);

      if (rows.length === 0) {
        return NextResponse.json({
          status: 404,
          success: false,
          message: "Production record not found",
        });
      }

      // Fetch production packages for this record
      const [packageCategories] = await db.query(`
        SELECT 
          ppc.id,
          ppc.supply_product_id,
          sp.supply_product_name,
          ppc.package_variant,
          ppc.quantity,
          ppc.bags_count,
          ppc.weight_per_bag,
          ppc.warehouse_id,
          w.warehouse_name AS warehouse_name
        FROM production_package_category ppc
        LEFT JOIN supply_product sp ON sp.id = ppc.supply_product_id
        LEFT JOIN warehouse w ON w.id = ppc.warehouse_id
        WHERE ppc.production_id = ? AND ppc.is_deleted = 0
        ORDER BY ppc.id
      `, [id]);

      rows[0].production_packages = packageCategories;

      return NextResponse.json({
        status: 200,
        success: true,
        productions: rows,
      });
    }

    const limit = 10;
    const offset = (page - 1) * limit;

    // Get the current year
    const currentYear = new Date().getFullYear();
    let currentMonth = new Date().getMonth() + 1;

    //if month is less than 10 then add 0 before month
    if (currentMonth < 10) {
      currentMonth = "0" + currentMonth;
    }

    // Fetch the last production_chalan for the current year
    const [lastChalan] = await db.execute(
      "SELECT production_chalan FROM production WHERE production_chalan LIKE ? ORDER BY id DESC LIMIT 1",
      [`P${currentYear}%`]
    );

    let serial = 1;
    if (lastChalan.length > 0) {
      const lastSerial = parseInt(
        lastChalan[0].production_chalan.slice(-6),
        10
      );
      serial = lastSerial + 1;
    }

    // Generate the new production_chalan (e.g., P2025000001)
    const production_chalan = `P${currentYear}${currentMonth}${serial
      .toString()
      .padStart(6, "0")}`;

    if (isNaN(limit) || isNaN(offset)) {
      throw new Error("Invalid pagination parameters");
    }

    let params = [];
    let query = `
      SELECT 
          p.id, 
          DATE_FORMAT(p.production_date, '%Y-%m-%d') AS production_date, 
          p.production_chalan, 
          p.factory_id, 
          f.name AS factory_name,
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
          u.name AS created_by_name,
          (SELECT COUNT(id) FROM production WHERE is_deleted = 0) AS total
      FROM 
          production AS p
      LEFT JOIN 
          factory AS f 
          ON f.id = p.factory_id
      LEFT JOIN
          users u ON u.id = p.created_by
      WHERE 
          p.is_deleted = 0`;

    // Only add `is_production` filter if it is provided
    if (is_production !== null) {
      params.push(parseInt(is_production, 10)); // Ensure it's a number
    }

    // Only add `production_date` filter if it is provided
    if (production_date) {
      console.log(production_date);
      if (production_date_end) {
        // Date range filter
        query += ` AND DATE(p.production_date) BETWEEN ? AND ?`;
        params.push(production_date, production_date_end);
      } else {
        // Single date filter
        query += ` AND DATE(p.production_date) = ?`;
        params.push(production_date);
      }
    }

    // Only add `chalan` filter if it is provided
    if (chalan) {
      query += ` AND p.production_chalan like ?`;
      params.push(`%${chalan}%`);
    }

    // Only add `production_name` filter if it is provided
    if (product_name) {
      query += ` AND p.id IN (
        SELECT DISTINCT ppc.production_id 
        FROM production_package_category ppc 
        LEFT JOIN supply_product sp ON sp.id = ppc.supply_product_id 
        WHERE sp.supply_product_name like ?
      )`;
      params.push(`%${product_name}%`);
    }

    // Only add `quantity` filter if it is provided
    if (quantity) {
      query += ` AND p.total_quantity = ?`;
      params.push(quantity);
    }

    query += ` ORDER BY p.id DESC LIMIT ? OFFSET ?`;
    params.push(limit, offset);

    // Execute query
    const [rows] = await db.query(query, params);

    // For each production record, fetch the associated package categories
    for (let i = 0; i < rows.length; i++) {
      const [packageCategories] = await db.query(`
        SELECT 
          ppc.id,
          ppc.supply_product_id,
          sp.supply_product_name,
          ppc.package_variant,
          ppc.quantity,
          ppc.bags_count,
          ppc.weight_per_bag,
          ppc.warehouse_id,
          w.warehouse_name AS warehouse_name
        FROM production_package_category ppc
        LEFT JOIN supply_product sp ON sp.id = ppc.supply_product_id
        LEFT JOIN warehouse w ON w.id = ppc.warehouse_id
        WHERE ppc.production_id = ? AND ppc.is_deleted = 0
        ORDER BY ppc.id
      `, [rows[i].id]);

      rows[i].production_packages = packageCategories;
    }

    // No need to map/format production_date, it's already a string
    return NextResponse.json({
      status: 200,
      success: true,
      productions: rows,
      chalan: production_chalan,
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

    // Check if the production record exists
    const [existingProduction] = await connection.execute(
      `SELECT id, production_chalan FROM production WHERE id = ? AND is_deleted = 0`,
      [productId]
    );

    if (existingProduction.length === 0) {
      await connection.rollback();
      return NextResponse.json({
        status: 404,
        success: false,
        message: "Production record not found or already deleted",
      });
    }

    // Get all production packages that were consumed
    const [productionPackages] = await connection.execute(`
      SELECT 
        ppc.supply_product_id,
        ppc.warehouse_id,
        ppc.quantity,
        ppc.bags_count,
        ppc.weight_per_bag,
        ppc.updated_by
      FROM production_package_category ppc
      WHERE ppc.production_id = ? AND ppc.is_deleted = 0
    `, [productId]);

    // Restore supply stock for each consumed product
    for (const pkg of productionPackages) {
      const { supply_product_id, warehouse_id, quantity, bags_count, weight_per_bag, updated_by } = pkg;

      // Get current stock levels from history
      const currentStock = await getCurrentStockFromHistory(
        connection, 
        supply_product_id, 
        warehouse_id, 
        weight_per_bag
      );

      // Calculate new stock levels after restoration
      const warehouseQuantityAfter = currentStock.warehouse_quantity + Number(quantity);
      const warehouseBagsAfter = currentStock.warehouse_bags + Number(bags_count || 0);
      const productQuantityAfter = currentStock.product_quantity + Number(quantity);
      const productBagsAfter = currentStock.product_bags + Number(bags_count || 0);

      // Insert restoration history
      const stockHistoryQuery = `
        INSERT INTO supply_stock_history (
          type, module_id, supply_product_id, warehouse_id, initial_quantity,
          supply_production_quantity, supply_production_bags_count, supply_production_weight_per_bag,
          warehouse_remaining_quantity, warehouse_remaining_bags_count, warehouse_remaining_weight_per_bag,
          total_remaining_quantity, total_remaining_bags_count, total_remaining_weight_per_bag,
          updated_at, updated_by, created_at, created_by
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), ?, NOW(), ?)
      `;

      await connection.execute(stockHistoryQuery, [
        "supply", // Type "supply" because we're adding stock back
        productId, supply_product_id, warehouse_id, currentStock.product_quantity,
        Number(quantity), Number(bags_count || 0), Number(weight_per_bag || 0), // Positive values for restoration
        warehouseQuantityAfter, warehouseBagsAfter, Number(weight_per_bag || 0),
        productQuantityAfter, productBagsAfter, Number(weight_per_bag || 0),
        updated_by, updated_by
      ]);
    }

    // Soft delete production package categories
    await connection.execute(
      `UPDATE production_package_category SET is_deleted = 1, updated_at = CURRENT_TIMESTAMP WHERE production_id = ?`,
      [productId]
    );

    // Soft delete the main production record
    const [result] = await connection.execute(
      `UPDATE production SET is_deleted = 1, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
      [productId]
    );

    // Also soft delete related product_stock entries if they exist
    await connection.execute(
      `UPDATE product_stock SET is_deleted = 1, updated_at = CURRENT_TIMESTAMP WHERE production_chalan = ?`,
      [productId]
    );

    await connection.commit();

    if (result.affectedRows === 0) {
      return NextResponse.json({
        status: 404,
        success: false,
        message: "Production record not found",
      });
    }

    return NextResponse.json({
      status: 200,
      success: true,
      message: "Production record deleted successfully and supply stock restored",
    });
  } catch (error) {
    if (connection) {
      await connection.rollback();
    }
    console.error("Delete production error:", error);
    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while deleting the production record.",
      error: error.message,
    });
  } finally {
    if (connection) {
      connection.release();
    }
  }
}