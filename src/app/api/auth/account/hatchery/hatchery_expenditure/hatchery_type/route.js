export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import db from "../../../../../../lib/db_connec";
import validateServerToken from "../../../../server_validation";
import isValidRequestFromClient from "../../../../client_validation";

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

    // Query to fetch ENUM values from the 'expense_type' column
    const query = `
        SELECT COLUMN_TYPE 
        FROM INFORMATION_SCHEMA.COLUMNS 
        WHERE TABLE_NAME = 'hatchery_expenditure' 
        AND COLUMN_NAME = 'expense_type' 
        AND TABLE_SCHEMA = DATABASE()
      `;

    const [rows] = await db.execute(query);

    if (rows.length === 0) {
      return NextResponse.json({
        status: 404,
        success: false,
        message: "Column not found",
      });
    }

    // Extract ENUM values
    const enumValues = rows[0].COLUMN_TYPE.match(/'([^']+)'/g).map((value) =>
      value.replace(/'/g, "")
    );

    return NextResponse.json({
      status: 200,
      success: true,
      data: enumValues,
    });
  } catch (error) {
    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while fetching data.",
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
}
