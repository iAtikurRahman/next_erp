export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import db from "../../../../lib/db_connec";
import validateServerToken from "../../server_validation";
import isValidRequestFromClient from "../../client_validation";

export async function GET(req) {
  try {
    // ✅ Validate client request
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

    const { searchParams } = new URL(req.url);
    const page = parseInt(searchParams.get("page"), 10) || 1;
    const fetchAll = searchParams.get("fetchAll") === "true";
    const invoice_number = searchParams.get("invoice_number");
    const id = searchParams.get("id");
    const customer_name = searchParams.get("customer_name");
    const startDate = searchParams.get("startDate");
    const endDate = searchParams.get("endDate");
    const customer_id = searchParams.get("customer_id");
    const product_id = searchParams.get("product_id");

    const limit = 10;
    const offset = (page - 1) * limit;

    // ✅ Check for filtered query by customer_id or product_id
    if (customer_id || product_id) {
      let query = `        
      SELECT 
        sppc.id,
        sppc.supply_stock_id as sale_id,
        COALESCE(ss.chalan_no, CONCAT('SUP-', sppc.supply_stock_id)) AS invoice_number,
        COALESCE(ss.chalan_date, ss.created_at) AS sale_date,
        ss.chalan_date AS chalan_date,
        ss.supplier_id as customer_id,
        s.owner_name AS customer_name,
        s.supplier_organization_name as customer_organization_name,
        sppc.package_variant as product_package_id,
        sp.supply_product_name AS product_name,
        sppc.quantity,
        sppc.unit_price as product_unit_price,
        0 as product_unit_additional_price,
        0 as product_unit_discount_price,
        sppc.total_price as product_total_price,
        sppc.supply_product_id,  
        sppc.warehouse_id,
        sppc.is_deleted,
        sppc.updated_by,
        sppc.updated_at,
        sppc.created_by,
        sppc.created_at
      FROM supply_product_package_category AS sppc
      LEFT JOIN supply_stock AS ss ON ss.id = sppc.supply_stock_id
      LEFT JOIN supply_product AS sp ON sp.id = sppc.supply_product_id
      LEFT JOIN supplier AS s ON s.id = ss.supplier_id`;

      let params = [];
      const whereClauses = [];

      if (customer_id) {
        whereClauses.push(`ss.supplier_id = ?`);
        params.push(customer_id);
      }
      if (product_id) {
        whereClauses.push(`sppc.supply_product_id = ?`);
        params.push(product_id);
      }
      if (startDate) {
        whereClauses.push(`DATE(COALESCE(ss.chalan_date, ss.created_at)) >= ?`);
        params.push(startDate);
      }
      if (endDate) {
        whereClauses.push(`DATE(COALESCE(ss.chalan_date, ss.created_at)) <= ?`);
        params.push(endDate);
      }

      if (whereClauses.length > 0) {
        query += ` WHERE ${whereClauses.join(" AND ")}`;
      }

      const [filteredRows] = await db.query(query, params);

      return NextResponse.json({
        status: 200,
        success: true,
        sales: filteredRows,
      });
    }

    // Main supply query
    let params = [];
    let whereClauses = [];

    if (invoice_number) {
      whereClauses.push("s.chalan_no LIKE ?");
      params.push(`%${invoice_number}%`);
    }

    if (id) {
      whereClauses.push("s.id = ?");
      params.push(id);
    }

    if (customer_name) {
      whereClauses.push("(ss.owner_name LIKE ? OR ss.supplier_organization_name LIKE ?)");
      params.push(`%${customer_name}%`, `%${customer_name}%`);
    }

    if (startDate) {
      whereClauses.push("DATE(COALESCE(s.chalan_date, s.created_at)) >= ?");
      params.push(startDate);
    }

    if (endDate) {
      whereClauses.push("DATE(COALESCE(s.chalan_date, s.created_at)) <= ?");
      params.push(endDate);
    }

    let query = `
      SELECT 
  s.id,
  COALESCE(s.chalan_no, CONCAT('SUP-', s.id)) as invoice_number,
  s.chalan_no as chalan,
  s.serial_no as yearly_serial_no,
  s.party_no,
  0 as transaction_id,
  s.serial_no,
  s.truck_id,
  t.truck_number,
  null as sale_type,
  s.supplier_id as customer_id,
  s.supplier_balance as customer_balance,
  ss.owner_name,
  ss.owner_name AS customer_name,
  ss.supplier_organization_name AS customer_organization_name,
  ss.area_id,
  ss.phone AS customer_mobile,
  0 as sales_by,
  0 as flag,
  s.total_quantity,
  s.remaining_quantity,
  s.total_payable_amount as total_sale_amount,
  s.remarks,
  s.additional_cost as other_cost,
  s.discount as overall_discount,
  COALESCE(s.chalan_date, s.created_at) as sale_date,
  s.chalan_date,
  s.total_amount,
  0 as sale_from,
  s.is_deleted,
  s.updated_by,
  s.updated_at,
  s.created_by,
  s.created_at,
  s.transportion_cost,
  s.transportion_cost as transport_cost,
  CONCAT('[', GROUP_CONCAT(DISTINCT JSON_OBJECT(
          'id', s.id,
          'product_package_id', sppc.supply_product_id,
          'product_package', sp.supply_product_name,
          'quantity', sppc.quantity,
          'product_unit_price', sppc.unit_price
        )), ']') AS sale_products_all,
(SELECT COUNT(id) FROM supply_stock) AS total
FROM supply_stock AS s
LEFT JOIN supply_product_package_category AS sppc ON sppc.supply_stock_id = s.id
LEFT JOIN supplier  AS ss ON ss.id = s.supplier_id
LEFT JOIN truck AS t ON t.id = s.truck_id
LEFT JOIN supply_product AS sp ON sp.id = sppc.supply_product_id
    `;

    if (whereClauses.length > 0) {
      query += ` WHERE ${whereClauses.join(" AND ")}`;
    }

    query += `
      GROUP BY s.id
      ORDER BY s.id DESC
    `;

    if (!fetchAll) {
      query += ` LIMIT ? OFFSET ?`;
      params.push(limit, offset);
    }

    const [rows] = await db.query(query, params);

    // Latest supply info for deterministic next numbers
    const [rows1] = await db.execute(`
      SELECT id, created_at, UNIX_TIMESTAMP(created_at) AS created_at_number
      FROM supply_stock ORDER BY created_at DESC LIMIT 1
    `);
    const ReceivedSqlHistory = rows1[0] || { id: 0, created_at_number: Date.now() };

    const invoiceNumber = `INV-${ReceivedSqlHistory.created_at_number}-${ReceivedSqlHistory.id + 1}`;
    const chalan = `CL-000-${ReceivedSqlHistory.id + 1}`;
    const serial_no = `${ReceivedSqlHistory.id + 1}`;
    const transaction_id = `1000${ReceivedSqlHistory.id + 1}`;
    const yearly_serial_no = `1000${ReceivedSqlHistory.id + 1}`;

    // Previous supply date if id and supplier_id are provided
    let preSaleDate = null;
    if (id && customer_id) {
      const [perSale] = await db.execute(
        `SELECT * FROM supply_stock WHERE supplier_id = ? AND id < ? ORDER BY id DESC LIMIT 1`,
        [customer_id, id]
      );
      preSaleDate = perSale[0]?.created_at || null;
    }

    return NextResponse.json({
      status: 200,
      success: true,
      sales: rows,
      invoiceNumber,
      chalan,
      serial_no,
      transaction_id,
      yearly_serial_no,
      preSaleDate,
    });
  } catch (error) {
    console.error("Error fetching supply report data:", error);
    
    // Handle specific MySQL connection errors
    if (error.code === 'ER_CON_COUNT_ERROR') {
      return NextResponse.json({
        status: 503,
        success: false,
        message: "Database is temporarily busy. Please try again in a moment.",
        error: "Too many connections",
      });
    }
    
    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while fetching supply report data.",
      error: error.message,
    });
  }
}
