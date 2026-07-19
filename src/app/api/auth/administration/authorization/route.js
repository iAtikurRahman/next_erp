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

    // Parse JSON data once and reuse it
    const body = await req.json();

    const {
      user_id,
      access_type_id,
      user_name,
      password,
      status,
      updated_by,
      created_by,
    } = body;

    // Validate required fields
    if (!user_name || !updated_by || !created_by) {
      return NextResponse.json({
        status: 400,
        success: false,
        message:
          "Missing required fields (user_name, updated_by, created_by are required)",
      });
    }

    // Check if user_id is already used by an active user
    if (user_id) {
      const [existing] = await db.execute(
        `SELECT id FROM user_access_role WHERE user_id = ? AND status = 'active' LIMIT 1`,
        [user_id]
      );
      if (existing.length > 0) {
        return NextResponse.json({
          status: 409,
          success: false,
          message: "এই User ID দিয়ে ইতিমধ্যে একটি active account আছে।",
        });
      }
    }

    // Check if user_name is already used by an active user
    const [existingUsername] = await db.execute(
      `SELECT id FROM user_access_role WHERE user_name = ? AND status = 'active' LIMIT 1`,
      [user_name]
    );
    if (existingUsername.length > 0) {
      return NextResponse.json({
        status: 409,
        success: false,
        message: "এই Username ইতিমধ্যে ব্যবহার করা হয়েছে।",
      });
    }

    // SQL query to insert into user_access_role table
    const query = `
      INSERT INTO user_access_role (user_id, access_type_id, user_name, password, status, updated_by, updated_at, created_by, created_at)
      VALUES (?, ?, ?, ?, ?, ?, NOW(), ?, NOW())`;

    // Ensure no undefined values are passed, replace them with null
    const values = [
      user_id || null,
      access_type_id || null,
      user_name || null,
      password || null,
      status || null,
      updated_by || null,
      created_by || null,
    ];

    const [result] = await db.execute(query, values);

    // Return success response
    return NextResponse.json({
      status: 200,
      success: true,
      message: "User access role created successfully",
      userAccessRoleId: result.insertId,
    });
  } catch (error) {
    console.error("User access role creation error:", error);
    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while creating the user access role.",
      error: error.message,
    });
  }
}


export async function GET(req) {
    try {
      // Validate the client request token
      const clientValidation = await isValidRequestFromClient(req);
      if (!clientValidation.valid) {
        return NextResponse.json(
          {
            success: false,
            message: clientValidation.message,
          },
          { status: 401 }
        );
      }
  
      // Validate the server token
      await validateServerToken();
  
      // Get search parameters
      const { searchParams } = new URL(req.url);
      
      // Pagination logic
      const page = parseInt(searchParams.get("page"), 10) || 1;
      const limit = 10; // Fixed limit per page
      const name = searchParams.get("name") || ""; // Optional search filter
      const user_name = searchParams.get("user_name") || ""; // Optional search filter
      const phone = searchParams.get("phone") || ""; // Optional search filter
      const access_type = searchParams.get("access_type") || ""; // Optional search filter
      const offset = (page - 1) * limit;
  
      let params = [];
      let query = `
        SELECT uar.id, uar.user_id, u.name AS full_name, u.phone, uar.access_type_id, a.name,
        uar.user_name, uar.password, uar.status, uar.updated_by, 
        uar.updated_at, uar.created_by, uar.created_at,
        (SELECT COUNT(id) FROM user_access_role) AS total
        FROM user_access_role AS uar
        LEFT JOIN users AS u ON u.id = uar.user_id
        LEFT JOIN access AS a ON a.id = uar.access_type_id`;
  
      // Apply search filter if user_name is provided
      if (name) {
        query += ` WHERE u.name LIKE ?`;
        params.push(`%${name}%`);
      }
      // Apply search filter if user_name is provided
      if (user_name) {
        query += ` WHERE uar.user_name LIKE ?`;
        params.push(`%${user_name}%`);
      }
      // Apply search filter if user_name is provided
      if (phone) {
        query += ` WHERE u.phone LIKE ?`;
        params.push(`%${phone}%`);
      }
      // Apply search filter if user_name is provided
      if (access_type) {
        query += ` WHERE uar.access_type_id = ?`;
        params.push(`%${access_type}%`);
      }
  
      // Inject LIMIT and OFFSET directly (⚠️ Avoid using `?` placeholders for LIMIT & OFFSET in MySQL)
      query += ` ORDER BY uar.id DESC LIMIT ${limit} OFFSET ${offset}`;
  
      // Execute the query
      const [users] = await db.execute(query, params);
  
      // Return success response
      return NextResponse.json(
        {
          success: true,
          message: "User access roles retrieved successfully",
          users,
        },
        { status: 200 }
      );
    } catch (error) {
      console.error("Error fetching user access roles:", error);
      return NextResponse.json(
        {
          success: false,
          message: "An error occurred while fetching user access roles.",
          error: error.message,
        },
        { status: 500 }
      );
    }
  }
  
  // UPDATE user access role
  export async function PUT(req) {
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
  
      // Extract id from query parameters
      const id = req.nextUrl.searchParams.get("id");
  
      if (!id || isNaN(id)) {
        return NextResponse.json({
          status: 400,
          success: false,
          message: "Invalid or missing ID in query parameters",
        });
      }
  
      // Parse JSON data from request
      const body = await req.json();
      const { user_id, access_type_id, user_name, password, status, updated_by } = body;
  
      // Validate required fields
      if (!user_id || !updated_by) {
        return NextResponse.json({
          status: 400,
          success: false,
          message: "Missing required fields (user_id, updated_by are required)",
        });
      }
  
      // SQL query to update user_access_role table
      const query = `
        UPDATE user_access_role 
        SET access_type_id = ?, user_name = ?, password = ?, status = ?, updated_by = ?, updated_at = NOW()
        WHERE id = ?`;
  
      const values = [
        access_type_id || null,
        user_name || null,
        password || null,
        status || null,
        updated_by,
        id,
      ];
  
      const [result] = await db.execute(query, values);
  
      if (result.affectedRows === 0) {
        return NextResponse.json({
          status: 404,
          success: false,
          message: "User access role not found",
        });
      }
  
      return NextResponse.json({
        status: 200,
        success: true,
        message: "User access role updated successfully",
      });
    } catch (error) {
      console.error("User access role update error:", error);
      return NextResponse.json({
        status: 500,
        success: false,
        message: "An error occurred while updating the user access role.",
        error: error.message,
      });
    }
  }
  // DELETE user access role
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
  
      // Extract id from query parameters
      const id = req.nextUrl.searchParams.get("id");
  
      if (!id || isNaN(id)) {
        return NextResponse.json({
          status: 400,
          success: false,
          message: "Invalid or missing ID in query parameters",
        });
      }
  
      // SQL query to delete user_access_role record
      const query = `DELETE FROM user_access_role WHERE id = ?`;
  
      const [result] = await db.execute(query, [id]);
  
      if (result.affectedRows === 0) {
        return NextResponse.json({
          status: 404,
          success: false,
          message: "User access role not found",
        });
      }
  
      return NextResponse.json({
        status: 200,
        success: true,
        message: "User access role deleted successfully",
      });
    } catch (error) {
      console.error("User access role deletion error:", error);
      return NextResponse.json({
        status: 500,
        success: false,
        message: "An error occurred while deleting the user access role.",
        error: error.message,
      });
    }
  }
  
