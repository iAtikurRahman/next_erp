export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import db from "../../../../../lib/db_connec";
import validateServerToken from "../../../server_validation";
import isValidRequestFromClient from "../../../client_validation";
import { insertIntoApproval, insertIntoApprovalDel } from "./helper";

// POST - Create a new customer
export async function POST(req) {
  const connection = await db.getConnection();
  try {
    // Validate client request token
    const clientValidation = isValidRequestFromClient(req);
    if (!clientValidation.valid) {
      return NextResponse.json({
        status: 401,
        success: false,
        message: clientValidation.message,
      });
    }

    // Validate server token
    await validateServerToken();

    // Parse form data
    const formData = await req.json();
    console.log("Received Data:", formData);

    // Extract hatchery income fields
    const {
      customer,
      buyer_address,
      total_sale_amount,
      other_cost,
      total_receivable_amount,
      overall_discount,
      sale_date,
      remarks,
      sale_all_products, // Array of sale items
      created_by,
      updated_by,
    } = formData;

    if (
      !sale_all_products ||
      !Array.isArray(sale_all_products) ||
      sale_all_products.length === 0
    ) {
      return NextResponse.json({
        status: 400,
        success: false,
        message: "No items found in the sale request.",
      });
    }

    // Start MySQL transaction
    await connection.beginTransaction();

    // Get Office account id for balance update
    const [officeAccount] = await connection.execute(
      `SELECT id FROM bank_account WHERE account_type = 'Office' ORDER BY id DESC LIMIT 1`
    );
    const officeAccountId = officeAccount.length > 0 ? officeAccount[0].id : null;

    // Insert into hatchery_income table
    const hatcheryIncomeQuery = `
      INSERT INTO hatchery_income (
        customer_name, customer_address, total_amount, income_date, additional_cost, discount, 
        total_receivable_amount, remarks, updated_by, updated_at, created_by, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), ?, NOW())
    `;

    const [incomeResult] = await connection.execute(hatcheryIncomeQuery, [
      customer || null,
      buyer_address || null,
      total_sale_amount,
      sale_date,
      Number(other_cost),
      overall_discount,
      total_receivable_amount,
      remarks || null,
      updated_by,
      created_by,
    ]);

    const hatcheryIncomeId = incomeResult.insertId;

    // Insert hatchery_income_items in bulk
    const hatcheryIncomeItemsQuery = `
      INSERT INTO hatchery_income_items (
        hatchery_income_id, type, product_name, unit_price, 
        quantity, total_price, updated_by, created_by
      ) VALUES ?
    `;

    const itemValues = sale_all_products.map((item) => [
      hatcheryIncomeId,
      item.expense_type, // 'মাছ' or 'রেনু'
      item.product_name,
      item.product_unit_price,
      item.quantity,
      item.product_total_price,
      updated_by,
      created_by,
    ]);

    console.log("Item Values:", JSON.stringify(itemValues, null, 2)); // Debugging log

    if (itemValues.length > 0) {
      await connection.query(hatcheryIncomeItemsQuery, [itemValues]);
    }

    // Add income amount to Office account balance
    if (officeAccountId) {
      await connection.execute(
        `UPDATE bank_account SET remaining_balance = remaining_balance + ? WHERE id = ?`,
        [parseFloat(total_sale_amount) || 0, officeAccountId]
      );
    }

    // Commit transaction
    await connection.commit();

    return NextResponse.json({
      status: 200,
      success: true,
      message: "Hatchery income record created successfully",
      hatcheryIncomeId,
    });
  } catch (error) {
    await connection.rollback();
    console.error("Hatchery income record creation error:", error);

    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while creating the hatchery income record.",
      error: error.message,
    });
  } finally {
    connection.release();
  }
}
// PUT - Update a customer
// PUT - Update a hatchery income record
export async function PUT(req) {
  const connection = await db.getConnection();
  try {
    // Validate client request token
    const clientValidation = isValidRequestFromClient(req);
    if (!clientValidation.valid) {
      return NextResponse.json({
        status: 401,
        success: false,
        message: clientValidation.message,
      });
    }

    // Validate server token
    await validateServerToken();

    // Get ID from URL query parameter
    const { searchParams } = new URL(req.url);
    const hatcheryIncomeId = parseInt(searchParams.get("id"));

    if (!hatcheryIncomeId || isNaN(hatcheryIncomeId)) {
      return NextResponse.json({
        status: 400,
        success: false,
        message:
          "Valid hatchery income ID is required in the URL query parameter.",
      });
    }

    // Parse form data
    const formData = await req.json();
    const {
      customer,
      buyer_address,
      total_sale_amount,
      other_cost,
      total_receivable_amount,
      overall_discount,
      sale_date,
      remarks,
      sale_all_products, // Array of sale items
      updated_by,
    } = formData;
    console.log("Received Data for Update:", formData);

    if (
      !sale_all_products ||
      !Array.isArray(sale_all_products) ||
      sale_all_products.length === 0
    ) {
      return NextResponse.json({
        status: 400,
        success: false,
        message: "No items found in the sale update request.",
      });
    }

    // Non-admin approval check
    if (updated_by) {
      const [user] = await connection.execute(
        `SELECT u.id, a.name AS access_role FROM users AS u
         LEFT JOIN user_access_role AS uar ON uar.user_id = u.id
         LEFT JOIN access AS a ON a.id = uar.access_type_id
         WHERE uar.user_id = ?`,
        [updated_by]
      );

      if (
        user.length === 0 ||
        (user[0].access_role !== "Admin" &&
          user[0].access_role !== "Super Admin")
      ) {
        await connection.execute(`UPDATE hatchery_income SET flag = 1 WHERE id = ?`, [hatcheryIncomeId]);
        try {
          await insertIntoApproval(formData, updated_by, hatcheryIncomeId);
          return NextResponse.json({
            status: 200,
            success: true,
            message: "Hatchery income record flagged for approval.",
          });
        } catch (approvalError) {
          await connection.execute(`UPDATE hatchery_income SET flag = 0 WHERE id = ?`, [hatcheryIncomeId]);
          throw approvalError;
        }
      }
    }

    // Start MySQL transaction
    await connection.beginTransaction();

    // Revert old income amount from Office account
    const [officeAccount] = await connection.execute(
      `SELECT id FROM bank_account WHERE account_type = 'Office' ORDER BY id DESC LIMIT 1`
    );
    const officeAccountId = officeAccount.length > 0 ? officeAccount[0].id : null;

    const [existingIncome] = await connection.execute(
      `SELECT total_amount FROM hatchery_income WHERE id = ?`,
      [hatcheryIncomeId]
    );
    if (existingIncome.length > 0 && officeAccountId) {
      const oldAmount = parseFloat(existingIncome[0].total_amount) || 0;
      await connection.execute(
        `UPDATE bank_account SET remaining_balance = remaining_balance - ? WHERE id = ?`,
        [oldAmount, officeAccountId]
      );
    }

    // Update hatchery_income record
    const updateHatcheryIncomeQuery = `
      UPDATE hatchery_income SET
        customer_name = ?, 
        customer_address = ?,
        total_amount = ?, 
        income_date = ?, 
        additional_cost = ?, 
        discount = ?,
        total_receivable_amount = ?, 
        remarks = ?, 
        updated_by = ?, 
        updated_at = NOW()
      WHERE id = ?
    `;

    await connection.execute(updateHatcheryIncomeQuery, [
      customer || null,
      buyer_address || null,
      total_sale_amount,
      sale_date,
      Number(other_cost),
      overall_discount,
      total_receivable_amount,
      remarks || null,
      updated_by,
      hatcheryIncomeId,
    ]);

    // Delete existing hatchery income items
    await connection.execute(
      `DELETE FROM hatchery_income_items WHERE hatchery_income_id = ?`,
      [hatcheryIncomeId]
    );

    // Insert updated hatchery income items
    const hatcheryIncomeItemsQuery = `
      INSERT INTO hatchery_income_items (
        hatchery_income_id, type, product_name, unit_price, 
        quantity, total_price, updated_by, created_by
      ) VALUES ?
    `;

    const itemValues = sale_all_products.map((item) => [
      hatcheryIncomeId,
      item.expense_type, // 'মাছ' or 'রেনু'
      item.product_name,
      item.product_unit_price,
      item.quantity,
      item.product_total_price,
      updated_by,
      updated_by,
    ]);

    console.log("Updated Item Values:", JSON.stringify(itemValues, null, 2)); // Debugging log

    if (itemValues.length > 0) {
      await connection.query(hatcheryIncomeItemsQuery, [itemValues]);
    }

    // Add new income amount to Office account
    if (officeAccountId) {
      await connection.execute(
        `UPDATE bank_account SET remaining_balance = remaining_balance + ? WHERE id = ?`,
        [parseFloat(total_sale_amount) || 0, officeAccountId]
      );
    }

    // Commit transaction
    await connection.commit();

    return NextResponse.json({
      status: 200,
      success: true,
      message: "Hatchery income record updated successfully",
      id: hatcheryIncomeId,
    });
  } catch (error) {
    await connection.rollback();
    console.error("Hatchery income record update error:", error);
    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while updating the hatchery income record.",
      error: error.message,
    });
  } finally {
    connection.release();
  }
}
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
    const page = parseInt(searchParams.get("page"), 10) || 1;
    const id = searchParams.get("id")
      ? parseInt(searchParams.get("id"), 10)
      : null;
    const limit = 10;
    const offset = (page - 1) * limit;

    let params = [];

    let query = `
      SELECT 
        hi.id,
        hi.customer_name,
        hi.customer_address,
        hi.total_amount,
        hi.income_date,
        hi.additional_cost,
        hi.discount,
        hi.flag,
        hi.total_receivable_amount,
        hi.remarks,
        hi.updated_by,
        hi.updated_at,
        hi.created_by,
        hi.created_at,
        u.name AS created_by_name,
        (SELECT COUNT(id) FROM hatchery_income) AS total,
        COALESCE(CONCAT('[', GROUP_CONCAT(DISTINCT
          JSON_OBJECT(
            'id', hii.id,
            'expense_type', hii.type,
            'product_name', hii.product_name,
            'product_unit_price', hii.unit_price,
            'quantity', hii.quantity,
            'total_price', hii.total_price
          )
        ), ']'), '[]') AS hatchery_income_items
      FROM 
        hatchery_income hi
      LEFT JOIN 
        hatchery_income_items hii ON hii.hatchery_income_id = hi.id
      LEFT JOIN
        users u ON u.id = hi.created_by
    `;

    // Apply id filter if provided
    if (id) {
      query += ` WHERE hi.id = ?`;
      params.push(id);
    }

    const hiConditions = [];
    if (!id) {
      const income_date = searchParams.get("income_date");
      const customer_name = searchParams.get("customer_name");
      if (income_date) {
        hiConditions.push(`DATE(hi.income_date) = ?`);
        params.push(income_date);
      }
      if (customer_name) {
        hiConditions.push(`hi.customer_name LIKE ?`);
        params.push(`%${customer_name}%`);
      }
      if (hiConditions.length > 0) {
        query += ` WHERE ${hiConditions.join(" AND ")}`;
      }
    }

    const total_only = searchParams.get("total_only") === "true";
    if (total_only) {
      const condStr = hiConditions.length > 0 ? ` WHERE ${hiConditions.join(" AND ")}` : "";
      const condParams = params.slice(0, hiConditions.length);
      const sumQuery = `SELECT COALESCE(SUM(total_amount), 0) AS grand_total FROM hatchery_income hi${condStr}`;
      const [sumRows] = await db.query(sumQuery, condParams);
      return NextResponse.json({ status: 200, success: true, grand_total: Number(sumRows[0].grand_total) });
    }

    query += `
      GROUP BY hi.id
      ORDER BY hi.id DESC
      LIMIT ? OFFSET ?
    `;

    params.push(limit, offset);

    const [rows] = await db.query(query, params);

    return NextResponse.json({
      status: 200,
      success: true,
      data: rows,
    });
  } catch (error) {
    console.error("Error fetching hatchery incomes:", error);
    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while fetching hatchery incomes.",
      error: error.message,
    });
  }
}

