export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import db from '../../../../lib/db_connec';

export async function GET() {
  try {
    const [rows] = await db.query("SHOW TABLES");
    return NextResponse.json({
      status: 200,
      success: true,
      tables: rows,
    });
  } catch (error) {
    return NextResponse.json({
      status: 500,
      success: false,
      message: "Failed to list tables",
      error: error.message,
    });
  }
} 