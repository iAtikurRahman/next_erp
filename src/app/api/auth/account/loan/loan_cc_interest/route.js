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
    const limit = parseInt(searchParams.get("limit"), 10) || 10;
    const offset = (page - 1) * limit;
    const loanId = searchParams.get("loan_id");

    let whereClauses = ["ci.is_deleted = 0"];
    let whereParams = [];

    if (loanId) {
      whereClauses.push("ci.loan_id = ?");
      whereParams.push(loanId);
    }

    const whereSQL = whereClauses.length > 0 ? `WHERE ${whereClauses.join(" AND ")}` : "";
    const queryParams = [...whereParams, limit, offset];

    const query = `
      SELECT
        ci.id,
        ci.loan_id,
        ci.interest_date,
        ci.day_wise_total_allocation,
        ci.day_wise_total_repayment,
        ci.day_wise_remainig_loan_amount,
        ci.date_wise_interest_amount,
        ci.created_at,
        ci.updated_at,
        l.loan_number,
        b.account_name AS bank_name
      FROM loan_cc_interest ci
      LEFT JOIN loan l ON ci.loan_id = l.id
      LEFT JOIN bank_account b ON l.bank_id = b.id
      ${whereSQL}
      ORDER BY ci.interest_date DESC
      LIMIT ? OFFSET ?`;

    const countQuery = `SELECT COUNT(id) AS total FROM loan_cc_interest ci ${whereSQL}`;

    const [rows] = await db.query(query, queryParams);
    const [countRows] = await db.execute(countQuery, whereParams);

    const total = countRows[0]?.total || 0;
    if (rows.length > 0) {
      rows[0].total = total;
    }

    return NextResponse.json({ status: 200, success: true, data: rows });
  } catch (error) {
    console.error("Error fetching loan cc interest:", error);
    return NextResponse.json({ status: 500, success: false, message: "An error occurred.", error: error.message });
  }
}
