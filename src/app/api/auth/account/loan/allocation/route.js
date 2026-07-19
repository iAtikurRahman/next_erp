export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import db from "../../../../../lib/db_connec";
import validateServerToken from "../../../server_validation";
import isValidRequestFromClient from "../../../client_validation";

export async function POST(req) {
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

    // Parse JSON data
    const body = await req.json();

    // Destructure the fields from the request body
    const {
      loan_number,
      bank_id,
      loan_amount,
      interest_rate,
      loan_tenure,
      start_date,
      end_date,
      monthly_payment_amount,
      total_payable_amount,
      purpose,
      status,
      updated_by,
      created_by,
    } = body;

    // Log the data for debugging
    console.log("Loan data:", {
      loan_number,
      bank_id,
      loan_amount,
      interest_rate,
      loan_tenure,
      start_date,
      end_date,
      monthly_payment_amount,
      total_payable_amount,
      purpose,
      status,
      updated_by,
      created_by,
    });

    // Prepare SQL query for insertion
    const query = `
      INSERT INTO loan 
      (loan_number, bank_id, loan_amount, interest_rate, loan_term_months, start_date, end_date, status, monthly_payment_amount,total_payable_amount, purpose, updated_by, created_by, created_at, updated_at) 
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())`;

    const [result] = await db.execute(query, [
      loan_number,
      bank_id,
      loan_amount,
      interest_rate,
      loan_tenure,
      start_date,
      end_date,
      status,
      monthly_payment_amount,
      total_payable_amount,
      purpose,
      updated_by,
      created_by,
    ]);

    // Return success response
    return NextResponse.json({
      status: 200,
      success: true,
      message: "Loan record created successfully",
      loanId: result.insertId,
    });
  } catch (error) {
    console.error("Loan creation error:", error);
    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while creating the Loan record.",
      error: error.message,
    });
  }
}
export async function PATCH(req) {
  console.log("calling patch");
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

    // Extract the loan id from the query parameter
    const { searchParams } = new URL(req.url);
    const loanId = searchParams.get("id");

    // Check if the loan id is provided
    if (!loanId) {
      return NextResponse.json({
        status: 400,
        success: false,
        message: "Loan ID is required.",
      });
    }

    // Parse the request body for updated loan allocation data
    const {
      bank_id,
      loan_amount,
      interest_rate,
      loan_tenure,
      start_date,
      end_date,
      status,
      monthly_payment_amount,
      total_payable_amount,
      purpose,
      updated_by,
    } = await req.json();
    console.log("Parsed request body:", {
      bank_id,
      loan_amount,
      interest_rate,
      loan_tenure,
      start_date,
      end_date,
      status,
      monthly_payment_amount,
      total_payable_amount,
      purpose,
      updated_by,
    });

    // Convert dates to 'YYYY-MM-DD' format if present
    const formatDate = (date) => {
      if (date) {
        const formattedDate = new Date(date);
        return formattedDate.toISOString().split("T")[0]; // Returns 'YYYY-MM-DD'
      }
      return null;
    };

    const formattedStartDate = formatDate(start_date);
    const formattedEndDate = formatDate(end_date);

    // Prepare the fields to update, only update fields that are provided
    const updateFields = [];
    const updateValues = [];

    if (bank_id) {
      updateFields.push("bank_id = ?");
      updateValues.push(bank_id);
    }

    if (loan_amount) {
      updateFields.push("loan_amount = ?");
      updateValues.push(loan_amount);
    }

    if (interest_rate) {
      updateFields.push("interest_rate = ?");
      updateValues.push(interest_rate);
    }

    if (loan_tenure) {
      updateFields.push("loan_term_months = ?");
      updateValues.push(loan_tenure);
    }

    if (formattedStartDate) {
      updateFields.push("start_date = ?");
      updateValues.push(formattedStartDate);
    }

    if (formattedEndDate) {
      updateFields.push("end_date = ?");
      updateValues.push(formattedEndDate);
    }

    if (status) {
      updateFields.push("status = ?");
      updateValues.push(status);
    }

    if (monthly_payment_amount) {
      updateFields.push("monthly_payment_amount = ?");
      updateValues.push(monthly_payment_amount);
    }
    console.log("monthly pable am", monthly_payment_amount);
    if (total_payable_amount) {
      updateFields.push("total_payable_amount = ?");
      updateValues.push(total_payable_amount);
    }

    if (purpose) {
      updateFields.push("purpose = ?");
      updateValues.push(purpose);
    }

    if (updated_by) {
      updateFields.push("updated_by = ?");
      updateValues.push(updated_by);
    }

    // If no fields to update, return a 400 error
    if (updateFields.length === 0) {
      return NextResponse.json({
        status: 400,
        success: false,
        message: "No valid fields provided for update.",
      });
    }

    // Add the loanId to the end of the update values
    updateValues.push(loanId);

    // Construct the dynamic query
    const query = `
      UPDATE loan
      SET 
        ${updateFields.join(", ")}
      WHERE 
        id = ?;
    `;

    const result = await db.query(query, updateValues);

    // Check if the loan was updated successfully
    console.log("calling patch", query);
    if (result.affectedRows === 0) {
      return NextResponse.json({
        status: 404,
        success: false,
        message: "Loan allocation not found or could not be updated.",
      });
    }

    return NextResponse.json({
      status: 200,
      success: true,
      message: "Loan allocation updated successfully.",
    });
  } catch (error) {
    console.log("erro on db ", error);
    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while updating the loan allocation.",
      error: error.message,
    });
  }
}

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

    // Extract query parameters to determine what data to fetch
    const { searchParams } = new URL(req.url);
    const type = searchParams.get("type");

    if (!type) {
      return NextResponse.json({
        status: 400,
        success: false,
        message: "Missing required query parameter: type",
      });
    }

    if (type === "status") {
      // Query to fetch ENUM values dynamically
      const query = `
        SELECT COLUMN_TYPE 
        FROM INFORMATION_SCHEMA.COLUMNS 
        WHERE TABLE_NAME = 'loan' 
        AND COLUMN_NAME = 'status' 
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

      // Extract ENUM values from COLUMN_TYPE (which is like "enum('active','paid','defaulted','close')")
      const enumValues = rows[0].COLUMN_TYPE.match(/'([^']+)'/g).map((value) =>
        value.replace(/'/g, "")
      );

      return NextResponse.json({
        status: 200,
        success: true,
        data: enumValues,
      });
    } else if (type === "loan_id") {
      console.log("getting loan id");
      // Get current year and month
      const currentYear = new Date().getFullYear();
      const currentMonth = String(new Date().getMonth() + 1).padStart(2, "0");

      // Query to fetch the latest id from the loan table
      const loanQuery = "SELECT id FROM loan ORDER BY id DESC LIMIT 1";
      const [loanRows] = await db.execute(loanQuery);

      let nextLoanId;

      if (loanRows.length === 0) {
        // If no record exists, start from 0001
        nextLoanId = `LN${currentYear}${currentMonth}0001`;
      } else {
        // Increment the ID
        const latestId = loanRows[0].id;
        const nextNumber = (latestId + 1).toString().padStart(4, "0");
        nextLoanId = `LN${currentYear}${currentMonth}${nextNumber}`;
      }
      console.log("loan id ", nextLoanId);
      return NextResponse.json({
        status: 200,
        success: true,
        loanId: nextLoanId,
      });
    } else {
      return NextResponse.json({
        status: 400,
        success: false,
        message: "Invalid type. Allowed values: status, loan_id",
      });
    }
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
export async function DELETE(req) {
  console.log("calling delete");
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

    // Extract the loan id from the query parameter
    const { searchParams } = new URL(req.url);
    const loanId = searchParams.get("id");

    // Check if the loan id is provided
    if (!loanId) {
      return NextResponse.json({
        status: 400,
        success: false,
        message: "Loan ID is required.",
      });
    }

    // Soft delete - set is_deleted = 1
    const query = `
      UPDATE loan SET is_deleted = 1
      WHERE id = ?;
    `;

    // Execute the query
    const result = await db.query(query, [loanId]);

    // Check if the loan was deleted successfully
    if (result.affectedRows === 0) {
      return NextResponse.json({
        status: 404,
        success: false,
        message: "Loan allocation not found or could not be deleted.",
      });
    }

    return NextResponse.json({
      status: 200,
      success: true,
      message: "Loan allocation deleted successfully.",
    });
  } catch (error) {
    console.log("error on db", error);
    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while deleting the loan allocation.",
      error: error.message,
    });
  }
}
