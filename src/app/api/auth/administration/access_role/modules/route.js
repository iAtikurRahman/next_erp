export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import db from "../../../../../lib/db_connec";
import validateServerToken from "../../../server_validation";
import isValidRequestFromClient from "../../../client_validation";

const SEED_DATA = [
  // Administration
  { module_key: "administration", module_name: "Administration", module_name_bn: "প্রশাসন", sub_module_key: "employee", sub_module_name: "Employee", sub_module_name_bn: "কর্মচারী", sort_order: 1 },
  { module_key: "administration", module_name: "Administration", module_name_bn: "প্রশাসন", sub_module_key: "transport", sub_module_name: "Transport", sub_module_name_bn: "পরিবহন", sort_order: 2 },
  { module_key: "administration", module_name: "Administration", module_name_bn: "প্রশাসন", sub_module_key: "office", sub_module_name: "Office", sub_module_name_bn: "অফিস", sort_order: 3 },
  { module_key: "administration", module_name: "Administration", module_name_bn: "প্রশাসন", sub_module_key: "warehouse", sub_module_name: "Warehouse", sub_module_name_bn: "গুদাম", sort_order: 4 },
  { module_key: "administration", module_name: "Administration", module_name_bn: "প্রশাসন", sub_module_key: "factory", sub_module_name: "Factory", sub_module_name_bn: "কারখানা", sort_order: 5 },
  { module_key: "administration", module_name: "Administration", module_name_bn: "প্রশাসন", sub_module_key: "department", sub_module_name: "Department", sub_module_name_bn: "বিভাগ", sort_order: 6 },
  { module_key: "administration", module_name: "Administration", module_name_bn: "প্রশাসন", sub_module_key: "area", sub_module_name: "Area", sub_module_name_bn: "এলাকা", sort_order: 7 },
  { module_key: "administration", module_name: "Administration", module_name_bn: "প্রশাসন", sub_module_key: "authorization", sub_module_name: "Authorization", sub_module_name_bn: "অনুমোদন", sort_order: 8 },
  { module_key: "administration", module_name: "Administration", module_name_bn: "প্রশাসন", sub_module_key: "approval_record", sub_module_name: "Approval Record", sub_module_name_bn: "রেকর্ড অনুমতি", sort_order: 9 },
  { module_key: "administration", module_name: "Administration", module_name_bn: "প্রশাসন", sub_module_key: "designation", sub_module_name: "Designation", sub_module_name_bn: "পদবী", sort_order: 10 },
  { module_key: "administration", module_name: "Administration", module_name_bn: "প্রশাসন", sub_module_key: "company_profile", sub_module_name: "Company Profile", sub_module_name_bn: "কোম্পানি প্রোফাইল", sort_order: 11 },
  { module_key: "administration", module_name: "Administration", module_name_bn: "প্রশাসন", sub_module_key: "sms", sub_module_name: "SMS", sub_module_name_bn: "এসএমএস", sort_order: 12 },
  { module_key: "administration", module_name: "Administration", module_name_bn: "প্রশাসন", sub_module_key: "access_role", sub_module_name: "Access Role", sub_module_name_bn: "অ্যাক্সেস রোল", sort_order: 13 },
  // Account
  { module_key: "account", module_name: "Account", module_name_bn: "হিসাব", sub_module_key: "bank", sub_module_name: "Bank", sub_module_name_bn: "ব্যাংক", sort_order: 14 },
  { module_key: "account", module_name: "Account", module_name_bn: "হিসাব", sub_module_key: "bank_balance", sub_module_name: "Bank Balance", sub_module_name_bn: "ব্যাংক ব্যালেন্স", sort_order: 15 },
  { module_key: "account", module_name: "Account", module_name_bn: "হিসাব", sub_module_key: "bank_transfer", sub_module_name: "Bank Transfer", sub_module_name_bn: "ব্যাংক ট্রান্সফার", sort_order: 16 },
  { module_key: "account", module_name: "Account", module_name_bn: "হিসাব", sub_module_key: "hatchery", sub_module_name: "Hatchery", sub_module_name_bn: "হ্যাচারি", sort_order: 17 },
  { module_key: "account", module_name: "Account", module_name_bn: "হিসাব", sub_module_key: "loan", sub_module_name: "Loan", sub_module_name_bn: "ঋণ", sort_order: 18 },
  { module_key: "account", module_name: "Account", module_name_bn: "হিসাব", sub_module_key: "loan_allocation", sub_module_name: "Loan Allocation", sub_module_name_bn: "ঋণ বরাদ্দ", sort_order: 18 },
  { module_key: "account", module_name: "Account", module_name_bn: "হিসাব", sub_module_key: "loan_repayment", sub_module_name: "Loan Repayment", sub_module_name_bn: "ঋণ পরিশোধ", sort_order: 18 },
  { module_key: "account", module_name: "Account", module_name_bn: "হিসাব", sub_module_key: "other_income", sub_module_name: "Other Income", sub_module_name_bn: "অন্যান্য আয়", sort_order: 19 },
  { module_key: "account", module_name: "Account", module_name_bn: "হিসাব", sub_module_key: "payment", sub_module_name: "Payment", sub_module_name_bn: "পেমেন্ট", sort_order: 20 },
  { module_key: "account", module_name: "Account", module_name_bn: "হিসাব", sub_module_key: "payroll", sub_module_name: "Payroll", sub_module_name_bn: "বেতন", sort_order: 21 },
  { module_key: "account", module_name: "Account", module_name_bn: "হিসাব", sub_module_key: "withdraw", sub_module_name: "Withdraw", sub_module_name_bn: "উত্তোলন", sort_order: 22 },
  { module_key: "account", module_name: "Account", module_name_bn: "হিসাব", sub_module_key: "investment", sub_module_name: "Investment", sub_module_name_bn: "বিনিয়োগ", sort_order: 23 },
  // Sale
  { module_key: "sale", module_name: "Sale", module_name_bn: "বিক্রয়", sub_module_key: "chalan", sub_module_name: "Chalan", sub_module_name_bn: "চালান", sort_order: 23 },
  { module_key: "sale", module_name: "Sale", module_name_bn: "বিক্রয়", sub_module_key: "gate_pass", sub_module_name: "Gate Pass", sub_module_name_bn: "গেট পাস", sort_order: 24 },
  { module_key: "sale", module_name: "Sale", module_name_bn: "বিক্রয়", sub_module_key: "sale_view", sub_module_name: "Sale View", sub_module_name_bn: "বিক্রয় দেখুন", sort_order: 25 },
  // Sale Return
  { module_key: "sale_return", module_name: "Sale Return", module_name_bn: "বিক্রয় ফেরত", sub_module_key: "sale_return_view", sub_module_name: "Sale Return View", sub_module_name_bn: "বিক্রয় ফেরত দেখুন", sort_order: 26 },
  // Supplier
  { module_key: "supplier", module_name: "Supplier", module_name_bn: "সরবরাহকারী", sub_module_key: "", sub_module_name: "", sub_module_name_bn: "", sort_order: 27 },
  // Supply
  { module_key: "supply", module_name: "Supply", module_name_bn: "সরবরাহ", sub_module_key: "add_product_cat", sub_module_name: "Product Category", sub_module_name_bn: "পণ্য বিভাগ", sort_order: 28 },
  { module_key: "supply", module_name: "Supply", module_name_bn: "সরবরাহ", sub_module_key: "add_supply_product", sub_module_name: "Add Supply Product", sub_module_name_bn: "সরবরাহ পণ্য যোগ", sort_order: 29 },
  { module_key: "supply", module_name: "Supply", module_name_bn: "সরবরাহ", sub_module_key: "supply_chalan", sub_module_name: "Supply Chalan", sub_module_name_bn: "সরবরাহ চালান", sort_order: 30 },
  { module_key: "supply", module_name: "Supply", module_name_bn: "সরবরাহ", sub_module_key: "supply_gate_pass", sub_module_name: "Supply Gate Pass", sub_module_name_bn: "সরবরাহ গেট পাস", sort_order: 30 },
  // Stock
  { module_key: "stock", module_name: "Stock", module_name_bn: "স্টক", sub_module_key: "product_stock_view", sub_module_name: "Product Stock View", sub_module_name_bn: "পণ্য স্টক দেখুন", sort_order: 31 },
  { module_key: "stock", module_name: "Stock", module_name_bn: "স্টক", sub_module_key: "supply_stock_view", sub_module_name: "Supply Stock View", sub_module_name_bn: "সরবরাহ স্টক দেখুন", sort_order: 32 },
  // Customer
  { module_key: "customer", module_name: "Customer", module_name_bn: "গ্রাহক", sub_module_key: "", sub_module_name: "", sub_module_name_bn: "", sort_order: 33 },
  // Expenditure
  { module_key: "expenditure", module_name: "Expenditure", module_name_bn: "ব্যয়", sub_module_key: "", sub_module_name: "", sub_module_name_bn: "", sort_order: 34 },
  // Product
  { module_key: "product", module_name: "Product", module_name_bn: "পণ্য", sub_module_key: "product_category", sub_module_name: "Product Category", sub_module_name_bn: "পণ্য বিভাগ", sort_order: 35 },
  { module_key: "product", module_name: "Product", module_name_bn: "পণ্য", sub_module_key: "products", sub_module_name: "Products", sub_module_name_bn: "পণ্যসমূহ", sort_order: 36 },
  { module_key: "product", module_name: "Product", module_name_bn: "পণ্য", sub_module_key: "product_conversion", sub_module_name: "Product Conversion", sub_module_name_bn: "পণ্য রূপান্তর", sort_order: 37 },
  // Report
  { module_key: "report", module_name: "Report", module_name_bn: "রিপোর্ট", sub_module_key: "customer_due_report", sub_module_name: "Customer Due Report", sub_module_name_bn: "গ্রাহক বকেয়া রিপোর্ট", sort_order: 37 },
  { module_key: "report", module_name: "Report", module_name_bn: "রিপোর্ট", sub_module_key: "customer_report", sub_module_name: "Customer Report", sub_module_name_bn: "গ্রাহক রিপোর্ট", sort_order: 38 },
  { module_key: "report", module_name: "Report", module_name_bn: "রিপোর্ট", sub_module_key: "expenditure_report", sub_module_name: "Expenditure Report", sub_module_name_bn: "ব্যয় রিপোর্ট", sort_order: 39 },
  { module_key: "report", module_name: "Report", module_name_bn: "রিপোর্ট", sub_module_key: "hatchery_report", sub_module_name: "Hatchery Report", sub_module_name_bn: "হ্যাচারি রিপোর্ট", sort_order: 40 },
  { module_key: "report", module_name: "Report", module_name_bn: "রিপোর্ট", sub_module_key: "other_income_report", sub_module_name: "Other Income Report", sub_module_name_bn: "অন্যান্য আয় রিপোর্ট", sort_order: 41 },
  { module_key: "report", module_name: "Report", module_name_bn: "রিপোর্ট", sub_module_key: "payment_report", sub_module_name: "Payment Report", sub_module_name_bn: "পেমেন্ট রিপোর্ট", sort_order: 42 },
  { module_key: "report", module_name: "Report", module_name_bn: "রিপোর্ট", sub_module_key: "sale_register", sub_module_name: "Sale Register", sub_module_name_bn: "বিক্রয় রেজিস্টার", sort_order: 43 },
  { module_key: "report", module_name: "Report", module_name_bn: "রিপোর্ট", sub_module_key: "sale_report", sub_module_name: "Sale Report", sub_module_name_bn: "বিক্রয় রিপোর্ট", sort_order: 44 },
  { module_key: "report", module_name: "Report", module_name_bn: "রিপোর্ট", sub_module_key: "sale_return_report", sub_module_name: "Sale Return Report", sub_module_name_bn: "বিক্রয় রিটার্ন রিপোর্ট", sort_order: 44.5 },
  { module_key: "report", module_name: "Report", module_name_bn: "রিপোর্ট", sub_module_key: "statement", sub_module_name: "Statement", sub_module_name_bn: "বিবৃতি", sort_order: 45 },
  { module_key: "report", module_name: "Report", module_name_bn: "রিপোর্ট", sub_module_key: "supplier_due_report", sub_module_name: "Supplier Due Report", sub_module_name_bn: "সরবরাহকারী বকেয়া রিপোর্ট", sort_order: 46 },
  { module_key: "report", module_name: "Report", module_name_bn: "রিপোর্ট", sub_module_key: "supplier_report", sub_module_name: "Supplier Report", sub_module_name_bn: "সরবরাহকারী রিপোর্ট", sort_order: 47 },
  { module_key: "report", module_name: "Report", module_name_bn: "রিপোর্ট", sub_module_key: "supply_expense_register", sub_module_name: "Supply Expense Register", sub_module_name_bn: "সরবরাহ খরচ রেজিস্টার", sort_order: 48 },
  { module_key: "report", module_name: "Report", module_name_bn: "রিপোর্ট", sub_module_key: "supply_report", sub_module_name: "Supply Report", sub_module_name_bn: "সরবরাহ রিপোর্ট", sort_order: 49 },
  { module_key: "report", module_name: "Report", module_name_bn: "রিপোর্ট", sub_module_key: "loan_report", sub_module_name: "Loan Report", sub_module_name_bn: "লোন রিপোর্ট", sort_order: 49.5 },
  // Transportation
  { module_key: "transportation", module_name: "Transportation", module_name_bn: "পরিবহন ব্যবস্থা", sub_module_key: "", sub_module_name: "", sub_module_name_bn: "", sort_order: 50 },
  // Manufacture
  { module_key: "manufacture", module_name: "Manufacture", module_name_bn: "উৎপাদন", sub_module_key: "prod_stock", sub_module_name: "Production Stock", sub_module_name_bn: "উৎপাদন স্টক", sort_order: 51 },
  { module_key: "manufacture", module_name: "Manufacture", module_name_bn: "উৎপাদন", sub_module_key: "product_stock_entry", sub_module_name: "Product Stock Entry", sub_module_name_bn: "পণ্য স্টক এন্ট্রি", sort_order: 52 },
  // Inventory Loss
  { module_key: "damage_product", module_name: "Inventory Loss", module_name_bn: "ইনভেন্টরি লস", sub_module_key: "damage_product_view", sub_module_name: "Inventory Loss View", sub_module_name_bn: "ইনভেন্টরি লস দেখুন", sort_order: 52.5 },
  // Dashboard
  { module_key: "dashboard", module_name: "Dashboard", module_name_bn: "ড্যাশবোর্ড", sub_module_key: "financial_chart", sub_module_name: "Financial Chart", sub_module_name_bn: "আর্থিক চার্ট", sort_order: 53 },
];

