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

    // Query to fetch all supplier IDs and names
    const query = `
      SELECT 
        id, 
        supplier_id, 
        supplier_organization_name 
      FROM supplier 
      ORDER BY id DESC`;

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
      message: "An error occurred while fetching supplier records.",
      error: error.message,
    });
  }
}
