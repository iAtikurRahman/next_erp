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
    const customer_id = searchParams.get("customer_id");
    const product_id = searchParams.get("product_id");
    const category_id = searchParams.get("category_id");
    const filter_mode = searchParams.get("filter_mode");
    const startDate = searchParams.get("startDate");
    const endDate = searchParams.get("endDate");

    const limit = 10;
    const offset = (page - 1) * limit;

    // ✅ Check for filtered query by customer_id, product_id, or category_id
    if (customer_id || product_id || category_id || filter_mode === "category") {
      let query = `
        SELECT
          sp.id,
          sp.sale_id,
          s.invoice_number,
          s.sale_date,
          s.customer_id,
          c.owner_name AS customer_name,
          c.customer_organization_name,
          c.phone AS customer_mobile,
          c.area_id,
          sp.product_package_id,
          pc.product_id AS product_code,
          pc.product_name,
          sp.quantity,
          sp.product_unit_price,
          sp.product_unit_additional_price,
          sp.product_unit_discount_price,
          sp.product_total_price,
          s.total_quantity,
          s.total_sale_amount,
          s.remarks,
          s.other_cost,
          s.overall_discount,
          s.transportion_cost AS transport_cost,
          sp.updated_by,
          sp.updated_at,
          sp.created_by,
          sp.created_at
        FROM sale_products AS sp
        LEFT JOIN sale AS s ON s.id = sp.sale_id
        LEFT JOIN product_category AS pc ON pc.id = sp.product_package_id
        LEFT JOIN customer AS c ON c.id = s.customer_id
      `;

      let params = [];
      let whereClauses = [];

      if (customer_id) {
        whereClauses.push("s.customer_id = ?");
        params.push(customer_id);
      } else if (product_id) {
        whereClauses.push("sp.product_package_id = ?");
        params.push(product_id);
      } else if (category_id) {
        whereClauses.push("pc.product_id = ?");
        params.push(category_id);
      }

      // Add date filtering for filtered queries
      if (startDate) {
        whereClauses.push("DATE(s.sale_date) >= ?");
        params.push(startDate);
      }
      if (endDate) {
        whereClauses.push("DATE(s.sale_date) <= ?");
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

    // ✅ Main Sale Query
    let params = [];
    let whereClauses = [];

    if (invoice_number) {
      whereClauses.push("s.invoice_number LIKE ?");
      params.push(`%${invoice_number}%`);
    }

    if (id) {
      whereClauses.push("s.id = ?");
      params.push(id);
    }

    // Add date filtering - INCLUSIVE of start and end dates
    if (startDate) {
      whereClauses.push("DATE(s.sale_date) >= ?");
      params.push(startDate);
    }
    if (endDate) {
      whereClauses.push("DATE(s.sale_date) <= ?");
      params.push(endDate);
    }

    let query = `
      SELECT 
        s.id,
        s.invoice_number,
        s.chalan,
        s.yearly_serial_no,
        s.party_no,
        s.transaction_id,
        s.serial_no,
        s.truck_id,
        t.truck_number,
        s.sale_type,
        s.customer_id,
        c.customer_organization_name,
        s.customer_balance,
        c.owner_name AS customer_name,
        c.phone AS customer_mobile,
        c.area_id,
        s.sales_by,
        s.flag,
        s.total_quantity,
        s.total_sale_amount,
        s.remarks,
        s.other_cost,
        s.overall_discount,
        s.sale_date,
        s.transportion_cost as transport_cost,
        s.sale_from,
        CONCAT('[', GROUP_CONCAT(DISTINCT JSON_OBJECT(
          'id', sp.id,
          'product_package_id', sp.product_package_id,
          'product_package', pc.product_name,
          'quantity', sp.quantity,
          'product_unit_price', sp.product_unit_price
        )), ']') AS sale_products_all,
        s.created_by,
        s.created_at,
        (SELECT COUNT(id) FROM sale) AS total
      FROM sale s
      LEFT JOIN sale_products sp ON sp.sale_id = s.id
      LEFT JOIN customer c ON c.id = s.customer_id
      LEFT JOIN truck t ON t.id = s.truck_id
      LEFT JOIN product_category pc ON pc.id = sp.product_package_id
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

    // ✅ Latest Sale Info for Next Invoice
    const [rows1] = await db.execute(`
      SELECT id, created_at, UNIX_TIMESTAMP(created_at) AS created_at_number
      FROM sale ORDER BY created_at DESC LIMIT 1
    `);
    const ReceivedSqlHistory = rows1[0] || { id: 0, created_at_number: Date.now() };

    const invoiceNumber = `INV-${ReceivedSqlHistory.created_at_number}-${ReceivedSqlHistory.id + 1}`;
    const chalan = `CL-000-${ReceivedSqlHistory.id + 1}`;
    const serial_no = `${ReceivedSqlHistory.id + 1}`;
    const transaction_id = `1000${ReceivedSqlHistory.id + 1}`;
    const yearly_serial_no = `1000${ReceivedSqlHistory.id + 1}`;

    // ✅ Previous sale date if `id` and `customer_id` are provided
    let preSaleDate = null;
    if (id && customer_id) {
      const [perSale] = await db.execute(
        `SELECT * FROM sale WHERE customer_id = ? AND id < ? ORDER BY id DESC LIMIT 1`,
        [customer_id, id]
      );
      preSaleDate = perSale[0]?.sale_date || null;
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
    console.error("Error fetching sales data:", error);
    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while fetching sales data.",
      error: error.message,
    });
  }
}
