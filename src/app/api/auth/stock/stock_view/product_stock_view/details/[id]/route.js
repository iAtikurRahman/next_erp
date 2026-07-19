export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import db from "../../../../../../../lib/db_connec";
import validateServerToken from "../../../../../server_validation";
import isValidRequestFromClient from "../../../../../client_validation";

export async function GET(req, { params }) {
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

    const { id } = params;

    if (!id) {
      return NextResponse.json({
        status: 400,
        success: false,
        message: "Product ID is required",
      });
    }

    // Step 1: Get latest product_json for this product_package_category_id
    const [latestHistory] = await db.query(
      `SELECT psh.product_json, pc.product_name, ppc.quantity_in_package
       FROM product_stock_history psh
       LEFT JOIN product_category pc ON pc.id = psh.product_package_category_id
       LEFT JOIN product_package_category ppc ON ppc.product_id = psh.product_package_category_id
       WHERE psh.product_package_category_id = ?
         AND psh.is_deleted = 0
       ORDER BY psh.id DESC
       LIMIT 1`,
      [id]
    );

    if (latestHistory.length === 0) {
      return NextResponse.json({
        status: 404,
        success: false,
        message: "Product not found",
      });
    }

    const productName = latestHistory[0].product_name;
    const quantityInPackage = Number(latestHistory[0].quantity_in_package || 0);
    const productJson =
      typeof latestHistory[0].product_json === "string"
        ? JSON.parse(latestHistory[0].product_json)
        : latestHistory[0].product_json || {};

    // Step 2: Get warehouse names for all warehouse_ids in product_json
    const warehouseIds = Object.keys(productJson).filter(
      (wid) => Number(productJson[wid]) > 0
    );

    let warehouses = [];
    if (warehouseIds.length > 0) {
      const placeholders = warehouseIds.map(() => "?").join(", ");
      const [warehouseRows] = await db.query(
        `SELECT id, warehouse_name FROM warehouse WHERE id IN (${placeholders}) ORDER BY warehouse_name ASC`,
        warehouseIds
      );

      warehouses = warehouseRows.map((w) => ({
        warehouse_id: w.id,
        warehouse_name: w.warehouse_name,
        warehouse_bags_count: Number(productJson[String(w.id)]) || 0,
      }));
    }

    const product = {
      product_id: id,
      product_name: productName,
      quantity_in_package: quantityInPackage,
    };

    return NextResponse.json({
      status: 200,
      success: true,
      product,
      warehouses,
    });
  } catch (error) {
    console.error("Error fetching product details:", error);
    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while fetching product details.",
      error: error.message,
    });
  }
}