async function ensureTableAndSeed(connection) {
  await connection.execute(`
    CREATE TABLE IF NOT EXISTS erp_modules (
      id INT PRIMARY KEY AUTO_INCREMENT,
      module_key VARCHAR(100) NOT NULL,
      module_name VARCHAR(100) NOT NULL,
      module_name_bn VARCHAR(200) NOT NULL DEFAULT '',
      sub_module_key VARCHAR(100) NOT NULL DEFAULT '',
      sub_module_name VARCHAR(100) NOT NULL DEFAULT '',
      sub_module_name_bn VARCHAR(200) NOT NULL DEFAULT '',
      sort_order INT DEFAULT 0,
      is_active TINYINT(1) DEFAULT 1,
      UNIQUE KEY unique_module_sub (module_key, sub_module_key)
    )
  `);

  const upsertQuery = `
    INSERT INTO erp_modules
      (module_key, module_name, module_name_bn, sub_module_key, sub_module_name, sub_module_name_bn, sort_order)
    VALUES (?, ?, ?, ?, ?, ?, ?)
    ON DUPLICATE KEY UPDATE
      module_name = VALUES(module_name),
      module_name_bn = VALUES(module_name_bn),
      sub_module_name = VALUES(sub_module_name),
      sub_module_name_bn = VALUES(sub_module_name_bn),
      sort_order = VALUES(sort_order)
  `;
  for (const row of SEED_DATA) {
    await connection.execute(upsertQuery, [
      row.module_key,
      row.module_name,
      row.module_name_bn,
      row.sub_module_key,
      row.sub_module_name,
      row.sub_module_name_bn,
      row.sort_order,
    ]);
  }
}

export async function GET(req) {
  const connection = await db.getConnection();
  try {
    const clientValidation = await isValidRequestFromClient(req);
    if (!clientValidation.valid) {
      connection.release();
      return NextResponse.json(
        { success: false, message: clientValidation.message },
        { status: 401 }
      );
    }

    await validateServerToken();
    await ensureTableAndSeed(connection);

    const [rows] = await connection.execute(
      `SELECT id, module_key, module_name, module_name_bn,
              sub_module_key, sub_module_name, sub_module_name_bn, sort_order
       FROM erp_modules
       WHERE is_active = 1
       ORDER BY sort_order ASC`
    );

    connection.release();
    return NextResponse.json({ success: true, data: rows }, { status: 200 });
  } catch (error) {
    connection.release();
    console.error("Error fetching erp_modules:", error);
    return NextResponse.json(
      { success: false, message: "Failed to fetch modules.", error: error.message },
      { status: 500 }
    );
  }
}
