export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import db from "../../../../../../lib/db_connec";
import validateServerToken from "../../../../server_validation";
import isValidRequestFromClient from "../../../../client_validation";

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
    const page = parseInt(searchParams.get("page"), 10) || 1;
    const limit = parseInt(searchParams.get("limit"), 10) || 10;
    const offset = (page - 1) * limit;
    const loanId = searchParams.get("loan_id");
    const is_paid = searchParams.get("is_paid");

    if (isNaN(limit) || isNaN(offset)) {
      throw new Error("Invalid pagination parameters");
    }

    // Base query parts
    let whereClauses = [];
    let whereParams = [];

    if (loanId) {
      whereClauses.push("lr.loan_id = ?");
      whereParams.push(loanId);
    }
    if (is_paid !== null && is_paid !== undefined && is_paid !== "") {
      whereClauses.push("lr.is_paid = ?");
      whereParams.push(is_paid);
    }
    const whereClause = whereClauses.length > 0 ? `WHERE ${whereClauses.join(" AND ")}` : "";

    // subquery uses whereParams, main WHERE uses whereParams, then LIMIT OFFSET
    const queryParams = [...whereParams, ...whereParams, limit, offset];

    // SQL query to fetch loan repayments with JOIN on loan and bank_account tables
    const query = `
        SELECT 
          lr.id, 
          lr.loan_id,
          l.loan_number,
          ba.account_name AS bank_name,
          lr.payment_date, 
          lr.amount_paid, 
          lr.remaining_balance, 
          lr.payment_status, 
          lr.is_paid,
          lr.remarks, 
          lr.updated_by, 
          lr.created_by, 
          lr.created_at, 
          lr.updated_at,
          l.loan_amount,
          l.status AS loan_status,
          u.name AS created_by_name,
          (SELECT COUNT(id) FROM loan_repayments ${
            whereClause ? whereClause.replace("lr.", "") : ""
          }) AS total
        FROM 
          loan_repayments lr
        LEFT JOIN 
          loan l ON lr.loan_id = l.id
        LEFT JOIN 
          bank_account ba ON l.bank_id = ba.id
        LEFT JOIN
          users u ON u.id = lr.created_by
        ${whereClause}
        ORDER BY 
          lr.payment_date DESC, lr.id DESC
        LIMIT ? OFFSET ?;
      `;

    const [rows] = await db.query(query, queryParams);

    return NextResponse.json({
      status: 200,
      success: true,
      data: rows,
    });
  } catch (error) {
    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while fetching loan repayments.",
      error: error.message,
    });
  }
}