export async function DELETE(req) {
  const connection = await db.getConnection();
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
    const hatcheryIncomeId = parseInt(searchParams.get("id"));
    const updated_by = searchParams.get("updated_by");

    if (updated_by) {
      const [user] = await connection.execute(
        `SELECT u.id, a.name AS access_role FROM users AS u
         LEFT JOIN user_access_role AS uar ON uar.user_id = u.id
         LEFT JOIN access AS a ON a.id = uar.access_type_id
         WHERE uar.user_id = ?`,
        [updated_by]
      );

      if (
        user.length === 0 ||
        (user[0].access_role !== "Admin" &&
          user[0].access_role !== "Super Admin")
      ) {
        await connection.execute(`UPDATE hatchery_income SET flag = 1 WHERE id = ?`, [hatcheryIncomeId]);

        try {
          await insertIntoApprovalDel(hatcheryIncomeId, updated_by);
          return NextResponse.json({
            status: 200,
            success: true,
            message: "Hatchery income record flagged for approval.",
          });
        } catch (approvalError) {
          await connection.execute(`UPDATE hatchery_income SET flag = 0 WHERE id = ?`, [hatcheryIncomeId]);
          throw approvalError;
        }
      }
    }

    await connection.beginTransaction();

    await connection.execute(`DELETE FROM hatchery_income_items WHERE hatchery_income_id = ?`, [hatcheryIncomeId]);

    // Revert income amount from Office account before deletion
    const [existingIncome] = await connection.execute(
      `SELECT total_amount FROM hatchery_income WHERE id = ?`,
      [hatcheryIncomeId]
    );
    if (existingIncome.length > 0) {
      const [officeAccount] = await connection.execute(
        `SELECT id FROM bank_account WHERE account_type = 'Office' ORDER BY id DESC LIMIT 1`
      );
      if (officeAccount.length > 0) {
        const oldAmount = parseFloat(existingIncome[0].total_amount) || 0;
        await connection.execute(
          `UPDATE bank_account SET remaining_balance = remaining_balance - ? WHERE id = ?`,
          [oldAmount, officeAccount[0].id]
        );
      }
    }

    const query = `DELETE FROM hatchery_income WHERE id = ?`;

    const [result] = await connection.execute(query, [hatcheryIncomeId]);

    if (result.affectedRows === 0) {
      return NextResponse.json({
        status: 404,
        success: false,
        message: "Hatchery income record not found",
      });
    }

    await connection.commit();

    return NextResponse.json({
      status: 200,
      success: true,
      message: "Hatchery income record deleted successfully",
    });
  } catch (error) {
    await connection.rollback();
    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while deleting the hatchery income record.",
      error: error.message,
    });
  } finally {
    connection.release();
  }
}
