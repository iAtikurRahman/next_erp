export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import db from "../../../../../lib/db_connec";

export async function GET(req) {
  try {
    const { searchParams } = new URL(req.url);
    const startDate = searchParams.get("startDate") || "2020-01-01";
    const endDate = searchParams.get("endDate") || new Date().toISOString().split("T")[0];

    const [rows] = await db.query(
      `SELECT SUM(amount) as total_amount FROM other_income WHERE is_deleted = 0 AND income_date BETWEEN ? AND ?`,
      [startDate, endDate]
    );
    return NextResponse.json({
      success: true,
      total_amount: rows[0]?.total_amount || 0,
    });
  } catch (error) {
    return NextResponse.json({
      success: false,
      message: "Failed to fetch summary",
      error: error.message,
    }, { status: 500 });
  }
} 