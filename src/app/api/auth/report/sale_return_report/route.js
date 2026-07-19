export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import db from "../../../../lib/db_connec";
import validateServerToken from "../../server_validation";
import isValidRequestFromClient from "../../client_validation";

export async function GET(req) {
  try {
    const clientValidation = isValidRequestFromClient(req);
    if (!clientValidation.valid) {
      return NextResponse.json({ status: 401, success: false, message: clientValidation.message });
    }
    await validateServerToken();

    const { searchParams } = new URL(req.url);
    const page = parseInt(searchParams.get("page"), 10) || 1;
    const fetchAll = searchParams.get("fetchAll") === "true";
    const invoice_number = searchParams.get("invoice_number");
    const sale_invoice_number = searchParams.get("sale_invoice_number");
    const owner_name = searchParams.get("owner_name");
    const organization_name = searchParams.get("organization_name");
    const start_date = searchParams.get("start_date");
    const end_date = searchParams.get("end_date");

    const limit = 10;
    const offset = (page - 1) * limit;

    await db.query("SET SESSION group_concat_max_len = 10000000");

    let params = [];
    let whereConditions = [];

    let query = `
      SELECT
        sr.id,
        sr.invoice_number,
        sr.sale_id,
        sr.customer_id,
        sr.return_date,
        sr.return_reason,
        sr.total_quantity,
        sr.total_return_amount,
        sr.created_at,
        u.name AS created_by_name,
        c.owner_name,
        c.customer_organization_name,
        c.address,
        c.phone,
        s.invoice_number AS sale_invoice_number,
        CONCAT('[', GROUP_CONCAT(DISTINCT
          JSON_OBJECT(
            'id', srp.id,
            'product_package_id', srp.product_package_id,
            'product_package', srp.product_package,
            'quantity', srp.quantity,
            'product_unit_price', srp.product_unit_price,
            'product_total_price', srp.product_total_price
          )
        ), ']') AS return_products_all
      FROM sale_return sr
      LEFT JOIN sale_return_products srp ON srp.sale_return_id = sr.id
      LEFT JOIN customer c ON c.id = sr.customer_id
      LEFT JOIN sale s ON s.id = sr.sale_id
      LEFT JOIN users u ON u.id = sr.created_by
    `;

    if (invoice_number) {
      whereConditions.push(`sr.invoice_number LIKE ?`);
      params.push(`%${invoice_number}%`);
    }
    if (sale_invoice_number) {
      whereConditions.push(`s.invoice_number LIKE ?`);
      params.push(`%${sale_invoice_number}%`);
    }
    if (owner_name) {
      whereConditions.push(`(c.owner_name LIKE ? OR c.customer_organization_name LIKE ?)`);
      params.push(`%${owner_name}%`, `%${owner_name}%`);
    }
    if (organization_name) {
      whereConditions.push(`c.customer_organization_name LIKE ?`);
      params.push(`%${organization_name}%`);
    }
    if (start_date) {
      whereConditions.push(`sr.return_date >= ?`);
      params.push(`${start_date} 00:00:00`);
    }
    if (end_date) {
      whereConditions.push(`sr.return_date <= ?`);
      params.push(`${end_date} 23:59:59`);
    }

    if (whereConditions.length > 0) {
      query += ` WHERE ` + whereConditions.join(" AND ");
    }

    query += ` GROUP BY sr.id ORDER BY sr.id DESC`;

    const countParams = [...params];
    let countQuery = `
      SELECT COUNT(DISTINCT sr.id) AS total
      FROM sale_return sr
      LEFT JOIN customer c ON c.id = sr.customer_id
      LEFT JOIN sale s ON s.id = sr.sale_id
    `;
    if (whereConditions.length > 0) {
      countQuery += ` WHERE ` + whereConditions.join(" AND ");
    }

    if (!fetchAll) {
      query += ` LIMIT ? OFFSET ?`;
      params.push(limit, offset);
    }

    const [rows] = await db.query(query, params);
    const [countRows] = await db.query(countQuery, countParams);
    const total = countRows?.[0]?.total || 0;

    const returns = rows.map((r) => ({ ...r, total }));

    return NextResponse.json({
      status: 200,
      success: true,
      sale_returns: returns,
      total,
    });
  } catch (error) {
    console.error("Error fetching sale return report:", error);
    return NextResponse.json({ status: 500, success: false, message: error.message });
  }
}
