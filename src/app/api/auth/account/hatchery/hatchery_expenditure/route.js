export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import db from "../../../../../lib/db_connec";
import validateServerToken from "../../../server_validation";
import isValidRequestFromClient from "../../../client_validation";
import { insertIntoApproval, insertIntoApprovalDel } from "./helper";
export async function POST(req) {
  const connection = await db.getConnection();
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

    // Parse JSON data from request body
    const {
      expense_type,
      expense_date,
      amount,
      supplier_name,
      supplier_address,
      description,
      updated_by,
      created_by,
    } = await req.json();

    await connection.beginTransaction();

    // Insert expenditure record
    const query = `
        INSERT INTO hatchery_expenditure 
        (expense_type, expense_date, amount, supplier_name, supplier_address, description, updated_by, created_by, created_at, updated_at) 
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())`;

    const [result] = await connection.execute(query, [
      expense_type,
      expense_date,
      amount,
      supplier_name || null,
      supplier_address || null,
      description,
      updated_by,
      created_by,
    ]);

    // Deduct amount from Office account balance
    const [officeAccount] = await connection.execute(
      `SELECT id FROM bank_account WHERE account_type = 'Office' ORDER BY id DESC LIMIT 1`
    );
    if (officeAccount.length > 0) {
      await connection.execute(
        `UPDATE bank_account SET remaining_balance = remaining_balance - ? WHERE id = ?`,
        [parseFloat(amount) || 0, officeAccount[0].id]
      );
    }

    await connection.commit();

    // Return success response
    return NextResponse.json({
      status: 200,
      success: true,
      message: "Hatchery expenditure record created successfully",
      expenditureId: result.insertId,
    });
  } catch (error) {
    await connection.rollback();
    console.error("Hatchery expenditure creation error:", error);
    return NextResponse.json({
      status: 500,
      success: false,
      message:
        "An error occurred while creating the hatchery expenditure record.",
      error: error.message,
    });
  } finally {
    connection.release();
  }
}
// GET - Retrieve all hatchery_expenditure records with pagination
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

    // Parse request URL
    const url = req.url ? new URL(req.url) : null;
    if (!url) {
      return NextResponse.json({
        status: 400,
        success: false,
        message: "Invalid URL",
      });
    }

    const page = parseInt(url.searchParams.get("page"), 10) || 1;
    const limit = 10;
    const offset = (page - 1) * limit;

    const heConditions = [];
    const heParams = [];
    const expense_date = url.searchParams.get("expense_date");
    const vendor_name = url.searchParams.get("vendor_name");
    if (expense_date) {
      heConditions.push(`DATE(he.expense_date) = ?`);
      heParams.push(expense_date);
    }
    if (vendor_name) {
      heConditions.push(`he.supplier_name LIKE ?`);
      heParams.push(`%${vendor_name}%`);
    }

    const whereStr = heConditions.length > 0 ? ` WHERE ${heConditions.join(" AND ")}` : "";

    const total_only = url.searchParams.get("total_only") === "true";
    if (total_only) {
      const sumQuery = `SELECT COALESCE(SUM(he.amount), 0) AS grand_total FROM hatchery_expenditure he${whereStr}`;
      const [sumRows] = await db.query(sumQuery, heParams);
      return NextResponse.json({ status: 200, success: true, grand_total: Number(sumRows[0].grand_total) });
    }

    const query = `
     SELECT 
    he.id, 
    he.expense_type,
    he.expense_date,
    he.amount,
    he.flag,
    he.supplier_name,
    he.supplier_address,
    he.description,
    he.updated_by,
    he.updated_at,
    he.created_by,
    he.created_at,
    u.name AS created_by_name,
    (SELECT COUNT(id) FROM hatchery_expenditure) AS total 
FROM 
    hatchery_expenditure he
LEFT JOIN users u ON u.id = he.created_by
${whereStr}
ORDER BY 
    he.id DESC
LIMIT ? OFFSET ?;
`;

    const [rows] = await db.query(query, [...heParams, limit, offset]);

    return NextResponse.json({
      status: 200,
      success: true,
      data: rows,
    });
  } catch (error) {
    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while fetching Hatchery Expenditure records.",
      error: error.message,
    });
  }
}
export async function PUT(req) {
  const connection = await db.getConnection();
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

    // Extract ID from query parameter
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id"); // Example: /api/hatchery_expenditure?id=5

    if (!id || isNaN(id)) {
      return NextResponse.json({
        status: 400,
        success: false,
        message: "A valid ID is required.",
      });
    }

    // Parse JSON data from request body
    const formData = await req.json();

    const {
      expense_type,
      expense_date,
      amount,
      supplier_name,
      supplier_address,
      description,
      updated_by,
      created_by,
    } = formData;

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
        (user[0].access_role !== "Admin" && user[0].access_role !== "Super Admin")
      ) {
        await connection.execute(`UPDATE hatchery_expenditure SET flag = 1 WHERE id = ?`, [id]);
        try {
          await insertIntoApproval(formData, updated_by, id);
          return NextResponse.json({
            status: 200,
            success: true,
            message: "Hatchery expenditure record flagged for approval.",
          });
        } catch (approvalError) {
          await connection.execute(`UPDATE hatchery_expenditure SET flag = 0 WHERE id = ?`, [id]);
          throw approvalError;
        }
      }
    }

    // 🔹 Convert expense_date to MySQL DATE format (YYYY-MM-DD)
    const formattedExpenseDate = expense_date
      ? new Date(expense_date).toISOString().split("T")[0]
      : null;

    await connection.beginTransaction();

    // Revert old amount back to Office account before applying new amount
    const [officeAccount] = await connection.execute(
      `SELECT id FROM bank_account WHERE account_type = 'Office' ORDER BY id DESC LIMIT 1`
    );
    const officeAccountId = officeAccount.length > 0 ? officeAccount[0].id : null;

    const [existingRecord] = await connection.execute(
      `SELECT amount FROM hatchery_expenditure WHERE id = ?`,
      [id]
    );
    if (existingRecord.length > 0 && officeAccountId) {
      const oldAmount = parseFloat(existingRecord[0].amount) || 0;
      await connection.execute(
        `UPDATE bank_account SET remaining_balance = remaining_balance + ? WHERE id = ?`,
        [oldAmount, officeAccountId]
      );
    }

    // Construct update query
    const query = `
      UPDATE hatchery_expenditure
      SET 
        expense_type = ?, 
        expense_date = ?, 
        amount = ?, 
        supplier_name = ?, 
        supplier_address = ?,
        description = ?, 
        updated_by = ?, 
        created_by = ?,
        updated_at = NOW()
      WHERE id = ?`;

    const values = [
      expense_type,
      formattedExpenseDate,
      amount,
      supplier_name || null,
      supplier_address || null,
      description,
      updated_by,
      created_by,
      id,
    ];

    // Execute the query
    const [result] = await connection.execute(query, values);

    if (result.affectedRows === 0) {
      await connection.rollback();
      return NextResponse.json({
        status: 404,
        success: false,
        message: "Hatchery Expenditure record not found or no changes applied.",
      });
    }

    // Deduct new amount from Office account
    if (officeAccountId) {
      await connection.execute(
        `UPDATE bank_account SET remaining_balance = remaining_balance - ? WHERE id = ?`,
        [parseFloat(amount) || 0, officeAccountId]
      );
    }

    await connection.commit();
    return NextResponse.json({
      status: 200,
      success: true,
      message: "Hatchery Expenditure record updated successfully.",
    });
  } catch (error) {
    await connection.rollback();
    console.error("Hatchery expenditure update error:", error);
    return NextResponse.json({
      status: 500,
      success: false,
      message:
        "An error occurred while updating the hatchery expenditure record.",
      error: error.message,
    });
  } finally {
    connection.release();
  }
}

