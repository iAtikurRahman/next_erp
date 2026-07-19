export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import db from "../../../../lib/db_connec";
import validateServerToken from "../../server_validation";
import isValidRequestFromClient from "../../client_validation";

export async function GET(req) {
  try {
    const clientValidation = isValidRequestFromClient(req);
    if (!clientValidation.valid) {
      return NextResponse.json({ status: 401, success: false, message: clientValidation.message });
    }

    await validateServerToken();

    const { searchParams } = new URL(req.url);
    const page = parseInt(searchParams.get("page"), 10) || 1;
    const year = searchParams.get("year");
    const month = searchParams.get("month");
    const is_paid = searchParams.get("is_paid");
    const office_id = searchParams.get("office_id");
    const limit = 10;
    const offset = (page - 1) * limit;

    let countSql = `SELECT COUNT(*) AS total FROM payroll WHERE is_deleted = 0`;
    let dataSql = `SELECT p.*, o.name AS office_name, u.name AS created_by_name FROM payroll p LEFT JOIN offices o ON p.office_id = o.id LEFT JOIN users u ON u.id = p.created_by WHERE p.is_deleted = 0`;
    const params = [];

    if (year) {
      countSql += ` AND payroll_year = ?`;
      dataSql += ` AND p.payroll_year = ?`;
      params.push(year);
    }
    if (month) {
      countSql += ` AND payroll_month = ?`;
      dataSql += ` AND p.payroll_month = ?`;
      params.push(month);
    }
    if (is_paid !== null && is_paid !== undefined && is_paid !== "") {
      countSql += ` AND is_paid = ?`;
      dataSql += ` AND p.is_paid = ?`;
      params.push(parseInt(is_paid, 10));
    }
    if (office_id) {
      countSql += ` AND office_id = ?`;
      dataSql += ` AND p.office_id = ?`;
      params.push(office_id);
    }

    const [countRows] = await db.query(countSql, params);
    const total = countRows[0]?.total || 0;
    const totalPages = Math.ceil(total / limit) || 1;

    const [rows] = await db.query(
      dataSql + ` ORDER BY p.payroll_year DESC, p.payroll_month DESC LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    return NextResponse.json({ status: 200, success: true, data: rows, total, totalPages });
  } catch (error) {
    console.error("Error fetching payroll:", error);
    return NextResponse.json({ status: 500, success: false, message: "An error occurred while fetching payroll data.", error: error.message });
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
    const { year, month, amount, created_by } = body;

    if (!year || !month || !amount) {
      return NextResponse.json({ status: 400, success: false, message: "year, month, and amount are required." });
    }

    const [result] = await db.query(
      `INSERT INTO payroll (year, month, amount, created_by, is_deleted) VALUES (?, ?, ?, ?, 0)`,
      [year, month, amount, created_by || null]
    );

    return NextResponse.json({ status: 201, success: true, message: "Payroll created successfully.", id: result.insertId });
  } catch (error) {
    console.error("Error creating payroll:", error);
    return NextResponse.json({ status: 500, success: false, message: "An error occurred while creating payroll.", error: error.message });
  }
}

export async function PUT(req) {
  try {
    const clientValidation = isValidRequestFromClient(req);
    if (!clientValidation.valid) {
      return NextResponse.json({ status: 401, success: false, message: clientValidation.message });
    }

    await validateServerToken();

    const body = await req.json();
    const { id, year, month, amount, updated_by } = body;

    if (!id) {
      return NextResponse.json({ status: 400, success: false, message: "id is required." });
    }

    await db.query(
      `UPDATE payroll SET year = ?, month = ?, amount = ?, updated_by = ? WHERE id = ?`,
      [year, month, amount, updated_by || null, id]
    );

    return NextResponse.json({ status: 200, success: true, message: "Payroll updated successfully." });
  } catch (error) {
    console.error("Error updating payroll:", error);
    return NextResponse.json({ status: 500, success: false, message: "An error occurred while updating payroll.", error: error.message });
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
      return NextResponse.json({ status: 400, success: false, message: "id is required." });
    }

    await db.query(`UPDATE payroll SET is_deleted = 1 WHERE id = ?`, [id]);
    await db.query(`UPDATE payroll_user_history SET is_deleted = 1 WHERE payroll_id = ?`, [id]);

    return NextResponse.json({ status: 200, success: true, message: "Payroll deleted successfully." });
  } catch (error) {
    console.error("Error deleting payroll:", error);
    return NextResponse.json({ status: 500, success: false, message: "An error occurred while deleting payroll.", error: error.message });
  }
}
