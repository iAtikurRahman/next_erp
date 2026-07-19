export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import db from "../../../../lib/db_connec";
import validateServerToken from "../../server_validation";
import isValidRequestFromClient from "../../client_validation";

export async function POST(req) {
  try {
    const clientValidation = isValidRequestFromClient(req);
    if (!clientValidation.valid) {
      return NextResponse.json({
        status: 401,
        success: false,
        message: clientValidation.message,
      });
    }

    await validateServerToken();

    const { name, payroll_serial_no, created_by } = await req.json();

    if (!name || !created_by) {
      return NextResponse.json({
        status: 400,
        success: false,
        message: "Department name and created_by are required.",
      });
    }

    const query = `
      INSERT INTO department_info (name, payroll_serial_no, is_deleted, created_by, created_at) 
      VALUES (?, ?, 0, ?, NOW())`;

    const [result] = await db.execute(query, [name.trim(), payroll_serial_no || null, created_by]);

    return NextResponse.json({
      status: 200,
      success: true,
      message: "Department created successfully",
      departmentId: result.insertId,
    });
  } catch (error) {
    console.error("Department creation error:", error);
    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while creating the department.",
      error: error.message,
    });
  }
}

export async function GET(req) {
  try {
    const clientValidation = isValidRequestFromClient(req);
    if (!clientValidation.valid) {
      return NextResponse.json({
        status: 401,
        success: false,
        message: clientValidation.message,
      });
    }

    await validateServerToken();

    const { searchParams } = new URL(req.url);
    const page = parseInt(searchParams.get("page")) || 1;
    const limit = parseInt(searchParams.get("limit")) || 10;
    const search = searchParams.get("search") || "";
    const offset = (page - 1) * limit;

    let searchCondition = "WHERE is_deleted = 0";
    let params = [];
    if (search) {
      searchCondition += ` AND name LIKE ?`;
      params.push(`%${search}%`);
    }

    const countQuery = `SELECT COUNT(*) AS total FROM department_info ${searchCondition}`;
    const [countResult] = await db.query(countQuery, params);
    const total = countResult[0].total || 0;

    const query = `
      SELECT 
        id, name, payroll_serial_no, is_deleted, updated_by, updated_at, created_by, created_at,
        (SELECT COUNT(*) FROM department_info WHERE is_deleted = 0) AS total
      FROM department_info
      ${searchCondition}
      ORDER BY id DESC
      LIMIT ? OFFSET ?`;

    const [departments] = await db.query(query, [...params, limit, offset]);

    console.log("Department GET - found:", departments.length, "records");

    return NextResponse.json({
      status: 200,
      success: true,
      message: "Departments retrieved successfully",
      data: departments,
    });
  } catch (error) {
    console.error("Department fetch error:", error);
    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while fetching departments.",
      error: error.message,
    });
  }
}

export async function PATCH(req) {
  try {
    const clientValidation = isValidRequestFromClient(req);
    if (!clientValidation.valid) {
      return NextResponse.json({
        status: 401,
        success: false,
        message: clientValidation.message,
      });
    }

    await validateServerToken();

    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json({
        status: 400,
        success: false,
        message: "Department ID is required.",
      });
    }

    const { name, payroll_serial_no, updated_by } = await req.json();

    if (!updated_by) {
      return NextResponse.json({
        status: 400,
        success: false,
        message: "The 'updated_by' field is required.",
      });
    }

    if (!name || !name.trim()) {
      return NextResponse.json({
        status: 400,
        success: false,
        message: "Department name is required.",
      });
    }

    const query = `
      UPDATE department_info 
      SET name = ?, payroll_serial_no = ?, updated_by = ?, updated_at = NOW()
      WHERE id = ?`;

    const [result] = await db.execute(query, [name.trim(), payroll_serial_no || null, updated_by, id]);

    if (result.affectedRows === 0) {
      return NextResponse.json({
        status: 404,
        success: false,
        message: "Department not found.",
      });
    }

    return NextResponse.json({
      status: 200,
      success: true,
      message: "Department updated successfully.",
    });
  } catch (error) {
    console.error("Department update error:", error);
    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while updating the department.",
      error: error.message,
    });
  }
}

export async function DELETE(req) {
  try {
    const clientValidation = isValidRequestFromClient(req);
    if (!clientValidation.valid) {
      return NextResponse.json({
        status: 401,
        success: false,
        message: clientValidation.message,
      });
    }

    await validateServerToken();

    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json({
        status: 400,
        success: false,
        message: "Department ID is required.",
      });
    }

    const query = `UPDATE department_info SET is_deleted = 1 WHERE id = ?`;
    const [result] = await db.execute(query, [id]);

    if (result.affectedRows === 0) {
      return NextResponse.json({
        status: 404,
        success: false,
        message: "Department not found.",
      });
    }

    return NextResponse.json({
      status: 200,
      success: true,
      message: "Department deleted successfully.",
    });
  } catch (error) {
    console.error("Department delete error:", error);
    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while deleting the department.",
      error: error.message,
    });
  }
}
