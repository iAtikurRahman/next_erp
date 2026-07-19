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
    const { loan_id, loan_number, payment_date, paid_amount, remarks, created_by, updated_by } = body;

    const query = `
      INSERT INTO loan_repayment 
      (loan_id, loan_number, payment_date, paid_amount, remarks, updated_by, created_by, created_at, updated_at) 
      VALUES (?, ?, ?, ?, ?, ?, ?, NOW(), NOW())`;

    const [result] = await db.execute(query, [
      loan_id, loan_number, payment_date, paid_amount, remarks || null, updated_by, created_by
    ]);

    await syncLoanInterest(loan_id, payment_date);

    return NextResponse.json({ status: 200, success: true, message: "Repayment created successfully", insertId: result.insertId });
  } catch (error) {
    console.error("Repayment creation error:", error);
    return NextResponse.json({ status: 500, success: false, message: "An error occurred while creating the repayment.", error: error.message });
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
      `SELECT loan_id, payment_date FROM loan_repayment WHERE id = ? AND is_deleted = 0`,
      [id]
    );
    const oldLoanId = oldRows[0]?.loan_id;
    const oldDate = oldRows[0]?.payment_date;

    const { loan_id, loan_number, payment_date, paid_amount, remarks, updated_by } = await req.json();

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
    if (paid_amount !== undefined && paid_amount !== "") { updateFields.push("paid_amount = ?"); updateValues.push(paid_amount); }
    if (remarks !== undefined) { updateFields.push("remarks = ?"); updateValues.push(remarks); }
    if (updated_by) { updateFields.push("updated_by = ?"); updateValues.push(updated_by); }

    const formattedDate = formatDate(payment_date);
    if (formattedDate) { updateFields.push("payment_date = ?"); updateValues.push(formattedDate); }

    if (updateFields.length === 0) {
      return NextResponse.json({ status: 400, success: false, message: "No valid fields provided for update." });
    }

    updateValues.push(id);

    const query = `UPDATE loan_repayment SET ${updateFields.join(", ")} WHERE id = ?`;
    const result = await db.query(query, updateValues);

    if (result.affectedRows === 0) {
      return NextResponse.json({ status: 404, success: false, message: "Repayment not found or could not be updated." });
    }

    // Sync old and new
    const newLoanId = loan_id || oldLoanId;
    const newDate = formattedDate || oldDate;

    if (oldLoanId && oldDate) {
      await syncLoanInterest(oldLoanId, oldDate);
    }
    if (newLoanId && newDate) {
      await syncLoanInterest(newLoanId, newDate);
    }

    return NextResponse.json({ status: 200, success: true, message: "Repayment updated successfully." });
  } catch (error) {
    console.log("error on db ", error);
    return NextResponse.json({ status: 500, success: false, message: "An error occurred while updating the repayment.", error: error.message });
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
    const loanId = searchParams.get("loan_id");

    let whereClauses = ["lr.is_deleted = 0"];
    let whereParams = [];

    if (loanId) {
      whereClauses.push("lr.loan_id = ?");
      whereParams.push(loanId);
    }

    const whereSQL = whereClauses.length > 0 ? `WHERE ${whereClauses.join(" AND ")}` : "";
    const queryParams = [...whereParams, limit, offset];
    const countParams = [...whereParams];

    const query = `
      SELECT 
        lr.id,
        lr.loan_id,
        lr.loan_number,
        lr.payment_date,
        lr.paid_amount,
        lr.remarks,
        lr.created_by,
        lr.created_at,
        lr.updated_at,
        l.status AS loan_status,
        b.account_name AS bank_name,
        u.name AS created_by_name
      FROM loan_repayment lr
      LEFT JOIN loan l ON lr.loan_id = l.id
      LEFT JOIN bank_account b ON l.bank_id = b.id
      LEFT JOIN users u ON u.id = lr.created_by
      ${whereSQL}
      ORDER BY lr.payment_date DESC, lr.id DESC
      LIMIT ? OFFSET ?`;

    const countQuery = `SELECT COUNT(id) AS total FROM loan_repayment lr ${whereSQL}`;

    const [rows] = await db.query(query, queryParams);
    const [countRows] = await db.execute(countQuery, countParams);

    const total = countRows[0]?.total || 0;

    if (rows.length > 0) {
      rows[0].total = total;
    }

    return NextResponse.json({ status: 200, success: true, data: rows });
  } catch (error) {
    console.error("Error fetching repayments:", error);
    return NextResponse.json({ status: 500, success: false, message: "An error occurred while fetching repayments.", error: error.message });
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
      `SELECT loan_id, payment_date FROM loan_repayment WHERE id = ? AND is_deleted = 0`,
      [id]
    );

    const query = `UPDATE loan_repayment SET is_deleted = 1 WHERE id = ?`;
    const result = await db.query(query, [id]);

    if (result.affectedRows === 0) {
      return NextResponse.json({ status: 404, success: false, message: "Repayment not found or could not be deleted." });
    }

    if (rows[0]?.loan_id && rows[0]?.payment_date) {
      await syncLoanInterest(rows[0].loan_id, rows[0].payment_date);
    }

    return NextResponse.json({ status: 200, success: true, message: "Repayment deleted successfully." });
  } catch (error) {
    console.log("error on db", error);
    return NextResponse.json({ status: 500, success: false, message: "An error occurred while deleting the repayment.", error: error.message });
  }
}
