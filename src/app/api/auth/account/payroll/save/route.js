export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import db from "../../../../../lib/db_connec";
import validateServerToken from "../../../server_validation";
import isValidRequestFromClient from "../../../client_validation";

export async function POST(req) {
  try {
    const clientValidation = isValidRequestFromClient(req);
    if (!clientValidation.valid) {
      return NextResponse.json({ status: 401, success: false, message: clientValidation.message });
    }

    await validateServerToken();

    const body = await req.json();
    const {
      payroll_year,
      payroll_month,
      office_id,
      salary_amount,
      bonus_amount,
      phone_bill_amount,
      tax_amount,
      loan_deduction,
      absent_deduction,
      total_salary_disbursement_amount,
      created_by,
      users,
    } = body;

    if (!payroll_year || !payroll_month) {
      return NextResponse.json({ status: 400, success: false, message: "payroll_year and payroll_month are required." });
    }

    if (!users || !Array.isArray(users) || users.length === 0) {
      return NextResponse.json({ status: 400, success: false, message: "users data is required." });
    }

    const connection = await db.getConnection();
    try {
      await connection.beginTransaction();

      // Insert into payroll table
      const [payrollResult] = await connection.query(
        `INSERT INTO payroll (payroll_year, payroll_month, office_id, salary_amount, bonus_amount, phone_bill_amount, deductions, tax_amount, loan_deduction, absent_deduction_amount, other_amount, total_salary_disbursement_amount, updated_by, created_by) VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?, ?, 0, ?, ?, ?)`,
        [
          payroll_year,
          payroll_month,
          office_id || null,
          salary_amount || 0,
          bonus_amount || 0,
          phone_bill_amount || 0,
          tax_amount || 0,
          loan_deduction || 0,
          absent_deduction || 0,
          total_salary_disbursement_amount || 0,
          created_by || null,
          created_by || null,
        ]
      );

      const payrollId = payrollResult.insertId;

      // Insert into payroll_user_history table for each user
      for (const user of users) {
        await connection.query(
          `INSERT INTO payroll_user_history (payroll_id, user_id, gross_salary, bonus, phone_bill, tax_amount, loan_deduction, absent_deduction_amount, payment_date, updated_by, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, NOW(), ?, ?)`,
          [
            payrollId,
            user.user_id,
            user.gross_salary || 0,
            user.bonus || 0,
            user.phone_bill || 0,
            user.tax_amount || 0,
            user.loan_deduction || 0,
            user.absent_deduction || 0,
            created_by || null,
            created_by || null,
          ]
        );
      }

      await connection.commit();

      return NextResponse.json({ status: 201, success: true, message: "Payroll saved successfully.", payroll_id: payrollId });
    } catch (err) {
      await connection.rollback();
      throw err;
    } finally {
      connection.release();
    }
  } catch (error) {
    console.error("Error saving payroll:", error);
    return NextResponse.json({ status: 500, success: false, message: "An error occurred while saving payroll.", error: error.message });
  }
}
