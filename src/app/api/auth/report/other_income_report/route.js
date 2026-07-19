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
    const incomeSource = searchParams.get("income_source");
    const consumerName = searchParams.get("consumer_name");
    const paymentMethod = searchParams.get("payment_method");
    let whereClause = "WHERE oi.is_deleted = 0";
    let params = [];
    if (startDate && endDate) {
      whereClause += " AND oi.income_date BETWEEN ? AND ?";
      params.push(startDate, endDate);
    } else if (startDate) {
      whereClause += " AND oi.income_date >= ?";
      params.push(startDate);
    } else if (endDate) {
      whereClause += " AND oi.income_date <= ?";
      params.push(endDate);
    }
    if (incomeSource) {
      whereClause += " AND oi.income_source LIKE ?";
      params.push(`%${incomeSource}%`);
    }
    if (consumerName) {
      whereClause += " AND oi.consumer_name LIKE ?";
      params.push(`%${consumerName}%`);
    }
    if (paymentMethod) {
      whereClause += " AND oi.payment_method = ?";
      params.push(paymentMethod);
    }
    const query = `
      SELECT 
        oi.id,
        oi.income_source,
        oi.consumer_name,
        oi.income_date,
        oi.amount,
        oi.payment_method,
        oi.bank_id,
        b.account_name AS bank_name,
        oi.remarks,
        oi.created_by,
        oi.created_at,
        oi.updated_by,
        oi.updated_at
      FROM other_income oi
      LEFT JOIN bank_account b ON oi.bank_id = b.id
      ${whereClause}
      ORDER BY oi.income_date DESC
      LIMIT ? OFFSET ?
    `;
    params.push(limit, offset);
    const [rows] = await db.query(query, params);
    // Get total count for pagination
    const [countRows] = await db.query(`SELECT COUNT(*) as total FROM other_income oi ${whereClause}`, params.slice(0, -2));
    return NextResponse.json({
      status: 200,
      success: true,
      data: rows,
      total: countRows[0]?.total || 0,
    });
  } catch (error) {
    console.error("Error fetching other income report:", error);
    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while fetching other income report.",
      error: error.message,
    });
  }
} 