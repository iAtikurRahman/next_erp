export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import fs from 'fs/promises';
import path from 'path';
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
    console.log(formData)

    // Extract fields from form data
    const product_id = formData.get('product_id');
    const product_name = formData.get('product_name');
    const quantity = formData.get('quantity');
    const warehouse_id = formData.get('warehouse_id');
    const is_deleted = formData.get('is_deleted');
    const updated_by = formData.get('updated_by');
    const created_by = formData.get('created_by');

    // Handle file upload
    const picture = formData.get('product_image');
    if (!picture || picture.size === 0) {
      return NextResponse.json({
        status: 400,
        success: false,
        message: 'Invalid file upload.',
      });
    }

    // Create upload directory
    const uploadDir = path.join(process.cwd(), 'public', 'assets');
    await fs.mkdir(uploadDir, { recursive: true });

    // Generate a unique filename for the uploaded image
    const pictureName = `${Date.now()}_${picture.name}`;
    const picturePath = path.join(uploadDir, pictureName);

    // Save the file
    await fs.writeFile(picturePath, Buffer.from(await picture.arrayBuffer()));

    // Prepare SQL query
    const query = `
      INSERT INTO product (
        product_id,
        product_name,
        product_image,
        quantity,
        warehouse_id,
        is_deleted,
        updated_by,
        created_by,
        updated_at,
        created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
    `;

    // Execute the query
    const [result] = await db.execute(query, [
      product_id,
      product_name,
      `/assets/${pictureName}`,
      quantity,
      warehouse_id,
      is_deleted,
      updated_by,
      created_by,
    ]);

    // Return success response
    return NextResponse.json({
      status: 200,
      success: true,
      message: "Product created successfully",
      productId: result.insertId,
    });
  } catch (error) {
    console.error('Product creation error:', error);
    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while creating the product.",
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
        id, product_id, product_name, product_image, quantity, warehouse_id, 
        is_deleted, updated_by, updated_at, created_by, created_at, (SELECT COUNT(*) FROM product) AS total
      FROM product ORDER BY id DESC
      LIMIT ? OFFSET ?
    `;

    const [rows] = await db.query(query, [limit, offset]);

    return NextResponse.json({
      status: 200,
      success: true,
      products: rows,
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
