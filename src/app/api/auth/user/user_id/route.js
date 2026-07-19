export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import db from "../../../../lib/db_connec";
import validateServerToken from "../../server_validation";
import isValidRequestFromClient from "../../client_validation";

export async function GET(req) {
  try {
    // Validate the client request token (if needed)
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

    // Query to fetch the latest `id` from the users table (ordered by the `id` column in descending order)
    const query = "SELECT id FROM users ORDER BY id DESC LIMIT 1"; // Query to fetch the last row based on auto-increment `id`
    const [rows] = await db.execute(query);
    console.log("Fetched rows:", rows); // Debug log for the fetched rows

    if (rows.length === 0) {
      // If the table is empty, return a default "EMP0001" (start from 1)
      return NextResponse.json({
        status: 200,
        success: true,
        latestId: "emp0001", // Default starting point for employee_id
      });
    }

    // Ensure we're getting the last row (since it's ordered DESC)
    const latestIdFromDb = rows[0].id; // The highest `id` from the sorted list (DESC)
    console.log("Latest id fetched from db:", latestIdFromDb); // Log the fetched `id`

    // Generate the next employee_id by incrementing the `id` by 1 and padding it to 4 digits
    const nextEmployeeId = "emp" + String(latestIdFromDb + 1).padStart(4, "0");
    console.log("Next employee_id to be assigned:", nextEmployeeId); // Log the next employee_id

    // Send back the next employee_id
    return NextResponse.json({
      status: 200,
      success: true,
      latestId: nextEmployeeId, // Return the next employee_id
    });
  } catch (error) {
    console.error("Error fetching latest employee ID:", error);
    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while fetching the latest employee ID.",
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
}
