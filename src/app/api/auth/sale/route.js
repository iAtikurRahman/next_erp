export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import db from "../../../lib/db_connec";
import validateServerToken from "../server_validation";
import isValidRequestFromClient from "../client_validation";
import { insertIntoApproval, insertIntoApprovalDel } from "./helper";
import {
  formatMySQLDate,
  formatMySQLDate2iso,
} from "../../../helper/date_formate";
import { sendModuleSms, fmtSmsAmount } from "../../../helper/sms";

function subtractFromData(data, amountToSubtract) {
  // Clone the data to avoid modifying the original
  const result = { ...data };

  // Convert to array for more predictable processing
  const entries = Object.entries(result);
  let remainingToSubtract = amountToSubtract;

  // Process each entry in order
  for (const [key, value] of entries) {
    // Early exit if nothing left to subtract
    if (remainingToSubtract <= 0) break;

    const numericValue = Number(value);

    // Skip invalid entries
    if (isNaN(numericValue) || numericValue <= 0) continue;

    if (numericValue <= remainingToSubtract) {
      remainingToSubtract -= numericValue;
      result[key] = 0;
    } else {
      result[key] = numericValue - remainingToSubtract;
      remainingToSubtract = 0;
    }
  }

  return result;
}

/**
 * Handles POST requests for creating sale records with inventory management
 */
