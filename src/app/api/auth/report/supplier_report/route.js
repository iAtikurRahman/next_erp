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
    const pageParam = searchParams.get("page");
    const org_name = searchParams.get("org_name");
    const owner_name = searchParams.get("name");

    const limit = 10;
    const hasPage = !!pageParam;
    const page = hasPage ? parseInt(pageParam, 10) || 1 : null;
    const offset = hasPage ? (page - 1) * limit : 0;

    if (hasPage && (isNaN(limit) || isNaN(offset))) {
      throw new Error("Invalid pagination parameters");
    }

    let filterParams = [];
    let whereClause = "WHERE 1=1"; // base for easier `AND` logic

    // Apply org name filter
    if (org_name) {
      whereClause += " AND s.supplier_organization_name LIKE ?";
      filterParams.push(`%${org_name}%`);
    }

    // Apply owner name filter
    if (owner_name) {
      whereClause += " AND s.owner_name LIKE ?";
      filterParams.push(`%${owner_name}%`);
    }

    // whereClause appears twice in the query (COUNT subquery + main WHERE),
    // so filterParams must be provided twice in the correct order.
    let params = [...filterParams, ...filterParams];

    const query = `
        SELECT
          s.id,
          s.supplier_id,
          s.supplier_organization_name,
          s.owner_name,
          s.supplier_image,
          s.phone,
          s.alternative_phone,
          s.official_phone,
          s.address,
          s.area_id,
          s.nid_number,
          s.nid_picture,
          s.special_note,
          s.initial_balance,
          s.remaining_balance,
          s.updated_by,
          s.updated_at,
          s.created_by,
          s.created_at,

          IFNULL(ss.total_payable_amount,0) AS total_payable_amount,
          IFNULL(p.total_payment_amount,0) AS total_payment_amount,
          (SELECT COUNT(*) FROM supplier ${whereClause.replace('s.', '')}) as total

        FROM supplier s

        LEFT JOIN (
          SELECT 
            supplier_id,
            SUM(total_payable_amount) AS total_payable_amount
          FROM supply_stock
          GROUP BY supplier_id
        ) ss ON ss.supplier_id = s.id

        LEFT JOIN (
          SELECT 
            customer_supplier_id,
            SUM(payment_amount) AS total_payment_amount
          FROM payment
          WHERE type = 'supplier'
          GROUP BY customer_supplier_id
        ) p ON p.customer_supplier_id = s.id

        ${whereClause}

        ORDER BY s.id DESC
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
