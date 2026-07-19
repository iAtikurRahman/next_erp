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
    const page = parseInt(searchParams.get("page")) || 1;
    const limit = 10;
    const offset = (page - 1) * limit;

    const startDate = searchParams.get("startDate");
    const endDate = searchParams.get("endDate");
    const type = searchParams.get("type");
    const id = searchParams.get("id");

    let whereClause = "WHERE 1=1";
    let params = [];

    if (startDate && endDate) {
      whereClause += " AND e.expenditure_date BETWEEN ? AND ?";
      params.push(startDate, endDate);
    } else if (startDate) {
      whereClause += " AND e.expenditure_date >= ?";
      params.push(startDate);
    } else if (endDate) {
      whereClause += " AND e.expenditure_date <= ?";
      params.push(endDate);
    }

    if (type) {
      whereClause += " AND e.type = ?";
      params.push(type);
    }

    if (id) {
      whereClause += " AND e.id = ?";
      params.push(id);
    }

    const query = `
      SELECT 
        e.id AS expenditure_id,
        e.type,
        e.other_type,
        e.expenditure_date,
        e.total_item_cost,
        e.other_cost,
        e.discount,
        e.transportion_cost,
        e.total_amount,
        e.payment_type,
        e.bank_id,
        e.description,
        e.created_by,
        u.name AS created_by_name,
        e.created_at,
        e.updated_at,
        JSON_ARRAYAGG(
          JSON_OBJECT(
            'item_id', ei.id,
            'item_name', ei.item_name,
            'quantity', ei.quantity,
            'unit_price', ei.unit_price,
            'total_price', ei.total_price
          )
        ) AS items
      FROM expenditure e
      LEFT JOIN expenditure_items ei ON e.id = ei.expenditure_id
      LEFT JOIN users u ON u.id = e.created_by
      ${whereClause}
      GROUP BY e.id
      ORDER BY e.expenditure_date DESC
      LIMIT ? OFFSET ?
    `;

    params.push(limit, offset);

    const [rows] = await db.query(query, params);

    return NextResponse.json({
      status: 200,
      success: true,
      data: rows,
    });

  } catch (error) {
    console.error("Error fetching expenditure report:", error);
    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while fetching expenditure report.",
      error: error.message,
    });
  }
}
