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

    // Parse JSON request body
    const reqData = await req.json();

    // Extract form fields
    const { product, updated_by, created_by } = reqData;
    const is_deleted = 0;

    // Validate required fields
    if (!product || !updated_by || !created_by) {
      return NextResponse.json({
        status: 400,
        success: false,
        message: "Missing required fields",
      });
    }

    // Insert into `products` table
    const query = `
      INSERT INTO products (product, is_deleted, updated_by, updated_at, created_by, created_at) 
      VALUES (?, ?, ?, CURRENT_TIMESTAMP, ?, CURRENT_TIMESTAMP)
      ON DUPLICATE KEY UPDATE 
      is_deleted = VALUES(is_deleted),
      updated_by = VALUES(updated_by),
      updated_at = CURRENT_TIMESTAMP`;

    const [result] = await db.execute(query, [
      product,
      is_deleted,
      updated_by,
      created_by
    ]);

    // Return success response
    return NextResponse.json({
      status: 200,
      success: true,
      message: "Product created successfully",
      productId: result.insertId
    });

  } catch (error) {
    console.error("Product creation error:", error);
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
      const name = searchParams.get("name");
      const limit = 10;
      const offset = (page - 1) * limit;
  
      if (isNaN(limit) || isNaN(offset)) {
        throw new Error("Invalid pagination parameters");
      }
  
      let params = [];
      let query = `
        SELECT 
        id, product, is_deleted, created_by, created_at,
        (SELECT COUNT(id) FROM products) AS total
        FROM products`;
  
      if (name) {
        query += ` WHERE product LIKE ?`;
        params.push(`%${name}%`);
      }
  
      query += ` ORDER BY id DESC LIMIT ? OFFSET ?`;
      params.push(limit, offset);
  
      const [rows] = await db.query(query, params);
  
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

      // Extract `id` from query parameters
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
  
      // Parse JSON request body
      const reqData = await req.json();
      // Extract form fields
      const { product, updated_by} = reqData;
  
      // Validate required fields
      if (!id || !product || !updated_by) {
        return NextResponse.json({
          status: 400,
          success: false,
          message: "Missing required fields (id, product, updated_by).",
        });
      }
  
      // Update query
      const query = `
        UPDATE products 
        SET product = ?, 
            updated_by = ?, 
            updated_at = CURRENT_TIMESTAMP 
        WHERE id = ?`;
  
      const [result] = await db.execute(query, [
        product,
        updated_by,
        id
      ]);
  
      // Check if any row was updated
      if (result.affectedRows === 0) {
        return NextResponse.json({
          status: 404,
          success: false,
          message: "Product not found or no changes made.",
        });
      }
  
      // Return success response
      return NextResponse.json({
        status: 200,
        success: true,
        message: "Product updated successfully",
      });
  
    } catch (error) {
      console.error("Product update error:", error);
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

    const query = `DELETE FROM products WHERE id = ?`;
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
