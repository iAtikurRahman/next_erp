export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import db from "../../../../lib/db_connec";
import validateServerToken from "../../server_validation";
import isValidRequestFromClient from "../../client_validation";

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
    const fetchAll = searchParams.get("fetchAll") === "true";
    const start_date = searchParams.get("startDate");
    const end_date = searchParams.get("endDate");
    const org_name = searchParams.get("org_name");
    const owner_name = searchParams.get("name");
    const area_name = searchParams.get("area_name");
    const area_id = searchParams.get("area_id");
    const customer_id = searchParams.get("customer_id");

    const limit = 10;
    const offset = (page - 1) * limit;

    let params = [];
    let whereClause = "WHERE 1=1";
    let dateFilterSale = "";
    let dateFilterPayment = "";
    const saleDateParams = [];
    const paymentDateParams = [];

    // Filter by org name
    if (org_name) {
      whereClause +=
        " AND c.supplier_organization_name COLLATE utf8mb4_general_ci LIKE ?";
      params.push(`%${org_name}%`);
    }

    // Filter by owner name
    if (owner_name) {
      whereClause += " AND c.owner_name LIKE ?";
      params.push(`%${owner_name}%`);
    }

    // Filter by area name
    if (area_name) {
      whereClause += " AND ai.name COLLATE utf8mb4_general_ci LIKE ?";
      params.push(`%${area_name.toLowerCase().trim()}%`);
    }

    // Filter by area ID
    if (area_id) {
      whereClause += " AND c.area_id = ?";
      params.push(area_id);
    }

    // Filter by customer ID
    if (customer_id) {
      const data = await db.query(`SELECT 
                                  'supply_stock' AS source,
                                  s.id,
                                  CAST(s.chalan_no AS CHAR) AS transaction_id,
                                  s.supplier_id AS customer_supplier_id,
                                  c.supplier_organization_name AS org_name,
                                  s.total_payable_amount AS amount,
                                  s.created_at AS payment_date,
                                  s.created_at
                                FROM supply_stock AS s
                                LEFT JOIN supplier AS c ON c.id = s.supplier_id
                                WHERE s.supplier_id = ?

                                UNION ALL

                                SELECT 
                                  'payment' AS source,
                                  p.id,
                                  CAST(p.transaction_id AS CHAR) AS transaction_id,
                                  p.customer_supplier_id,
                                  c.supplier_organization_name AS org_name,
                                  p.payment_amount AS amount,
                                  p.payment_date,
                                  p.created_at
                                FROM payment AS p
                                LEFT JOIN supplier AS c ON c.id = p.customer_supplier_id
                                WHERE p.type = 'supplier' AND transaction_type = 'payment' AND p.customer_supplier_id = ?
                                `, [customer_id, customer_id]);

      return NextResponse.json({
      status: 200,
      success: true,
      report: data[0] || [],
      total: data[0] ? data[0].length : 0
    });      
    }

    // Date filters
    if (start_date && end_date) {
      dateFilterSale = " AND s.created_at BETWEEN ? AND ?";
      dateFilterPayment = " AND p.created_at BETWEEN ? AND ?";
      saleDateParams.push(start_date, end_date);
      paymentDateParams.push(start_date, end_date);
    } else if (!start_date && end_date) {
      dateFilterSale = " AND s.created_at <= ?";
      dateFilterPayment = " AND p.created_at <= ?";
      saleDateParams.push(end_date);
      paymentDateParams.push(end_date);
    }

    // Main query
    let query = `
      SELECT 
        c.id,
        c.supplier_id AS customer_id,
        c.supplier_organization_name AS customer_organization_name,
        c.owner_name AS owner_name,
        c.nid_picture AS customer_image,
        c.phone,
        c.alternative_phone,
        c.official_phone,
        c.address,
        c.area_id,
        ai.name AS area_name,
        c.nid_number,
        c.nid_picture,
        NULL AS customer_type,
        NULL special_note,
        NULL credit_limit,
        c.initial_balance,
        c.remaining_balance,
        c.updated_by,
        c.updated_at,
        c.created_by,
        c.created_at,
        IFNULL(s.total_payable_amount, 0) AS total_payable_amount,
        IFNULL(p.total_payment_amount, 0) AS total_payment_amount
      FROM supplier AS c
      LEFT JOIN area_info AS ai ON ai.id = c.area_id
      LEFT JOIN (
        SELECT
          s.supplier_id,
          SUM(IFNULL(s.total_payable_amount, 0)) AS total_payable_amount
        FROM supply_stock AS s
        WHERE 1=1 ${dateFilterSale}
        GROUP BY s.supplier_id
      ) AS s ON s.supplier_id = c.id
      LEFT JOIN (
        SELECT
          p.customer_supplier_id,
          SUM(IFNULL(p.payment_amount, 0)) AS total_payment_amount
        FROM payment AS p
        WHERE p.type = 'supplier' AND p.transaction_type = 'payment' ${dateFilterPayment}
        GROUP BY p.customer_supplier_id
      ) AS p ON p.customer_supplier_id = c.id
      ${whereClause}
      ORDER BY (IFNULL(s.total_payable_amount, 0) - IFNULL(p.total_payment_amount, 0)) DESC
    `;

    const queryParams = [...saleDateParams, ...paymentDateParams, ...params];

    // Apply pagination only if fetchAll is false
    if (!fetchAll) {
      query += " LIMIT ? OFFSET ?";
      queryParams.push(limit, offset);
    }

    const [rows] = await db.query(query, queryParams);
    console.log("Customer Report Query len:", rows.length);

    return NextResponse.json({
      status: 200,
      success: true,
      report: rows,
      total: rows.length, // optional: useful if you're showing this count
    });
  } catch (error) {
    console.error("Error fetching customer report:", error);
    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while fetching customer report.",
      error: error.message,
    });
  }
}
