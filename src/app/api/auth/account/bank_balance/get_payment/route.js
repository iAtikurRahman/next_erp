export const dynamic = "force-dynamic";
// app/api/payment/from-bank/route.js
import { NextResponse } from "next/server";
import db from "../../../../../lib/db_connec";
import validateServerToken from "../../../server_validation";
import isValidRequestFromClient from "../../../client_validation";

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

    const { searchParams } = new URL(req.url);
    const bankId = searchParams.get("id");
    const startDate = searchParams.get("startDate");
    const endDate = searchParams.get("endDate");

    if (!bankId) {
      return NextResponse.json({
        status: 400,
        success: false,
        message: "Missing required query parameter: id (bank_id)",
      });
    }

    let query = `
      SELECT 
        temp.transaction_type,
        temp.payment_date,
        temp.payment_amount,
        temp.supplier_organization_name,
        temp.customer_organization_name,
        temp.type,
        temp.source
      FROM (
        SELECT 
          pay.transaction_type COLLATE utf8mb4_unicode_ci AS transaction_type, 
          pay.payment_date, 
          CASE 
            WHEN pay.transaction_type = 'payment' THEN -pay.payment_amount
            ELSE pay.payment_amount
          END AS payment_amount, 
          COALESCE(
            s.supplier_organization_name,
            o.name,
            CASE WHEN pay.type = 'payroll' THEN CONCAT(COALESCE(pof.name, ''), ' (', pr.payroll_month, ', ', pr.payroll_year, ')') END
          ) COLLATE utf8mb4_unicode_ci AS supplier_organization_name,
          COALESCE(
            c.customer_organization_name,
            o.name,
            CASE WHEN pay.type = 'payroll' THEN CONCAT(COALESCE(pof.name, ''), ' (', pr.payroll_month, ', ', pr.payroll_year, ')') END
          ) COLLATE utf8mb4_unicode_ci AS customer_organization_name,
          pay.type COLLATE utf8mb4_unicode_ci AS type,
          'payment' COLLATE utf8mb4_unicode_ci AS source
        FROM payment AS pay
        LEFT JOIN supplier s 
          ON s.id = pay.customer_supplier_id AND pay.type = 'supplier'
        LEFT JOIN customer c 
          ON c.id = pay.customer_supplier_id AND pay.type = 'customer'
        LEFT JOIN offices o
          ON o.id = pay.customer_supplier_id AND pay.type = 'office'
        LEFT JOIN payroll pr
          ON pr.id = pay.payroll_id AND pay.type = 'payroll'
        LEFT JOIN offices pof ON pof.id = pr.office_id AND pay.type = 'payroll'
        WHERE pay.bank_id = ?
          AND pay.flag = 0

        UNION ALL

        SELECT 
          'payment' COLLATE utf8mb4_unicode_ci AS transaction_type,
          DATE(bt.created_at) AS payment_date,
          -bt.amount AS payment_amount, 
          ba2.account_name COLLATE utf8mb4_unicode_ci AS supplier_organization_name, 
          ba2.account_name COLLATE utf8mb4_unicode_ci AS customer_organization_name,
          'bank_transfer' COLLATE utf8mb4_unicode_ci AS type,
          'bank_transfer' COLLATE utf8mb4_unicode_ci AS source
        FROM bank_transfer AS bt
        LEFT JOIN bank_account AS ba2 ON ba2.id = bt.to_bank_id
        WHERE bt.from_bank_id = ?

        UNION ALL

        SELECT 
          'receive' COLLATE utf8mb4_unicode_ci AS transaction_type,
          DATE(bt.created_at) AS payment_date,
          bt.amount AS payment_amount,
          ba1.account_name COLLATE utf8mb4_unicode_ci AS supplier_organization_name, 
          ba1.account_name COLLATE utf8mb4_unicode_ci AS customer_organization_name,
          'bank_transfer' COLLATE utf8mb4_unicode_ci AS type,
          'bank_transfer' COLLATE utf8mb4_unicode_ci AS source
        FROM bank_transfer AS bt
        LEFT JOIN bank_account AS ba1 ON ba1.id = bt.from_bank_id
        WHERE bt.to_bank_id = ?

        UNION ALL

        SELECT 
          'payment' COLLATE utf8mb4_unicode_ci AS transaction_type,
          expe.expenditure_date AS payment_date,
          -expe.total_amount AS payment_amount,
          expe.description COLLATE utf8mb4_unicode_ci AS supplier_organization_name,
          expe.description COLLATE utf8mb4_unicode_ci AS customer_organization_name,
          'expenditure' COLLATE utf8mb4_unicode_ci AS type,
          'expenditure' COLLATE utf8mb4_unicode_ci AS source
        FROM expenditure expe
        WHERE expe.bank_id = ?
          AND (expe.flag = 0 OR expe.flag IS NULL)

        UNION ALL

        SELECT 
          'payment' COLLATE utf8mb4_unicode_ci AS transaction_type,
          COALESCE(wd.withdrawal_date, DATE(wd.updated_at)) AS payment_date,
          -wd.amount AS payment_amount,
          wd.name COLLATE utf8mb4_unicode_ci AS supplier_organization_name,
          wd.name COLLATE utf8mb4_unicode_ci AS customer_organization_name,
          'withdrawal' COLLATE utf8mb4_unicode_ci AS type,
          'withdrawal' COLLATE utf8mb4_unicode_ci AS source
        FROM withdrawal wd
        WHERE wd.is_deleted = 0
          AND (
            wd.bank_id = ?
            OR (wd.bank_id IS NULL AND (SELECT account_type FROM bank_account WHERE id = ?) = 'Office')
          )

        UNION ALL

        SELECT 
          'receive' COLLATE utf8mb4_unicode_ci AS transaction_type,
          oi.income_date AS payment_date,
          oi.amount AS payment_amount,
          oi.consumer_name COLLATE utf8mb4_unicode_ci AS supplier_organization_name,
          oi.consumer_name COLLATE utf8mb4_unicode_ci AS customer_organization_name,
          'other_income' COLLATE utf8mb4_unicode_ci AS type,
          'other_income' COLLATE utf8mb4_unicode_ci AS source
        FROM other_income oi
        WHERE oi.is_deleted = 0
          AND (
            oi.bank_id = ?
            OR (oi.bank_id IS NULL AND (SELECT account_type FROM bank_account WHERE id = ?) = 'Office')
          )

        UNION ALL

        SELECT 
          'receive' COLLATE utf8mb4_unicode_ci AS transaction_type,
          hi.income_date AS payment_date,
          hi.total_amount AS payment_amount,
          hi.customer_name COLLATE utf8mb4_unicode_ci AS supplier_organization_name,
          hi.customer_name COLLATE utf8mb4_unicode_ci AS customer_organization_name,
          'hatchery_income' COLLATE utf8mb4_unicode_ci AS type,
          'hatchery_income' COLLATE utf8mb4_unicode_ci AS source
        FROM hatchery_income hi
        WHERE (hi.flag = 0 OR hi.flag IS NULL)
          AND (SELECT account_type FROM bank_account WHERE id = ?) = 'Office'

        UNION ALL

        SELECT 
          'payment' COLLATE utf8mb4_unicode_ci AS transaction_type,
          he.expense_date AS payment_date,
          -he.amount AS payment_amount,
          he.supplier_name COLLATE utf8mb4_unicode_ci AS supplier_organization_name,
          he.supplier_name COLLATE utf8mb4_unicode_ci AS customer_organization_name,
          'hatchery_expenditure' COLLATE utf8mb4_unicode_ci AS type,
          'hatchery_expenditure' COLLATE utf8mb4_unicode_ci AS source
        FROM hatchery_expenditure he
        WHERE (he.flag = 0 OR he.flag IS NULL)
          AND (SELECT account_type FROM bank_account WHERE id = ?) = 'Office'

        UNION ALL

        SELECT 
          'payment' COLLATE utf8mb4_unicode_ci AS transaction_type,
          DATE(l.updated_at) AS payment_date,
          -l.final_created_total_interest AS payment_amount,
          CONCAT(l.loan_number, ' (', ba.account_name, ')') COLLATE utf8mb4_unicode_ci AS supplier_organization_name,
          CONCAT(l.loan_number, ' (', ba.account_name, ')') COLLATE utf8mb4_unicode_ci AS customer_organization_name,
          'Loan Interest' COLLATE utf8mb4_unicode_ci AS type,
          'loan' COLLATE utf8mb4_unicode_ci AS source
        FROM loan l
        LEFT JOIN bank_account ba ON ba.id = l.bank_id
        WHERE l.bank_id = ?
          AND l.status = 'close'
          AND l.is_deleted = 0
          AND l.final_created_total_interest > 0
        UNION ALL

        SELECT 
          'payment' COLLATE utf8mb4_unicode_ci AS transaction_type,
          i.investment_date AS payment_date,
          -i.amount AS payment_amount,
          iba.account_name COLLATE utf8mb4_unicode_ci AS supplier_organization_name,
          iba.account_name COLLATE utf8mb4_unicode_ci AS customer_organization_name,
          'investment' COLLATE utf8mb4_unicode_ci AS type,
          'investment' COLLATE utf8mb4_unicode_ci AS source
        FROM investment i
        LEFT JOIN bank_account iba ON iba.id = i.investment_bank_id
        WHERE i.payment_type = 'Bank' AND i.bank_id = ? AND i.is_deleted = 0

        UNION ALL

        SELECT 
          'receive' COLLATE utf8mb4_unicode_ci AS transaction_type,
          i.closing_date AS payment_date,
          i.matured_amount AS payment_amount,
          iba.account_name COLLATE utf8mb4_unicode_ci AS supplier_organization_name,
          iba.account_name COLLATE utf8mb4_unicode_ci AS customer_organization_name,
          'investment_matured' COLLATE utf8mb4_unicode_ci AS type,
          'investment_matured' COLLATE utf8mb4_unicode_ci AS source
        FROM investment i
        LEFT JOIN bank_account iba ON iba.id = i.investment_bank_id
        WHERE i.status = 'Closed' AND i.closing_date IS NOT NULL AND i.bank_id = ? AND i.is_deleted = 0
      ) AS temp
    `;

    const params = [bankId, bankId, bankId, bankId, bankId, bankId, bankId, bankId, bankId, bankId, bankId, bankId, bankId];

    // ✅ Optional date filters
    if (startDate && endDate) {
      query += " WHERE temp.payment_date BETWEEN ? AND ?";
      params.push(startDate, endDate);
    } else if (startDate) {
      query += " WHERE temp.payment_date >= ?";
      params.push(startDate);
    } else if (endDate) {
      query += " WHERE temp.payment_date <= ?";
      params.push(endDate);
    }

    query += " ORDER BY temp.payment_date ASC";

    const [rows] = await db.query(query, params);
    console.log(`[bank_balance] bankId=${bankId} total=${rows.length} breakdown:`, rows.map(r => ({ source: r.source, type: r.type, amount: r.payment_amount })));

    // Fetch initial_balance from bank_account
    const [[bankAccount]] = await db.query(
      "SELECT initial_balance FROM bank_account WHERE id = ?",
      [bankId]
    );
    const initialBalance = bankAccount ? parseFloat(bankAccount.initial_balance || 0) : 0;

    return NextResponse.json({
      status: 200,
      success: true,
      payments: rows,
      initial_balance: initialBalance,
    });
  } catch (error) {
    console.error("Error fetching payments:", error.message);
    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while fetching payments.",
      error: error.message,
    });
  }
}
