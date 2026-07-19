export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import db from "../../../../lib/db_connec";
import validateServerToken from "../../server_validation";
import isValidRequestFromClient from "../../client_validation";

export async function POST(req) {
  console.log("call post ");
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
    const website = formData.get("website") || null; // Can be NULL
    const picture = formData.get("picture") || null; // Can be NULL
    const phone = formData.get("phone");
    const address = formData.get("address");
    const is_main_branch = parseInt(formData.get("is_main_branch"), 10) || 0;
    const updated_by = parseInt(formData.get("updated_by"), 10);
    const created_by = parseInt(formData.get("created_by"), 10);

    // Validate required fields (excluding website & picture)
    if (!name || !phone || !address || !updated_by || !created_by) {
      return NextResponse.json({
        status: 400,
        success: false,
        message:
          "Missing required fields (name, phone, address, updated_by, created_by are required)",
      });
    }

    // SQL query to insert into offices table
    const query = `
        INSERT INTO offices 
        (name, website, picture, phone, address, is_main_branch, updated_by, created_by, created_at, updated_at) 
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())`;

    const [result] = await db.execute(query, [
      name,
      website, // Can be NULL
      picture, // Can be NULL
      phone,
      address,
      is_main_branch,
      updated_by,
      created_by,
    ]);

    // Return success response
    console.log("data inserted");
    return NextResponse.json({
      status: 200,
      success: true,
      message: "Office created successfully",
      officeId: result.insertId,
    });
  } catch (error) {
    console.error("Office creation error:", error);
    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while creating the office.",
      error: error.message,
    });
  }
}
export async function PATCH(req) {
  console.log("Call update (PATCH)");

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
    console.log("Call update (PATCH) 2");
    // Validate the server token
    await validateServerToken();
    // Parse form data
    const formData = await req.formData();
    const { searchParams } = new URL(req.url);
    const id = parseInt(searchParams.get("id"), 10);
    const name = formData.get("name") || null;
    const website = formData.get("website") || null; // Can be NULL
    const picture = formData.get("picture") || null; // Can be NULL
    const phone = formData.get("phone") || null;
    const address = formData.get("address") || null;
    const is_main_branch = parseInt(formData.get("is_main_branch"), 10) || 0;
    const updated_by = parseInt(formData.get("updated_by"), 10);
    console.log("Call update (PATCH) updated_by", updated_by);
    console.log("Call update (PATCH) id", id);
    // Validate required fields
    if (!id || !updated_by) {
      console.log("Call update (PATCH) ");
      return NextResponse.json({
        status: 400,
        success: false,
        message: "Missing required fields (id and updated_by are required)",
      });
    }
    console.log("Call update (PATCH) 3");
    // Build dynamic update query
    const fieldsToUpdate = [];
    const values = [];

    if (name !== null) {
      fieldsToUpdate.push("name = ?");
      values.push(name);
    }
    if (website !== null) {
      fieldsToUpdate.push("website = ?");
      values.push(website);
    }
    if (picture !== null) {
      fieldsToUpdate.push("picture = ?");
      values.push(picture);
    }
    if (phone !== null) {
      fieldsToUpdate.push("phone = ?");
      values.push(phone);
    }
    if (address !== null) {
      fieldsToUpdate.push("address = ?");
      values.push(address);
    }
    if (is_main_branch !== null) {
      fieldsToUpdate.push("is_main_branch = ?");
      values.push(is_main_branch);
    }

    fieldsToUpdate.push("updated_by = ?", "updated_at = NOW()");
    values.push(updated_by);

    if (fieldsToUpdate.length === 0) {
      return NextResponse.json({
        status: 400,
        success: false,
        message: "No fields provided for update",
      });
    }
    console.log("Call update (PATCH)4");
    values.push(id);
    console.log("Call update (PATCH)", fieldsToUpdate);
    const query = `
      UPDATE offices 
      SET ${fieldsToUpdate.join(", ")}
      WHERE id = ? AND is_deleted != 1
    `;
    console.log("Call update (PATCH) last", query);
    const [result] = await db.execute(query, values);

    if (result.affectedRows === 0) {
      return NextResponse.json({
        status: 404,
        success: false,
        message: "Office not found or no changes made",
      });
    }

    console.log("Office updated successfully");
    return NextResponse.json({
      status: 200,
      success: true,
      message: "Office updated successfully",
    });
  } catch (error) {
    console.error("Office update error:", error);
    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while updating the office.",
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

    // Extract pagination parameters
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
        website, 
        picture, 
        phone, 
        address,
        is_main_branch, 
        updated_by,
        created_by, 
        created_at, 
        updated_at,
        is_deleted,
        (SELECT COUNT(id) FROM offices) AS total
      FROM offices 
      WHERE is_deleted != 1
      ORDER BY id DESC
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
      message: "An error occurred while fetching office data.",
      error: error.message,
    });
  }
}

export async function DELETE(req) {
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

    // Get `id` from URL parameters
    const { searchParams } = new URL(req.url);
    const id = parseInt(searchParams.get("id"), 10);

    // Validate `id`
    if (isNaN(id)) {
      return NextResponse.json({
        status: 400,
        success: false,
        message: "Invalid or missing `id` in URL",
      });
    }

    // Soft delete: Set `is_deleted = 1` instead of actual deletion
    const query = `UPDATE offices SET is_deleted = 1 WHERE id = ? AND is_deleted = 0`;

    const [result] = await db.execute(query, [id]);

    if (result.affectedRows === 0) {
      return NextResponse.json({
        status: 404,
        success: false,
        message: "Office not found or already deleted",
      });
    }

    return NextResponse.json({
      status: 200,
      success: true,
      message: "Office soft deleted successfully",
    });
  } catch (error) {
    console.error("Soft delete error:", error);
    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while deleting the office.",
      error: error.message,
    });
  }
}
