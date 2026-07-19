export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import db from "../../../../lib/db_connec";
import validateServerToken from "../../server_validation";
import isValidRequestFromClient from "../../client_validation";

export async function POST(req) {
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
    const { name, address, assigned_officer, updated_by, created_by } =
      await req.json();

    // Prepare area_info SQL query
    const query = `
      INSERT INTO area_info 
      (name, address, assigned_officer, created_by, updated_by, created_at, updated_at) 
      VALUES 
      (?, ?, ?, ?, ?, NOW(), NOW())`;

    const [result] = await db.execute(query, [
      name,
      address,
      assigned_officer,
      created_by,
      updated_by,
    ]);

    // Return success response
    return NextResponse.json({
      status: 200,
      success: true,
      message: "Area Info created successfully",
      areaInfoId: result.insertId,
    });
  } catch (error) {
    console.error("Area Info creation error:", error);
    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while creating the area info.",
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

    const query = `
    SELECT 
      id,
      name,
      address,
      assigned_officer,
      updated_by,
      updated_at,
      created_by,
      created_at,
      (SELECT COUNT(id) FROM area_info) AS total 
    FROM 
      area_info
    ORDER BY 
      id DESC
    LIMIT ? OFFSET ?
    `;

    const [rows] = await db.query(query, [limit, offset]);

    return NextResponse.json({
      status: 200,
      success: true,
      data: rows,
    });
  } catch (error) {
    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while fetching area info.",
      error: error.message,
    });
  }
}

export async function PUT(req) {
  try {
    const { searchParams } = new URL(req.url);
    const areaInfoId = parseInt(searchParams.get("id"));

    const { name, address, assigned_officer, updated_by } = await req.json();

    const query = `
      UPDATE area_info
      SET
        name = ?,
        address = ?,
        assigned_officer = ?,
        updated_by = ?,
        updated_at = NOW()
      WHERE
        id = ?`;

    const [result] = await db.execute(query, [
      name,
      address,
      assigned_officer,
      updated_by,
      areaInfoId,
    ]);

    if (result.affectedRows === 0) {
      return NextResponse.json({
        status: 404,
        success: false,
        message: "Area info not found",
      });
    }

    return NextResponse.json({
      status: 200,
      success: true,
      message: "Area info updated successfully",
    });
  } catch (error) {
    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while updating the area info.",
      error: error.message,
    });
  }
}

export async function DELETE(req) {
  try {
    const { searchParams } = new URL(req.url);
    const areaId = parseInt(searchParams.get("id"));

    const query = `DELETE FROM area_info WHERE id = ?`;
    console.log(areaId);
    const [result] = await db.execute(query, [areaId]);

    if (result.affectedRows === 0) {
      return NextResponse.json({
        status: 404,
        success: false,
        message: "Area not found",
      });
    }

    return NextResponse.json({
      status: 200,
      success: true,
      message: "Area deleted successfully",
    });
  } catch (error) {
    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while deleting the Area.",
      error: error.message,
    });
  }
}
