export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import db from "../../../../lib/db_connec";
import validateServerToken from "../../server_validation";
import isValidRequestFromClient from "../../client_validation";

// GET - Retrieve bank accounts
export async function GET(req) {
  let connection;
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

    // Optional filters
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id") || "";
    const account_name = searchParams.get("account_name") || "";
    const branch_name = searchParams.get("branch_name") || "";
    const account_type = searchParams.get("account_type") || "";
    const page = parseInt(searchParams.get("page"), 10) || 1;
    const limit = 10;
    const offset = (page - 1) * limit;

    let query = `
      SELECT 
        id, 
        account_name, 
        account_number, 
        branch_name, 
        account_type, 
        initial_balance, 
        remaining_balance,
        (SELECT COUNT(id) FROM bank_account) AS total
      FROM bank_account
    `;

    let values = [];
    let conditions = [];

    if (id) {
      conditions.push(`id = ?`);
      values.push(id);
    }
    if (account_name) {
      conditions.push(`account_name LIKE ?`);
      values.push(`%${account_name}%`);
    }
    if (branch_name) {
      conditions.push(`branch_name LIKE ?`);
      values.push(`%${branch_name}%`);
    }
    if (account_type) {
      conditions.push(`account_type = ?`);
      values.push(account_type);
    }

    if (conditions.length > 0) {
      query += ` WHERE ${conditions.join(" AND ")}`;
    }

    const total_only = searchParams.get("total_only") === "true";
    if (total_only) {
      const whereClause = conditions.length > 0 ? ` WHERE ${conditions.join(" AND ")}` : "";
      const sumQuery = `SELECT COALESCE(SUM(remaining_balance), 0) AS grand_total FROM bank_account${whereClause}`;
      connection = await db.getConnection();
      const [sumRows] = await connection.execute(sumQuery, values);
      return NextResponse.json({ status: 200, success: true, grand_total: Number(sumRows[0].grand_total) });
    }

    query += ` ORDER BY id DESC LIMIT ${limit} OFFSET ${offset}`;

    connection = await db.getConnection();
    const [rows] = await connection.execute(query, values);

    return NextResponse.json({
      status: 200,
      success: true,
      data: rows,
    });
  } catch (error) {
    console.error("Error fetching bank accounts:", error);
    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while fetching bank accounts.",
      error: error.message,
    });
  } finally {
    if (connection) connection.release();
  }
}
