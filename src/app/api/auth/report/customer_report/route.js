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
    const page = searchParams.get("page");
    const start_date = searchParams.get("startDate");
    const end_date = searchParams.get("endDate");
    const org_name = searchParams.get("org_name");
    const owner_name = searchParams.get("name");

    let limit = null;
    let offset = null;
    
    // Only apply pagination if page parameter is provided
    if (page) {
      const pageNum = parseInt(page, 10) || 1;
      limit = 10;
      offset = (pageNum - 1) * limit;
    }

    let filterParams = [];
    let whereClause = "WHERE 1=1";
    let dateFilterSale = "";
    let dateFilterPayment = "";

    // Filter by org name
    if (org_name) {
      whereClause += " AND c.customer_organization_name LIKE ?";
      filterParams.push(`%${org_name}%`);
    }

    // Filter by owner name
    if (owner_name) {
      whereClause += " AND c.owner_name LIKE ?";
      filterParams.push(`%${owner_name}%`);
    }

    // Date filters for sale and payment tables (variables kept for future use)
    if (start_date && end_date) {
      dateFilterSale = " AND s.created_at BETWEEN ? AND ?";
      dateFilterPayment = " AND p.created_at BETWEEN ? AND ?";
    } else if (!start_date && end_date) {
      dateFilterSale = " AND s.created_at <= ?";
      dateFilterPayment = " AND p.created_at <= ?";
    }

    // whereClause appears twice in the query (COUNT subquery + main WHERE),
    // so filterParams must be provided twice in the correct order.
    let params = [...filterParams, ...filterParams];

    let query = `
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
        c.nid_number,
        c.nid_picture,
        c.customer_type,
        c.special_note,
        c.credit_limit,
        c.initial_balance,
        c.remaining_balance,
        c.updated_by,
        c.updated_at,
        c.created_by,
        c.created_at,

        IFNULL(s.total_sale_amount,0) AS total_payable_amount,
        IFNULL(p.total_payment_amount,0) AS total_payment_amount,
        (
          IFNULL(s.total_sale_amount,0)
          + IFNULL(c.remaining_balance,0)
          - IFNULL(p.total_payment_amount,0)
        ) AS due_amount,

        (SELECT COUNT(*) FROM customer ${whereClause.replace('c.', '')}) as total

      FROM customer c

      LEFT JOIN (
          SELECT 
              customer_id,
            SUM(total_sale_amount + other_cost - transportion_cost - overall_discount) AS total_sale_amount
          FROM sale
          GROUP BY customer_id
      ) s ON s.customer_id = c.id

      LEFT JOIN (
          SELECT 
              customer_supplier_id,
              SUM(payment_amount) AS total_payment_amount
          FROM payment
          WHERE type='customer' AND transaction_type = 'receive'
          GROUP BY customer_supplier_id
      ) p ON p.customer_supplier_id = c.id

      ${whereClause}

      ORDER BY c.id DESC
      `;

    // Add pagination only if limit and offset are set
    if (limit !== null && offset !== null) {
      query += ` LIMIT ? OFFSET ?`;
      params.push(limit, offset);
    }

    const [rows] = await db.query(query, params);

    return NextResponse.json({
      status: 200,
      success: true,
      report: rows,
      // Include pagination info if pagination is applied
      ...(page && {
        pagination: {
          currentPage: parseInt(page, 10) || 1,
          limit,
          offset,
          total: rows[0]?.total || 0
        }
      })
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