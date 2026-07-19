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
    const { loan_number, bank_id, loan_limit, interest_rate, yearly_day_count, outstanding_interest, outstanding_loan_amount, start_date, end_date, status, purpose, updated_by, created_by } = body;

    const query = `
      INSERT INTO loan 
      (loan_number, bank_id, loan_limit, interest_rate, yearly_day_count, outstanding_interest, final_created_total_interest, outstanding_loan_amount, start_date, end_date, status, purpose, updated_by, created_by, created_at, updated_at) 
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())`;

    const [result] = await db.execute(query, [
      loan_number, bank_id, loan_limit, interest_rate || 0, yearly_day_count || 0, outstanding_interest || 0, 0, outstanding_loan_amount || 0, start_date, end_date, status || "active", purpose, updated_by, created_by
    ]);

    return NextResponse.json({ status: 200, success: true, message: "Loan created successfully", loanId: result.insertId });
  } catch (error) {
    console.error("Loan creation error:", error);
    return NextResponse.json({ status: 500, success: false, message: "An error occurred while creating the loan.", error: error.message });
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
    const loanId = searchParams.get("id");
    if (!loanId) {
      return NextResponse.json({ status: 400, success: false, message: "Loan ID is required." });
    }

    const { bank_id, loan_limit, interest_rate, yearly_day_count, outstanding_interest, outstanding_loan_amount, start_date, end_date, status, purpose, updated_by } = await req.json();

    const formatDate = (date) => {
      if (date) {
        const formattedDate = new Date(date);
        return formattedDate.toISOString().split("T")[0];
      }
      return null;
    };

    const updateFields = [];
    const updateValues = [];

    if (bank_id) { updateFields.push("bank_id = ?"); updateValues.push(bank_id); }
    if (loan_limit !== undefined && loan_limit !== "") { updateFields.push("loan_limit = ?"); updateValues.push(loan_limit); }
    if (interest_rate !== undefined && interest_rate !== "") { updateFields.push("interest_rate = ?"); updateValues.push(interest_rate); }
    if (yearly_day_count !== undefined && yearly_day_count !== "") { updateFields.push("yearly_day_count = ?"); updateValues.push(yearly_day_count); }
    if (outstanding_interest !== undefined && outstanding_interest !== "") { updateFields.push("outstanding_interest = ?"); updateValues.push(outstanding_interest); }
    if (outstanding_loan_amount !== undefined && outstanding_loan_amount !== "") { updateFields.push("outstanding_loan_amount = ?"); updateValues.push(outstanding_loan_amount); }
    if (status) { updateFields.push("status = ?"); updateValues.push(status); }
    if (purpose !== undefined) { updateFields.push("purpose = ?"); updateValues.push(purpose); }
    if (updated_by) { updateFields.push("updated_by = ?"); updateValues.push(updated_by); }

    const formattedStartDate = formatDate(start_date);
    if (formattedStartDate) { updateFields.push("start_date = ?"); updateValues.push(formattedStartDate); }

    const formattedEndDate = formatDate(end_date);
    if (formattedEndDate) { updateFields.push("end_date = ?"); updateValues.push(formattedEndDate); }

    if (status === "close") {
      const [loanRows] = await db.execute(
        `SELECT outstanding_loan_amount, outstanding_interest, start_date, end_date, bank_id FROM loan WHERE id = ? AND is_deleted = 0`,
        [loanId]
      );

      if (loanRows.length > 0) {
        const loanData = loanRows[0];
        const osAmount = parseFloat(loanData.outstanding_loan_amount || 0);
        const osInterest = parseFloat(loanData.outstanding_interest || 0);
        const startDate = loanData.start_date ? (loanData.start_date.split("T")[0] || loanData.start_date) : null;
        const endDate = loanData.end_date ? (loanData.end_date.split("T")[0] || loanData.end_date) : null;

        const [interestCount] = await db.execute(
          `SELECT COUNT(id) AS cnt FROM loan_cc_interest WHERE loan_id = ? AND is_deleted = 0`,
          [loanId]
        );
        const existingCount = interestCount[0]?.cnt || 0;

        let finalTotalInterest = 0;

        if (osAmount === 0 && existingCount === 0) {
          finalTotalInterest = osInterest;
        } else if (existingCount === 0 && osAmount > 0) {
          if (startDate && endDate) {
            await syncLoanInterest(loanId, endDate);
          }

          const [sumRows] = await db.execute(
            `SELECT COALESCE(SUM(date_wise_interest_amount), 0) AS total_interest FROM loan_cc_interest WHERE loan_id = ? AND is_deleted = 0`,
            [loanId]
          );
          const dayWiseTotal = parseFloat(sumRows[0]?.total_interest || 0);
          finalTotalInterest = dayWiseTotal + osInterest;
        } else if (existingCount > 0) {
          const today = new Date().toISOString().split("T")[0];
          let targetDate = endDate;
          if (endDate && endDate < today) {
            targetDate = endDate;
          } else {
            targetDate = today;
          }

          if (targetDate && startDate && targetDate >= startDate) {
            await syncLoanInterest(loanId, targetDate);
          }

          const [sumRows] = await db.execute(
            `SELECT COALESCE(SUM(date_wise_interest_amount), 0) AS total_interest FROM loan_cc_interest WHERE loan_id = ? AND is_deleted = 0`,
            [loanId]
          );
          const dayWiseTotal = parseFloat(sumRows[0]?.total_interest || 0);
          finalTotalInterest = dayWiseTotal + osInterest;
        }

        updateFields.push("final_created_total_interest = ?");
        updateValues.push(finalTotalInterest);

        if (loanData.bank_id && finalTotalInterest > 0) {
          await db.execute(
            `UPDATE bank_account SET remaining_balance = remaining_balance - ? WHERE id = ?`,
            [finalTotalInterest, loanData.bank_id]
          );
        }
      }
    }

    if (updateFields.length === 0) {
      return NextResponse.json({ status: 400, success: false, message: "No valid fields provided for update." });
    }

    updateValues.push(loanId);

    const query = `UPDATE loan SET ${updateFields.join(", ")} WHERE id = ?`;
    const result = await db.query(query, updateValues);

    if (result.affectedRows === 0) {
      return NextResponse.json({ status: 404, success: false, message: "Loan not found or could not be updated." });
    }

    return NextResponse.json({ status: 200, success: true, message: "Loan updated successfully." });
  } catch (error) {
    console.log("error on db ", error);
    return NextResponse.json({ status: 500, success: false, message: "An error occurred while updating the loan.", error: error.message });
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
    const type = searchParams.get("type");

    if (!type) {
      const page = parseInt(searchParams.get("page"), 10) || 1;
      const limit = parseInt(searchParams.get("limit"), 10) || 10;
      const offset = (page - 1) * limit;

      const query = `
        SELECT 
          l.id, 
          l.loan_number, 
          l.bank_id, 
          l.loan_limit, 
          l.interest_rate,
          l.yearly_day_count,
          l.outstanding_interest, 
          l.final_created_total_interest,
          l.outstanding_loan_amount, 
          l.start_date, 
          l.end_date, 
          l.status, 
          l.purpose, 
          l.updated_by, 
          l.created_by, 
          l.created_at, 
          l.updated_at,
          b.account_name AS bank_name,
          u.name AS created_by_name,
          (SELECT COUNT(id) FROM loan WHERE is_deleted = 0) AS total
        FROM loan l
        LEFT JOIN bank_account b ON l.bank_id = b.id
        LEFT JOIN users u ON u.id = l.created_by
        WHERE l.is_deleted = 0
        ORDER BY l.id DESC
        LIMIT ? OFFSET ?`;

      const [rows] = await db.query(query, [limit, offset]);

      return NextResponse.json({ status: 200, success: true, data: rows });
    } else if (type === "status") {
      const query = `SELECT COLUMN_TYPE FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME = 'loan' AND COLUMN_NAME = 'status' AND TABLE_SCHEMA = DATABASE()`;
      const [rows] = await db.execute(query);

      if (rows.length === 0) {
        return NextResponse.json({ status: 404, success: false, message: "Column not found" });
      }

      const enumValues = rows[0].COLUMN_TYPE.match(/'([^']+)'/g).map((value) => value.replace(/'/g, ""));
      return NextResponse.json({ status: 200, success: true, data: enumValues });
    } else if (type === "loan_id") {
      const currentYear = new Date().getFullYear();
      const currentMonth = String(new Date().getMonth() + 1).padStart(2, "0");
      const [loanRows] = await db.execute("SELECT id FROM loan ORDER BY id DESC LIMIT 1");

      let nextLoanId;
      if (loanRows.length === 0) {
        nextLoanId = `LN${currentYear}${currentMonth}0001`;
      } else {
        const latestId = loanRows[0].id;
        const nextNumber = (latestId + 1).toString().padStart(4, "0");
        nextLoanId = `LN${currentYear}${currentMonth}${nextNumber}`;
      }

      return NextResponse.json({ status: 200, success: true, loanId: nextLoanId });
    } else {
      return NextResponse.json({ status: 400, success: false, message: "Invalid type. Allowed values: status, loan_id" });
    }
  } catch (error) {
    console.error("Error fetching data:", error);
    return NextResponse.json({ status: 500, success: false, message: "An error occurred while fetching data.", error: error.message });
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
    const loanId = searchParams.get("id");
    if (!loanId) {
      return NextResponse.json({ status: 400, success: false, message: "Loan ID is required." });
    }

    const query = `UPDATE loan SET is_deleted = 1 WHERE id = ?`;
    const result = await db.query(query, [loanId]);

    if (result.affectedRows === 0) {
      return NextResponse.json({ status: 404, success: false, message: "Loan not found or could not be deleted." });
    }

    return NextResponse.json({ status: 200, success: true, message: "Loan deleted successfully." });
  } catch (error) {
    console.log("error on db", error);
    return NextResponse.json({ status: 500, success: false, message: "An error occurred while deleting the loan.", error: error.message });
  }
}
