export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import db from "../../../../lib/db_connec";
import validateServerToken from "../../server_validation";
import isValidRequestFromClient from "../../client_validation";

// export async function POST(req) {
//   const connection = await db.getConnection(); // Get a connection from the pool

//   try {
//       // Validate the client request token
//       const clientValidation = isValidRequestFromClient(req);
//       if (!clientValidation.valid) {
//           console.log('Client validation failed:', clientValidation);
//           return NextResponse.json({
//               status: 401,
//               success: false,
//               message: clientValidation.message,
//           });
//       }

//       // Validate the server token
//       try {
//           await validateServerToken();
//       } catch (error) {
//           console.error('Server Token Validation Failed:', error);
//           return NextResponse.json({
//               status: 401,
//               success: false,
//               message: 'Server token validation failed.',
//               error: error.message,
//           });
//       }

//       // Parse form data
//       const formData = await req.formData();
//       console.log('Form Data:', Array.from(formData.entries()));

//       // Extract form fields
//       const product_id = formData.get('product_id');
//       const product_name = formData.get('product_name');
//       const is_deleted = 0;
//       const updated_by = formData.get('updated_by');
//       const created_by = formData.get('created_by');
//       const package_variant = formData.get('package_variant');
//       const quantity_in_package = formData.get('quantity_in_package');
//       const package_wise_unit_price = formData.get('package_wise_unit_price');

//       // Handle file upload
//       const picture = formData.get('product_image');
//       if (!picture || picture.size === 0) {
//           console.error('Invalid file upload.');
//           return NextResponse.json({
//               status: 400,
//               success: false,
//               message: 'Invalid file upload.',
//           });
//       }

//       // Create upload directory
//       const uploadDir = path.join(process.cwd(), 'public', 'assets');
//       await fs.mkdir(uploadDir, { recursive: true });

//       // Generate a unique filename for the uploaded image
//       const pictureName = `${Date.now()}_${picture.name}`;
//       const picturePath = path.join(uploadDir, pictureName);

//       // Save the file
//       await fs.writeFile(picturePath, Buffer.from(await picture.arrayBuffer()));

//       // Start transaction
//       await connection.beginTransaction();

//       // Insert into `product_category` table
//       const query1 = `
//           INSERT INTO product_category (product_id, product_name, product_image, is_deleted, updated_by, updated_at, created_by, created_at)
//           VALUES (?, ?, ?, ?, ?, NOW(), ?, NOW());
//       `;

//       const [result1] = await connection.execute(query1, [
//           product_id,
//           product_name,
//           `/assets/${pictureName}`,
//           is_deleted,
//           updated_by,
//           created_by
//       ]);

//       console.log('Inserted product_category ID:', result1.insertId);
//       if (!result1.insertId) throw new Error('Failed to insert product_category');

//       // Insert into `product_package_category` table
//       const query2 = `
//           INSERT INTO product_package_category (product_id, package_variant, quantity_in_package, product_category_image, package_wise_unit_price, is_deleted, updated_by, updated_at, created_by, created_at)
//           VALUES (?, ?, ?, ?, ?, ?, ?, NOW(), ?, NOW());
//       `;

//       const [result2] = await connection.execute(query2, [
//           result1.insertId,
//           package_variant,
//           quantity_in_package,
//           `/assets/${pictureName}`,
//           package_wise_unit_price,
//           is_deleted,
//           updated_by,
//           created_by
//       ]);

//       // Commit transaction
//       await connection.commit();

//       // Return success response
//       return NextResponse.json({
//           status: 200,
//           success: true,
//           message: 'Product created successfully',
//           productId: result2.insertId
//       });
//   } catch (error) {
//       console.error('Product creation error:', error);

//       // Rollback transaction if there's an error
//       await connection.rollback();

