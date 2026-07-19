export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import db from "../../../../lib/db_connec";
import validateServerToken from "../../server_validation";
import isValidRequestFromClient from "../../client_validation";
import { formatMySQLDate2iso } from "../../../../helper/date_formate";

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
    const id = parseInt(searchParams.get("id") || searchParams.get("supplier_id"), 10);
    const date = searchParams.get("date");

    let ssDateCondition = "";
    let pDateCondition = "";
    let formattedDate = null;

    if (date) {
      formattedDate = formatMySQLDate2iso(date); // must be "YYYY-MM-DD HH:mm:ss"
      if (!formattedDate) {
        const [rows] = await db.query('SELECT 0 AS total_pay, 0 AS total_paid, IFNULL(initial_balance,0) AS due FROM supplier WHERE id = ?',[id]);
        return NextResponse.json({ success: true, due: rows });
      }
      ssDateCondition = `AND ss.created_at < ?`;
      pDateCondition = `AND p.payment_date < ?`;
    }

    const sql = `SELECT 
          (SELECT IFNULL(s.initial_balance,0) 
           FROM supplier AS s 
           WHERE s.id = ?) AS remaining_balance,

          (SELECT 
              IFNULL(SUM(ss.total_amount),0) + 
              IFNULL(SUM(ss.additional_cost),0) + 
              IFNULL(SUM(ss.transportion_cost),0) - 
              IFNULL(SUM(ss.discount),0)
           FROM supply_stock ss 
           WHERE ss.supplier_id = ? ${ssDateCondition}) AS total_pay,

          (SELECT IFNULL(SUM(p.payment_amount),0) 
           FROM payment AS p
           WHERE p.type = 'supplier' 
             AND p.transaction_type = 'payment' 
             AND p.customer_supplier_id = ? ${pDateCondition}) AS total_paid,

          IFNULL(
            (
              (SELECT 
                  IFNULL(SUM(ss.total_amount),0) + 
                  IFNULL(SUM(ss.additional_cost),0) + 
                  IFNULL(SUM(ss.transportion_cost),0) - 
                  IFNULL(SUM(ss.discount),0)
               FROM supply_stock ss 
               WHERE ss.supplier_id = ? ${ssDateCondition})
              +
              (SELECT IFNULL(s.initial_balance,0) 
               FROM supplier AS s 
               WHERE s.id = ?)
              -
              (SELECT IFNULL(SUM(p.payment_amount),0) 
               FROM payment AS p
               WHERE p.type = 'supplier' 
                 AND p.transaction_type = 'payment' 
                 AND p.customer_supplier_id = ? ${pDateCondition})
              +
              (SELECT IFNULL(SUM(p.payment_amount),0) 
               FROM payment AS p
               WHERE p.type = 'supplier' 
                 AND p.transaction_type = 'receive' 
                 AND p.customer_supplier_id = ? ${pDateCondition})
            ),0
          ) AS due`;

    // Build params in the exact order the placeholders appear in the SQL
    const params = [];
    params.push(id); // 1) s.id (initial_balance for remaining_balance col)
    params.push(id); // 2) ss.supplier_id (total_pay)
    if (formattedDate) params.push(formattedDate); // 3) ss.created_at (total_pay)
    params.push(id); // 4) p.customer_supplier_id (total_paid)
    if (formattedDate) params.push(formattedDate); // 5) p.payment_date (total_paid)
    params.push(id); // 6) ss.supplier_id (inner total_pay inside IFNULL)
    if (formattedDate) params.push(formattedDate); // 7) ss.created_at (inner)
    params.push(id); // 8) s.id (inner initial_balance)
    params.push(id); // 9) p.customer_supplier_id (inner total_paid/payment)
    if (formattedDate) params.push(formattedDate); // 10) p.payment_date (inner payment)
    params.push(id); // 11) p.customer_supplier_id (inner receive)
    if (formattedDate) params.push(formattedDate); // 12) p.payment_date (inner receive)

    // Useful for debugging — uncomment if you want to inspect final SQL + params
    // console.log("SQL:", sql);
    // console.log("params:", params);

    const [rows] = await db.query(sql, params); // depends on your driver (mysql2 returns [rows, fields])

    return NextResponse.json({ success: true, due: rows });
  } catch (error) {
    console.error("Error in supplier due API:", error);
    return NextResponse.json({ error: "Failed to fetch supplier due" }, { status: 500 });
  }
}


