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
    const supplier_id = searchParams.get("supplier_id");
    const page = searchParams.get("page"); // may be null or string
    const start_date = searchParams.get("startDate");
    const end_date = searchParams.get("endDate");
    const org_name = searchParams.get("org_name");
    const owner_name = searchParams.get("name");

    let params = [supplier_id];
    let whereClause = "WHERE c.id = ? AND pc.supply_product_name IS NOT NULL";

    // Filters
    if (org_name) {
      whereClause += " AND c.supplier_organization_name LIKE ?";
      params.push(`%${org_name}%`);
    }

    if (owner_name) {
      whereClause += " AND c.owner_name LIKE ?";
      params.push(`%${owner_name}%`);
    }

    if (start_date && end_date) {
      whereClause += " AND s.created_at BETWEEN ? AND ?";
      params.push(start_date, end_date);
    } else if (!start_date && end_date) {
      whereClause += " AND s.created_at <= ?";
      params.push(end_date);
    }

    // ✅ FIXED: Added "supplier" table name
    let query = `
      SELECT 
        c.id, 
        c.supplier_organization_name, 
        c.owner_name, 
        c.address,
        s.chalan_no, 
        sp.supply_product_id, 
        pc.supply_product_name, 
        sp.quantity, 
        sp.unit_price,
        sp.total_price, 
        s.created_at
      FROM supplier AS c
      LEFT JOIN supply_stock AS s ON s.supplier_id = c.id
      LEFT JOIN supply_product_package_category AS sp ON sp.supply_stock_id = s.id
      LEFT JOIN supply_product AS pc ON pc.id = sp.supply_product_id
      ${whereClause}
      ORDER BY s.created_at DESC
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
        FROM supplier AS c
        LEFT JOIN supply_stock AS s ON s.supplier_id = c.id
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
    console.error("Error fetching supplier report:", error);
    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while fetching supplier report.",
      error: error.message,
    });
  }
}
