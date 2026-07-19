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

    // Parse JSON data directly
    const body = await req.json();
    console.log("all req data", body);
    // Destructure the values from the JSON body
    const {
      warehouse_name,
      warehouse_row,
      warehouse_row_capacity,
      office_id,
      created_by,
      updated_by,
    } = body;

    // SQL query to insert data into the warehouse table
    const query = `
      INSERT INTO warehouse (
        warehouse_name,
        warehouse_row,
        warehouse_row_capacity,
        office_id,
        created_by,
        updated_by,
        created_at,
        updated_at
      ) 
      VALUES (?, ?, ?, ?, ?, ?, NOW(),NOW())
    `;

    // Execute the query
    const [result] = await db.execute(query, [
      warehouse_name,
      parseInt(warehouse_row),
      warehouse_row_capacity,
      office_id,
      parseInt(created_by),
      parseInt(updated_by),
    ]);

    return NextResponse.json({
      status: 200,
      success: true,
      message: "Warehouse record created successfully",
      warehouseId: result.insertId,
    });
  } catch (error) {
    console.error("Warehouse creation error:", error);
    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while creating the warehouse record.",
      error: error.message || "Unknown error",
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

    // Extract query parameters
    const { searchParams } = new URL(req.url);
    const action = searchParams.get("action") || "";
    const pageParam = searchParams.get("page");
    const id = parseInt(searchParams.get("id"), 10);
    const name = searchParams.get("name") || "";
    const hasPage = !isNaN(parseInt(pageParam, 10));
    const page = hasPage ? parseInt(pageParam, 10) : null;
    const limit = 10;
    const offset = hasPage ? (page - 1) * limit : null;

    let query;
    let params = [];

    if (action === "offices") {
      // Fetch all offices (no pagination required)
      query = `
        SELECT id, name 
        FROM offices 
        WHERE is_deleted <> 1
        ORDER BY id DESC
      `;
    } else if (action === "warehouses") {
      query = `
        SELECT 
          w.id, 
          w.warehouse_name,
          w.warehouse_row, 
          w.warehouse_row_capacity,
          w.office_id,
          o.name AS office_name,
          (SELECT COUNT(id) FROM warehouse) AS total 
        FROM 
          warehouse w
        LEFT JOIN offices o ON o.id = w.office_id 
        WHERE (w.is_deleted IS NULL OR w.is_deleted != 1)
      `;

      if (!isNaN(id)) {
        query += ` AND w.id = ?`;
        params.push(id);
      }

      if (name) {
        query += ` AND w.warehouse_name LIKE ?`;
        params.push(`%${name}%`);
      }

      query += ` ORDER BY w.id DESC`;

      if (hasPage) {
        query += ` LIMIT ? OFFSET ?`;
        params.push(limit, offset);
      }
    } else {
      return NextResponse.json({
        status: 400,
        success: false,
        message: "Invalid action parameter. Use 'offices' or 'warehouses'.",
      });
    }

    // Execute main query
    const [rows] = await db.query(query, params);

    return NextResponse.json({
      status: 200,
      success: true,
      data: rows,
    });
  } catch (error) {
    console.error("Error processing request:", error);
    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while processing the request.",
      error: error.message,
    });
  }
}

export async function PUT(req) {
  try {
    // Parse request data
    const { searchParams } = new URL(req.url);
    const warehouseId = parseInt(searchParams.get("id"));

    if (!warehouseId) {
      return NextResponse.json({
        status: 400,
        success: false,
        message: "Warehouse ID is required",
      });
    }

    const {
      warehouse_name,
      warehouse_row,
      warehouse_row_capacity,
      office_id,
      updated_by,
    } = await req.json();

    // Ensure required fields are provided
    if (!warehouse_name || !office_id || !updated_by) {
      return NextResponse.json({
        status: 400,
        success: false,
        message: "All fields are required",
      });
    }

    // Ensure warehouse_row and warehouse_row_capacity are valid integers or set to null if invalid
    const validWarehouseRow =
      warehouse_row && !isNaN(warehouse_row) ? parseInt(warehouse_row) : null;
    const validWarehouseRowCapacity = warehouse_row_capacity
      ? warehouse_row_capacity
      : null;

    // Update warehouse details
    const query = `
      UPDATE warehouse
      SET 
        warehouse_name = ?,
        warehouse_row = ?,
        warehouse_row_capacity = ?,
        office_id = ?,
        updated_by = ?,
        updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `;

    const [result] = await db.execute(query, [
      warehouse_name,
      validWarehouseRow,
      validWarehouseRowCapacity,
      office_id,
      updated_by,
      warehouseId,
    ]);

    if (result.affectedRows === 0) {
      return NextResponse.json({
        status: 404,
        success: false,
        message: "Warehouse not found",
      });
    }

    return NextResponse.json({
      status: 200,
      success: true,
      message: "Warehouse updated successfully",
    });
  } catch (error) {
    console.error("Error updating warehouse:", error);
    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while updating the warehouse.",
      error: error.message,
    });
  }
}

export async function DELETE(req) {
  try {
    const { searchParams } = new URL(req.url);
    const productId = parseInt(searchParams.get("id"));

    const query = `DELETE FROM warehouse WHERE id = ?`;
    console.log(productId);
    const [result] = await db.execute(query, [productId]);

    if (result.affectedRows === 0) {
      return NextResponse.json({
        status: 404,
        success: false,
        message: "Warehouse not found",
      });
    }

    return NextResponse.json({
      status: 200,
      success: true,
      message: "Warehouse deleted successfully",
    });
  } catch (error) {
    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while deleting the Warehouse.",
      error: error.message,
    });
  }
}
