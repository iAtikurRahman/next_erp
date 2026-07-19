export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import db from "../../../../lib/db_connec";
import validateServerToken from "../../server_validation";
import isValidRequestFromClient from "../../client_validation";

export async function POST(req) {
  const connection = await db.getConnection();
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

    const body = await req.json(); // ⬅️ handle JSON
    const name = body.product;
    const payroll_serial_no = body.payroll_serial_no || null;
    const created_by = body.created_by;
    const updated_by = body.updated_by;
    const is_deleted = 0;

    const query = `
      INSERT INTO designation (name, payroll_serial_no, is_deleted, updated_by, updated_at, created_by, created_at)
      VALUES (?, ?, ?, ?, NOW(), ?, NOW());
    `;

    const [result] = await connection.execute(query, [
      name,
      payroll_serial_no,
      is_deleted,
      updated_by,
      created_by,
    ]);

    return NextResponse.json({
      status: 200,
      success: true,
      message: "Designation created successfully",
      id: result.insertId,
    });
  } catch (error) {
    console.error("Error creating designation:", error);
    return NextResponse.json({
      status: 500,
      success: false,
      message: "Error creating designation",
      error: error.message,
    });
  } finally {
    connection.release();
  }
}

export async function PUT(req) {
  const connection = await db.getConnection();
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
    const id = parseInt(searchParams.get("id"));
    if (isNaN(id)) {
      return NextResponse.json({
        status: 400,
        success: false,
        message: "Invalid ID",
      });
    }

    const body = await req.json(); // ✅ Handle JSON
    const name = body.product; // match frontend's key: `product`
    const payroll_serial_no = body.payroll_serial_no || null;
    const updated_by = body.updated_by;

    const query = `
      UPDATE designation 
      SET name = ?, payroll_serial_no = ?, updated_by = ?, updated_at = NOW() 
      WHERE id = ?;
    `;

    const [result] = await connection.execute(query, [name, payroll_serial_no, updated_by, id]);

    if (result.affectedRows === 0) {
      return NextResponse.json({
        status: 404,
        success: false,
        message: "Designation not found or no changes made.",
      });
    }

    return NextResponse.json({
      status: 200,
      success: true,
      message: "Designation updated successfully",
    });
  } catch (error) {
    return NextResponse.json({
      status: 500,
      success: false,
      message: "Error updating designation",
      error: error.message,
    });
  } finally {
    connection.release();
  }
}

export async function DELETE(req) {
  try {
    const { searchParams } = new URL(req.url);
    const id = parseInt(searchParams.get("id"));
    if (isNaN(id)) {
      return NextResponse.json({
        status: 400,
        success: false,
        message: "Invalid designation ID.",
      });
    }

    const query = `UPDATE designation SET is_deleted = 1 WHERE id = ?`;
    const [result] = await db.execute(query, [id]);

    if (result.affectedRows === 0) {
      return NextResponse.json({
        status: 404,
        success: false,
        message: "Designation not found or already deleted.",
      });
    }

    return NextResponse.json({
      status: 200,
      success: true,
      message: "Designation marked as deleted successfully.",
    });
  } catch (error) {
    return NextResponse.json({
      status: 500,
      success: false,
      message: "Error deleting designation",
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

    const { searchParams } = new URL(req.url);
    const page = parseInt(searchParams.get("page"), 10) || 1;
    const limit = 10;
    const offset = (page - 1) * limit;

    if (isNaN(limit) || isNaN(offset)) {
      throw new Error("Invalid pagination parameters");
    }

    const params = [limit, offset];
    const query = `
      SELECT 
        id, name as product_category, payroll_serial_no, is_deleted, updated_by, updated_at, created_by, created_at,
        (SELECT COUNT(id) FROM designation WHERE is_deleted = 0) AS total
      FROM designation
      WHERE is_deleted !=1
      ORDER BY COALESCE(payroll_serial_no, 999999) ASC, id DESC
      LIMIT ? OFFSET ?`;

    const [rows] = await db.query(query, params);
    const total = rows.length > 0 ? rows[0].total : 0;

    return NextResponse.json({
      status: 200,
      success: true,
      products: rows,
      total: total,
    });
  } catch (error) {
    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while fetching designations.",
      error: error.message,
    });
  }
}
