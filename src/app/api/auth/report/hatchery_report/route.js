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

    // Hatchery Income Query
    let incomeWhere = "WHERE 1=1";
    let incomeParams = [];
    if (startDate && endDate) {
      incomeWhere += " AND hi.income_date BETWEEN ? AND ?";
      incomeParams.push(startDate, endDate);
    } else if (startDate) {
      incomeWhere += " AND hi.income_date >= ?";
      incomeParams.push(startDate);
    } else if (endDate) {
      incomeWhere += " AND hi.income_date <= ?";
      incomeParams.push(endDate);
    }
    const incomeQuery = `
      SELECT 
        hi.id,
        hi.customer_id,
        c.customer_organization_name,
        hi.total_amount,
        hi.income_date,
        hi.additional_cost,
        hi.discount,
        hi.total_receivable_amount,
        hi.remarks,
        hi.updated_by,
        hi.updated_at,
        hi.created_by,
        hi.created_at,
        (SELECT COUNT(id) FROM hatchery_income) AS total,
        COALESCE(CONCAT('[', GROUP_CONCAT(DISTINCT
          JSON_OBJECT(
            'id', hii.id,
            'expense_type', hii.type,
            'product_name', hii.product_name,
            'product_unit_price', hii.unit_price,
            'quantity', hii.quantity,
            'total_price', hii.total_price
          )
        ), ']'), '[]') AS hatchery_income_items
      FROM 
        hatchery_income hi
      LEFT JOIN 
        hatchery_income_items hii ON hii.hatchery_income_id = hi.id
      LEFT JOIN 
        customer c ON hi.customer_id = c.id
      ${incomeWhere}
      GROUP BY hi.id
      ORDER BY hi.id DESC
      LIMIT ? OFFSET ?
    `;
    incomeParams.push(limit, offset);
    const [incomeRows] = await db.query(incomeQuery, incomeParams);

    // Hatchery Expenditure Query
    let expWhere = "WHERE 1=1";
    let expParams = [];
    if (startDate && endDate) {
      expWhere += " AND he.expense_date BETWEEN ? AND ?";
      expParams.push(startDate, endDate);
    } else if (startDate) {
      expWhere += " AND he.expense_date >= ?";
      expParams.push(startDate);
    } else if (endDate) {
      expWhere += " AND he.expense_date <= ?";
      expParams.push(endDate);
    }
    const expQuery = `
      SELECT 
        he.id, 
        he.expense_type,
        he.expense_date,
        he.amount,
        he.supplier_id,
        s.supplier_organization_name,
        he.description,
        he.updated_by,
        he.updated_at,
        he.created_by,
        he.created_at,
        (SELECT COUNT(id) FROM hatchery_expenditure) AS total 
      FROM 
        hatchery_expenditure he
      LEFT JOIN 
        supplier s ON he.supplier_id = s.id
      ${expWhere}
      ORDER BY he.id DESC
      LIMIT ? OFFSET ?;
    `;
    expParams.push(limit, offset);
    const [expRows] = await db.query(expQuery, expParams);

    return NextResponse.json({
      status: 200,
      success: true,
      income: incomeRows,
      expenditure: expRows,
    });
  } catch (error) {
    console.error("Error fetching hatchery report:", error);
    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while fetching hatchery report.",
      error: error.message,
    });
  }
} 