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
    const startDate = searchParams.get("startDate");
    const endDate = searchParams.get("endDate");
    // Total Income
    const [incomeRows] = await db.query(
      `SELECT SUM(total_amount) as total_income FROM hatchery_income WHERE income_date BETWEEN ? AND ?`,
      [startDate, endDate]
    );
    // Total Expenditure
    const [expRows] = await db.query(
      `SELECT SUM(amount) as total_expenditure FROM hatchery_expenditure WHERE expense_date BETWEEN ? AND ?`,
      [startDate, endDate]
    );
    // Income by Type
    const [incomeTypeRows] = await db.query(
      `SELECT hii.type, SUM(hii.total_price) as total FROM hatchery_income_items hii JOIN hatchery_income hi ON hi.id = hii.hatchery_income_id WHERE hi.income_date BETWEEN ? AND ? GROUP BY hii.type`,
      [startDate, endDate]
    );
    // Expenditure by Type
    const [expTypeRows] = await db.query(
      `SELECT expense_type, SUM(amount) as total FROM hatchery_expenditure WHERE expense_date BETWEEN ? AND ? GROUP BY expense_type`,
      [startDate, endDate]
    );
    const total_income = incomeRows[0]?.total_income || 0;
    const total_expenditure = expRows[0]?.total_expenditure || 0;
    const net = total_income - total_expenditure;
    return NextResponse.json({
      status: 200,
      success: true,
      total_income,
      total_expenditure,
      net,
      income_by_type: incomeTypeRows,
      expenditure_by_type: expTypeRows,
    });
  } catch (error) {
    console.error("Error fetching hatchery summary:", error);
    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while fetching hatchery summary.",
      error: error.message,
    });
  }
} 