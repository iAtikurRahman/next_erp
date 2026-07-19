export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import db from "../../../../../lib/db_connec";

export async function GET(req) {
  const query = `
      SELECT 
      l.id,
        l.loan_number
      FROM 
        loan l
      ORDER BY 
        l.id DESC;
    `;
  console.log(req);
  try {
    const [rows] = await db.query(query);
    return NextResponse.json({
      status: 200,
      success: true,
      data: rows,
    });
  } catch (error) {
    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while fetching loan numbers.",
      error: error.message,
    });
  }
}
