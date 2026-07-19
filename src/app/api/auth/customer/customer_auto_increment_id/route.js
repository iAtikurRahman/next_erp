export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import validateServerToken from "../../server_validation";
import isValidRequestFromClient from "../../client_validation";
import db from "../../../../lib/db_connec";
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

    // Get current year and month
    const currentYear = new Date().getFullYear();
    const currentMonth = String(new Date().getMonth() + 1).padStart(2, "0");

    // Query to fetch the latest customer id
    const customerQuery = "SELECT id FROM customer ORDER BY id DESC LIMIT 1";
    const [customerRows] = await db.execute(customerQuery);

    let nextCustomerId;

    if (customerRows.length === 0) {
      // If no record exists, start from 0001
      nextCustomerId = `C${currentYear}${currentMonth}0001`;
    } else {
      //   // Extract the numeric part from the latest customer_id
      //   const latestCustomerId = customerRows[0].id;
      //   const latestNumber = latestCustomerId.slice(-4); // Get the last 4 digits
      //   const nextNumber = (parseInt(latestNumber) + 1)
      //     .toString()
      //     .padStart(4, "0");
      //   nextCustomerId = `C${currentYear}${currentMonth}${nextNumber}`;

      const latestId = customerRows[0].id;
      const nextNumber = (latestId + 1).toString().padStart(4, "0");
      nextCustomerId = `C${currentYear}${currentMonth}${nextNumber}`;
    }

    console.log("customer id ", nextCustomerId);
    return NextResponse.json({
      status: 200,
      success: true,
      customerId: nextCustomerId,
    });
  } catch (error) {
    console.error("Error fetching data:", error);
    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while fetching data.",
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
}
