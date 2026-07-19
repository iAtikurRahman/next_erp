export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import db from "../../../../lib/db_connec";
import validateServerToken from "../../server_validation";
import isValidRequestFromClient from "../../client_validation";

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

    // Extract query parameters
    const { searchParams } = new URL(req.url);
    const supply_product_id = searchParams.get("supply_product_id");
    const warehouse_id = searchParams.get("warehouse_id");

    if (!supply_product_id || !warehouse_id) {
      return NextResponse.json({
        status: 400,
        success: false,
        message: "supply_product_id and warehouse_id are required parameters.",
      });
    }

    // Get available bag weights and quantities for the specific product and warehouse.
    // Use supply_stock_history (not package_category) so production consumptions are reflected.
    // For each distinct weight_per_bag, take the LATEST row's remaining values.
    const query = `
      SELECT
        ssh1.supply_production_weight_per_bag AS weight_per_bag,
        ssh1.warehouse_remaining_quantity      AS total_quantity,
        ssh1.warehouse_remaining_bags_count    AS total_bags
      FROM supply_stock_history ssh1
      INNER JOIN (
        SELECT supply_production_weight_per_bag, MAX(id) AS max_id
        FROM supply_stock_history
        WHERE supply_product_id = ? AND warehouse_id = ?
        GROUP BY supply_production_weight_per_bag
      ) ssh2 ON ssh1.id = ssh2.max_id
      WHERE ssh1.warehouse_remaining_bags_count > 0
        AND ssh1.warehouse_remaining_quantity  > 0
      ORDER BY ssh1.supply_production_weight_per_bag ASC;
    `;

    const [rows] = await db.query(query, [supply_product_id, warehouse_id]);

    console.log(`Available weights query for product ${supply_product_id} in warehouse ${warehouse_id}:`, rows);

    // Format the response to include detailed information about available weights
    const availableWeights = rows.map(row => ({
      weight_per_bag: parseFloat(row.weight_per_bag),
      total_quantity: parseFloat(row.total_quantity),
      total_bags: parseInt(row.total_bags),
      max_bags_available: parseInt(row.total_bags),
      display_text: `${row.weight_per_bag}kg (${row.total_bags} bags, ${row.total_quantity}kg total)`
    }));

    // Also get the product and warehouse names for reference
    const [productInfo] = await db.query(`
      SELECT 
        sp.supply_product_name,
        w.warehouse_name
      FROM supply_product sp
      LEFT JOIN warehouse w ON w.id = ?
      WHERE sp.id = ?
    `, [warehouse_id, supply_product_id]);

    const productName = productInfo[0]?.supply_product_name || `Product ID: ${supply_product_id}`;
    const warehouseName = productInfo[0]?.warehouse_name || `Warehouse ID: ${warehouse_id}`;

    return NextResponse.json({
      status: 200,
      success: true,
      data: {
        supply_product_id: parseInt(supply_product_id),
        warehouse_id: parseInt(warehouse_id),
        product_name: productName,
        warehouse_name: warehouseName,
        available_weights: availableWeights,
        total_available_quantity: availableWeights.reduce((sum, w) => sum + w.total_quantity, 0),
        total_available_bags: availableWeights.reduce((sum, w) => sum + w.total_bags, 0)
      }
    });

  } catch (error) {
    console.error("Error fetching available bag weights:", error);
    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while fetching available bag weights.",
      error: error.message,
    });
  }
}