//       return NextResponse.json({
//           status: 500,
//           success: false,
//           message: 'An error occurred while creating the product.',
//           error: error.message,
//       });
//   } finally {
//       // Release the connection back to the pool
//       connection.release();
//   }
// }
export async function POST(req) {
  const connection = await db.getConnection(); // Get a connection from the pool

  try {
    // Validate the client request token
    const clientValidation = isValidRequestFromClient(req);
    if (!clientValidation.valid) {
      console.log("Client validation failed:", clientValidation);
      return NextResponse.json({
        status: 401,
        success: false,
        message: clientValidation.message,
      });
    }

    // Validate the server token
    try {
      await validateServerToken();
    } catch (error) {
      console.error("Server Token Validation Failed:", error);
      return NextResponse.json({
        status: 401,
        success: false,
        message: "Server token validation failed.",
        error: error.message,
      });
    }

    // Parse form data
    const formData = await req.formData();
    console.log("Form Data:", Array.from(formData.entries()));

    // Extract form fields
    const product_id = formData.get("product_cat_id");
    const product_name = formData.get("product_name");
    const is_deleted = 0;
    const updated_by = formData.get("updated_by");
    const created_by = formData.get("created_by");
    let package_variant = formData.get("package_variant");
    const quantity_in_package = formData.get("quantity_in_package");

    // Validate and convert package_wise_unit_price to a valid decimal
    let package_wise_unit_price = formData.get("package_wise_unit_price");
    if (!package_wise_unit_price || isNaN(package_wise_unit_price.trim())) {
      package_wise_unit_price = "0.00"; // Default to 0 if empty or invalid
    } else {
      package_wise_unit_price = parseFloat(package_wise_unit_price).toFixed(2); // Ensure it's a valid decimal
    }
    package_variant = quantity_in_package;
    // Start transaction
    await connection.beginTransaction();
    // Insert into `product_category` table
    // product_category== product table
    // here product_id means product_cat_id
    const query1 = `
          INSERT INTO product_category (product_id, product_name, is_deleted, updated_by, updated_at, created_by, created_at)
          VALUES (?, ?, ?, ?, NOW(), ?, NOW());
      `;

    const [result1] = await connection.execute(query1, [
      product_id,
      product_name,
      is_deleted,
      updated_by,
      created_by,
    ]);

    if (!result1.insertId) throw new Error("Failed to insert product_category");

    // Insert into `product_package_category` table
    const query2 = `
          INSERT INTO product_package_category (product_id, package_variant, quantity_in_package, package_wise_unit_price, is_deleted, updated_by, updated_at, created_by, created_at)
          VALUES (?, ?, ?, ?, ?, ?, NOW(), ?, NOW());
      `;

    const [result2] = await connection.execute(query2, [
      result1.insertId,
      package_variant,
      quantity_in_package,
      package_wise_unit_price, // Now guaranteed to be a valid decimal or NULL
      is_deleted,
      updated_by,
      created_by,
    ]);

    //add on the history table
    // const query3 = `
    //   INSERT INTO product_stock_history (
    //     type,
    //     module_id,
    //     product_package_category_id,
    //     warehouse_id,
    //     initial_quantity,
    //     sale_stock_quantity,
    //     warehouse_remaing_quantity,
    //     total_remaining_quantity,
    //     updated_at,
    //     updated_by,
    //     created_at,
    //     created_by
    //   ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    // `;

    // const values = [
    //   "product_stock", // type
    //   result1.insertId, // module_id (e.g., from earlier insert)

    //   new Date(), // updated_at

    //   new Date(), // created_at
    // ];

    // await connection.execute(query3, values);

    // Commit transaction
    await connection.commit();

    // Return success response
    return NextResponse.json({
      status: 200,
      success: true,
      message: "Product created successfully",
      productId: result2.insertId,
    });
  } catch (error) {
    console.error("Product creation error:", error);

    // Rollback transaction if there's an error
    await connection.rollback();

    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while creating the product.",
      error: error.message,
    });
  } finally {
    // Release the connection back to the pool
    connection.release();
  }
}
export async function PUT(req) {
  const connection = await db.getConnection(); // Get a connection from the pool

  try {
    // Validate the client request token
    const clientValidation = isValidRequestFromClient(req);
    if (!clientValidation.valid) {
      console.log("Client validation failed:", clientValidation);
      return NextResponse.json({
        status: 401,
        success: false,
        message: clientValidation.message,
      });
    }

    // Validate the server token
    try {
      await validateServerToken();
    } catch (error) {
      console.error("Server Token Validation Failed:", error);
      return NextResponse.json({
        status: 401,
        success: false,
        message: "Server token validation failed.",
        error: error.message,
      });
    }

    // Parse form data
    const formData = await req.formData();
    console.log("Form Data:", Array.from(formData.entries()));
    const { searchParams } = new URL(req.url);
    const product_Primary_key = parseInt(searchParams.get("id"));

    // Extract form fields
    const product_category_id = formData.get("product_cat_id"); // Required for update
    console.log("product_Primary_key ", product_Primary_key);
    console.log("product cat id ", product_category_id);
    const product_package_id = formData.get("product_package_id"); // Required for update
    // const product_id = formData.get("product_id");
    const product_name = formData.get("product_name");
    const updated_by = formData.get("updated_by");
    let package_variant = formData.get("package_variant");
    const quantity_in_package = formData.get("quantity_in_package");

    // Validate required fields for update
    if (!product_Primary_key) {
      return NextResponse.json({
        status: 400,
        success: false,
        message: "Missing required IDs for update operation",
      });
    }

    // Validate and convert package_wise_unit_price to a valid decimal
    let package_wise_unit_price = formData.get("package_wise_unit_price");
    if (!package_wise_unit_price || isNaN(package_wise_unit_price.trim())) {
      package_wise_unit_price = "0.00"; // Default to 0 if empty or invalid
    } else {
      package_wise_unit_price = parseFloat(package_wise_unit_price).toFixed(2); // Ensure it's a valid decimal
    }

    // Map quantity to package variant
    package_variant = quantity_in_package;

    // Start transaction
    await connection.beginTransaction();

    // Update the product_category table
    const query1 = `
      UPDATE product_category 
      SET 
        product_id = ?,
        product_name = ?,
        updated_by = ?,
        updated_at = NOW()
      WHERE id = ?;
    `;
    console.log("query for update ");
    const [result1] = await connection.execute(query1, [
      product_category_id,
      product_name,
      updated_by,
      product_Primary_key,
    ]);

    console.log(
      "Updated product_category, affected rows:",
      result1.affectedRows
    );

    if (result1.affectedRows === 0) {
      throw new Error("Product category not found or no changes made");
    }

    // Update the product_package_category table
    const query2 = `
      UPDATE product_package_category 
      SET 
        package_variant = ?,
        quantity_in_package = ?,
        package_wise_unit_price = ?,
        updated_by = ?,
        updated_at = NOW()
      WHERE product_id = ?;
    `;

    const [result2] = await connection.execute(query2, [
      package_variant,
      quantity_in_package,
      package_wise_unit_price,
      updated_by,
      product_Primary_key, // Using the product_category id as the foreign key
    ]);

    console.log(
      "Updated product_package_category, affected rows:",
      result2.affectedRows
    );

    if (result2.affectedRows === 0) {
      throw new Error("Product package not found or no changes made");
    }

    // Commit transaction
    await connection.commit();

    // Return success response
    return NextResponse.json({
      status: 200,
      success: true,
      message: "Product updated successfully",
      product: {
        category_id: product_category_id,
        package_id: product_package_id,
      },
    });
  } catch (error) {
    console.error("Product update error:", error);

    // Rollback transaction if there's an error
    await connection.rollback();

    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while updating the product.",
      error: error.message,
    });
  } finally {
    // Release the connection back to the pool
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

    // Validate the server token
    await validateServerToken();

    const { searchParams } = new URL(req.url);
    const action = searchParams.get("action");
    const page = searchParams.get("page");
    const id = searchParams.get("id");
    const name = searchParams.get("name");

    // --- Action: get available stock for a specific product in a specific warehouse ---
    if (action === "warehouse_stock") {
      const productId = searchParams.get("product_id");
      const warehouseId = searchParams.get("warehouse_id");
      if (!productId || !warehouseId) {
        return NextResponse.json({ status: 400, success: false, message: "product_id and warehouse_id required." });
      }
      const [rows] = await db.query(
        `SELECT IFNULL(warehouse_remaing_quantity, 0) AS available_bags
         FROM product_stock_history
         WHERE product_package_category_id = ? AND warehouse_id = ? AND is_deleted = 0
         ORDER BY id DESC LIMIT 1`,
        [productId, warehouseId]
      );
      const available = rows.length > 0 ? Number(rows[0].available_bags) : 0;
      return NextResponse.json({ status: 200, success: true, available_bags: available });
    }

    // --- Action: get warehouses that have stock for a specific product ---
    if (action === "warehouses_with_stock") {
      const productId = searchParams.get("product_id");
      if (!productId) {
        return NextResponse.json({ status: 400, success: false, message: "product_id required." });
      }

      // Get latest product_json for this product
      const [latestHistory] = await db.query(
        `SELECT product_json FROM product_stock_history
         WHERE product_package_category_id = ? AND is_deleted = 0
         ORDER BY id DESC LIMIT 1`,
        [productId]
      );

      if (latestHistory.length === 0) {
        return NextResponse.json({ status: 200, success: true, warehouses: [] });
      }

      const productJson =
        typeof latestHistory[0].product_json === "string"
          ? JSON.parse(latestHistory[0].product_json)
          : latestHistory[0].product_json || {};

      const warehouseIds = Object.keys(productJson).filter(
        (wid) => Number(productJson[wid]) > 0
      );

      if (warehouseIds.length === 0) {
        return NextResponse.json({ status: 200, success: true, warehouses: [] });
      }

      const placeholders = warehouseIds.map(() => "?").join(", ");
      const [warehouseRows] = await db.query(
        `SELECT id, warehouse_name FROM warehouse WHERE id IN (${placeholders}) AND (is_deleted IS NULL OR is_deleted != 1) ORDER BY warehouse_name ASC`,
        warehouseIds
      );

      const rows = warehouseRows.map((w) => ({
        id: w.id,
        warehouse_name: w.warehouse_name,
        available_bags: Number(productJson[String(w.id)]) || 0,
      }));

      return NextResponse.json({ status: 200, success: true, warehouses: rows });
    }

    let params = [];
    let query = `
      SELECT 
          p.id AS product_id, 
          p.product_name,
          p.product_image,
          pc.id AS product_cat_id, 
          pc.product AS product_cat_name,
          ppc.package_variant,
          ppc.quantity_in_package,
          ppc.package_wise_unit_price,
          IFNULL(remainingData.total_remaining_quantity, 0) AS balance,
          (SELECT COUNT(id) FROM product_package_category) AS total
        FROM product_category p 
        LEFT JOIN products pc ON pc.id = p.product_id
        LEFT JOIN product_package_category ppc ON ppc.product_id = p.id
        LEFT JOIN (SELECT product_package_category_id, total_remaining_quantity
      FROM product_stock_history psh
      WHERE id = (
        SELECT MAX(id)
        FROM product_stock_history
        WHERE product_package_category_id = psh.product_package_category_id
      )) AS remainingData ON remainingData.product_package_category_id = p.id
        WHERE p.is_deleted !=1
    `;

    if (id) {
      query += ` AND p.id = ?`;
      params.push(id);
    }

    if (name) {
      query += ` AND p.product_name LIKE ?`;
      params.push(`%${name}%`);
    }

    if (page) {
      const pageInt = parseInt(page, 10);
      const limit = 10;
      const offset = (pageInt - 1) * limit;

      if (isNaN(limit) || isNaN(offset)) {
        throw new Error("Invalid pagination parameters");
      }

      query += ` ORDER BY p.id DESC LIMIT ? OFFSET ?`;
      params.push(limit, offset);
    } else {
      query += ` ORDER BY p.id DESC`; // Full data fetch, no limit/offset
    }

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

// export async function PUT(req) {
//   try {
//     const { searchParams } = new URL(req.url);
//     const productId = parseInt(searchParams.get("id"));

//     const {
//       product_id,
//       product_name,
//       product_image,
//       quantity,
//       warehouse_id,
//       is_deleted,
//       updated_by,
//     } = await req.json();

//     const query = `
//       UPDATE product
//       SET
//         product_id = ?,
//         product_name = ?,
//         product_image = ?,
//         quantity = ?,
//         warehouse_id = ?,
//         is_deleted = ?,
//         updated_by = ?,
//         updated_at = CURRENT_TIMESTAMP
//       WHERE id = ?
//     `;
//     console.log(
//       product_id,
//       product_name,
//       product_image,
//       quantity,
//       warehouse_id,
//       is_deleted,
//       updated_by,
//       productId
//     );
//     const [result] = await db.execute(query, [
//       product_id,
//       product_name,
//       product_image,
//       quantity,
//       warehouse_id,
//       is_deleted,
//       updated_by,
//       productId,
//     ]);

//     if (result.affectedRows === 0) {
//       return NextResponse.json({
//         status: 404,
//         success: false,
//         message: "Product not found",
//       });
//     }

//     return NextResponse.json({
//       status: 200,
//       success: true,
//       message: "Product updated successfully",
//     });
//   } catch (error) {
//     return NextResponse.json({
//       status: 500,
//       success: false,
//       message: "An error occurred while updating the product.",
//       error: error.message,
//     });
//   }
// }

export async function DELETE(req) {
  try {
    // Get productId from query parameters (expected to be the id of the product category)
    const { searchParams } = new URL(req.url);
    const productId = parseInt(searchParams.get("id"));

    if (isNaN(productId)) {
      return NextResponse.json({
        status: 400,
        success: false,
        message: "Invalid product ID.",
      });
    }

    // SQL query to mark the product category as deleted by updating the 'is_deleted' column
    const query = `UPDATE product_category SET is_deleted = 1 WHERE id = ?`;

    // Execute the query with the provided productId
    const [result] = await db.execute(query, [productId]);

    // Check if any row was affected (i.e., the product category exists and was updated)
    if (result.affectedRows === 0) {
      return NextResponse.json({
        status: 404,
        success: false,
        message: "Product category not found or already deleted.",
      });
    }

    return NextResponse.json({
      status: 200,
      success: true,
      message: "Product category marked as deleted successfully.",
    });
  } catch (error) {
    return NextResponse.json({
      status: 500,
      success: false,
      message:
        "An error occurred while marking the product category as deleted.",
      error: error.message,
    });
  }
}