export async function POST(req) {
  let connection = null;

  try {
    connection = await db.getConnection();

    // Validate client request token
    const clientValidation = isValidRequestFromClient(req);
    if (!clientValidation.valid) {
      return NextResponse.json(
        {
          status: 401,
          success: false,
          message: clientValidation.message,
        },
        { status: 401 }
      );
    }

    // Validate server token
    await validateServerToken();

    // Parse and validate form data
    let formData;
    try {
      formData = await req.json();
    } catch (error) {
      console.error("Error parsing JSON:", error);
      return NextResponse.json(
        {
          status: 400,
          success: false,
          message: "Invalid JSON in request body",
        },
        { status: 400 }
      );
    }

    // Validate required fields
    const { sale_type, customer_id, sale_from, created_by, sale_all_products } =
      formData;

    if (!sale_type || !customer_id || !sale_from || !created_by) {
      return NextResponse.json(
        {
          status: 400,
          success: false,
          message:
            "Missing required fields (sale_type, customer_id, sale_from, or created_by)",
        },
        { status: 400 }
      );
    }

    // Validate products array
    if (!Array.isArray(sale_all_products) || sale_all_products.length === 0) {
      return NextResponse.json(
        {
          status: 400,
          success: false,
          message: "No products found in the sale request.",
        },
        { status: 400 }
      );
    }

    // Helper function to safely prepare values for SQL
    const prepareValue = (value) => {
      if (value === undefined || value === null || value === "") return null;
      return String(value).trim(); // Convert to string and trim
    };

    // Extract remaining fields with defaults
    const {
      chalan,
      party_no,
      serial_no,
      sale_date,
      truck_id = null,
      other_truck_number = null,
      sales_by = null,
      total_quantity = 0,
      total_sale_amount = 0,
      overall_discount = 0,
      other_cost = 0,
      transport_cost = 0,
      updated_by = null,
      remarks = "",
    } = formData;

    // Start MySQL transaction
    await connection.beginTransaction();

    try {
      // Fetch latest sale record with explicit error handling
      const [rows] = await connection.execute(`
        SELECT id, created_at, UNIX_TIMESTAMP(created_at) AS created_at_number
        FROM sale ORDER BY created_at DESC LIMIT 1
      `);

      const ReceivedSqlHistory = rows[0] || {
        id: 0,
        created_at_number: Math.floor(Date.now() / 1000),
      };
      const nextId = ReceivedSqlHistory.id + 1;

      // Generate required values with more consistency
      const timestamp =
        ReceivedSqlHistory.created_at_number || Math.floor(Date.now() / 1000);
      const invoice_number = `INV-${timestamp}-${nextId}`;
      //const chalan = `CL-${String(nextId).padStart(6, '0')}`;
      //const serial_no = String(nextId);
      const transaction_id = `1000${String(nextId).padStart(4, "0")}`;
      const yearly_serial_no = `1000${String(nextId).padStart(4, "0")}`;

      // Fetch the last party_no for the given customer_id with validation
      const [partyNoInfo] = await connection.execute(
        `SELECT party_no 
        FROM sale 
        WHERE customer_id = ?
        AND YEAR(created_at) = YEAR(CURDATE()) 
        ORDER BY party_no DESC 
        LIMIT 1`,
        [customer_id]
      );

      const lastPartyNo =
        partyNoInfo.length > 0 ? parseInt(partyNoInfo[0].party_no) || 0 : 0;
      if (lastPartyNo) {
      }
      //const party_no = lastPartyNo + 1;

      // Pre-validate all products before starting transaction operations
      for (const product of sale_all_products) {
        if (
          !product.product_package_id ||
          !product.quantity ||
          !product.product_unit_price
        ) {
          await connection.rollback();
          return NextResponse.json(
            {
              status: 400,
              success: false,
              message: `Invalid product data: Missing required fields in product ${JSON.stringify(
                product
              )}`,
            },
            { status: 400 }
          );
        }

        // Ensure numeric values are properly formatted
        if (
          isNaN(Number(product.quantity)) ||
          isNaN(Number(product.product_unit_price))
        ) {
          await connection.rollback();
          return NextResponse.json(
            {
              status: 400,
              success: false,
              message: `Invalid product data: quantity and price must be numeric values`,
            },
            { status: 400 }
          );
        }
      }

      //update costomer remaining_balance
      const [customerResult] = await connection.execute(
        `SELECT IFNULL(
            (
              (SELECT 
              IFNULL(SUM(ss.total_sale_amount),0) + 
              IFNULL(SUM(ss.other_cost),0) - 
              IFNULL(SUM(ss.transportion_cost),0) - 
              IFNULL(SUM(ss.overall_discount),0)
           FROM sale ss 
           WHERE ss.customer_id = ?)
              +
              (SELECT IFNULL(SUM(c.remaining_balance),0) 
           FROM customer AS c 
           WHERE c.id = ?)
              -
              (SELECT IFNULL(SUM(p.payment_amount),0) 
           FROM payment AS p
           WHERE p.type = 'customer' 
             AND p.transaction_type = 'receive' 
             AND p.customer_supplier_id = ?)
            ),0
          ) AS remaining_balance,
          (SELECT IFNULL(credit_limit,0) FROM customer WHERE id = ?) AS credit_limit`,
        [customer_id, customer_id, customer_id, customer_id]
      );
      const customerBalance = customerResult[0]?.remaining_balance || 0;
      const customerCreditLimit = customerResult[0]?.credit_limit || 0;
      const newBalance =
        Number(customerBalance) -
        (Number(overall_discount) + Number(transport_cost)) +
        (Number(total_sale_amount) + Number(other_cost));
      const creditLimit = Number(customerCreditLimit);

      if (newBalance > creditLimit) {
        await connection.rollback();
        return NextResponse.json(
          {
            status: 400,
            success: false,
            message: `Credit Limit is over for the customer.`,
          },
          { status: 400 }
        );
      }

      // Insert sale record with proper parameter binding
      const saleQuery = `
      INSERT INTO sale (
        invoice_number, chalan, yearly_serial_no, party_no, transaction_id, 
        serial_no, truck_id, other_truck_number, sale_type, customer_id, customer_balance, sales_by, 
        total_quantity, total_sale_amount, overall_discount, other_cost, transportion_cost, 
        sale_date, sale_from, remarks, created_by, created_at
      ) VALUES (?, ?, ?, ?,?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())
    `;

      const [saleResult] = await connection.execute(saleQuery, [
        invoice_number,
        chalan,
        yearly_serial_no,
        party_no,
        transaction_id,
        serial_no,
        prepareValue(truck_id),
        other_truck_number || null,
        prepareValue(sale_type),
        prepareValue(customer_id),
        0,
        prepareValue(sales_by),
        Number(total_quantity) || 0,
        Number(total_sale_amount) || 0,
        Number(overall_discount) || 0,
        Number(other_cost) || 0,
        Number(transport_cost) || 0,
        formatMySQLDate(sale_date) || formatMySQLDate(new Date()), // Use helper to format date
        prepareValue(sale_from),
        remarks || null,
        prepareValue(created_by),
      ]);

      let productTotalPriceAll = 0;

      const saleId = saleResult.insertId;
      if (!saleId) {
        throw new Error("Failed to create sale record - no ID returned");
      }

      // Prepare queries for stock management
      const prodWareQ = `
        SELECT
          (SELECT 
            psh.product_json
          FROM product_stock_history AS psh
          WHERE psh.product_package_category_id = ?
          ORDER BY psh.id DESC LIMIT 1) AS product_data,
          (SELECT 
            psh.warehouse_json
          FROM product_stock_history AS psh
          WHERE psh.warehouse_id = ?
          ORDER BY psh.id DESC LIMIT 1) AS warehouse_data`;

      const singleProductQuery = `
        INSERT INTO sale_products (
          sale_id, product_package_id, quantity, product_unit_price, 
          product_unit_additional_price, product_unit_discount_price, 
          product_total_price, warehouse_id, updated_by, created_by
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `;

      const getProductStock = `
        SELECT 
          psh.product_json AS product_data, 
          psh.total_remaining_quantity,
          psh.warehouse_remaing_quantity AS w_quantity
        FROM product_stock_history AS psh
        WHERE psh.product_package_category_id = ?
        ORDER BY psh.id DESC LIMIT 1`;

      // Process each product with better error handling
      for (const product of sale_all_products) {
        // Ensure product_package_id is safely prepared
        const safeProductPackageId = prepareValue(product.product_package_id);
        if (!safeProductPackageId) {
          throw new Error("Invalid product_package_id");
        }

        // Get current product stock information
        const [productStock] = await connection.execute(getProductStock, [
          safeProductPackageId,
        ]);

        if (!productStock || productStock.length === 0) {
          throw new Error(
            `Product stock not found for product_package_id: ${safeProductPackageId}`
          );
        }

        const productStockQuantity =
          Number(productStock[0].total_remaining_quantity) || 0;
        const quantityInPackage = Number(product.quantity) || 0;

        // Validate stock levels
        if (productStockQuantity < quantityInPackage) {
          throw new Error(
            `Insufficient stock for product ${safeProductPackageId}. Available: ${productStockQuantity}, Requested: ${quantityInPackage}`
          );
        }

        const totalRemainQuantity = productStockQuantity - quantityInPackage;

        // Process product stock data - subtract from selected warehouse only
        let prodJson1 = {};
        if (productStock[0].product_data) {
          try {
            prodJson1 = typeof productStock[0].product_data === "string"
              ? JSON.parse(productStock[0].product_data)
              : productStock[0].product_data;
          } catch (jsonError) {
            throw new Error(`Error processing product data JSON: ${jsonError.message}`);
          }
        }

        const safeWarehouseKey = prepareValue(product.warehouse_id);
        if (safeWarehouseKey) {
          prodJson1[safeWarehouseKey] = Math.max(
            0,
            (Number(prodJson1[safeWarehouseKey]) || 0) - quantityInPackage
          );

          const [fullInfoProWare] = await connection.execute(prodWareQ, [
            safeProductPackageId,
            safeWarehouseKey,
          ]);

          let wareJson = {};
          let warehouseRemainQuantity = 0;

          if (fullInfoProWare.length > 0 && fullInfoProWare[0].warehouse_data) {
            try {
              wareJson = typeof fullInfoProWare[0].warehouse_data === "string"
                ? JSON.parse(fullInfoProWare[0].warehouse_data)
                : fullInfoProWare[0].warehouse_data;

              wareJson[String(safeProductPackageId)] = Math.max(
                0,
                (Number(wareJson[String(safeProductPackageId)]) || 0) - quantityInPackage
              );
              warehouseRemainQuantity = Object.values(wareJson).reduce(
                (acc, val) => acc + Number(val || 0), 0
              );
            } catch (jsonError) {
              throw new Error(`Error processing warehouse data JSON: ${jsonError.message}`);
            }
          }

          await connection.execute(`
            INSERT INTO product_stock_history (
              type, module_id, product_package_category_id, product_json,
              warehouse_id, warehouse_json, initial_quantity, sale_stock_quantity,
              warehouse_remaing_quantity, total_remaining_quantity,
              updated_at, updated_by, created_at, created_by
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP(6), ?, CURRENT_TIMESTAMP(6), ?)
          `, [
            "sale", saleId, safeProductPackageId,
            JSON.stringify(prodJson1), safeWarehouseKey, JSON.stringify(wareJson),
            0, quantityInPackage, warehouseRemainQuantity, totalRemainQuantity,
            prepareValue(updated_by), prepareValue(created_by),
          ]);
        }

        // Calculate product total price if not provided
        const unitPrice = Number(product.product_unit_price) || 0;
        const additionalPrice =
          Number(product.product_unit_additional_price) || 0;
        const discountPrice = Number(product.product_unit_discount_price) || 0;
        const calculatedTotalPrice =
          quantityInPackage * (unitPrice + additionalPrice - discountPrice);
        const productTotalPrice =
          Number(product.product_total_price) || calculatedTotalPrice;

        // Insert sale product with proper data type handling
        await connection.execute(singleProductQuery, [
          saleId,
          safeProductPackageId,
          quantityInPackage,
          unitPrice,
          additionalPrice,
          discountPrice,
          productTotalPrice,
          prepareValue(product.warehouse_id) || null,
          prepareValue(updated_by),
          prepareValue(created_by),
        ]);

        productTotalPriceAll += productTotalPrice;
      }

      // Update sale record with accurate total from products
      if (productTotalPriceAll !== Number(total_sale_amount)) {
        await connection.execute(
          `UPDATE sale SET total_sale_amount = ? WHERE id = ?`,
          [productTotalPriceAll, saleId]
        );
      }

      // Update customer remaining_balance: add total payable amount of this sale
      const salePayable = (productTotalPriceAll || Number(total_sale_amount) || 0)
        + Number(other_cost || 0)
        - Number(transport_cost || 0)
        - Number(overall_discount || 0);
      await connection.execute(
        `UPDATE customer SET remaining_balance = remaining_balance + ? WHERE id = ?`,
        [salePayable, customer_id]
      );

      // Commit transaction if all operations succeeded
      await connection.commit();

      // Send SMS to customer after successful sale (non-blocking)
      try {
        const [customerRows] = await db.execute(
          "SELECT phone, remaining_balance FROM customer WHERE id = ?",
          [customer_id]
        );
        const customer = customerRows[0];
        if (customer?.phone) {
          sendModuleSms(customer.phone, "sale", {
            total_amount: fmtSmsAmount(salePayable),
            due_amount: fmtSmsAmount(customer.remaining_balance),
            invoice_no: invoice_number,
          });
        }
      } catch (smsErr) {
        console.error("[SMS] Error fetching customer for SMS:", smsErr.message);
      }

      return NextResponse.json(
        {
          status: 200,
          success: true,
          message: "Sale record created successfully",
          data: {
            saleId,
            invoice_number,
            chalan,
          },
        },
        { status: 200 }
      );
    } catch (error) {
      // Rollback transaction if any error occurs during the operations
      if (connection) await connection.rollback();
      console.error("Error during sale transaction:", error);

      return NextResponse.json(
        {
          status: 500,
          success: false,
          message: "Failed to complete sale transaction",
          error: error.message,
        },
        { status: 500 }
      );
    }
  } catch (error) {
    // Handle top-level errors
    console.error("Sale record creation error:", error);

    return NextResponse.json(
      {
        status: 500,
        success: false,
        message: "An error occurred while processing the sale request",
        error: error.message,
      },
      { status: 500 }
    );
  } finally {
    // Always release connection back to the pool
    if (connection) {
      try {
        await connection.release();
      } catch (releaseError) {
        console.error("Error releasing database connection:", releaseError);
      }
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
    const invoice_number = searchParams.get("invoice_number");
    const id = searchParams.get("id");
    const customer_id = searchParams.get("customer_id");
    const owner_name = searchParams.get("owner_name");
    const organization_name = searchParams.get("organization_name");
    const start_date = searchParams.get("start_date");
    const end_date = searchParams.get("end_date");
    const fetchAll = searchParams.get("fetchAll") === "true";
    const limit = 10;
    const offset = (page - 1) * limit;

    if (!fetchAll && (isNaN(limit) || isNaN(offset))) {
      throw new Error("Invalid pagination parameters");
    }

    let params = [];

    await db.query("SET SESSION group_concat_max_len = 10000000");

    let query = `
      SELECT s.id,s.invoice_number, s.chalan, s.yearly_serial_no, s.party_no, s.transaction_id, 
              s.serial_no, s.truck_id, t.truck_number, s.other_truck_number, s.sale_type, s.customer_id,s.customer_balance, c.owner_name, c.customer_organization_name, c.address, c.area_id, s.sales_by, s.flag,
             s.total_quantity, s.total_sale_amount, s.other_cost, s.overall_discount, s.sale_date, s.transportion_cost AS transport_cost, 
             s.sale_from, s.remarks, 
             CONCAT('[', GROUP_CONCAT(DISTINCT
               JSON_OBJECT(
                 'id', sp.id,
                 'product_package_id', sp.product_package_id,
                 'product_package', pc.product_name,
                 'product_bag_quantity', ppc.quantity_in_package,
                 'quantity', sp.quantity,
                 'product_unit_price', sp.product_unit_price,
                 'warehouse_id', sp.warehouse_id,
                 'warehouse_name', w.warehouse_name
               )
             ), ']') AS sale_products_all,
                  s.created_by, u.name AS created_by_name, s.created_at,
             (SELECT COUNT(id) FROM sale) AS total
      FROM sale s
      LEFT JOIN sale_products sp ON sp.sale_id = s.id
      LEFT JOIN customer c ON c.id = s.customer_id
      LEFT JOIN truck t ON t.id = s.truck_id
                LEFT JOIN users u ON u.id = s.created_by
      LEFT JOIN product_category pc ON pc.id = sp.product_package_id
      LEFT JOIN product_package_category AS ppc ON ppc.product_id = pc.id
      LEFT JOIN warehouse w ON w.id = sp.warehouse_id
    `;

    // Build WHERE clause with multiple conditions
    let whereConditions = [];

    if (invoice_number) {
      whereConditions.push(`s.invoice_number LIKE ?`);
      params.push(`%${invoice_number}%`);
    }

    if (id) {
      whereConditions.push(`s.id = ?`);
      params.push(id);
    }

    if (customer_id) {
      whereConditions.push(`s.customer_id = ?`);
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
      whereConditions.push(`DATE(s.sale_date) >= ?`);
      params.push(start_date);
    }

    if (end_date) {
      whereConditions.push(`DATE(s.sale_date) <= ?`);
      params.push(end_date);
    }

    const countParams = [...params];

    if (whereConditions.length > 0) {
      query += ` WHERE ` + whereConditions.join(" AND ");
    }

    let countQuery = `
      SELECT COUNT(DISTINCT s.id) AS total
      FROM sale s
      LEFT JOIN customer c ON c.id = s.customer_id
    `;

    if (whereConditions.length > 0) {
      countQuery += ` WHERE ` + whereConditions.join(" AND ");
    }

    // Complete query with grouping and pagination
    if (fetchAll) {
      query += `
        GROUP BY s.id, s.invoice_number, s.chalan, s.yearly_serial_no, s.party_no, s.transaction_id, 
                 s.serial_no
        ORDER BY s.id ASC
      `;
    } else {
      query += `
        GROUP BY s.id, s.invoice_number, s.chalan, s.yearly_serial_no, s.party_no, s.transaction_id, 
                 s.serial_no
        ORDER BY s.id DESC
        LIMIT ? OFFSET ?
      `;
      params.push(limit, offset);
    }

    const [rows] = await db.query(query, params);
    const [countRows] = await db.query(countQuery, countParams);
    const filteredTotal = countRows?.[0]?.total || 0;

    const salesWithTotal = rows.map((sale) => ({
      ...sale,
      total: filteredTotal,
    }));

    // Fetch latest sale record
    const [rows1] = await db.execute(`
      SELECT id, created_at, UNIX_TIMESTAMP(created_at) AS created_at_number
      FROM sale ORDER BY created_at DESC LIMIT 1
    `);
    const ReceivedSqlHistory = rows1[0] || {
      id: 0,
      created_at_number: Date.now(),
    };

    // Generate required values
    const invoiceNumber = `INV-${ReceivedSqlHistory.created_at_number}-${
      ReceivedSqlHistory.id + 1
    }`;
    const chalan = `CL-000-${ReceivedSqlHistory.id + 1}`;
    const serial_no = `${ReceivedSqlHistory.id + 1}`;
    const transaction_id = `1000${ReceivedSqlHistory.id + 1}`;
    const yearly_serial_no = `1000${ReceivedSqlHistory.id + 1}`;
    let preSaleDate = null;
    let previousOutstanding = 0;
    if (id && customer_id) {
      const [perSale] = await db.execute(
        `SELECT * FROM sale WHERE customer_id = ? AND id < ? ORDER BY id DESC LIMIT 1`,
        [customer_id, id]
      );
      preSaleDate = perSale[0]?.sale_date;

      // Payment cutoff = previous sale date (<=)
      // If no previous sale (1st sale), use '1970-01-01' so no payments are subtracted
      const preSaleDateStr = preSaleDate
        ? String(preSaleDate).split('T')[0].split(' ')[0]
        : '1970-01-01';

      const [outstandingResult] = await db.execute(
        `SELECT
          IFNULL((
            SELECT SUM(ss.total_sale_amount + IFNULL(ss.other_cost,0) - IFNULL(ss.transportion_cost,0) - IFNULL(ss.overall_discount,0))
            FROM sale ss
            WHERE ss.customer_id = ? AND ss.id < ?
          ), 0)
          +
          IFNULL((SELECT initial_balance FROM customer WHERE id = ?), 0)
          -
          IFNULL((
            SELECT SUM(p.payment_amount)
            FROM payment p
            WHERE p.type = 'customer'
              AND p.transaction_type = 'receive'
              AND p.customer_supplier_id = ?
              AND DATE(p.payment_date) <= ?
          ), 0)
          -
          IFNULL((
            SELECT SUM(sr.total_return_amount)
            FROM sale_return sr
            WHERE sr.customer_id = ?
              AND DATE(sr.return_date) <= ?
          ), 0)
          +
          IFNULL((
            SELECT SUM(p.payment_amount)
            FROM payment p
            WHERE p.type = 'customer'
              AND p.transaction_type = 'payment'
              AND p.customer_supplier_id = ?
              AND DATE(p.payment_date) <= ?
          ), 0)
        AS previous_outstanding`,
        [customer_id, id, customer_id, customer_id, preSaleDateStr, customer_id, preSaleDateStr, customer_id, preSaleDateStr]
      );
      previousOutstanding = outstandingResult[0]?.previous_outstanding || 0;
    }

    return NextResponse.json({
      status: 200,
      success: true,
      sales: salesWithTotal,
      total: filteredTotal,
      invoiceNumber,
      chalan,
      serial_no,
      transaction_id,
      yearly_serial_no,
      preSaleDate,
      previousOutstanding,
    });
  } catch (error) {
    console.error("Error fetching sales data:", error);
    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while fetching sales data.",
      error: error.message,
    });
  }
}

