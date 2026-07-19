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
    const id = parseInt(searchParams.get("id"), 10);
    const date = searchParams.get("date");

    let ssDateCondition = "";
    let pDateCondition = "";
    let formattedDate = null;

    if (date) {
      formattedDate = formatMySQLDate2iso(date); // must be "YYYY-MM-DD HH:mm:ss"
      if (!formattedDate) {
        const [rows] = await db.query('SELECT 0 AS total_pay, 0 AS total_paid, IFNULL(remaining_balance,0) AS due FROM customer WHERE id = ?',[id]);
        return NextResponse.json({ success: true, due: rows });
      }
      ssDateCondition = `AND ss.sale_date <= ?`;
      pDateCondition = `AND p.payment_date < ?`;
    }

    const sql = `SELECT 
          (SELECT IFNULL(SUM(c.remaining_balance),0) 
           FROM customer AS c 
           WHERE c.id = ?) AS remaining_balance,

          (SELECT 
              IFNULL(SUM(ss.total_sale_amount),0) + 
              IFNULL(SUM(ss.other_cost),0) - 
              IFNULL(SUM(ss.transportion_cost),0) - 
              IFNULL(SUM(ss.overall_discount),0)
           FROM sale ss 
           WHERE ss.customer_id = ? ${ssDateCondition}) AS total_pay,

          (SELECT IFNULL(SUM(p.payment_amount),0) 
           FROM payment AS p
           WHERE p.type = 'customer' 
             AND p.transaction_type = 'receive' 
             AND p.customer_supplier_id = ? ${pDateCondition}) AS total_paid,

          IFNULL(
            (
              (SELECT 
              IFNULL(SUM(ss.total_sale_amount),0) + 
              IFNULL(SUM(ss.other_cost),0) - 
              IFNULL(SUM(ss.transportion_cost),0) - 
              IFNULL(SUM(ss.overall_discount),0)
           FROM sale ss 
           WHERE ss.customer_id = ? ${ssDateCondition})
              +
              (SELECT IFNULL(SUM(c.remaining_balance),0) 
           FROM customer AS c 
           WHERE c.id = ?)
              -
              (SELECT IFNULL(SUM(p.payment_amount),0) 
           FROM payment AS p
           WHERE p.type = 'customer' 
             AND p.transaction_type = 'receive' 
             AND p.customer_supplier_id = ? ${pDateCondition})
            ),0
          ) AS due`;

    // Build params in the exact order the placeholders appear in the SQL
    const params = [];
    params.push(id); // 1) c.id (remaining_balance)
    params.push(id); // 2) ss.customer_id (total_pay)
    if (formattedDate) params.push(formattedDate); // 3) ss.created_at (total_pay)
    params.push(id); // 4) p.customer_supplier_id (total_paid)
    if (formattedDate) params.push(formattedDate); // 5) p.payment_date (total_paid)
    params.push(id); // 6) ss.customer_id (inner total_pay inside IFNULL)
    if (formattedDate) params.push(formattedDate); // 7) ss.created_at (inner)
    params.push(id); // 8) c.id (inner remaining_balance)
    params.push(id); // 9) p.customer_supplier_id (inner total_paid)
    if (formattedDate) params.push(formattedDate); // 10) p.payment_date (inner)

    const [rows] = await db.query(sql, params);

    return NextResponse.json({ success: true, due: rows });
  } catch (error) {
    console.error("Error in customer due API:", error);
    return NextResponse.json({ error: "Failed to fetch customer due" }, { status: 500 });
  }
}

