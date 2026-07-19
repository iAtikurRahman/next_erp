export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import fs from 'fs/promises';
import path from 'path';
import db from "../../../../lib/db_connec";
import validateServerToken from "../../server_validation";
import isValidRequestFromClient from "../../client_validation";


export async function POST(req) {
  const connection = await db.getConnection();  // Get a connection from the pool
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
    console.log('req data', formData);

    // Auto-generate supplier_id which will be like Sup0001, Sup0002, Sup0003
    const [lastSupplier] = await connection.execute('SELECT supply_product_id FROM supply_product ORDER BY id DESC LIMIT 1');
    const lastSupplierId = lastSupplier.length > 0 ? lastSupplier[0].supply_product_id : 'Sup0000';
    const lastSupplierNumber = parseInt(lastSupplierId.substring(3), 10);
    const newSupplierNumber = (lastSupplierNumber + 1).toString().padStart(4, '0');

    const supply_product_id = `Sup${newSupplierNumber}`;
    const supply_product_name = formData.get('supply_product_name');

    // common data for all tables
    const is_deleted = 0;
    const updated_by = formData.get('updated_by');
    const created_by = formData.get('created_by');

    // Handle file upload (optional)
    let supply_product_image = null;
    const picture = formData.get('supply_product_image');
    if (picture && picture.size > 0) {
      // Validate file type (example: only allow JPEG/PNG)
      const validFileTypes = ['image/jpeg', 'image/png'];
      if (!validFileTypes.includes(picture.type)) {
        return NextResponse.json({
          status: 400,
          success: false,
          message: 'Unsupported file type.',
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

      supply_product_image = `/assets/${pictureName}`;
    }

    // Start transaction
    await connection.beginTransaction();  // Start the transaction using the connection

    // Prepare supply_product SQL query
    const query1 = `
    INSERT INTO supply_product (
    supply_product_id, 
    supply_product_name, 
    supply_product_image, 
    is_deleted, 
    updated_by, 
    created_by
) VALUES (?, ?, ?, ?, ?, ?)`;

    const [result1] = await connection.execute(query1, [
      supply_product_id,
      supply_product_name,
      supply_product_image,
      is_deleted,
      updated_by,
      created_by,
    ]);

    // Commit transaction
    await connection.commit();  // Commit the transaction

    // Return success response
    return NextResponse.json({
      status: 200,
      success: true,
      message: "Supply Product cat created successfully",
      productId: result1.insertId,
    });
  } catch (error) {
    console.error('Supply Product creation error:', error);
    try {
      // Rollback transaction if there's an error
      await connection.rollback();  // Rollback the transaction
    } catch (rollbackError) {
      console.error('Rollback error:', rollbackError);
    }
    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while creating the supply product.",
      error: error.message,
    });
  } finally {
    // Ensure the connection is released back to the pool
    connection.release();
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

    await validateServerToken();

    const { searchParams } = new URL(req.url);
    const page = parseInt(searchParams.get("page"), 10);
    const name = searchParams.get("name");
    const flag = parseInt(searchParams.get("flag"), 10);
    const warehouse_id = parseInt(searchParams.get("warehouse_id"), 10);

    const limit = 10;
    const pageNum = !isNaN(page) ? page : null;
    const offset = pageNum ? (pageNum - 1) * limit : null;

    if (pageNum && (isNaN(limit) || isNaN(offset))) {
      throw new Error("Invalid pagination parameters");
    }

    let rows = [];

    if (warehouse_id > 0) {
      [rows] = await db.execute(
        `SELECT 
        sp.id,
        sp.supply_product_id,
        sp.supply_product_name,
        sp.supply_product_image,
        sp.is_deleted,
        sp.updated_by,
        sp.updated_at,
        sp.created_by,
        latest.created_at, 
        IFNULL(latest.warehouse_remaining_quantity, 0) AS quantity,
        IFNULL(latest.warehouse_remaining_bags_count, 0) AS available_bags,
        IFNULL(latest.warehouse_remaining_weight_per_bag, 0) AS weight_per_bag,
        (SELECT COUNT(sp2.id) FROM supply_product AS sp2 WHERE sp2.is_deleted = 0) AS total
    FROM supply_product sp 
    INNER JOIN (
        SELECT s1.*
        FROM supply_stock_history s1
        INNER JOIN (
            SELECT supply_product_id, MAX(created_at) AS max_created_at
            FROM supply_stock_history
            WHERE warehouse_id = ?
            GROUP BY supply_product_id
        ) s2 
            ON s1.supply_product_id = s2.supply_product_id 
            AND s1.created_at = s2.max_created_at
    ) AS latest ON latest.supply_product_id = sp.id
    WHERE sp.is_deleted = 0
    ORDER BY sp.id DESC;
    `,
        [warehouse_id]
      );
    } else {
      let query = `
        SELECT 
          sp.id,
          sp.supply_product_id,
          sp.supply_product_name,
          sp.supply_product_image,
          sp.is_deleted,
          sp.updated_by,
          sp.updated_at,
          sp.created_by,
          sp.created_at,
          (
            SELECT COUNT(sp2.id) 
            FROM supply_product AS sp2 
            WHERE sp2.is_deleted = 0
          ) AS total,
          IFNULL((
            SELECT ssh2.total_remaining_quantity
            FROM supply_stock_history ssh2
            WHERE ssh2.supply_product_id = sp.id
            ORDER BY ssh2.id DESC
            LIMIT 1
          ), 0) AS quantity,
          IFNULL(sppc.bags_count, 0) AS available_bags,
          IFNULL(sppc.weight_per_bag, 0) AS weight_per_bag
        FROM supply_product AS sp
        LEFT JOIN (
          SELECT
            supply_product_id,
            MAX(bags_count) AS bags_count,
            MAX(weight_per_bag) AS weight_per_bag
          FROM supply_product_package_category
          GROUP BY supply_product_id
        ) AS sppc ON sppc.supply_product_id = sp.id
      `;

      let whereConditions = ["sp.is_deleted = 0"];
      let values = [];

      if (name) {
        whereConditions.push("sp.supply_product_name LIKE ?");
        values.push(`%${name}%`);
      }

      if (whereConditions.length) {
        query += " WHERE " + whereConditions.join(" AND ");
      }

      if (flag === 1) {
        query += " HAVING quantity > 0";
      }

      query += " ORDER BY sp.id DESC";

      if (pageNum) {
        query += " LIMIT ? OFFSET ?";
        values.push(limit, offset);
      }

      [rows] = await db.query(query, values);
    }

    return NextResponse.json({
      status: 200,
      success: true,
      products: rows,
    });
  } catch (error) {
    console.error("Error in GET:", error);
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
