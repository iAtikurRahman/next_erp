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
    const warehouse_name = formData.get("warehouse_name");
    const warehouse_row = formData.get("warehouse_row");
    const warehouse_row_capacity = formData.get("warehouse_row_capacity");
    const updated_by = formData.get("updated_by");
    const created_by = formData.get("created_by");

    // Prepare supply_product SQL query
    const query = `
      INSERT INTO warehouse 
      (warehouse_name, warehouse_row, warehouse_row_capacity, created_by, updated_by, updated_at) 
      VALUES 
      (?, ?, ?, ?, ?, NOW())`;

    const [result] = await db.execute(query, [
      warehouse_name,
      warehouse_row,
      warehouse_row_capacity,
      updated_by,
      created_by,
    ]);

    // Return success response
    return NextResponse.json({
      status: 200,
      success: true,
      message: "Supply Product created successfully",
      productId: result.insertId,
    });
  } catch (error) {
    console.error("Supply Product creation error:", error);
    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while creating the supply product.",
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
    w.id, 
    w.warehouse_name,
    w.warehouse_row, 
    w.warehouse_row_capacity,
    w.office_id,
    o.name as office_name,
    (SELECT COUNT(id) FROM warehouse) AS total 
FROM 
    warehouse w
    left join offices o on o.id=w.office_id WHERE is_deleted != 1
      ORDER BY w.id DESC
      LIMIT ? OFFSET ?
    `;
    // `select w.id, w.warehouse_name,w.warehouse_row,w.warehouse_row_capacity,w.office_id,o.name as office_name
    //  from warehouse w
    //  left join offices o on o.id = w.office_id
    //  order by w.id desc;`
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
      updated_by,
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
    const [result] = await db.execute(query, [
      product_id,
      product_name,
      product_image,
      quantity,
      warehouse_id,
      is_deleted,
      updated_by,
      productId,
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
    console.log(productId);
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
