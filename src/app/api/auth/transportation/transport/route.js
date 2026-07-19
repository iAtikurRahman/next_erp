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

    // Extract fields from form data
    const type = formData.get('type');
    const truck_number = formData.get('truck_number');
    const truck_driver = formData.get('truck_driver');
    const truck_helper = formData.get('truck_helper');
    const is_deleted = 0;
    const updated_by = formData.get('updated_by');
    const created_by = formData.get('created_by');

    // Prepare SQL query
    const query = `
      INSERT INTO transport (
      type,
      truck_number,
      truck_driver,
      truck_helper,
      is_deleted,
      updated_by,
      created_by
    ) VALUES (
      ?,    -- type
      ?,    -- truck_number
      ?,    -- truck_driver
      ?,    -- truck_helper
      ?,    -- is_deleted
      ?,    -- updated_by 
      ?     -- created_by
      )`;

    // Execute the query
    const [result] = await db.execute(query, [
      type,
      truck_number,
      truck_driver,
      truck_helper,
      is_deleted,
      updated_by,
      created_by,
    ]);

    // Return success response
    return NextResponse.json({
      status: 200,
      success: true,
      message: "Transport record created successfully",
      transportId: result.insertId, // Fixed: Update the message and key to be consistent
    });
  } catch (error) {
    console.error('Transport creation error:', error); // Fixed: Update the error message to be consistent
    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while creating the transport record.",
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
    t.id, 
    t.type, 
    t.truck_number, 
    t.truck_driver, 
    d1.name AS driver_name, 
    t.truck_helper, 
    d2.name AS helper_name, 
    t.updated_by, 
    t.updated_at, 
    t.created_by, 
    t.created_at 
FROM transport t
LEFT JOIN drivers d1 ON (d1.id = t.truck_driver AND d1.type = 'driver')
LEFT JOIN drivers d2 ON (d2.id = t.truck_driver AND d2.type = 'helper')
WHERE t.is_deleted = 0
 ORDER BY t.id DESC
      LIMIT ? OFFSET ?
    `;

    const [rows] = await db.query(query, [limit, offset]);

    return NextResponse.json({
      status: 200,
      success: true,
      transports: rows,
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

export async function PUT(req) {
  try {
    const { searchParams } = new URL(req.url);
    const productId = parseInt(searchParams.get("id"));

    const {
      product_id,
      product_name,
      product_image,
      quantity,
      warehouse_id,
      is_deleted,
      updated_by
    } = await req.json();

    const query = `
      UPDATE product
      SET 
        product_id = ?,
        product_name = ?,
        product_image = ?,
        quantity = ?,
        warehouse_id = ?,
        is_deleted = ?,
        updated_by = ?,
        updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `;
 console.log(product_id,
  product_name,
  product_image,
  quantity,
  warehouse_id,
  is_deleted,
  updated_by,
  productId)
    const [result] = await db.execute(query, [
      product_id,
      product_name,
      product_image,
      quantity,
      warehouse_id,
      is_deleted,
      updated_by,
      productId
    ]);

    if (result.affectedRows === 0) {
      return NextResponse.json({
        status: 404,
        success: false,
        message: "Product not found",
      });
    }

    return NextResponse.json({
      status: 200,
      success: true,
      message: "Product updated successfully",
    });
  } catch (error) {
    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while updating the product.",
      error: error.message,
    });
  }
}

export async function DELETE(req) {
  try {
    const { searchParams } = new URL(req.url);
    const productId = parseInt(searchParams.get("id"));

    const query = `DELETE FROM product WHERE id = ?`;
    console.log(productId)
    const [result] = await db.execute(query, [productId]);

    if (result.affectedRows === 0) {
      return NextResponse.json({
        status: 404,
        success: false,
        message: "Product not found",
      });
    }

    return NextResponse.json({
      status: 200,
      success: true,
      message: "Product deleted successfully",
    });
  } catch (error) {
    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while deleting the product.",
      error: error.message,
    });
  }
}
