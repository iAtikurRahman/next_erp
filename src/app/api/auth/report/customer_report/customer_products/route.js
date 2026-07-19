export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import db from "../../../../../lib/db_connec";
import validateServerToken from "../../../server_validation";
import isValidRequestFromClient from "../../../client_validation";

export async function GET(req) {
  try {
    // Validate client request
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
    const customer_id = searchParams.get("customer_id");
    const page = searchParams.get("page"); // may be null or string
    const start_date = searchParams.get("startDate");
    const end_date = searchParams.get("endDate");
    const org_name = searchParams.get("org_name");
    const owner_name = searchParams.get("name");

    let params = [customer_id];
    let whereClause = "WHERE c.id = ? AND pc.product_name IS NOT NULL";

    // Filters
    if (org_name) {
      whereClause += " AND c.customer_organization_name LIKE ?";
      params.push(`%${org_name}%`);
    }

    if (owner_name) {
      whereClause += " AND c.owner_name LIKE ?";
      params.push(`%${owner_name}%`);
    }

    if (start_date && end_date) {
      whereClause += " AND s.sale_date BETWEEN ? AND ?";
      params.push(start_date, end_date);
    } else if (!start_date && end_date) {
      whereClause += " AND s.sale_date <= ?";
      params.push(end_date);
    }

    // Base query
    let query = `
      SELECT 
        c.id, 
        c.customer_organization_name, 
        c.owner_name, 
        c.address,
        s.chalan, 
        sp.product_package_id, 
        pc.product_name, 
        sp.quantity, 
        sp.product_unit_price,
        sp.product_total_price, 
        s.sale_date
      FROM customer AS c
      LEFT JOIN sale AS s ON s.customer_id = c.id
      LEFT JOIN sale_products AS sp ON sp.sale_id = s.id
      LEFT JOIN product_category AS pc ON pc.id = sp.product_package_id
      ${whereClause}
      ORDER BY s.sale_date DESC
    `;

    let pagination = null;

    // ✅ Only apply pagination if page is a valid number
    if (page && !isNaN(parseInt(page, 10))) {
      const pageNum = Math.max(parseInt(page, 10), 1); // enforce min 1
      const limit = 10;
      const offset = (pageNum - 1) * limit;
      query += ` LIMIT ? OFFSET ?`;
      params.push(limit, offset);

      // Total count query
      const countQuery = `
        SELECT COUNT(*) AS total
        FROM customer AS c
        LEFT JOIN sale AS s ON s.customer_id = c.id
        ${whereClause}
      `;
      const [countRows] = await db.query(countQuery, params.slice(0, params.length - 2));
      const total = countRows[0]?.total || 0;

      pagination = {
        currentPage: pageNum,
        limit,
        offset,
        total,
        totalPages: Math.ceil(total / limit),
      };
    }

    const [rows] = await db.query(query, params);

    return NextResponse.json({
      status: 200,
      success: true,
      report: rows,
      ...(pagination && { pagination }),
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
