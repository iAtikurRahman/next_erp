export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import db from "../../../../../lib/db_connec";
import validateServerToken from "../../../server_validation";
import isValidRequestFromClient from "../../../client_validation";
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

    // New: get filter params
    const bank_id = searchParams.get("bank_id");
    const status = searchParams.get("status");
    const is_received = searchParams.get("is_received");

    if (isNaN(limit) || isNaN(offset)) {
      throw new Error("Invalid pagination parameters");
    }

    // Build WHERE clause dynamically
    let whereClauses = ["l.is_deleted = 0"];
    let params = [];
    if (bank_id) {
      whereClauses.push("l.bank_id = ?");
      params.push(bank_id);
    }
    if (status) {
      whereClauses.push("l.status = ?");
      params.push(status);
    }
    if (is_received !== null && is_received !== undefined && is_received !== "") {
      whereClauses.push("l.is_received = ?");
      params.push(is_received);
    }
    let whereSQL = whereClauses.length > 0 ? `WHERE ${whereClauses.join(" AND ")}` : "";

    // SQL query to fetch loans with LEFT JOIN on bank_account table
    const query = `
        SELECT 
          l.id, 
          l.loan_number, 
          l.bank_id, 
          l.interest_rate,
          l.loan_limit AS loan_amount, 
          l.start_date, 
          l.end_date, 
          l.status, 
          l.purpose, 
          l.updated_by, 
          l.created_by, 
          l.created_at, 
          l.updated_at,
          b.account_name AS bank_name,
          u.name AS created_by_name,
          (SELECT COUNT(id) FROM loan) AS total
        FROM 
          loan l
        LEFT JOIN 
          bank_account b ON l.bank_id = b.id
        LEFT JOIN
          users u ON u.id = l.created_by
        ${whereSQL}
        ORDER BY 
          l.id DESC
        LIMIT ? OFFSET ?;
      `;

    params.push(limit, offset);

    const [rows] = await db.query(query, params);

    return NextResponse.json({
      status: 200,
      success: true,
      data: rows,
    });
  } catch (error) {
    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while fetching loan allocations.",
      error: error.message,
    });
  }
}
