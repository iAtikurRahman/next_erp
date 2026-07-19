export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import db from "../../../../lib/db_connec";
import validateServerToken from "../../server_validation";
import isValidRequestFromClient from "../../client_validation";

export async function GET(req) {
  try {
    const clientValidation = isValidRequestFromClient(req);
    if (!clientValidation.valid) {
      return NextResponse.json({ status: 401, success: false, message: clientValidation.message });
    }

    await validateServerToken();

    const { searchParams } = new URL(req.url);
    const from_date = searchParams.get("from_date");
    const to_date = searchParams.get("to_date");

    if (!from_date || !to_date) {
      return NextResponse.json({ status: 400, success: false, message: "from_date and to_date are required." });
    }

    // Get product-wise sale summary grouped by product and bag size
    const [productData] = await db.query(
      `SELECT 
        pc.id AS product_category_id,
        pc.product_name,
        p.id AS parent_product_id,
        p.product AS parent_product_name,
        ppc.quantity_in_package AS bag_size,
        SUM(sp.quantity) AS total_quantity,
        SUM(sp.product_total_price) AS total_amount
      FROM sale_products sp
      JOIN sale s ON s.id = sp.sale_id
      JOIN product_category pc ON pc.id = sp.product_package_id
      JOIN products p ON p.id = pc.product_id
      LEFT JOIN product_package_category ppc ON ppc.product_id = pc.id
      WHERE DATE(s.sale_date) >= ? AND DATE(s.sale_date) <= ?
      GROUP BY pc.id, ppc.quantity_in_package
      ORDER BY p.product, pc.product_name, ppc.quantity_in_package`,
      [from_date, to_date]
    );

    // Get total transportation cost
    const [transportData] = await db.query(
      `SELECT IFNULL(SUM(s.transportion_cost), 0) AS total_transport
      FROM sale s
      WHERE DATE(s.sale_date) >= ? AND DATE(s.sale_date) <= ?`,
      [from_date, to_date]
    );

    // Get serial number range and count (convert Bengali digits to English)
    const [serialData] = await db.query(
      `SELECT 
        MIN(CAST(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(
          s.serial_no, '০', '0'), '১', '1'), '২', '2'), '৩', '3'), '৪', '4'), '৫', '5'), '৬', '6'), '৭', '7'), '৮', '8'), '৯', '9') AS UNSIGNED)) AS min_serial,
        MAX(CAST(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(
          s.serial_no, '০', '0'), '১', '1'), '২', '2'), '৩', '3'), '৪', '4'), '৫', '5'), '৬', '6'), '৭', '7'), '৮', '8'), '৯', '9') AS UNSIGNED)) AS max_serial,
        MAX(CAST(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(
          s.serial_no, '০', '0'), '১', '1'), '২', '2'), '৩', '3'), '৪', '4'), '৫', '5'), '৬', '6'), '৭', '7'), '৮', '8'), '৯', '9') AS UNSIGNED))
        - MIN(CAST(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(
          s.serial_no, '০', '0'), '১', '1'), '২', '2'), '৩', '3'), '৪', '4'), '৫', '5'), '৬', '6'), '৭', '7'), '৮', '8'), '৯', '9') AS UNSIGNED)) AS total_sales
      FROM sale s
      WHERE DATE(s.sale_date) >= ? AND DATE(s.sale_date) <= ?
        AND s.serial_no IS NOT NULL AND s.serial_no != ''`,
      [from_date, to_date]
    );

    // Get total collection/payment for the period
    const [collectionData] = await db.query(
      `SELECT IFNULL(SUM(payment_amount), 0) AS total_collection
      FROM payment
      WHERE DATE(payment_date) >= ? AND DATE(payment_date) <= ?`,
      [from_date, to_date]
    );

    // Get sale return/discount total
    const [discountData] = await db.query(
      `SELECT IFNULL(SUM(s.overall_discount), 0) AS total_discount
      FROM sale s
      WHERE DATE(s.sale_date) >= ? AND DATE(s.sale_date) <= ?`,
      [from_date, to_date]
    );

    // Get total sale return amount for the selected date range
    const [saleReturnData] = await db.query(
      `SELECT IFNULL(SUM(sr.total_return_amount), 0) AS total_sale_return
      FROM sale_return sr
      WHERE DATE(sr.return_date) >= ? AND DATE(sr.return_date) <= ?`,
      [from_date, to_date]
    );

    return NextResponse.json({
      status: 200,
      success: true,
      data: productData,
      summary: {
        total_transport: Number(transportData[0]?.total_transport) || 0,
        min_serial: serialData[0]?.min_serial || 0,
        max_serial: serialData[0]?.max_serial || 0,
        total_sales: Number(serialData[0]?.total_sales) || 0,
        total_collection: Number(collectionData[0]?.total_collection) || 0,
        total_discount: Number(discountData[0]?.total_discount) || 0,
        total_sale_return: Number(saleReturnData[0]?.total_sale_return) || 0,
      },
    });
  } catch (error) {
    console.error("Error fetching sale register:", error);
    return NextResponse.json({ status: 500, success: false, message: "An error occurred.", error: error.message });
  }
}
