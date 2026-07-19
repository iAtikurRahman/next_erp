export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import db from "../../../../../lib/db_connec";
import validateServerToken from "../../../server_validation";
import isValidRequestFromClient from "../../../client_validation";

export async function GET(req) {
  try {
    const clientValidation = isValidRequestFromClient(req);
    if (!clientValidation.valid) {
      return NextResponse.json({ status: 401, success: false, message: clientValidation.message });
    }

    await validateServerToken();

    const { searchParams } = new URL(req.url);
    const payrollId = searchParams.get("payroll_id");

    if (!payrollId) {
      return NextResponse.json({ status: 400, success: false, message: "payroll_id is required." });
    }

    // Fetch payroll data
    const [payrollRows] = await db.query(
      `SELECT p.*, o.name AS office_name FROM payroll p LEFT JOIN offices o ON p.office_id = o.id WHERE p.id = ? AND p.is_deleted = 0`,
      [payrollId]
    );

    if (!payrollRows || payrollRows.length === 0) {
      return NextResponse.json({ status: 404, success: false, message: "Payroll not found." });
    }

    // Fetch user history with user details
    const [userHistory] = await db.query(
      `SELECT puh.*, u.name, u.employee_id, d.name AS designation_name,
              d.payroll_serial_no AS designation_payroll_serial_no,
              di.name AS department_name, di.payroll_serial_no AS department_payroll_serial_no
       FROM payroll_user_history puh
       LEFT JOIN users u ON u.id = puh.user_id
       LEFT JOIN designation d ON d.id = u.designation
       LEFT JOIN department_info di ON di.id = u.department_id
       WHERE puh.payroll_id = ?
       ORDER BY COALESCE(di.payroll_serial_no, 999999) ASC, COALESCE(d.payroll_serial_no, 999999) ASC, puh.gross_salary DESC, u.name ASC`,
      [payrollId]
    );

    return NextResponse.json({
      status: 200,
      success: true,
      payroll: payrollRows[0],
      users: userHistory || [],
    });
  } catch (error) {
    console.error("Error fetching payroll view:", error);
    return NextResponse.json({ status: 500, success: false, message: "An error occurred.", error: error.message });
  }
}
