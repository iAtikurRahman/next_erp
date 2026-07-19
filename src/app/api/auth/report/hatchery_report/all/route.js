export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import db from "../../../../../lib/db_connec";
import validateServerToken from "../../../server_validation";
import isValidRequestFromClient from "../../../client_validation";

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
    const limit = parseInt(searchParams.get("limit")) || 10;
    const offset = (page - 1) * limit;
    const type = searchParams.get("type"); // income/expenditure or empty
    const startDate = searchParams.get("startDate");
    const endDate = searchParams.get("endDate");
    const buyerSeller = searchParams.get("customerSupplier");
    const itemName = searchParams.get("itemName");

    // Build WHERE clauses for filters
    let incomeWhere = "WHERE 1=1";
    let expWhere = "WHERE 1=1";
    let paramsIncome = [];
    let paramsExp = [];
    if (startDate && endDate) {
      incomeWhere += " AND hi.income_date BETWEEN ? AND ?";
      expWhere += " AND he.expense_date BETWEEN ? AND ?";
      paramsIncome.push(startDate, endDate);
      paramsExp.push(startDate, endDate);
    } else if (startDate) {
      incomeWhere += " AND hi.income_date >= ?";
      expWhere += " AND he.expense_date >= ?";
      paramsIncome.push(startDate);
      paramsExp.push(startDate);
    } else if (endDate) {
      incomeWhere += " AND hi.income_date <= ?";
      expWhere += " AND he.expense_date <= ?";
      paramsIncome.push(endDate);
      paramsExp.push(endDate);
    }
    if (buyerSeller) {
      incomeWhere += " AND hi.customer_name LIKE ?";
      expWhere += " AND he.supplier_name LIKE ?";
      paramsIncome.push(`%${buyerSeller}%`);
      paramsExp.push(`%${buyerSeller}%`);
    }
    if (itemName) {
      incomeWhere += " AND hii.product_name = ?";
      expWhere += " AND he.expense_type = ?";
      paramsIncome.push(itemName);
      paramsExp.push(itemName);
    }

    // Income items query
    let incomeQuery = `
      SELECT
        hi.income_date AS date,
        hi.customer_name AS buyer_seller,
        hii.product_name,
        hii.quantity,
        hii.unit_price,
        hii.total_price,
        'income' AS type
      FROM hatchery_income hi
      JOIN hatchery_income_items hii ON hi.id = hii.hatchery_income_id
      ${incomeWhere}
    `;
    // Expenditure items query
    let expQuery = `
      SELECT
        he.expense_date AS date,
        he.supplier_name AS buyer_seller,
        he.expense_type AS product_name,
        1 AS quantity,
        he.amount AS unit_price,
        he.amount AS total_price,
        'expenditure' AS type
      FROM hatchery_expenditure he
      ${expWhere}
    `;
    // Apply type filter
    let unionQuery = "";
    let unionParams = [];
    if (type === "income") {
      unionQuery = incomeQuery;
      unionParams = paramsIncome;
    } else if (type === "expenditure") {
      unionQuery = expQuery;
      unionParams = paramsExp;
    } else {
      unionQuery = `(${incomeQuery}) UNION ALL (${expQuery})`;
      unionParams = [...paramsIncome, ...paramsExp];
    }
    // Count total
    const countQuery = `SELECT COUNT(*) as total FROM (${unionQuery}) as t`;
    const [countRows] = await db.query(countQuery, unionParams);
    const total = countRows[0]?.total || 0;
    // Fetch paginated data
    const paginatedQuery = `${unionQuery} ORDER BY date DESC LIMIT ? OFFSET ?`;
    const [rows] = await db.query(paginatedQuery, [...unionParams, limit, offset]);
    console.log('Hatchery report query:', paginatedQuery);
    console.log('Params:', [...unionParams, limit, offset]);
    console.log('Rows:', rows);
    return NextResponse.json({
      status: 200,
      success: true,
      data: rows,
      total,
    });
  } catch (error) {
    console.error("Error fetching all hatchery report data:", error);
    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while fetching all hatchery report data.",
      error: error.message,
    });
  }
} 