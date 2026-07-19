export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import db from "../../../../lib/db_connec";
import validateServerToken from "../../server_validation";
import isValidRequestFromClient from "../../client_validation";

export async function GET(req) {
  try {
    const clientValidation = isValidRequestFromClient(req);
    if (!clientValidation.valid) {
      return NextResponse.json({
        status: 401,
        success: false,
        message: clientValidation.message,
      });
    }

    await validateServerToken();

    const { searchParams } = new URL(req.url);
    const pageParam = searchParams.get("page");
    const fetchAll = searchParams.get("fetchAll") === "true";
    const start_date = searchParams.get("startDate");
    const end_date = searchParams.get("endDate");
    const org_name = searchParams.get("org_name");
    const owner_name = searchParams.get("name");
    const area_name = searchParams.get("area_name");
    const area_id = searchParams.get("area_id");
    const customer_id = searchParams.get("customer_id");
    const view = searchParams.get("view");

    // ✅ Determine pagination only if page is provided
    const limit = 10;
    const hasPage = !!pageParam;
    const page = hasPage ? parseInt(pageParam, 10) || 1 : null;
    const offset = hasPage ? (page - 1) * limit : 0;

    let params = [];
    let whereClause = "WHERE 1=1";

    if (org_name) {
      whereClause +=
        " AND c.customer_organization_name COLLATE utf8mb4_general_ci LIKE ?";
      params.push(`%${org_name}%`);
    }

    if (owner_name) {
      whereClause += " AND c.owner_name LIKE ?";
      params.push(`%${owner_name}%`);
    }

    if (area_name) {
      whereClause += " AND ai.name COLLATE utf8mb4_general_ci LIKE ?";
      params.push(`%${area_name.toLowerCase().trim()}%`);
    }

    if (area_id) {
      whereClause += " AND c.area_id = ?";
      params.push(area_id);
    }

    // Fetch transaction view (all customers by default, or a specific customer when selected)
    if (view === "transactions" || customer_id) {
      const transactionParams = [];
      const customerFilterForSale = customer_id ? " AND s.customer_id = ?" : "";
      const customerFilterForPayment = customer_id
        ? " AND p.customer_supplier_id = ?"
        : "";

      if (customer_id) {
        transactionParams.push(customer_id, customer_id);
      }

      const [data] = await db.query(
        `
        SELECT 
          'sale' AS source,
          s.id,
          CAST(s.transaction_id AS CHAR) AS transaction_id,
          s.customer_id AS customer_supplier_id,
          c.customer_organization_name AS org_name,
          (s.total_sale_amount + s.other_cost - s.transportion_cost - s.overall_discount) AS amount,
          s.sale_date AS payment_date,
          s.created_at
        FROM sale AS s
        LEFT JOIN customer AS c ON c.id = s.customer_id
        WHERE 1=1${customerFilterForSale}

        UNION ALL

        SELECT 
          'payment' AS source,
          p.id,
          CAST(p.transaction_id AS CHAR) AS transaction_id,
          p.customer_supplier_id,
          c.customer_organization_name AS org_name,
          p.payment_amount AS amount,
          p.payment_date,
          p.created_at
        FROM payment AS p
        LEFT JOIN customer AS c ON c.id = p.customer_supplier_id
        WHERE p.type = 'customer'${customerFilterForPayment}
        ORDER BY created_at DESC
        `,
        transactionParams
      );

      return NextResponse.json({
        status: 200,
        success: true,
        report: data,
        total: data.length,
      });
    }

    // ✅ Date conditions
    let dateConditionSale = "";
    let dateConditionPayment = "";

    if (start_date && end_date) {
      dateConditionSale = " AND ss.sale_date BETWEEN ? AND ?";
      dateConditionPayment = " AND pp.payment_date BETWEEN ? AND ?";
      params.push(start_date, end_date, start_date, end_date);
    } else if (end_date) {
      dateConditionSale = " AND ss.sale_date <= ?";
      dateConditionPayment = " AND pp.payment_date <= ?";
      params.push(end_date, end_date);
    }

    const query = `
      SELECT 
        c.id,
        c.customer_id,
        c.customer_organization_name,
        c.owner_name,
        c.customer_image,
        c.phone,
        c.alternative_phone,
        c.official_phone,
        c.address,
        c.area_id,
        ai.name AS area_name,
        c.nid_number,
        c.nid_picture,
        c.customer_type,
        c.special_note,
        c.credit_limit,
        c.initial_balance,
        c.remaining_balance,

        (
          IFNULL(c.initial_balance, 0)
          + IFNULL((
            SELECT 
              SUM(ss.total_sale_amount + ss.other_cost - ss.transportion_cost - ss.overall_discount)
            FROM sale ss
            WHERE ss.customer_id = c.id
              AND ss.sale_date <= (
                SELECT MAX(s2.sale_date) FROM sale s2 WHERE s2.customer_id = c.id
              )
              ${dateConditionSale}
          ), 0)
          - IFNULL((
            SELECT 
              SUM(pp.payment_amount)
            FROM payment pp
            WHERE pp.type = 'customer'
              AND pp.transaction_type = 'receive'
              AND pp.customer_supplier_id = c.id
              AND pp.payment_date <= (
                SELECT MAX(s3.sale_date) FROM sale s3 WHERE s3.customer_id = c.id
              )
              ${dateConditionPayment}
          ), 0)
          - IFNULL((
            SELECT
              SUM(sr.total_return_amount)
            FROM sale_return sr
            WHERE sr.customer_id = c.id
              AND sr.return_date <= (
                SELECT MAX(s4.sale_date) FROM sale s4 WHERE s4.customer_id = c.id
              )
          ), 0)
        ) AS due_amount

      FROM customer AS c
      LEFT JOIN area_info AS ai ON ai.id = c.area_id
      ${whereClause}
      GROUP BY c.id
      ORDER BY due_amount DESC
      ${hasPage ? "LIMIT ? OFFSET ?" : ""}
    `;

    if (hasPage) {
      params.push(limit, offset);
    }

    const [rows] = await db.query(query, params);

    return NextResponse.json({
      status: 200,
      success: true,
      report: rows,
      total: rows.length,
      pagination: hasPage
        ? { page, limit, totalFetched: rows.length }
        : "All data fetched (no pagination)",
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
