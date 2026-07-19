export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import db from "../../../../lib/db_connec";
import validateServerToken from "../../server_validation";
import isValidRequestFromClient from "../../client_validation";

export async function GET(req) {
  try {
    // ✅ Validate client request
    const clientValidation = isValidRequestFromClient(req);
    if (!clientValidation.valid) {
      return NextResponse.json({
        status: 401,
        success: false,
        message: clientValidation.message,
      });
    }

    // ✅ Validate server token
    await validateServerToken();

    const { searchParams } = new URL(req.url);
    const page = parseInt(searchParams.get("page"), 10) || 1;
    let startDate = searchParams.get("startDate");
    let endDate = searchParams.get("endDate");

    const limit = 10;
    const offset = (page - 1) * limit;

    // ✅ If no date range is provided, default to last 7 days
    if (!startDate || !endDate) {
      const today = new Date();
      const eightDaysAgo = new Date(today);
      eightDaysAgo.setDate(today.getDate() - 7);
      startDate = eightDaysAgo.toISOString().split("T")[0];
      endDate = today.toISOString().split("T")[0];
    }
    // recent 7 days income data
    const query1 = `
      WITH RECURSIVE date_range AS (
          SELECT DATE(?) AS date
          UNION ALL
          SELECT DATE_ADD(date, INTERVAL 1 DAY)
          FROM date_range
          WHERE date < ?
      ),
      combined_data AS (
          SELECT DATE(payment_date) AS date, payment_amount AS amount
          FROM payment
          WHERE transaction_type = 'receive' AND payment_date BETWEEN ? AND ?
          UNION ALL
          SELECT DATE(expenditure_date) AS date, total_amount AS amount
          FROM expenditure
          WHERE expenditure_date BETWEEN ? AND ?
      )
      SELECT 
          d.date,
          COALESCE(SUM(c.amount), 0) AS total_amount
      FROM date_range d
      LEFT JOIN combined_data c ON d.date = c.date
      GROUP BY d.date
      ORDER BY d.date
      LIMIT ? OFFSET ?;
    `;

    const [rows1] = await db.query(query1, [
      startDate,
      endDate,
      startDate,
      endDate,
      startDate,
      endDate,
      limit,
      offset
    ]);

    //recent 7 days cost data
    const query2 = `
      WITH RECURSIVE date_range AS (
          SELECT DATE(?) AS date
          UNION ALL
          SELECT DATE_ADD(date, INTERVAL 1 DAY)
          FROM date_range
          WHERE date < ?
      ),
      combined_data AS (
          SELECT DATE(payment_date) AS date, payment_amount AS amount
          FROM payment
          WHERE transaction_type = 'payment' AND payment_date BETWEEN ? AND ?
          UNION ALL
          SELECT DATE(income_date) AS date, total_amount AS amount
          FROM hatchery_income
          WHERE income_date BETWEEN ? AND ?
      )
      SELECT 
          d.date,
          COALESCE(SUM(c.amount), 0) AS total_amount
      FROM date_range d
      LEFT JOIN combined_data c ON d.date = c.date
      GROUP BY d.date
      ORDER BY d.date
      LIMIT ? OFFSET ?;
    `;

    //all time income
    const [rows3] = await db.query(`
      SELECT
            COALESCE(SUM(payment_amount), 0) AS total_income
        FROM payment
        WHERE transaction_type = 'receive';
    `);
    //all time cost
    const [rows4] = await db.query(`
        SELECT
            COALESCE(SUM(payment_amount), 0) AS total_cost
        FROM payment
        WHERE transaction_type = 'payment';
    `);
    //all time other cost
    const [rows5] = await db.query(`
        SELECT
            COALESCE(SUM(total_amount), 0) AS total_other_cost
        FROM expenditure;
    `);

    //all time profit
    const [rows6] = await db.query(`
        SELECT
            COALESCE(SUM(payment_amount), 0) AS total_profit
        FROM payment
        WHERE transaction_type = 'receive' OR transaction_type = 'payment';
    `);

    const [rows2] = await db.query(query2, [
      startDate,
      endDate,
      startDate,
      endDate,
      startDate,
      endDate,
      limit,
      offset
    ]);

    if (!rows1 || rows1.length === 0) {
      return NextResponse.json({
        status: 404,
        success: false,
        message: "No sales data found for the specified date range.",
      });
    }

    return NextResponse.json({
      status: 200,
      success: true,
      data1: [rows1[0].total_amount,rows1[1].total_amount,rows1[2].total_amount,rows1[3].total_amount,rows1[4].total_amount,rows1[5].total_amount,rows1[6].total_amount,],
      data2: [rows2[0].total_amount,rows2[1].total_amount,rows2[2].total_amount,rows2[3].total_amount,rows2[4].total_amount,rows2[5].total_amount,rows2[6].total_amount,],
      data3: [Number(rows3[0].total_income),Number(rows4[0].total_cost),Number(rows5[0].total_other_cost), Number(rows6[0].total_profit)]
    });

  } catch (error) {
    console.error("Error in GET handler:", error);
    return NextResponse.json({
      status: 500,
      success: false,
      message: "Internal server error",
      error: error.message,
    });
  }
}
