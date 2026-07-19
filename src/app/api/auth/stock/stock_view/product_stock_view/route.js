export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import db from "../../../../../lib/db_connec";
import validateServerToken from "../../../server_validation";
import isValidRequestFromClient from "../../../client_validation";

// export async function GET(req) {
//   try {
//     // Validate the client request token
//     const clientValidation = isValidRequestFromClient(req);
//     if (!clientValidation.valid) {
//       return NextResponse.json({
//         status: 401,
//         success: false,
//         message: clientValidation.message,
//       });
//     }

//     // Validate the server token
//     await validateServerToken();

//     const { searchParams } = new URL(req.url);
//     const page = parseInt(searchParams.get("page"), 10) || 1;
//     const limit = 10;
//     const offset = (page - 1) * limit;

//     if (isNaN(limit) || isNaN(offset)) {
//       throw new Error("Invalid pagination parameters");
//     }

//     // Extract filters
//     const supplyProductName = searchParams.get("supply_product_name");
//     const packageVariant = searchParams.get("package_variant");
//     const warehouseName = searchParams.get("warehouse_name");
//     const minQuantity = searchParams.get("min_quantity");
//     const maxQuantity = searchParams.get("max_quantity");

//     // Construct WHERE conditions dynamically
//     const filters = [];
//     const values = [];

//     if (supplyProductName) {
//       filters.push("sp.supply_product_name LIKE ?");
//       values.push(`%${supplyProductName}%`);
//     }
//     if (packageVariant) {
//       filters.push("sppc.package_variant LIKE ?");
//       values.push(`%${packageVariant}%`);
//     }
//     if (warehouseName) {
//       filters.push("w.warehouse_name LIKE ?");
//       values.push(`%${warehouseName}%`);
//     }
//     if (minQuantity) {
//       filters.push("sppc.quantity >= ?");
//       values.push(parseInt(minQuantity, 10));
//     }
//     if (maxQuantity) {
//       filters.push("sppc.quantity <= ?");
//       values.push(parseInt(maxQuantity, 10));
//     }

//     // Build final SQL query
//     let query = `
//       SELECT
//           sp.supply_product_name,
//           sppc.supply_product_id,
//           sppc.package_variant,
//           CONCAT(w.warehouse_name, " - ", w.warehouse_row_capacity) AS warehouse,
//           SUM(sppc.quantity) AS total_quantity,
//           MAX(sppc.created_at) AS latest_created_at,
//           COUNT(*) OVER () AS total
//       FROM
//           supply_product sp
//       LEFT JOIN
//           supply_product_package_category sppc
//           ON sppc.supply_product_id = sp.id
//       LEFT JOIN
//           warehouse w
//           ON w.id = sppc.warehouse_id
//       WHERE
//           sppc.package_variant IS NOT NULL
//     `;

//     if (filters.length > 0) {
//       query += " AND " + filters.join(" AND ");
//     }

//     query += `
//       GROUP BY
//           sp.supply_product_name,
//           sppc.supply_product_id,
//           sppc.package_variant,
//           CONCAT(w.warehouse_name, " - ", w.warehouse_row_capacity)
//       ORDER BY
//           latest_created_at
//       LIMIT ? OFFSET ?`;

//     values.push(limit, offset);

//     // Execute query
//     const [rows] = await db.query(query, values);

//     return NextResponse.json({
//       status: 200,
//       success: true,
//       products: rows,
//     });
//   } catch (error) {
//     return NextResponse.json({
//       status: 500,
//       success: false,
//       message: "An error occurred while fetching products.",
//       error: error.message,
//     });
//   }
// }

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
    const limit = parseInt(searchParams.get("limit"), 10) || 10;
    const offset = (page - 1) * limit;

    if (isNaN(limit) || isNaN(offset)) {
      throw new Error("Invalid pagination parameters");
    }

    // Extract filters
    const productName = searchParams.get("supply_product_name");
    const packageVariant = searchParams.get("package_variant");

    // Build filter conditions
    const filterConditions = [];
    const filterValues = [];

    if (productName) {
      filterConditions.push("pc.product_name LIKE ?");
      filterValues.push(`%${productName}%`);
    }
    if (packageVariant) {
      filterConditions.push("ppc.quantity_in_package = ?");
      filterValues.push(Number(packageVariant));
    }

    const filterClause = filterConditions.length > 0
      ? " AND " + filterConditions.join(" AND ")
      : "";

    // Execute query
    let query = `
      SELECT 
        psh.product_package_category_id as product_id,
        pc.product_name, 
        psh.total_remaining_quantity AS remaining_quantity,
        pc.product_id AS product_category_id,
        ppc.quantity_in_package,
        p.product AS category
        FROM product_stock_history psh
        LEFT JOIN product_category pc ON pc.id = psh.product_package_category_id
        LEFT JOIN products p ON p.id = pc.product_id
        LEFT JOIN product_package_category ppc ON ppc.product_id = psh.product_package_category_id
        WHERE psh.id = (
          SELECT MAX(id)
          FROM product_stock_history
          WHERE product_package_category_id = psh.product_package_category_id
        )${filterClause}
    `;

    // Count query with same filters
    const countQuery = `
      SELECT COUNT(*) as total
      FROM product_stock_history psh
      LEFT JOIN product_category pc ON pc.id = psh.product_package_category_id
      LEFT JOIN products p ON p.id = pc.product_id
      LEFT JOIN product_package_category ppc ON ppc.product_id = psh.product_package_category_id
      WHERE psh.id = (
        SELECT MAX(id)
        FROM product_stock_history
        WHERE product_package_category_id = psh.product_package_category_id
      )${filterClause}
    `;

    // Only add pagination if limit is not too large (for normal pagination)
    if (limit < 10000) {
      query += ` LIMIT ? OFFSET ?`;
      const values = [...filterValues, limit, offset];
      const [rows] = await db.query(query, values);
      const [countResult] = await db.query(countQuery, filterValues);
      const total = countResult[0]?.total || rows.length;
      
      return NextResponse.json({
        status: 200,
        success: true,
        products: rows,
        total: total
      });
    } else {
      const [rows] = await db.query(query, filterValues);
      const [countResult] = await db.query(countQuery, filterValues);
      const total = countResult[0]?.total || rows.length;
      
      return NextResponse.json({
        status: 200,
        success: true,
        products: rows,
        total: total
      });
    }
  } catch (error) {
    console.log("Step1", error);
    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while fetching products.",
      error: error.message,
    });
  }
}
