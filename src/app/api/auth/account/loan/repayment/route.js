export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import db from "../../../../../lib/db_connec";
import validateServerToken from "../../../server_validation";
import isValidRequestFromClient from "../../../client_validation";
// export async function POST(req) {
//   try {
//     // Validate the client request token
//     const clientValidation = isValidRequestFromClient(req);
//     if (!clientValidation.valid) {
//       return NextResponse.json({
//         status: 401,
//         success: false,
//         message: clientValidation.message,
//       });
//     }

//     // Validate the server token
//     await validateServerToken();

//     // Parse JSON data
//     const body = await req.json();

//     // Destructure the fields from the request body
//     const {
//       loan_number,
//       paid_amount,
//       remaining_balance,
//       payment_date,
//       payment_status,
//       remarks,
//       is_deleted,
//       updated_by,
//       created_by,
//     } = body;

//     // Log the data for debugging
//     console.log("Repayment data:", {
//       loan_number,
//       paid_amount,
//       remaining_balance,
//       payment_date,
//       payment_status,
//       remarks,
//       is_deleted,
//       updated_by,
//       created_by,
//     });

//     // Get loan_id from loan_number
//     const [loanResult] = await db.execute(
//       "SELECT id FROM loan WHERE loan_number = ?",
//       [loan_number]
//     );

//     if (!loanResult || loanResult.length === 0) {
//       return NextResponse.json({
//         status: 404,
//         success: false,
//         message: "Loan not found with the provided loan number.",
//       });
//     }

//     const loan_id = loanResult[0].id;

//     // Prepare SQL query for insertion
//     const query = `
//       INSERT INTO loan_repayments (
//         loan_id,
//         payment_date,
//         amount_paid,
//         remaining_balance,
//         payment_status,
//         remarks,
//         updated_by,
//         created_by,
//         created_at,
//         updated_at
//       )
//       VALUES (?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())
//     `;

//     const [result] = await db.execute(query, [
//       loan_id,
//       payment_date,
//       paid_amount,
//       remaining_balance,
//       payment_status,
//       remarks,
//       updated_by,
//       created_by,
//     ]);

