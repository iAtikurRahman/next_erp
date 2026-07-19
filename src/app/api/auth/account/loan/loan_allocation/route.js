export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import db from "../../../../../lib/db_connec";
import validateServerToken from "../../../server_validation";
import isValidRequestFromClient from "../../../client_validation";
import { syncLoanInterest } from "../../../../../lib/syncLoanInterest";

export async function POST(req) {
  try {
    const clientValidation = isValidRequestFromClient(req);
    if (!clientValidation.valid) {
      return NextResponse.json({ status: 401, success: false, message: clientValidation.message });
    }

    await validateServerToken();

    const body = await req.json();
    const { loan_id, loan_number, loan_allocation_date, loan_amount, created_by, updated_by } = body;

    const query = `
      INSERT INTO loan_allocation 
      (loan_id, loan_number, loan_allocation_date, loan_amount, updated_by, created_by, created_at, updated_at) 
      VALUES (?, ?, ?, ?, ?, ?, NOW(), NOW())`;

    const [result] = await db.execute(query, [
      loan_id, loan_number, loan_allocation_date, loan_amount, updated_by, created_by
    ]);

    await syncLoanInterest(loan_id, loan_allocation_date);

    return NextResponse.json({ status: 200, success: true, message: "Loan allocation created successfully", insertId: result.insertId });
  } catch (error) {
    console.error("Loan allocation creation error:", error);
    return NextResponse.json({ status: 500, success: false, message: "An error occurred while creating the loan allocation.", error: error.message });
  }
}

export async function PATCH(req) {
  try {
    const clientValidation = isValidRequestFromClient(req);
    if (!clientValidation.valid) {
      return NextResponse.json({ status: 401, success: false, message: clientValidation.message });
    }

    await validateServerToken();

    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ status: 400, success: false, message: "ID is required." });
    }

    // Get old data before update
    const [oldRows] = await db.execute(
      `SELECT loan_id, loan_allocation_date FROM loan_allocation WHERE id = ? AND is_deleted = 0`,
      [id]
    );
    const oldLoanId = oldRows[0]?.loan_id;
    const oldDate = oldRows[0]?.loan_allocation_date;

    const { loan_id, loan_number, loan_allocation_date, loan_amount, updated_by } = await req.json();

    const formatDate = (date) => {
      if (date) {
        const formattedDate = new Date(date);
        return formattedDate.toISOString().split("T")[0];
      }
      return null;
    };

    const updateFields = [];
    const updateValues = [];

    if (loan_id) { updateFields.push("loan_id = ?"); updateValues.push(loan_id); }
    if (loan_number) { updateFields.push("loan_number = ?"); updateValues.push(loan_number); }
    if (loan_amount !== undefined && loan_amount !== "") { updateFields.push("loan_amount = ?"); updateValues.push(loan_amount); }
    if (updated_by) { updateFields.push("updated_by = ?"); updateValues.push(updated_by); }

    const formattedDate = formatDate(loan_allocation_date);
    if (formattedDate) { updateFields.push("loan_allocation_date = ?"); updateValues.push(formattedDate); }

    if (updateFields.length === 0) {
      return NextResponse.json({ status: 400, success: false, message: "No valid fields provided for update." });
    }

    updateValues.push(id);

    const query = `UPDATE loan_allocation SET ${updateFields.join(", ")} WHERE id = ?`;
    const result = await db.query(query, updateValues);

    if (result.affectedRows === 0) {
      return NextResponse.json({ status: 404, success: false, message: "Loan allocation not found or could not be updated." });
    }

    // Sync new values
    const newLoanId = loan_id || oldLoanId;
    const newDate = formattedDate || oldDate;

    if (oldLoanId && oldDate) {
      await syncLoanInterest(oldLoanId, oldDate);
    }
    if (newLoanId && newDate) {
      await syncLoanInterest(newLoanId, newDate);
    }
    // If loan_id changed, also sync old loan_id's old date
    if (oldLoanId && oldDate && oldLoanId !== newLoanId) {
      await syncLoanInterest(oldLoanId, oldDate);
    }

    return NextResponse.json({ status: 200, success: true, message: "Loan allocation updated successfully." });
  } catch (error) {
    console.log("error on db ", error);
    return NextResponse.json({ status: 500, success: false, message: "An error occurred while updating the loan allocation.", error: error.message });
  }
}

export async function GET(req) {
  try {
    const clientValidation = isValidRequestFromClient(req);
    if (!clientValidation.valid) {
      return NextResponse.json({ status: 401, success: false, message: clientValidation.message });
    }

    await validateServerToken();

    const { searchParams } = new URL(req.url);
    const page = parseInt(searchParams.get("page"), 10) || 1;
    const limit = parseInt(searchParams.get("limit"), 10) || 10;
    const offset = (page - 1) * limit;

    const query = `
      SELECT 
        la.id,
        la.loan_id,
        la.loan_number,
        la.loan_allocation_date,
        la.loan_amount,
        la.created_by,
        la.created_at,
        la.updated_at,
        la.updated_by,
        l.status AS loan_status,
        b.id AS bank_id, b.account_name AS bank_name,
        u.name AS created_by_name
      FROM loan_allocation la
      LEFT JOIN loan l ON la.loan_id = l.id
      LEFT JOIN bank_account b ON l.bank_id = b.id
      LEFT JOIN users u ON u.id = la.created_by
      WHERE la.is_deleted = 0
      ORDER BY la.id DESC
      LIMIT ? OFFSET ?`;

    const countQuery = `SELECT COUNT(id) AS total FROM loan_allocation WHERE is_deleted = 0`;

    const [rows] = await db.query(query, [limit, offset]);
    const [countRows] = await db.execute(countQuery);

    const total = countRows[0]?.total || 0;

    if (rows.length > 0) {
      rows[0].total = total;
    }

    return NextResponse.json({ status: 200, success: true, data: rows });
  } catch (error) {
    console.error("Error fetching loan allocations:", error);
    return NextResponse.json({ status: 500, success: false, message: "An error occurred while fetching loan allocations.", error: error.message });
  }
}

export async function DELETE(req) {
  try {
    const clientValidation = isValidRequestFromClient(req);
    if (!clientValidation.valid) {
      return NextResponse.json({ status: 401, success: false, message: clientValidation.message });
    }

    await validateServerToken();

    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ status: 400, success: false, message: "ID is required." });
    }

    // Get loan_id and date before soft delete
    const [rows] = await db.execute(
      `SELECT loan_id, loan_allocation_date FROM loan_allocation WHERE id = ? AND is_deleted = 0`,
      [id]
    );

    const query = `UPDATE loan_allocation SET is_deleted = 1 WHERE id = ?`;
    const result = await db.query(query, [id]);

    if (result.affectedRows === 0) {
      return NextResponse.json({ status: 404, success: false, message: "Loan allocation not found or could not be deleted." });
    }

    if (rows[0]?.loan_id && rows[0]?.loan_allocation_date) {
      await syncLoanInterest(rows[0].loan_id, rows[0].loan_allocation_date);
    }

    return NextResponse.json({ status: 200, success: true, message: "Loan allocation deleted successfully." });
  } catch (error) {
    console.log("error on db", error);
    return NextResponse.json({ status: 500, success: false, message: "An error occurred while deleting the loan allocation.", error: error.message });
  }
}