export async function DELETE(req) {
  const connection = await db.getConnection();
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

    // Extract ID from query parameter
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id"); // Example: /api/hatchery_expenditure?id=5
    const updated_by = searchParams.get("updated_by");

    if (!id || isNaN(id)) {
      return NextResponse.json({
        status: 400,
        success: false,
        message: "A valid ID is required.",
      });
    }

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
        (user[0].access_role !== "Admin" && user[0].access_role !== "Super Admin")
      ) {
        await connection.execute(`UPDATE hatchery_expenditure SET flag = 1 WHERE id = ?`, [id]);
        try {
          await insertIntoApprovalDel(id, updated_by);
          return NextResponse.json({
            status: 200,
            success: true,
            message: "Hatchery expenditure record flagged for approval.",
          });
        } catch (approvalError) {
          await connection.execute(`UPDATE hatchery_expenditure SET flag = 0 WHERE id = ?`, [id]);
          throw approvalError;
        }
      }
    }

    // Revert expenditure amount back to Office account before deletion
    const [existingRecord] = await connection.execute(
      `SELECT amount FROM hatchery_expenditure WHERE id = ?`,
      [id]
    );
    if (existingRecord.length > 0) {
      const [officeAccount] = await connection.execute(
        `SELECT id FROM bank_account WHERE account_type = 'Office' ORDER BY id DESC LIMIT 1`
      );
      if (officeAccount.length > 0) {
        const oldAmount = parseFloat(existingRecord[0].amount) || 0;
        await connection.execute(
          `UPDATE bank_account SET remaining_balance = remaining_balance + ? WHERE id = ?`,
          [oldAmount, officeAccount[0].id]
        );
      }
    }

    // Construct delete query (permanent delete)
    const query = `
      DELETE FROM hatchery_expenditure
      WHERE id = ?`;

    const [result] = await connection.execute(query, [id]);

    if (result.affectedRows === 0) {
      return NextResponse.json({
        status: 404,
        success: false,
        message: "Hatchery expenditure record not found.",
      });
    }

    return NextResponse.json({
      status: 200,
      success: true,
      message: "Hatchery expenditure record deleted successfully.",
    });
  } catch (error) {
    console.error("Hatchery expenditure delete error:", error);
    return NextResponse.json({
      status: 500,
      success: false,
      message:
        "An error occurred while deleting the hatchery expenditure record.",
      error: error.message,
    });
  } finally {
    connection.release();
  }
}
