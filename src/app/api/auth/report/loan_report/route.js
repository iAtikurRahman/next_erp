export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import db from "../../../../lib/db_connec";
import validateServerToken from "../../server_validation";
import isValidRequestFromClient from "../../client_validation";
import { syncLoanInterest } from "../../../../lib/syncLoanInterest";

export async function GET(req) {
  try {
    const clientValidation = isValidRequestFromClient(req);
    if (!clientValidation.valid) {
      return NextResponse.json({ status: 401, success: false, message: clientValidation.message });
    }

    await validateServerToken();

    const { searchParams } = new URL(req.url);
    const type = searchParams.get("type");

    if (type === "banks") {
      const [rows] = await db.execute(`
        SELECT DISTINCT b.id, b.account_name AS bank_name
        FROM loan l
        INNER JOIN bank_account b ON l.bank_id = b.id
        WHERE l.is_deleted = 0
        ORDER BY b.account_name ASC
      `);
      return NextResponse.json({ status: 200, success: true, data: rows });
    }

    if (type === "loans") {
      const bankId = searchParams.get("bank_id");
      if (!bankId) {
        return NextResponse.json({ status: 400, success: false, message: "bank_id is required" });
      }
      const [rows] = await db.execute(`
        SELECT id, loan_number, loan_limit, interest_rate
        FROM loan
        WHERE bank_id = ? AND is_deleted = 0
        ORDER BY loan_number ASC
      `, [bankId]);
      return NextResponse.json({ status: 200, success: true, data: rows });
    }

    if (type === "interest") {
      const loanId = searchParams.get("loan_id");
      if (!loanId) {
        return NextResponse.json({ status: 400, success: false, message: "loan_id is required" });
      }

      const [loanRow] = await db.execute(
        `SELECT start_date, end_date, status FROM loan WHERE id = ? AND is_deleted = 0`,
        [loanId]
      );

      const isActive = loanRow.length > 0 && loanRow[0].status === "active";

      if (isActive) {
        const [existingCount] = await db.execute(
          `SELECT COUNT(id) AS cnt FROM loan_cc_interest WHERE loan_id = ? AND is_deleted = 0`,
          [loanId]
        );

        if (existingCount[0]?.cnt > 0) {
          const endDate = loanRow[0].end_date ? loanRow[0].end_date.split("T")[0] || loanRow[0].end_date : null;
          const startDate = loanRow[0].start_date ? loanRow[0].start_date.split("T")[0] || loanRow[0].start_date : null;
          const today = new Date().toISOString().split("T")[0];
          let targetDate = null;

          if (endDate && endDate < today) {
            targetDate = endDate;
          } else {
            targetDate = today;
          }

          if (targetDate && startDate && targetDate >= startDate) {
            await syncLoanInterest(loanId, targetDate);
          }
        }
      }

      const [rows] = await db.execute(`
        SELECT
          id, interest_date,
          day_wise_total_allocation,
          day_wise_total_repayment,
          day_wise_remainig_loan_amount,
          date_wise_interest_amount,
          created_at, updated_at
        FROM loan_cc_interest
        WHERE loan_id = ? AND is_deleted = 0
        ORDER BY interest_date ASC
      `, [loanId]);

      const [summaryRow] = await db.execute(`
        SELECT
          COUNT(id) AS total_days,
          COALESCE(SUM(day_wise_total_allocation), 0) AS total_allocation,
          COALESCE(SUM(day_wise_total_repayment), 0) AS total_repayment,
          COALESCE(SUM(date_wise_interest_amount), 0) AS total_interest
        FROM loan_cc_interest
        WHERE loan_id = ? AND is_deleted = 0
      `, [loanId]);

      const [lastEntry] = await db.execute(`
        SELECT day_wise_remainig_loan_amount
        FROM loan_cc_interest
        WHERE loan_id = ? AND is_deleted = 0
        ORDER BY interest_date DESC LIMIT 1
      `, [loanId]);

      const [loanInfo] = await db.execute(`
        SELECT l.loan_number, l.loan_limit, l.interest_rate, l.outstanding_loan_amount, l.outstanding_interest, b.account_name AS bank_name
        FROM loan l
        LEFT JOIN bank_account b ON l.bank_id = b.id
        WHERE l.id = ? AND l.is_deleted = 0
      `, [loanId]);

      return NextResponse.json({
        status: 200,
        success: true,
        data: rows,
        summary: summaryRow[0]
          ? { ...summaryRow[0], current_remaining: lastEntry[0]?.day_wise_remainig_loan_amount || 0 }
          : { total_days: 0, total_allocation: 0, total_repayment: 0, total_interest: 0, current_remaining: 0 },
        loan: loanInfo[0] || null,
      });
    }

    return NextResponse.json({ status: 400, success: false, message: "Invalid type. Use: banks, loans, interest" });
  } catch (error) {
    console.error("Error fetching loan report data:", error);
    return NextResponse.json({ status: 500, success: false, message: "An error occurred.", error: error.message });
  }
}

export async function POST(req) {
  try {
    const clientValidation = isValidRequestFromClient(req);
    if (!clientValidation.valid) {
      return NextResponse.json({ status: 401, success: false, message: clientValidation.message });
    }

    await validateServerToken();

    const body = await req.json();
    const { loan_id, interest_date } = body;

    if (!loan_id) {
      return NextResponse.json({ status: 400, success: false, message: "loan_id is required" });
    }

    const date = interest_date || new Date().toISOString().split("T")[0];

    await syncLoanInterest(loan_id, date);

    return NextResponse.json({ status: 200, success: true, message: "Interest calculated successfully." });
  } catch (error) {
    console.error("Error calculating interest:", error);
    return NextResponse.json({ status: 500, success: false, message: "An error occurred.", error: error.message });
  }
}
