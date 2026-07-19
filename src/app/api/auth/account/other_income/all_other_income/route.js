export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import db from "../../../../../lib/db_connec";
import validateServerToken from "../../../server_validation";
import isValidRequestFromClient from "../../../client_validation";

// GET - Retrieve other_income records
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

    const url = req.url ? new URL(req.url) : null;
    if (!url) {
      return NextResponse.json({
        status: 400,
        success: false,
        message: "Invalid URL",
      });
    }

    const { searchParams } = url;
    const page = parseInt(searchParams.get("page"), 10) || 1;
    const limit = 10;
    const offset = (page - 1) * limit;

    let value = [];
    let query = `
      SELECT 
        oi.id, 
        oi.income_source,
        oi.consumer_name,
        oi.income_date,
        oi.amount,
        oi.payment_method,
        oi.bank_id,
        oi.flag,
        oi.remarks,
        oi.is_deleted,
        oi.updated_by,
        oi.updated_at,
        oi.created_by,
        oi.created_at,
        u.name AS created_by_name,
        (SELECT COUNT(id) FROM other_income WHERE is_deleted = 0) AS total 
      FROM 
        other_income oi
      LEFT JOIN users u ON u.id = oi.created_by
      WHERE 
        oi.is_deleted = 0`;

    const conditions = [];
    if (searchParams.get("consumer_name")) {
      conditions.push(`consumer_name = ?`);
      value.push(searchParams.get("consumer_name"));
    }

    if (searchParams.get("income_source")) {
      conditions.push(`income_source LIKE ?`);
      value.push(`%${searchParams.get("income_source")}%`);
    }

    if (searchParams.get("income_date")) {
      conditions.push(`DATE(income_date) = ?`);
      value.push(searchParams.get("income_date"));
    }

    if (conditions.length > 0) {
      query += ` AND ${conditions.join(" AND ")} `;
    }

    const total_only = searchParams.get("total_only") === "true";
    if (total_only) {
      const condStr = conditions.length > 0 ? ` AND ${conditions.join(" AND ")}` : "";
      const sumQuery = `SELECT COALESCE(SUM(amount), 0) AS grand_total FROM other_income WHERE is_deleted = 0${condStr}`;
      const [sumRows] = await db.query(sumQuery, value);
      return NextResponse.json({ status: 200, success: true, grand_total: Number(sumRows[0].grand_total) });
    }

    query += ` ORDER BY id DESC LIMIT ? OFFSET ?`;
    value.push(Number(limit), Number(offset));

    const [rows] = await db.query(query, value);

    return NextResponse.json({
      status: 200,
      success: true,
      data: rows,
    });
  } catch (error) {
    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while fetching Other Income records.",
      error: error.message,
    });
  }
}
