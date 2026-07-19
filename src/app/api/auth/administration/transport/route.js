export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import db from "../../../../lib/db_connec";
import validateServerToken from "../../server_validation";
import isValidRequestFromClient from "../../client_validation";

export async function GET(req) {
  try {
    console.log("Handling GET request...");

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

    // Parse query parameters
    const { searchParams } = new URL(req.url);
    const type = searchParams.get("type");

    if (type === "enum") {
      // Query to get ENUM values from the `truck_type` column
      const query = `SHOW COLUMNS FROM truck WHERE Field = 'truck_type'`;
      const [rows] = await db.query(query);

      if (!rows.length) {
        return NextResponse.json({
          status: 404,
          success: false,
          message: "Column not found.",
        });
      }

      // Extract ENUM values
      const enumValues = rows[0].Type.match(/'([^']+)'/g).map((val) =>
        val.replace(/'/g, "")
      );

      return NextResponse.json({
        status: 200,
        success: true,
        data: enumValues, // Dropdown values
      });
    } else {
      // Fetch truck records with optional pagination
      const page = searchParams.get("page");
      const limit = parseInt(searchParams.get("limit"), 10) || 10;

      let query = `
        SELECT 
          t.id, 
          t.truck_type, 
          t.truck_number, 
          t.truck_driver, 
          u1.name AS driver_name, 
          t.truck_helper, 
          u2.name AS helper_name, 
          t.updated_by, 
          t.updated_at, 
          t.created_by, 
          t.created_at,
          (SELECT COUNT(id) FROM truck) AS total
        FROM truck t
        LEFT JOIN users u1 ON u1.id = t.truck_driver
        LEFT JOIN users u2 ON u2.id = t.truck_helper
        ORDER BY t.id DESC
      `;

      let params = [];

      if (page !== null) {
        const parsedPage = parseInt(page, 10);
        if (isNaN(parsedPage)) {
          throw new Error("Invalid pagination parameters");
        }

        const offset = (parsedPage - 1) * limit;

        query += ` LIMIT ? OFFSET ?`;
        params.push(limit, offset);
      }

      const [rows] = await db.query(query, params);


      // Query to get total count of truck records
      const countQuery = `SELECT COUNT(id) AS total FROM truck`;
      const [countResult] = await db.query(countQuery);
      const total = countResult[0].total;

      return NextResponse.json({
        status: 200,
        success: true,
        data: rows,
        total,
        page,
        limit,
      });
    }
  } catch (error) {
    console.error("Error handling GET request:", error);
    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while handling the GET request.",
      error: error.message,
    });
  }
}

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
    const data = await req.json();

    // Extract fields from JSON data
    const {
      truck_type,
      truck_number,
      truck_driver,
      truck_helper,
      updated_by,
      created_by,
    } = data;

    // Prepare SQL query
    const query = `
      INSERT INTO truck (
        truck_type,
        truck_number,
        truck_driver,
        truck_helper,
        updated_by,
        created_by
      ) VALUES (
        ?,    -- truck_type
        ?,    -- truck_number
        ?,    -- truck_driver
        ?,    -- truck_helper
        ?,    -- updated_by 
        ?     -- created_by
      )`;

    // Execute the query
    const [result] = await db.execute(query, [
      truck_type,
      truck_number,
      truck_driver,
      truck_helper,
      updated_by,
      created_by,
    ]);

    // Return success response
    return NextResponse.json({
      status: 200,
      success: true,
      message: "Truck record created successfully",
      truckId: result.insertId,
    });
  } catch (error) {
    console.error("Truck creation error:", error);
    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while creating the truck record.",
      error: error.message,
    });
  }
}

export async function PATCH(req) {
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
    // Parse URL parameters
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");

    // Parse JSON data
    const data = await req.json();

    // Extract fields from JSON data
    const { truck_type, truck_number, truck_driver, truck_helper, updated_by } =
      data;

    // Validate required fields
    console.log("data", data);
    console.log("id", id);
    if (
      id === undefined ||
      truck_type === undefined ||
      truck_number === undefined ||
      truck_driver === undefined ||
      truck_helper === undefined ||
      updated_by === undefined
    ) {
      return NextResponse.json({
        status: 400,
        success: false,
        message: "Missing required fields",
      });
    }

    // Prepare SQL query
    const query = `
      UPDATE truck SET
        truck_type = ?,
        truck_number = ?,
        truck_driver = ?,
        truck_helper = ?,
        updated_by = ?,
        updated_at = CURRENT_TIMESTAMP
      WHERE id = ?`;

    // Execute the query
    const [result] = await db.execute(query, [
      truck_type,
      truck_number,
      truck_driver,
      truck_helper,
      updated_by,
      id,
    ]);

    // Return success response
    console.log("result", result);
    console.log("result", result.length);
    return NextResponse.json({
      status: 200,
      success: true,
      message: "Truck record updated successfully",
    });
  } catch (error) {
    console.error("Truck update error:", error);
    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while updating the truck record.",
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

    // Parse URL parameters
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");

    // Validate required fields
    if (id === undefined) {
      return NextResponse.json({
        status: 400,
        success: false,
        message: "Missing required fields",
      });
    }

    // Prepare SQL query
    const query = `
      DELETE FROM truck
      WHERE id = ?`;

    // Execute the query
    const [result] = await db.execute(query, [id]);
    console.log("result", result);

    // Return success response
    return NextResponse.json({
      status: 200,
      success: true,
      message: "Truck record deleted successfully",
    });
  } catch (error) {
    console.error("Truck deletion error:", error);
    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while deleting the truck record.",
      error: error.message,
    });
  }
}
