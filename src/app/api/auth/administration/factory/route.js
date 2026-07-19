export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import db from "../../../../lib/db_connec";
import validateServerToken from "../../server_validation";
import isValidRequestFromClient from "../../client_validation";

export async function POST(req) {
  console.log("Call factory post");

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
    const {
      name,
      office_id, // Fixed typo
      type,
      operator_id,
      capacity,
      status = 1, // Default to 1 if not provided
      updated_by,
      created_by,
    } = await req.json();

    console.log("Factory data received:", {
      name,
      office_id,
      type,
      operator_id,
      capacity,
      status,
      updated_by,
      created_by,
    });

    // Validate required fields
    if (!name || !updated_by || !created_by) {
      return NextResponse.json({
        status: 400,
        success: false,
        message:
          "Missing required fields (factory_name, updated_by, created_by are required)",
      });
    }

    // Ensure 'capacity' is an integer or null, handle empty or invalid values
    const capacityValue =
      capacity === "" || isNaN(capacity) ? null : parseInt(capacity, 10);

    // Prepare SQL query to insert into factory table
    const query = `
        INSERT INTO factory 
        (name, office_id, type, operator_id, capacity, status, updated_by, created_by, created_at, updated_at) 
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())`;

    // Ensure no undefined values are passed, replace them with null
    const values = [
      name,
      office_id ?? null,
      type ?? null,
      operator_id ?? null,
      capacityValue, // Use the sanitized value of 'capacity'
      status,
      updated_by,
      created_by,
    ];

    console.log("Executing SQL query with values:", values);

    // Execute the query
    const [result] = await db.execute(query, values);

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

export async function PATCH(req) {
  console.log("Call factory PATCH");

  try {
    // Validate client request token
    const clientValidation = isValidRequestFromClient(req);
    if (!clientValidation.valid) {
      return NextResponse.json({
        status: 401,
        success: false,
        message: clientValidation.message,
      });
    }

    // Validate server token
    await validateServerToken();

    // Get factory ID from URL parameters
    const { searchParams } = new URL(req.url);
    const factoryId = searchParams.get("id");

    if (!factoryId) {
      return NextResponse.json({
        status: 400,
        success: false,
        message: "Factory ID is required.",
      });
    }

    // Parse JSON data from the request body
    const { name, office_id, type, operator_id, capacity, status, updated_by } =
      await req.json();

    // Validate the 'updated_by' field
    if (!updated_by) {
      return NextResponse.json({
        status: 400,
        success: false,
        message: "The 'updated_by' field is required.",
      });
    }

    // Build dynamic update query
    const updates = [];
    const params = [];

    if (name?.trim()) {
      updates.push("name = ?");
      params.push(name.trim());
    }
    if (office_id !== undefined) {
      updates.push("office_id = ?");
      params.push(office_id);
    }
    if (type?.trim()) {
      updates.push("type = ?");
      params.push(type.trim());
    }
    if (operator_id !== undefined) {
      updates.push("operator_id = ?");
      params.push(operator_id);
    }
    if (capacity !== undefined) {
      updates.push("capacity = ?");
      params.push(capacity);
    }
    if (status !== undefined) {
      updates.push("status = ?");
      params.push(status);
    }

    // Required update fields: 'updated_by' and 'updated_at'
    updates.push("updated_by = ?", "updated_at = NOW()");
    params.push(updated_by);

    // Ensure at least one valid field is updated (other than 'updated_by' and 'updated_at')
    if (updates.length === 2) {
      return NextResponse.json({
        status: 400,
        success: false,
        message: "At least one field must be updated.",
      });
    }

    // Add factory ID to parameters
    params.push(factoryId);

    // Construct and execute the update query
    const query = `
      UPDATE factory 
      SET ${updates.join(", ")}
      WHERE id = ?
    `;

    const [result] = await db.execute(query, params);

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
      message: "Factory updated successfully.",
    });
  } catch (error) {
    console.error("Factory update error:", error);
    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while updating the factory.",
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

    // Get search parameters
    const { searchParams } = new URL(req.url);
    const action = searchParams.get("action");

    if (action === "getAllUsers") {
      // Fetch users with designation other than 'operator'
      const [rows] = await db.execute(
        `SELECT id, name, email, designation, picture FROM users WHERE designation != 'operator'`
      );

      return NextResponse.json({
        status: 200,
        success: true,
        data: rows,
        message: `Here are all the users excluding operators.`,
      });
    }

    // Original pagination logic
    const page = parseInt(searchParams.get("page")) || 1;
    const limit = parseInt(searchParams.get("limit")) || 10;
    const search = searchParams.get("search") || "";
    const offset = (page - 1) * limit;

    // Build search condition dynamically
    let searchCondition = "";
    let params = [];
    if (search) {
      searchCondition = `WHERE name LIKE ? OR office_id LIKE ? OR type LIKE ?`;
      params = [`%${search}%`, `%${search}%`, `%${search}%`];
    }

    // Get total count
    const countQuery = `SELECT COUNT(*) AS total FROM factory ${searchCondition}`;
    const [countResult] = await db.execute(countQuery, params);
    const total = countResult[0].total || 0;

    // Get factory data with pagination
    const query = `
    SELECT 
        id,
        name,
        office_id,
        type,
        operator_id,
        capacity,
        status,
        updated_by,
        updated_at,
        created_by,
        created_at
    FROM factory
    ${searchCondition}
    ORDER BY created_at DESC
    LIMIT ? OFFSET ?`;

    const [factories] = await db.execute(query, [...params, limit, offset]);

    // Return success response
    return NextResponse.json({
      status: 200,
      success: true,
      message: "Factories retrieved successfully",
      data: {
        factories,
        pagination: {
          total,
          page,
          limit,
          totalPages: Math.ceil(total / limit),
        },
      },
    });
  } catch (error) {
    console.error("Factory fetch error:", error);
    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while fetching factories.",
      error: error.message,
    });
  }
}

// Add this after your existing GET function
