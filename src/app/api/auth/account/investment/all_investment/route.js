export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import db from "../../../../../lib/db_connec";
import validateServerToken from "../../../server_validation";
import isValidRequestFromClient from "../../../client_validation";

export async function GET(req) {
  try {
    const clientValidation = isValidRequestFromClient(req);
    if (!clientValidation.valid) {
      return NextResponse.json({ status: 401, success: false, message: clientValidation.message });
    }

    await validateServerToken();

    const { searchParams } = new URL(req.url);
    const page = parseInt(searchParams.get("page"), 10) || 1;
    const limit = 10;
    const offset = (page - 1) * limit;

    let value = [];
    const baseQuery = `
      FROM investment i
      LEFT JOIN users u ON u.id = i.created_by
      LEFT JOIN bank_account iba ON iba.id = i.investment_bank_id
      LEFT JOIN bank_account pba ON pba.id = i.bank_id
      WHERE i.is_deleted = 0`;

    const conditions = [];
    if (searchParams.get("start_date") && searchParams.get("end_date")) {
      conditions.push(`DATE(i.investment_date) BETWEEN ? AND ?`);
      value.push(searchParams.get("start_date"), searchParams.get("end_date"));
    } else if (searchParams.get("start_date")) {
      conditions.push(`DATE(i.investment_date) >= ?`);
      value.push(searchParams.get("start_date"));
    } else if (searchParams.get("end_date")) {
      conditions.push(`DATE(i.investment_date) <= ?`);
      value.push(searchParams.get("end_date"));
    }
    if (searchParams.get("investment_type")) {
      conditions.push(`i.investment_type = ?`);
      value.push(searchParams.get("investment_type"));
    }
    if (searchParams.get("status")) {
      conditions.push(`i.status = ?`);
      value.push(searchParams.get("status"));
    }
    if (searchParams.get("matured_amount")) {
      conditions.push(`i.matured_amount LIKE ?`);
      value.push(`%${searchParams.get("matured_amount")}%`);
    }
    if (searchParams.get("remarks")) {
      conditions.push(`i.remarks LIKE ?`);
      value.push(`%${searchParams.get("remarks")}%`);
    }

    const whereClause = conditions.length > 0 ? ` AND ${conditions.join(" AND ")}` : "";

    const totalOnly = searchParams.get("total_only") === "true";
    if (totalOnly) {
      const sumQuery = `SELECT COALESCE(SUM(amount), 0) AS grand_total, COALESCE(SUM(matured_amount), 0) AS total_return FROM investment WHERE is_deleted = 0${whereClause}`;
      const [sumRows] = await db.query(sumQuery, value);
      return NextResponse.json({
        status: 200,
        success: true,
        grand_total: Number(sumRows[0].grand_total),
        total_return: Number(sumRows[0].total_return),
      });
    }

    const countQuery = `SELECT COUNT(*) AS total FROM investment i WHERE i.is_deleted = 0${whereClause}`;
    const [countRows] = await db.query(countQuery, value);
    const total = Number(countRows[0].total);

    let query = `
      SELECT 
        i.id,
        i.investment_date,
        i.amount,
        i.investment_type,
        i.investment_bank_id,
        i.interest_rate,
        i.duration_months,
        i.maturity_date,
        i.reference_number,
        i.payment_type,
        i.bank_id,
        i.status,
        i.matured_amount,
        i.closing_date,
        i.remarks,
        i.created_at,
        i.updated_at,
        u.name AS created_by_name,
        iba.account_name AS investment_bank_name,
        pba.account_name AS payment_bank_name
      ${baseQuery}${whereClause}
      ORDER BY i.id DESC LIMIT ? OFFSET ?`;
    const queryValue = [...value, Number(limit), Number(offset)];
    const [rows] = await db.query(query, queryValue);

    return NextResponse.json({ status: 200, success: true, data: rows, total });
  } catch (error) {
    console.error("Error fetching investments:", error);
    return NextResponse.json({ status: 500, success: false, message: "An error occurred.", error: error.message });
  }
}
