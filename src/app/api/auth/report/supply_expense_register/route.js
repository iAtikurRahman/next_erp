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

    // 1. Supply purchases grouped by supply product (quantity is in KG)
    const [supplyProducts] = await db.query(
      `SELECT 
        sp.id AS supply_product_id,
        sp.supply_product_name,
        COALESCE(SUM(sppc.quantity), 0) AS total_kg,
        COALESCE(SUM(sppc.total_price), 0) AS total_amount
      FROM supply_stock ss
      JOIN supply_product_package_category sppc ON sppc.supply_stock_id = ss.id
      JOIN supply_product sp ON sp.id = sppc.supply_product_id
      WHERE DATE(ss.chalan_date) >= ? AND DATE(ss.chalan_date) <= ?
      GROUP BY sp.id
      ORDER BY sp.supply_product_name`,
      [from_date, to_date]
    );

    // 2. Supply serial range and vehicle count
    const [supplySerial] = await db.query(
      `SELECT 
        MIN(ss.serial_no) AS min_serial,
        MAX(ss.serial_no) AS max_serial,
        COUNT(DISTINCT ss.id) AS total_vehicles
      FROM supply_stock ss
      WHERE DATE(ss.chalan_date) >= ? AND DATE(ss.chalan_date) <= ?`,
      [from_date, to_date]
    );

    // 3. Previous month balance (all supply - all production BEFORE from_date) in KG
    const [prevBalance] = await db.query(
      `SELECT 
        COALESCE(SUM(CASE WHEN ssh.type = 'supply' THEN ssh.supply_production_quantity ELSE 0 END), 0) AS total_supplied,
        COALESCE(SUM(CASE WHEN ssh.type = 'production' THEN ssh.supply_production_quantity ELSE 0 END), 0) AS total_produced
      FROM supply_stock_history ssh
      WHERE DATE(ssh.created_at) < ?`,
      [from_date]
    );

    // 4. Current period milling/production (in KG)
    const [currentMilling] = await db.query(
      `SELECT 
        COALESCE(SUM(ssh.supply_production_quantity), 0) AS total_milled_kg
      FROM supply_stock_history ssh
      WHERE ssh.type = 'production' 
        AND DATE(ssh.created_at) >= ? AND DATE(ssh.created_at) <= ?`,
      [from_date, to_date]
    );

    // 5. Electricity bill total
    const [electricityData] = await db.query(
      `SELECT COALESCE(SUM(e.total_amount), 0) AS electricity_total
      FROM expenditure e
      WHERE e.type = 'Electricity' 
        AND DATE(e.expenditure_date) >= ? AND DATE(e.expenditure_date) <= ?`,
      [from_date, to_date]
    );

    // 6. Monthly expense total (excluding Electricity)
    const [monthlyExpenseData] = await db.query(
      `SELECT COALESCE(SUM(e.total_amount), 0) AS monthly_expense_total
      FROM expenditure e
      WHERE e.type != 'Electricity'
        AND DATE(e.expenditure_date) >= ? AND DATE(e.expenditure_date) <= ?`,
      [from_date, to_date]
    );

    // 7. Expenditure breakdown by type
    const [expenditureByType] = await db.query(
      `SELECT 
        e.type,
        COALESCE(e.other_type, '') AS other_type,
        COALESCE(SUM(e.total_amount), 0) AS type_total
      FROM expenditure e
      WHERE DATE(e.expenditure_date) >= ? AND DATE(e.expenditure_date) <= ?
      GROUP BY e.type, e.other_type
      ORDER BY e.type`,
      [from_date, to_date]
    );

    // 8. Supplier (Packaging) payments grouped by supplier
    const [supplierPayments] = await db.query(
      `SELECT 
        p.customer_supplier_id AS supplier_id,
        COALESCE(s.supplier_organization_name, s.owner_name, 'Unknown') AS supplier_name,
        s.owner_name,
        COALESCE(SUM(p.payment_amount), 0) AS total_paid
      FROM payment p
      LEFT JOIN supplier s ON s.id = p.customer_supplier_id
      WHERE p.type = 'supplier' 
        AND p.transaction_type = 'payment'
        AND s.supplier_type = 'Packaging'
        AND DATE(p.payment_date) >= ? AND DATE(p.payment_date) <= ?
      GROUP BY p.customer_supplier_id
      ORDER BY supplier_name`,
      [from_date, to_date]
    );

    // 9. Supplier (Machinery) payments grouped by supplier
    const [machinerySupplierPayments] = await db.query(
      `SELECT 
        p.customer_supplier_id AS supplier_id,
        COALESCE(s.supplier_organization_name, s.owner_name, 'Unknown') AS supplier_name,
        s.owner_name,
        COALESCE(SUM(p.payment_amount), 0) AS total_paid
      FROM payment p
      LEFT JOIN supplier s ON s.id = p.customer_supplier_id
      WHERE p.type = 'supplier' 
        AND p.transaction_type = 'payment'
        AND s.supplier_type = 'Machinery'
        AND DATE(p.payment_date) >= ? AND DATE(p.payment_date) <= ?
      GROUP BY p.customer_supplier_id
      ORDER BY supplier_name`,
      [from_date, to_date]
    );

    // Calculate derived values
    const previousBalanceKg = (Number(prevBalance[0]?.total_supplied) || 0) - (Number(prevBalance[0]?.total_produced) || 0);
    const currentPurchaseKg = supplyProducts.reduce((sum, p) => sum + Number(p.total_kg), 0);
    const currentMillingKg = Number(currentMilling[0]?.total_milled_kg) || 0;
    const balanceKg = previousBalanceKg + currentPurchaseKg - currentMillingKg;

    return NextResponse.json({
      status: 200,
      success: true,
      data: {
        supply_purchases: supplyProducts,
        supply_summary: {
          min_serial: supplySerial[0]?.min_serial || 0,
          max_serial: supplySerial[0]?.max_serial || 0,
          total_vehicles: Number(supplySerial[0]?.total_vehicles) || 0,
          previous_balance_kg: previousBalanceKg,
          current_purchase_kg: currentPurchaseKg,
          current_milling_kg: currentMillingKg,
          balance_kg: balanceKg,
        },
        electricity_total: Number(electricityData[0]?.electricity_total) || 0,
        monthly_expense_total: Number(monthlyExpenseData[0]?.monthly_expense_total) || 0,
        expenditure_by_type: expenditureByType,
        supplier_payments: supplierPayments,
        supplier_payments_total: supplierPayments.reduce((sum, p) => sum + Number(p.total_paid), 0),
        machinery_supplier_payments: machinerySupplierPayments,
        machinery_supplier_payments_total: machinerySupplierPayments.reduce((sum, p) => sum + Number(p.total_paid), 0),
      },
    });
  } catch (error) {
    console.error("Error fetching supply expense register:", error);
    return NextResponse.json({ status: 500, success: false, message: "An error occurred.", error: error.message });
  }
}
