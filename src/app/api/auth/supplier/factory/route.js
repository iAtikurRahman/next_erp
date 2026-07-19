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

    // Parse form data
    const formData = await req.formData();
    const name = formData.get("name");
    const office_id = formData.get("office_id");
    const type = formData.get("type");
    const operator_id = formData.get("operator_id");
    const capacity = formData.get("capacity");
    const status = formData.get("status");
    const updated_by = formData.get("updated_by");
    const created_by = formData.get("created_by");

    // Prepare factory SQL query
    const query = `
        INSERT INTO factory 
        (name, office_id, type, operator_id, capacity, status, created_by, updated_by, created_at, updated_at) 
        VALUES 
        (?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())`;

    const [result] = await db.execute(query, [
      name,
      office_id,
      type,
      operator_id,
      capacity,
      status,
      created_by,
      updated_by,
    ]);

    // Return success response
    return NextResponse.json({
      status: 200,
      success: true,
      message: "Factory created successfully",
      factoryId: result.insertId,
    });
  } catch (error) {
    console.error("Factory creation error:", error);
    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while creating the factory.",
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

    //     const query = `
    //     SELECT
    //   id,
    //   name,
    //   office_id,
    //   type,
    //   operator_id,
    //   capacity,
    //   status,
    //   updated_by,
    //   updated_at,
    //   created_by,
    //   created_at,
    //   (SELECT COUNT(id) FROM factory) AS total
    // FROM
    //   factory
    //       ORDER BY id DESC
    //       LIMIT ? OFFSET ?
    //     `;

    const query = `SELECT 
  f.id, 
  f.name, 
  f.office_id, 
  f.type, 
  f.operator_id, 
  f.capacity, 
  f.status, 
  f.updated_by, 
  f.updated_at, 
  f.created_by, 
  f.created_at,
  o.name AS office_name,    -- Get office name from the offices table
  u.name AS operator_name,
  (SELECT COUNT(id) FROM factory) AS total 
FROM 
  factory f
LEFT JOIN 
  offices o ON f.office_id = o.id   -- Perform LEFT JOIN on factory.office_id and offices.id
LEFT JOIN 
    users u ON f.operator_id = u.id
ORDER BY 
  f.id DESC
LIMIT ? OFFSET ?;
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
      message: "An error occurred while fetching products.",
      error: error.message,
    });
  }
}

export async function DELETE(req) {
  try {
    // Get factory ID from URL parameters
    const { searchParams } = new URL(req.url);
    const factoryId = parseInt(searchParams.get("id"), 10);

    // Validate ID
    if (isNaN(factoryId)) {
      return NextResponse.json({
        status: 400,
        success: false,
        message: "Valid factory ID is required.",
      });
    }

    // Execute delete query
    const query = `DELETE FROM factory WHERE id = ?`;
    const [result] = await db.execute(query, [factoryId]);

    // Check if any row was deleted
    if (result.affectedRows === 0) {
      return NextResponse.json({
        status: 404,
        success: false,
        message: "Factory not found.",
      });
    }

    return NextResponse.json({
      status: 200,
      success: true,
      message: "Factory deleted successfully.",
    });
  } catch (error) {
    console.error("Factory delete error:", error);
    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while deleting the factory.",
      error: error.message,
    });
  }
}
