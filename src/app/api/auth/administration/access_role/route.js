export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import db from "../../../../lib/db_connec";
import validateServerToken from "../../server_validation";
import isValidRequestFromClient from "../../client_validation";

// GET all access roles from the `access` table
export async function GET(req) {
  try {
    const clientValidation = await isValidRequestFromClient(req);
    if (!clientValidation.valid) {
      return NextResponse.json(
        { success: false, message: clientValidation.message },
        { status: 401 }
      );
    }

    await validateServerToken();

    const [rows] = await db.execute(
      `SELECT id, name FROM access ORDER BY id ASC`
    );

    return NextResponse.json(
      { success: true, data: rows },
      { status: 200 }
    );
  } catch (error) {
    console.error("Error fetching access roles:", error);
    return NextResponse.json(
      { success: false, message: "Failed to fetch access roles.", error: error.message },
      { status: 500 }
    );
  }
}