//     // Return success response
//     return NextResponse.json({
//       status: 200,
//       success: true,
//       message: "Loan repayment record created successfully",
//       repaymentId: result.insertId,
//     });
//   } catch (error) {
//     console.error("Loan repayment creation error:", error);
//     return NextResponse.json({
//       status: 500,
//       success: false,
//       message: "An error occurred while creating the loan repayment record.",
//       error: error.message,
//     });
//   }
// }
export async function POST(req) {
  // Get database connection for transaction
  const connection = await db.getConnection();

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
      paid_amount,
      remaining_balance,
      payment_date,
      payment_status,
      remarks,
      is_deleted,
      updated_by,
      created_by,
    } = body;

    // Log the data for debugging
    console.log("Repayment data:", {
      loan_number,
      paid_amount,
      remaining_balance,
      payment_date,
      payment_status,
      remarks,
      is_deleted,
      updated_by,
      created_by,
    });

    // Begin transaction
    await connection.beginTransaction();

    // Get loan_id and current total_amount_paid from loan_number
    const [loanResult] = await connection.execute(
      "SELECT id, total_amount_paid FROM loan WHERE loan_number = ?",
      [loan_number]
    );

    if (!loanResult || loanResult.length === 0) {
      return NextResponse.json({
        status: 404,
        success: false,
        message: "Loan not found with the provided loan number.",
      });
    }

    const loan_id = loanResult[0].id;
    const current_total_paid = parseFloat(loanResult[0].total_amount_paid) || 0;
    const new_total_paid = current_total_paid + parseFloat(paid_amount);

    // Prepare SQL query for inserting repayment
    const repaymentQuery = `
      INSERT INTO loan_repayments (
        loan_id, 
        payment_date, 
        amount_paid, 
        remaining_balance, 
        payment_status, 
        remarks, 
        updated_by, 
        created_by, 
        created_at, 
        updated_at
      ) 
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())
    `;

    const [repaymentResult] = await connection.execute(repaymentQuery, [
      loan_id,
      payment_date,
      paid_amount,
      remaining_balance,
      payment_status,
      remarks,
      updated_by,
      created_by,
    ]);

    // Update total_amount_paid in loan table
    const updateLoanQuery = `
      UPDATE loan 
      SET total_amount_paid = ?, 
          updated_by = ?, 
          updated_at = NOW() 
      WHERE id = ?
    `;

    await connection.execute(updateLoanQuery, [
      new_total_paid,
      updated_by,
      loan_id,
    ]);

    // Commit the transaction
    await connection.commit();

    // Return success response
    return NextResponse.json({
      status: 200,
      success: true,
      message: "Loan repayment record created successfully",
      repaymentId: repaymentResult.insertId,
      updatedTotalPaid: new_total_paid,
    });
  } catch (error) {
    // Rollback transaction on error
    await connection.rollback();

    console.error("Loan repayment creation error:", error);
    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while creating the loan repayment record.",
      error: error.message,
    });
  } finally {
    // Release the connection
    connection.release();
  }
}
export async function PUT(req) {
  // Get database connection for transaction
  const connection = await db.getConnection();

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
    const repayment_db_id = searchParams.get("id");

    // Parse JSON data
    const body = await req.json();

    // Destructure the fields from the request body
    const {
      loan_number,
      paid_amount,
      remaining_balance,
      payment_date,
      payment_status,
      remarks,
      updated_by,
    } = body;

    // Format the date to MySQL compatible format (YYYY-MM-DD)
    const formattedPaymentDate = new Date(payment_date)
      .toISOString()
      .split("T")[0];

    console.log("Updating repayment data:", {
      repayment_db_id,
      loan_number,
      paid_amount,
      remaining_balance,
      payment_date,
      formattedPaymentDate,
      payment_status,
      remarks,
      updated_by,
    });

    if (!repayment_db_id) {
      return NextResponse.json({
        status: 400,
        success: false,
        message: "Repayment ID is required for updates.",
      });
    }

    // Begin transaction
    await connection.beginTransaction();

    // Get loan_id and current total_amount_paid from loan_number
    const [loanResult] = await connection.execute(
      "SELECT id, total_amount_paid FROM loan WHERE loan_number = ?",
      [loan_number]
    );
    const [repayment_result] = await connection.execute(
      "SELECT id, amount_paid FROM loan_repayments WHERE id = ?",
      [repayment_db_id]
    );

    if (!loanResult || loanResult.length === 0) {
      return NextResponse.json({
        status: 404,
        success: false,
        message: "Loan not found with the provided loan number.",
      });
    }

    const loan_id = loanResult[0].id;
    const current_total_paid = parseFloat(loanResult[0].total_amount_paid) || 0;
    const original_paid_amount =
      parseFloat(repayment_result[0].amount_paid) || 0;
    // Calculate the difference between new and original paid amount
    const payment_difference =
      parseFloat(paid_amount) - parseFloat(original_paid_amount);
    const new_total_paid = current_total_paid + payment_difference;
    // Prepare SQL query for updating repayment
    const repaymentQuery = `
      UPDATE loan_repayments 
      SET 
        payment_date = ?, 
        amount_paid = ?, 
        remaining_balance = ?, 
        payment_status = ?, 
        remarks = ?, 
        updated_by = ?, 
        updated_at = NOW()
      WHERE id = ?
    `;

    const [repaymentResult] = await connection.execute(repaymentQuery, [
      formattedPaymentDate, // Use the formatted date
      paid_amount,
      remaining_balance,
      payment_status,
      remarks,
      updated_by,
      repayment_db_id,
    ]);

    if (repaymentResult.affectedRows === 0) {
      await connection.rollback();
      return NextResponse.json({
        status: 404,
        success: false,
        message: "Repayment record not found with the provided ID.",
      });
    }

    // Update total_amount_paid in loan table
    const updateLoanQuery = `
      UPDATE loan 
      SET total_amount_paid = ?, 
          updated_by = ?, 
          updated_at = NOW() 
      WHERE id = ?
    `;

    await connection.execute(updateLoanQuery, [
      new_total_paid,
      updated_by,
      loan_id,
    ]);

    // Commit the transaction
    await connection.commit();

    // Return success response
    return NextResponse.json({
      status: 200,
      success: true,
      message: "Loan repayment record updated successfully",
      updatedTotalPaid: new_total_paid,
    });
  } catch (error) {
    // Rollback transaction on error
    await connection.rollback();

    console.error("Loan repayment update error:", error);
    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while updating the loan repayment record.",
      error: error.message,
    });
  } finally {
    // Release the connection
    connection.release();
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

    if (type === "payment_status") {
      // Query to fetch ENUM values dynamically for the payment_status column in loan_repayments
      const query = `
        SELECT COLUMN_TYPE 
        FROM INFORMATION_SCHEMA.COLUMNS 
        WHERE TABLE_NAME = 'loan_repayments' 
        AND COLUMN_NAME = 'payment_status' 
        AND TABLE_SCHEMA = DATABASE()
      `;

      const [rows] = await db.execute(query);

      if (rows.length === 0) {
        return NextResponse.json({
          status: 404,
          success: false,
          message:
            "Column 'payment_status' not found in 'loan_repayments' table",
        });
      }

      // Extract ENUM values from COLUMN_TYPE (which is like "enum('on time','late','missed')")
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
        message: "Invalid type. Allowed values: payment_status, loan_id",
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
    const repayment_id = searchParams.get("id");

    // Check if the loan id is provided
    if (!repayment_id) {
      return NextResponse.json({
        status: 400,
        success: false,
        message: "Loan ID is required.",
      });
    }

    // Construct the delete query
    const query = `
      DELETE FROM loan_repayments
      WHERE id = ?;
    `;

    // Execute the query
    const result = await db.query(query, [repayment_id]);

    // Check if the loan was deleted successfully
    if (result.affectedRows === 0) {
      return NextResponse.json({
        status: 404,
        success: false,
        message: "loan_repayments not found or could not be deleted.",
      });
    }

    return NextResponse.json({
      status: 200,
      success: true,
      message: "loan_repayments deleted successfully.",
    });
  } catch (error) {
    console.log("error on db", error);
    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while deleting the loan_repayments.",
      error: error.message,
    });
  }
}
