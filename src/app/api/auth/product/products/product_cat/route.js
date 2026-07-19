export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import db from "../../../../../lib/db_connec";
import validateServerToken from "../../../server_validation";
import isValidRequestFromClient from "../../../client_validation";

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

    const query = `
      SELECT 
        p.id AS product_cat_id, 
        p.product AS product_cat_name
      FROM products p
      WHERE p.is_deleted != 1
      ORDER BY p.id DESC
    `;

    const [rows] = await db.query(query);

    return NextResponse.json({
      status: 200,
      success: true,
      products: rows,
    });
  } catch (error) {
    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while fetching products.",
      error: error.message,
    });
  }
}
