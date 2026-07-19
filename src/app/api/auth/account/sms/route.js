export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import db from "../../../../lib/db_connec";
import validateServerToken from "../../server_validation";
import isValidRequestFromClient from "../../client_validation";

// GET - Retrieve customers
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

    const [rows] = await db.execute("SELECT id, COUNT(*) OVER() AS total, CAST(name_en AS CHAR) AS name_en, CAST(name_bn AS CHAR) AS name_bn, is_running FROM sms_process ORDER BY id");

    return NextResponse.json({
      status: 200,
      success: true,
      data: rows,
    });

  } catch (error) {
    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while fetching bank accounts.",
      error: error.message,
    });
  }
}

// PUT - Update a customer
export async function PUT(req) {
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

    // Parse request body
    const { id, is_running } = await req.json();

    if (!id || typeof is_running === "undefined") {
      return NextResponse.json({
        status: 400,
        success: false,
        message: "Invalid request. 'id' and 'is_running' are required.",
      });
    }

    // Update query
    const [result] = await db.execute(
      "UPDATE sms_process SET is_running = ? WHERE id = ?",
      [is_running, id]
    );

    if (result.affectedRows === 0) {
      return NextResponse.json({
        status: 404,
        success: false,
        message: "Record not found.",
      });
    }

    return NextResponse.json({
      status: 200,
      success: true,
      message: "Status updated successfully.",
    });

  } catch (error) {
    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while updating status.",
      error: error.message,
    });
  }
}
