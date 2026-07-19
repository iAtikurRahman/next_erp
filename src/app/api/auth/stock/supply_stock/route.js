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
    const id = searchParams.get("id");

    // If id is provided, return specific product details
    if (id) {
      const detailQuery = `
        SELECT 
          ssh.supply_product_id,
          sp.supply_product_name,
          sp.id,
          sp.supply_product_id AS product_id,
          ssh.warehouse_id,
          w.warehouse_name,
          ssh.warehouse_remaining_quantity AS warehouse_quantity,
          ssh.warehouse_remaining_bags_count AS warehouse_bags_count,
          ssh.total_remaining_quantity AS total_quantity,
          ssh.total_remaining_bags_count AS total_bags_count,
          ssh.created_at AS latest_created_at
        FROM supply_stock_history ssh
        LEFT JOIN supply_product sp ON sp.id = ssh.supply_product_id
        LEFT JOIN warehouse w ON w.id = ssh.warehouse_id
        WHERE ssh.supply_product_id = ?
          AND ssh.id IN (
            SELECT latest.max_id
            FROM (
              SELECT MAX(id) AS max_id
              FROM supply_stock_history
              WHERE supply_product_id = ?
              GROUP BY warehouse_id
            ) AS latest
          )
        ORDER BY w.warehouse_name ASC
      `;

      const [detailRows] = await db.query(detailQuery, [id, id]);

      return NextResponse.json({
        status: 200,
        success: true,
        product: detailRows[0] || null,
        products: detailRows,
      });
    }

    const page = parseInt(searchParams.get("page"), 10) || 1;
    const limit = parseInt(searchParams.get("limit"), 10) || 10;
    const offset = (page - 1) * limit;

    if (isNaN(limit) || isNaN(offset)) {
      throw new Error("Invalid pagination parameters");
    }

    // Extract filters
    const supplyProductName = searchParams.get("supply_product_name");
    const packageVariant = searchParams.get("package_variant");
    const warehouseName = searchParams.get("warehouse_name");
    const minQuantity = searchParams.get("min_quantity");
    const maxQuantity = searchParams.get("max_quantity");

    // Build WHERE conditions dynamically
    const filters = [];
    const values = [];

    if (supplyProductName) {
      filters.push("sp.supply_product_name LIKE ?");
      values.push(`%${supplyProductName}%`);
    }
    if (packageVariant) {
      filters.push("sp.supply_product_name LIKE ?");
      values.push(`%${packageVariant}%`);
    }
    if (warehouseName) {
      filters.push("w.warehouse_name LIKE ?");
      values.push(`%${warehouseName}%`);
    }
    if (minQuantity) {
      filters.push("ssh.total_remaining_quantity >= ?");
      values.push(parseInt(minQuantity, 10));
    }
    if (maxQuantity) {
      filters.push("ssh.total_remaining_quantity <= ?");
      values.push(parseInt(maxQuantity, 10));
    }

    // Base query
    let query = `
      SELECT 
        sp.id,
        sp.supply_product_name,
        sp.supply_product_id AS product_id,
        SUM(latest_ssh.warehouse_remaining_bags_count) AS total_bags_count,
        SUM(latest_ssh.warehouse_remaining_quantity) AS total_quantity
      FROM supply_product sp
      INNER JOIN (
        SELECT ssh.*
        FROM supply_stock_history ssh
        INNER JOIN (
          SELECT warehouse_id, supply_product_id, MAX(id) AS max_id
          FROM supply_stock_history
          GROUP BY supply_product_id, warehouse_id
        ) latest ON latest.max_id = ssh.id
      ) latest_ssh ON latest_ssh.supply_product_id = sp.id
      LEFT JOIN warehouse w ON w.id = latest_ssh.warehouse_id
    `;

    // Apply filters
    if (filters.length > 0) {
      query += ` WHERE ${filters.join(" AND ")}`;
    }
    query += ` GROUP BY sp.id, sp.supply_product_name, sp.supply_product_id`;

    // Only add pagination if limit is not too large (for normal pagination)
    if (limit < 10000) {
      // Add COUNT for pagination using a subquery wrapper
      const innerQuery = query;
      query = `SELECT COUNT(*) OVER () AS total, sub.* FROM (${innerQuery}) sub`;
      query += ` LIMIT ? OFFSET ?`;
      values.push(limit, offset);
    }

    const [rows] = await db.query(query, values);

    // Extract total from window function result or use separate count
    let total = rows[0]?.total ?? rows.length;
    if (limit >= 10000) {
      const countQuery = `
        SELECT COUNT(DISTINCT sp.id) as total
        FROM supply_product sp
        INNER JOIN supply_stock_history ssh ON ssh.supply_product_id = sp.id
        LEFT JOIN warehouse w ON w.id = ssh.warehouse_id
        ${filters.length > 0 ? `WHERE ${filters.join(" AND ")}` : ''}
      `;
      const [countResult] = await db.query(countQuery, filters.length > 0 ? values.slice(0, -2) : []);
      total = countResult[0]?.total || rows.length;
    }

    return NextResponse.json({
      status: 200,
      success: true,
      products: rows,
      total: total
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