export async function PUT(req) {
  const connection = await db.getConnection();
  try {
    // ✅ Validate client request token
    const clientValidation = isValidRequestFromClient(req);
    if (!clientValidation.valid) {
      return NextResponse.json({
        status: 401,
        success: false,
        message: clientValidation.message,
      });
    }

    // ✅ Validate server token
    await validateServerToken();

    // ✅ Parse form data
    const formData = await req.json();
    const {
      id, // Existing sale ID
      party_no,
      truck_id,
      other_truck_number = null,
      sale_date,
      sale_type,
      customer_id,
      sales_by,
      total_quantity,
      total_sale_amount,
      overall_discount,
      other_cost,
      transport_cost,
      sale_from,
      updated_by,
      sale_all_products, // Updated sale products array
      remarks = "",
    } = formData;

    // ✅ Validation
    if (!id) {
      return NextResponse.json({
        status: 400,
        success: false,
        message: "Sale ID is required for updating.",
      });
    }

    if (
      !sale_all_products ||
      !Array.isArray(sale_all_products) ||
      sale_all_products.length === 0
    ) {
      return NextResponse.json({
        status: 400,
        success: false,
        message: "No products found in the sale request.",
      });
    }

    // ✅ Start transaction
    await connection.beginTransaction();

    //check if updated by in not admin or super admin
    if (updated_by) {
      const [user] = await connection.execute(
        `SELECT u.id, a.name AS access_role, u.name, u.picture 
                                              FROM users AS u
                                              LEFT JOIN user_access_role AS uar ON uar.user_id = u.id
                                              LEFT JOIN access AS a ON a.id = uar.access_type_id
                                              WHERE uar.user_id = ?`,
        [updated_by]
      );

      // Fixed condition: use access_role instead of role
      if (
        user.length === 0 ||
        (user[0].access_role !== "Admin" &&
          user[0].access_role !== "Super Admin")
      ) {
        await connection.execute(
          "SET SESSION TRANSACTION ISOLATION LEVEL READ COMMITTED;"
        );
        await connection.execute(`UPDATE sale SET flag = 1 WHERE id = ?`, [id]);

        try {
          await insertIntoApproval(formData, updated_by);
          await connection.commit();

          return NextResponse.json({
            status: 200,
            success: true,
            message: "Sale record flagged for approval.",
          });
        } catch (approvalError) {
          await connection.rollback();
          throw approvalError;
        }
      } else {
        await connection.execute(
          "SET SESSION TRANSACTION ISOLATION LEVEL READ COMMITTED;"
        );
        await connection.execute(`UPDATE sale SET flag = 0 WHERE id = ?`, [id]);
      }
    }

    // ✅ Check existing sale
    const [existingSale] = await connection.execute(
      `SELECT * FROM sale WHERE id = ?`,
      [id]
    );
    if (existingSale.length === 0) {
      return NextResponse.json({
        status: 404,
        success: false,
        message: "Sale not found.",
      });
    }

    // ✅ Update sale table
    const saleQuery = `
      UPDATE sale 
      SET 
        party_no = ?, 
        truck_id = ?, 
        other_truck_number = ?,
        sale_date = ?,
        sale_type = ?, 
        customer_id = ?,
        sales_by = ?, 
        total_quantity = ?, 
        total_sale_amount = ?, 
        overall_discount = ?,
        transportion_cost = ?, 
        other_cost = ?, 
        sale_from = ?, 
        updated_by = ?, 
        remarks = ?,
        updated_at = NOW()
      WHERE id = ?
    `;

    await connection.execute(saleQuery, [
      party_no,
      truck_id || null,
      other_truck_number || null,
      formatMySQLDate(sale_date),
      sale_type,
      customer_id,
      sales_by || null,
      total_quantity,
      total_sale_amount,
      overall_discount || 0,
      transport_cost || 0,
      other_cost || 0,
      sale_from,
      updated_by,
      remarks || null,
      id,
    ]);

    let productTotalPriceAll = 0;

    //minuse the previous stock from product_stock_history
    const [previousProducts] = await connection.execute(
      "SELECT * FROM sale_products WHERE sale_id = ?",
      [id]
    );
    for (const product of previousProducts) {
      const valueMap = Object.fromEntries(
        sale_all_products.map((d) => [d.product_package_id, d.quantity])
      );
      const newQuantity = valueMap[product.product_package_id] || 0;
      if (Number(newQuantity) === Number(product.quantity)) {
        continue; // No change in quantity, skip to next product
      }
      const product_package_id = product.product_package_id;
      const quantity = product.quantity;
      // Fetch the latest product stock history
      const [stockRows] = await connection.execute(
        "SELECT * FROM product_stock_history WHERE product_package_category_id = ? ORDER BY id DESC LIMIT 1",
        [product_package_id]
      );
      let newProductData = {};
      let newWarehouseData = {};
      let total_remaining_quantity = 0;
      let warehouse_remaing_quantity = 0;
      let adjustWarehouseId = "";
      if (stockRows.length > 0) {
        const latestStock = stockRows[0];
        total_remaining_quantity =
          Number(latestStock.total_remaining_quantity || 0) -
          (Number(newQuantity) - Number(quantity));
        warehouse_remaing_quantity =
          Number(latestStock.warehouse_remaing_quantity || 0) -
          (Number(newQuantity) - Number(quantity));
        // Use warehouse_id from sale_products record (saved during POST)
        adjustWarehouseId = String(product.warehouse_id || stockRows[0].warehouse_id || "");
        // Update product JSON - key is warehouse_id in product_json
        if (latestStock.product_json) {
          newProductData =
            typeof latestStock.product_json === "string"
              ? JSON.parse(latestStock.product_json)
              : latestStock.product_json;
          if (adjustWarehouseId) {
            newProductData[adjustWarehouseId] = Math.max(
              0,
              Number(newProductData[adjustWarehouseId] || 0) -
              (Number(newQuantity) - Number(quantity))
            );
          }
        }
        // Update warehouse JSON
        if (latestStock.warehouse_json) {
          newWarehouseData =
            typeof latestStock.warehouse_json === "string"
              ? JSON.parse(latestStock.warehouse_json)
              : latestStock.warehouse_json;
          if (adjustWarehouseId) {
            newWarehouseData[adjustWarehouseId] =
              Number(newWarehouseData[adjustWarehouseId] || 0) -
              (Number(newQuantity) - Number(quantity));
          }
        }
      }
      // Insert a new stock history record to reflect the adjustment
      await connection.execute(
        `INSERT INTO product_stock_history
          (type, module_id, product_package_category_id, product_json, warehouse_id, warehouse_json,
            initial_quantity, sale_stock_quantity, warehouse_remaing_quantity,
            total_remaining_quantity, updated_at, updated_by, created_at, created_by)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP(6), ?, CURRENT_TIMESTAMP(6), ?)`,
        [
          "sale",
          id,
          product_package_id,
          JSON.stringify(newProductData),
          adjustWarehouseId || stockRows[0].warehouse_id,
          JSON.stringify(newWarehouseData),
          0,
          quantity,
          warehouse_remaing_quantity,
          total_remaining_quantity,
          updated_by,
          updated_by,
        ]
      );
    }

    // ✅ Delete old sale products
    await connection.execute("DELETE FROM sale_products WHERE sale_id = ?", [
      id,
    ]);

    // ✅ Insert updated products using for loop
    const productInsertQuery = `
      INSERT INTO sale_products (
        sale_id, 
        product_package_id, 
        quantity, 
        product_unit_price, 
        product_unit_additional_price, 
        product_unit_discount_price, 
        product_total_price, 
        warehouse_id,
        updated_by, 
        created_by
      ) 
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;

    for (const product of sale_all_products) {
      await connection.execute(productInsertQuery, [
        id,
        product.product_package_id,
        Number(product.quantity),
        Number(product.product_unit_price),
        Number(product.product_unit_additional_price ?? 0),
        Number(product.product_unit_discount_price ?? 0),
        Number(product.product_total_price),
        product.warehouse_id || null,
        updated_by,
        updated_by,
      ]);

      productTotalPriceAll += Number(product.product_total_price);
    }

    // ✅ Update sale total if products total differs
    if (productTotalPriceAll !== Number(total_sale_amount)) {
      await connection.execute(
        `UPDATE sale SET total_sale_amount = ? WHERE id = ?`,
        [productTotalPriceAll, id]
      );
    }

    // Update customer remaining_balance: reverse old amount, apply new amount
    const oldSale = existingSale[0];
    const oldPayable = Number(oldSale.total_sale_amount || 0)
      + Number(oldSale.other_cost || 0)
      - Number(oldSale.transportion_cost || 0)
      - Number(oldSale.overall_discount || 0);
    const finalSaleAmount = productTotalPriceAll || Number(total_sale_amount) || 0;
    const newPayable = finalSaleAmount
      + Number(other_cost || 0)
      - Number(transport_cost || 0)
      - Number(overall_discount || 0);

    if (String(oldSale.customer_id) !== String(customer_id)) {
      // Customer changed: reverse from old customer, add to new customer
      await connection.execute(
        `UPDATE customer SET remaining_balance = remaining_balance - ? WHERE id = ?`,
        [oldPayable, oldSale.customer_id]
      );
      await connection.execute(
        `UPDATE customer SET remaining_balance = remaining_balance + ? WHERE id = ?`,
        [newPayable, customer_id]
      );
    } else {
      // Same customer: apply the difference
      const balanceDiff = newPayable - oldPayable;
      if (balanceDiff !== 0) {
        await connection.execute(
          `UPDATE customer SET remaining_balance = remaining_balance + ? WHERE id = ?`,
          [balanceDiff, customer_id]
        );
      }
    }

    // ✅ Commit transaction
    await connection.commit();

    return NextResponse.json({
      status: 200,
      success: true,
      message: "Sale record updated successfully",
      saleId: id,
    });
  } catch (error) {
    await connection.rollback();
    console.error("Sale record update error:", error);

    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while updating the sale record.",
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
    const id = parseInt(searchParams.get("id"), 10);
    const formData = await req.formData();
    const updated_by = formData.get("updated_by");

    if (!id) {
      return NextResponse.json({
        status: 400,
        success: false,
        message: "Sale ID is required for deletion.",
      });
    }

    // Check if user is Non-Admin — flag for approval
    if (updated_by) {
      const [user] = await db.execute(
        `SELECT u.id, a.name AS access_role FROM users AS u
         LEFT JOIN user_access_role AS uar ON uar.user_id = u.id
         LEFT JOIN access AS a ON a.id = uar.access_type_id
         WHERE uar.user_id = ?`,
        [updated_by]
      );
      if (
        user.length === 0 ||
        (user[0].access_role !== "Admin" && user[0].access_role !== "Super Admin")
      ) {
        await db.execute(`UPDATE sale SET flag = 1 WHERE id = ?`, [id]);
        try {
          await insertIntoApprovalDel(id, updated_by);
          return NextResponse.json({
            status: 200,
            success: true,
            message: "Sale record flagged for approval.",
          });
        } catch (approvalError) {
          await db.execute(`UPDATE sale SET flag = 0 WHERE id = ?`, [id]);
          throw approvalError;
        }
      }
    }

    // Start MySQL transaction
    await connection.beginTransaction();

    // Check if the sale exists
    const [saleRows] = await connection.execute(
      "SELECT * FROM sale WHERE id = ?",
      [id]
    );
    if (saleRows.length === 0) {
      return NextResponse.json({
        status: 404,
        success: false,
        message: "Sale not found.",
      });
    }
    //add the previous blance of product_stock_history
    await connection.execute(
      "SET SESSION TRANSACTION ISOLATION LEVEL READ COMMITTED;"
    );

    const [saleProducts] = await connection.execute(
      "SELECT * FROM sale_products WHERE sale_id = ?",
      [id]
    );
    for (const product of saleProducts) {
      const product_package_id = product.product_package_id;
      const quantity = product.quantity;
      // Fetch the latest product stock history
      const [stockRows] = await connection.execute(
        "SELECT * FROM product_stock_history WHERE product_package_category_id = ? ORDER BY id DESC LIMIT 1",
        [product_package_id]
      );
      let newProductData = {};
      let newWarehouseData = {};
      let total_remaining_quantity = 0;
      let warehouse_remaing_quantity = 0;
      if (stockRows.length > 0) {
        const latestStock = stockRows[0];
        total_remaining_quantity =
          Number(latestStock.total_remaining_quantity || 0) + Number(quantity);
        warehouse_remaing_quantity =
          Number(latestStock.warehouse_remaing_quantity || 0) +
          Number(quantity);
        // Update product JSON
        if (latestStock.product_json) {
          newProductData =
            typeof latestStock.product_json === "string"
              ? JSON.parse(latestStock.product_json)
              : latestStock.product_json;
          newProductData[product_package_id] =
            Number(newProductData[product_package_id] || 0) + Number(quantity);
        }
        // Update warehouse JSON
        if (latestStock.warehouse_json) {
          newWarehouseData =
            typeof latestStock.warehouse_json === "string"
              ? JSON.parse(latestStock.warehouse_json)
              : latestStock.warehouse_json;
          // Assuming you want to add back the quantity to a specific warehouse,
          newWarehouseData[latestStock.warehouse_id] =
            Number(newWarehouseData[latestStock.warehouse_id] || 0) +
            Number(quantity);
        }
      }
      // Insert a new stock history record to reflect the deletion
      await connection.execute(
        `INSERT INTO product_stock_history
          (type, module_id, product_package_category_id, product_json, warehouse_id, warehouse_json,
           initial_quantity, sale_stock_quantity, warehouse_remaing_quantity,
           total_remaining_quantity, updated_at, updated_by, created_at, created_by)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP(6), ?, CURRENT_TIMESTAMP(6), ?)`,
        [
          "sale",
          id,
          product_package_id,
          JSON.stringify(newProductData),
          stockRows[0].warehouse_id, // Assuming warehouse_id is not tracked here
          JSON.stringify(newWarehouseData),
          0,
          quantity,
          warehouse_remaing_quantity,
          total_remaining_quantity,
          1, // updated_by
          1, // created_by
        ]
      );
    }

    // Delete associated sale products
    await connection.execute("DELETE FROM sale_products WHERE sale_id = ?", [
      id,
    ]);
    // Delete the sale record
    await connection.execute("DELETE FROM sale WHERE id = ?", [id]);

    // Subtract deleted sale amount from customer remaining_balance
    const deletedSale = saleRows[0];
    const deletedPayable = Number(deletedSale.total_sale_amount || 0)
      + Number(deletedSale.other_cost || 0)
      - Number(deletedSale.transportion_cost || 0)
      - Number(deletedSale.overall_discount || 0);
    await connection.execute(
      `UPDATE customer SET remaining_balance = remaining_balance - ? WHERE id = ?`,
      [deletedPayable, deletedSale.customer_id]
    );

    // Commit transaction
    await connection.commit();

    return NextResponse.json({
      status: 200,
      success: true,
      message: "Sale record deleted successfully.",
    });
  } catch (error) {
    await connection.rollback(); // Rollback transaction on error
    console.error("Sale record deletion error:", error);

    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while deleting the sale record.",
      error: error.message,
    });
  } finally {
    connection.release(); // Release DB connection
  }
}
