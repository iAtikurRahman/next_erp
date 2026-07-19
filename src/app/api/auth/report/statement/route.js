export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import db from "../../../../lib/db_connec";
import validateServerToken from "../../server_validation";
import isValidRequestFromClient from "../../client_validation";

export async function GET(req) {
  try {
    const clientValidation = isValidRequestFromClient(req);
    if (!clientValidation.valid) {
      return NextResponse.json({
        status: 401,
        success: false,
        message: clientValidation.message,
      });
    }

    await validateServerToken();

    // Increase GROUP_CONCAT max length
    await db.query("SET SESSION group_concat_max_len = 1000000;");

    const { searchParams } = new URL(req.url);
    console.log("Statement API - All search params:", Object.fromEntries(searchParams));
    
    const page = parseInt(searchParams.get("page"), 10) || 1;
    const fetchAll = searchParams.get("fetchAll") === "true";
    let startDate = searchParams.get("startDate");
    let endDate = searchParams.get("endDate");
    const queryOpiton = searchParams.get("queryOpiton") || "date"; // 'date', 'month', 'year'

    if (!startDate || !endDate) {
      const today = new Date();
      endDate = today.toISOString().split("T")[0];
      const last30Days = new Date(today);
      last30Days.setDate(today.getDate() - 100);
      startDate = last30Days.toISOString().split("T")[0];
    }

    const limit = 10;
    const offset = (page - 1) * limit;

    // 👇 choose the grouping key based on queryOpiton
    let groupByClause, dateSelectClause;
    if (queryOpiton === "month") {
      groupByClause = "DATE_FORMAT(DATE, '%Y-%m')";
      dateSelectClause = "DATE_FORMAT(DATE, '%Y-%m')";
    } else if (queryOpiton === "year") {
      groupByClause = "YEAR(DATE)";
      dateSelectClause = "YEAR(DATE)";
    } else {
      groupByClause = "DATE";
      dateSelectClause = "DATE";
    }

    const query = `
      SELECT 
        CASE 
          WHEN COUNT(*) = 0 THEN '[]'
          ELSE CONCAT(
            '[',
            GROUP_CONCAT(
              JSON_OBJECT(
                'date', grouped_date,
                'total_income', total_income,
                'total_cost', total_cost,
                'details', JSON_ARRAY(
                  JSON_OBJECT(
                    'date', grouped_date,
                    'sell', sell,
                    'sell_return', sell_return,
                    'supply', supply,
                    'amount_receive', amount_receive,
                    'amount_payment', amount_payment,
                    'other_expenditure', other_expenditure,
                    'other_income', other_income,
                    'withdrawal', withdrawal,
                    'hatchery_income', hatchery_income,
                    'hatchery_expenditure', hatchery_expenditure
                  )
                )
              )
              ORDER BY grouped_date DESC
              SEPARATOR ','
            ),
            ']'
          )
        END AS per_day_total
      FROM (
        SELECT 
          ${dateSelectClause} AS grouped_date,
          SUM(sell) AS sell,
          SUM(sell_return) AS sell_return,
          SUM(supply) AS supply,
          SUM(amount_receive) AS amount_receive,
          SUM(amount_payment) AS amount_payment,
          SUM(other_expenditure) AS other_expenditure,
          SUM(other_income) AS other_income,
          SUM(withdrawal) AS withdrawal,
          SUM(hatchery_income) AS hatchery_income,
          SUM(hatchery_expenditure) AS hatchery_expenditure,
          (SUM(amount_receive) + SUM(other_income) + SUM(hatchery_income)) AS total_income,
          (SUM(amount_payment) + SUM(other_expenditure) + SUM(hatchery_expenditure) + SUM(withdrawal)) AS total_cost
        FROM (
          SELECT 
            DATE(sale_date) AS DATE,
            SUM(total_sale_amount + COALESCE(other_cost, 0) - COALESCE(transportion_cost, 0) - COALESCE(overall_discount, 0)) AS sell,
            0 AS sell_return,
            0 AS supply,
            0 AS amount_receive,
            0 AS amount_payment,
            0 AS other_expenditure,
            0 AS other_income,
            0 AS withdrawal,
            0 AS hatchery_income,
            0 AS hatchery_expenditure
          FROM sale
          WHERE DATE(sale_date) BETWEEN ? AND ?
          GROUP BY DATE(sale_date)
          
          UNION ALL
          
          SELECT 
            DATE(return_date) AS DATE,
            0 AS sell,
            SUM(total_return_amount) AS sell_return,
            0 AS supply,
            0 AS amount_receive,
            0 AS amount_payment,
            0 AS other_expenditure,
            0 AS other_income,
            0 AS withdrawal,
            0 AS hatchery_income,
            0 AS hatchery_expenditure
          FROM sale_return
          WHERE DATE(return_date) BETWEEN ? AND ?
          GROUP BY DATE(return_date)
          
          UNION ALL
          
          SELECT 
            DATE(chalan_date) AS DATE,
            0 AS sell,
            0 AS sell_return,
            SUM(total_payable_amount) AS supply,
            0 AS amount_receive,
            0 AS amount_payment,
            0 AS other_expenditure,
            0 AS other_income,
            0 AS withdrawal,
            0 AS hatchery_income,
            0 AS hatchery_expenditure
          FROM supply_stock
          WHERE DATE(chalan_date) BETWEEN ? AND ?
          GROUP BY DATE(chalan_date)

          UNION ALL

          SELECT 
            DATE(payment_date) AS DATE,
            0 AS sell,
            0 AS sell_return,
            0 AS supply,
            SUM(payment_amount) AS amount_receive,
            0 AS amount_payment,
            0 AS other_expenditure,
            0 AS other_income,
            0 AS withdrawal,
            0 AS hatchery_income,
            0 AS hatchery_expenditure
          FROM payment
          WHERE transaction_type = 'receive'
            AND DATE(payment_date) BETWEEN ? AND ?
          GROUP BY DATE(payment_date)
          
          UNION ALL

          SELECT 
            DATE(payment_date) AS DATE,
            0 AS sell,
            0 AS sell_return,
            0 AS supply,
            0 AS amount_receive,
            SUM(payment_amount) AS amount_payment,
            0 AS other_expenditure,
            0 AS other_income,
            0 AS withdrawal,
            0 AS hatchery_income,
            0 AS hatchery_expenditure
          FROM payment
          WHERE transaction_type = 'payment'
            AND DATE(payment_date) BETWEEN ? AND ?
          GROUP BY DATE(payment_date)
          
          UNION ALL
          
          SELECT 
            DATE(expenditure_date) AS DATE,
            0 AS sell,
            0 AS sell_return,
            0 AS supply,
            0 AS amount_receive,
            0 AS amount_payment,
            SUM(total_amount) AS other_expenditure,
            0 AS other_income,
            0 AS withdrawal,
            0 AS hatchery_income,
            0 AS hatchery_expenditure
          FROM expenditure
          WHERE DATE(expenditure_date) BETWEEN ? AND ?
          GROUP BY DATE(expenditure_date)

          UNION ALL
          
          SELECT 
            DATE(income_date) AS DATE,
            0 AS sell,
            0 AS sell_return,
            0 AS supply,
            0 AS amount_receive,
            0 AS amount_payment,
            0 AS other_expenditure,
            SUM(amount) AS other_income,
            0 AS withdrawal,
            0 AS hatchery_income,
            0 AS hatchery_expenditure
          FROM other_income
          WHERE DATE(income_date) BETWEEN ? AND ?
          GROUP BY DATE(income_date)

          UNION ALL

          SELECT 
            DATE(COALESCE(withdrawal_date, created_at)) AS DATE,
            0 AS sell,
            0 AS sell_return,
            0 AS supply,
            0 AS amount_receive,
            0 AS amount_payment,
            0 AS other_expenditure,
            0 AS other_income,
            SUM(amount) AS withdrawal,
            0 AS hatchery_income,
            0 AS hatchery_expenditure
          FROM withdrawal
          WHERE is_deleted = 0
            AND DATE(COALESCE(withdrawal_date, created_at)) BETWEEN ? AND ?
          GROUP BY DATE(COALESCE(withdrawal_date, created_at))
          
          UNION ALL
          
          SELECT 
            DATE(income_date) AS DATE,
            0 AS sell,
            0 AS sell_return,
            0 AS supply,
            0 AS amount_receive,
            0 AS amount_payment,
            0 AS other_expenditure,
            0 AS other_income,
            0 AS withdrawal,
            SUM(total_amount) AS hatchery_income,
            0 AS hatchery_expenditure
          FROM hatchery_income
          WHERE DATE(income_date) BETWEEN ? AND ?
          GROUP BY DATE(income_date)

          UNION ALL
          
          SELECT 
            DATE(expense_date) AS DATE,
            0 AS sell,
            0 AS sell_return,
            0 AS supply,
            0 AS amount_receive,
            0 AS amount_payment,
            0 AS other_expenditure,
            0 AS other_income,
            0 AS withdrawal,
            0 AS hatchery_income,
            SUM(amount) AS hatchery_expenditure
          FROM hatchery_expenditure
          WHERE DATE(expense_date) BETWEEN ? AND ?
          GROUP BY DATE(expense_date)
        ) AS combined
        GROUP BY ${groupByClause}
        ORDER BY grouped_date DESC
        ${!fetchAll ? "LIMIT ? OFFSET ?" : ""}
      ) AS daily_totals
    `;

    const params = [startDate, endDate, startDate, endDate, startDate, endDate, startDate, endDate, startDate, endDate, startDate, endDate, startDate, endDate, startDate, endDate, startDate, endDate, startDate, endDate];
    if (!fetchAll) params.push(limit, offset);

    console.log("Statement API - Query params:", { startDate, endDate, fetchAll, limit, offset });
    console.log("Statement API - Final params array:", params);
    
    // First, let's try a much simpler query to test basic functionality
    const simpleQuery = `
      SELECT 
        DATE(sale_date) as date,
        SUM(total_sale_amount) as sell,
        COUNT(*) as record_count
      FROM sale 
      WHERE DATE(sale_date) BETWEEN ? AND ? 
      GROUP BY DATE(sale_date)
      ORDER BY date DESC
      LIMIT 10
    `;
    
    try {
      const [simpleResult] = await db.query(simpleQuery, [startDate, endDate]);
      console.log("Statement API - Simple sale query result:", simpleResult);
    } catch (simpleError) {
      console.log("Statement API - Simple query error:", simpleError.message);
    }
    
    // Debug: Test individual table queries
    try {
      // Check if there's any sale data at all
      const [allSales] = await db.query("SELECT COUNT(*) as count, MIN(sale_date) as min_date, MAX(sale_date) as max_date FROM sale");
      console.log("All sales data:", allSales[0]);
      
      // Check sales in our date range
      const [saleTest] = await db.query("SELECT COUNT(*) as count FROM sale WHERE DATE(sale_date) BETWEEN ? AND ?", [startDate, endDate]);
      console.log("Sale table count in range:", saleTest[0].count);
      
      // Get some sample sale dates to see the format
      const [sampleSales] = await db.query("SELECT DATE(sale_date) as sale_date, total_sale_amount FROM sale ORDER BY sale_date DESC LIMIT 5");
      console.log("Sample sales:", sampleSales);
      
      // Test with a wider date range
      const [widerTest] = await db.query("SELECT COUNT(*) as count FROM sale WHERE DATE(sale_date) >= '2024-01-01'");
      console.log("Sales since 2024:", widerTest[0].count);
      
      const [supplyTest] = await db.query("SELECT COUNT(*) as count FROM supply_stock WHERE created_at BETWEEN ? AND ?", [startDate, endDate]);
      console.log("Supply stock count:", supplyTest[0].count);
      
      // Test if total_amount field exists in supply_stock
      try {
        const [supplyFieldTest] = await db.query("DESCRIBE supply_stock");
        console.log("Supply stock fields:", supplyFieldTest.map(f => f.Field));
        
        // Test supply_stock table structure first
        const [supplyStructure] = await db.query("DESCRIBE supply_stock");
        console.log("Supply stock structure:", supplyStructure);
        
        // Also test other_income structure
        const [otherIncomeStructure] = await db.query("DESCRIBE other_income");
        console.log("Other income structure:", otherIncomeStructure);
      } catch (err) {
        console.log("Field check error:", err.message);
      }
      
      const [paymentTest] = await db.query("SELECT COUNT(*) as count FROM payment WHERE payment_date BETWEEN ? AND ?", [startDate, endDate]);
      console.log("Payment table count:", paymentTest[0].count);
    } catch (debugError) {
      console.log("Debug query error:", debugError.message);
    }
    
    // Count query for pagination
    let total = 0;
    if (!fetchAll) {
      const countQuery = `
        SELECT COUNT(DISTINCT ${groupByClause}) AS total
        FROM (
          SELECT DATE(sale_date) AS DATE FROM sale WHERE DATE(sale_date) BETWEEN ? AND ?
          UNION ALL
          SELECT DATE(return_date) AS DATE FROM sale_return WHERE DATE(return_date) BETWEEN ? AND ?
          UNION ALL
          SELECT DATE(created_at) AS DATE FROM supply_stock WHERE DATE(created_at) BETWEEN ? AND ?
          UNION ALL
          SELECT DATE(payment_date) AS DATE FROM payment WHERE DATE(payment_date) BETWEEN ? AND ?
          UNION ALL
          SELECT DATE(created_at) AS DATE FROM expenditure WHERE DATE(created_at) BETWEEN ? AND ?
          UNION ALL
          SELECT DATE(income_date) AS DATE FROM other_income WHERE DATE(income_date) BETWEEN ? AND ?
          UNION ALL
          SELECT DATE(COALESCE(withdrawal_date, created_at)) AS DATE FROM withdrawal WHERE is_deleted = 0 AND DATE(COALESCE(withdrawal_date, created_at)) BETWEEN ? AND ?
          UNION ALL
          SELECT DATE(income_date) AS DATE FROM hatchery_income WHERE DATE(income_date) BETWEEN ? AND ?
          UNION ALL
          SELECT DATE(expense_date) AS DATE FROM hatchery_expenditure WHERE DATE(expense_date) BETWEEN ? AND ?
        ) AS all_dates
      `;
      const countParams = [startDate, endDate, startDate, endDate, startDate, endDate, startDate, endDate, startDate, endDate, startDate, endDate, startDate, endDate, startDate, endDate, startDate, endDate];
      const [countRows] = await db.query(countQuery, countParams);
      total = countRows[0]?.total || 0;
    }

    const [rows] = await db.query(query, params);
    console.log("Statement API - Query executed. Rows returned:", rows.length);
    console.log("Statement API - Raw result:", JSON.stringify(rows, null, 2));
    
    // Safely parse the JSON
    let parsedData = [];
    try {
      if (rows.length > 0 && rows[0]?.per_day_total) {
        console.log("Statement API - Raw per_day_total:", rows[0].per_day_total);
        parsedData = JSON.parse(rows[0].per_day_total);
        console.log("Statement API - Parsed data length:", parsedData.length);
        console.log("Statement API - First parsed item:", parsedData[0]);
      } else {
        console.log("Statement API - No data found or per_day_total is null");
        
        // Test simple individual queries to see if data exists
        const [simpleTest] = await db.query(`
          SELECT 
            DATE(sale_date) as date,
            SUM(total_sale_amount) as amount
          FROM sale 
          WHERE DATE(sale_date) BETWEEN ? AND ? 
          GROUP BY DATE(sale_date) 
          LIMIT 5
        `, [startDate, endDate]);
        console.log("Statement API - Simple sale test:", simpleTest);
      }
    } catch (parseError) {
      console.error("Statement API - Error parsing JSON:", parseError);
      console.log("Statement API - Raw data that failed to parse:", rows[0]?.per_day_total);
      throw new Error("Failed to parse data from database");
    }

    return NextResponse.json({
      status: 200,
      success: true,
      data: parsedData,
      total: total,
      debug: {
        queryExecuted: true,
        rowsReturned: rows.length,
        parsedDataLength: parsedData.length,
        dateRange: { startDate, endDate },
        hasRawData: !!rows[0]?.per_day_total
      }
    });
  } catch (error) {
    console.error("Error fetching sales data:", error);
    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while fetching sales data.",
      error: error.message,
    });
  }
}