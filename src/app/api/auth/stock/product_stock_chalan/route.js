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

    const { searchParams } = new URL(req.url);
    const page = parseInt(searchParams.get("page"), 10) || 1;
    const production_chalan = searchParams.get("production_chalan");
    const production_date = searchParams.get("production_date");
    const production_done = searchParams.get("production_done");
    const id = searchParams.get("id");
    const limit = 10;
    const offset = (page - 1) * limit;

    if (isNaN(limit) || isNaN(offset)) {
      throw new Error("Invalid pagination parameters");
    }

    let params = [];
    let conditions = [];

    // First, set the group_concat_max_len to a higher value
    await db.query("SET SESSION group_concat_max_len = 1000000;");

    let query = `
      SELECT 
    p.id,
    p.production_date,
    p.production_chalan,
    p.manufacture_cost,
    p.factory_id,
    f.name AS factory_name,
    p.supply_product_package_category,
    p.total_quantity,
    p.total_bags_count,
    p.total_weight,
    p.remarks,
    p.is_production,
    p.is_deleted,
    p.updated_by,
    p.updated_at,
    p.created_by,
    p.created_at,
    (
        SELECT COALESCE(SUM(ppc2.quantity), 0)
        FROM production_package_category ppc2
        WHERE ppc2.production_id = p.id AND ppc2.is_deleted = 0
    ) AS total_quantity_this_chalan,
    (
        SELECT COALESCE(SUM(sppc_calc.total_price), 0)
        FROM production_package_category ppc2
        LEFT JOIN (
            SELECT 
                supply_product_id,
                SUM(unit_price * quantity) AS total_price
            FROM supply_product_package_category
            GROUP BY supply_product_id
        ) AS sppc_calc ON sppc_calc.supply_product_id = ppc2.supply_product_id
        WHERE ppc2.production_id = p.id AND ppc2.is_deleted = 0
    ) AS total_price_this_chalan,
    COALESCE(
      CONCAT(
        '[',
          GROUP_CONCAT(
            JSON_OBJECT(
              'id', ppc.id,
              'supply_product_id', ppc.supply_product_id,
              'package_variant', ppc.package_variant,
              'quantity', ppc.quantity,
              'bags_count', ppc.bags_count,
              'weight_per_bag', ppc.weight_per_bag,
              'warehouse_id', w.id,
              'warehouse_name', w.warehouse_name,
              'supply_product_name', COALESCE(sp.supply_product_name, 'Unknown Product'),
              'average_unit_price', IFNULL(sppc_avg.avg_unit_price, 0),
              'total_price', IFNULL(sppc_avg.total_price, 0),
              'total_quantity', IFNULL(sppc_avg.total_quantity, 0),
              'unit_price_cal', IFNULL(sppc_calc.unit_price_cal, 0)
            )
            ORDER BY ppc.id ASC SEPARATOR ','
          ),
        ']'
      ),
      '[]'
    ) AS stock_products_all
FROM production AS p
LEFT JOIN production_package_category AS ppc 
      ON ppc.production_id = p.id AND ppc.is_deleted = 0
LEFT JOIN warehouse AS w 
      ON w.id = ppc.warehouse_id
LEFT JOIN supply_product sp 
      ON sp.id = ppc.supply_product_id
LEFT JOIN (
    SELECT 
        supply_product_id,
        SUM(unit_price * quantity) AS total_price,
        SUM(quantity) AS total_quantity,
        SUM(total_price) / SUM(quantity) AS avg_unit_price
    FROM supply_product_package_category
    GROUP BY supply_product_id
) AS sppc_avg
      ON sppc_avg.supply_product_id = ppc.supply_product_id
LEFT JOIN factory AS f 
      ON f.id = p.factory_id
LEFT JOIN (
    SELECT 
        sppc.supply_product_id,
        (AVG(sppc.unit_price) 
         + AVG(((ss.additional_cost + ss.transportion_cost) - ss.discount)/ss.total_quantity)
        ) AS unit_price_cal
    FROM supply_product_package_category AS sppc
    LEFT JOIN supply_stock AS ss 
        ON ss.id = sppc.supply_stock_id
    WHERE sppc.is_deleted = 0
    GROUP BY sppc.supply_product_id
) AS sppc_calc 
  ON sppc_calc.supply_product_id = ppc.supply_product_id
    `;

    // **Filtering Logic**
    if (production_chalan) {
      conditions.push(`p.production_chalan LIKE ?`);
      params.push(`%${production_chalan}%`);
    }
    if (production_date) {
      conditions.push(`DATE(p.production_date) = ?`);
      params.push(production_date);
    }

    if (id) {
      conditions.push(`p.id = ?`);
      params.push(id);
    }

    if (production_done !== null) {
      if (String(production_done) === "0") {
        conditions.push(`NOT EXISTS (
          SELECT 1 FROM product_stock ps
          WHERE ps.production_chalan = p.id AND ps.is_deleted = 0
        )`);
      } else if (String(production_done) === "1") {
        conditions.push(`EXISTS (
          SELECT 1 FROM product_stock ps
          WHERE ps.production_chalan = p.id AND ps.is_deleted = 0
        )`);
      }
    }

    // Always exclude deleted production records
    conditions.push(`p.is_deleted = 0`);

    // **Apply Conditions**
    if (conditions.length > 0) {
      query += " WHERE " + conditions.join(" AND ");
    }

    // **Complete query with grouping and pagination**
    query += ` GROUP BY p.id ORDER BY p.id DESC LIMIT ? OFFSET ?`;
    params.push(limit, offset);

    const [rows] = await db.query(query, params);

    // Parse the JSON strings in stock_products_all to actual JSON objects
    const processedRows = rows.map(row => {
      try {
        return {
          ...row,
          stock_products_all: row.stock_products_all ? JSON.parse(row.stock_products_all) : []
        };
      } catch (e) {
        console.error("Error parsing stock_products_all JSON:", e);
        return {
          ...row,
          stock_products_all: []
        };
      }
    });

    return NextResponse.json({
      status: 200,
      success: true,
      products: processedRows,
    });
  } catch (error) {
    console.error("Error fetching production data:", error);
    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while fetching production data.",
      error: error.message,
    });
  }
}