export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import db from "../../../../lib/db_connec";
import validateServerToken from "../../server_validation";
import isValidRequestFromClient from "../../client_validation";
import { insertIntoApproval, insertIntoApprovalDel } from "./helper";

// POST - Create a new customer
export async function POST(req) {
  const connection = await db.getConnection(); // Use getConnection() instead of connect()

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

    // Parse form data
    const formData = await req.formData();


    const name = formData.get("name");
    let bank_id = formData.get("bank_id");
    const payment_type = formData.get("payment_type");
    const withdrawal_date = formData.get("withdrawal_date") || null;
    const amount = parseFloat(formData.get("amount")); // Ensure it's a number
    const reason = formData.get("reason");
    const comment = formData.get("comment") || null;
    const updated_by = formData.get("updated_by");
    const created_by = formData.get("created_by");

    // Start transaction
    await connection.beginTransaction();

    // Bank amount deduction logic
    if (payment_type=="bank") {
      const [bank] = await connection.execute(
        "SELECT remaining_balance FROM bank_account WHERE id = ?",
        [bank_id]
      );

      if (bank.length > 0) {
        const remaining_balance = parseFloat(bank[0].remaining_balance) || 0;
        const withdrawal_amount = parseFloat(amount) || 0;
        const new_remaining_balance = remaining_balance - withdrawal_amount;
      
        await connection.execute(
          "UPDATE bank_account SET remaining_balance = ? WHERE id = ?",
          [new_remaining_balance, bank_id]
        );
      }
    }else{
      const [bank] = await connection.execute(
        "SELECT id, remaining_balance FROM bank_account WHERE account_type = 'Office' LIMIT 1"
      );
      if(bank.length==0){
        return NextResponse.json({
          status: 500,
          success: false,
          message: "No office account found.",
        });
      }

      if (bank.length > 0) {
        const remaining_balance = parseFloat(bank[0].remaining_balance) || 0;
        const withdrawal_amount = parseFloat(amount) || 0;
        bank_id = bank[0].id
        const new_remaining_balance = remaining_balance - withdrawal_amount;
      
        await connection.execute(
          "UPDATE bank_account SET remaining_balance = ? WHERE id = ?",
          [new_remaining_balance, bank_id]
        );
      }

    }

    // Insert withdrawal record
    const query = `
      INSERT INTO withdrawal (name, payment_type, bank_id, withdrawal_date, amount, reason, comment, is_deleted, updated_by, updated_at, created_by) 
      VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, CURRENT_TIMESTAMP, ?)`;

    const [result] = await connection.execute(query, [
      name,
      payment_type,
      bank_id,
      withdrawal_date,
      amount,
      reason,
      comment,
      updated_by,
      created_by,
    ]);

    // Commit transaction
    await connection.commit();

    return NextResponse.json({
      status: 200,
      success: true,
      message: "Withdrawal created successfully",
      withdrawalId: result.insertId,
    });
  } catch (error) {
    console.error("Error creating withdrawal:", error);
    await connection.rollback(); // Ensure rollback on error
    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while creating the withdrawal.",
      error: error.message,
    });
  } finally {
    connection.release(); // Release the connection back to the pool
  }
}

// GET - Retrieve customers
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

    const url = req.url ? new URL(req.url) : null;
    if (!url) {
      return NextResponse.json({
        status: 400,
        success: false,
        message: "Invalid URL",
      });
    }

    const { searchParams } = url;
    const page = parseInt(searchParams.get("page"), 10) || 1;
    const limit = 10;
    const offset = (page - 1) * limit;

    let value = [];
    let query = `
      SELECT 
    w.id, 
    w.name,
    w.payment_type,
    w.bank_id,
    ba.account_name,
    w.flag,
    w.amount, 
    w.reason, 
    w.comment, 
    w.withdrawal_date,
    w.is_deleted, 
    w.updated_by, 
    w.updated_at, 
    w.created_by, 
    w.created_at,
    u.name AS created_by_name,
    (SELECT COUNT(id) FROM withdrawal WHERE is_deleted = 0) AS total 
FROM 
    withdrawal AS w 
LEFT JOIN bank_account AS ba ON ba.id = w.bank_id
LEFT JOIN users u ON u.id = w.created_by
WHERE 
    w.is_deleted = 0
    `;

    const conditions = [];

    // Filter by name (case-insensitive, partial match)
    if (searchParams.get("name")) {
      conditions.push(`name LIKE ?`);
      value.push(`%${searchParams.get("name")}%`);
    }

    // Filter by amount (exact match)
    if (searchParams.get("amount")) {
      conditions.push(`amount like ?`);
      value.push(Number(searchParams.get("amount")));
    }

    // Filter by reason (case-insensitive, partial match)
    if (searchParams.get("reason")) {
      conditions.push(`reason LIKE ?`);
      value.push(`%${searchParams.get("reason")}%`);
    }

    // Filter by created_at (exact match or date range)
    if (searchParams.get("created_at")) {
      conditions.push(`DATE(created_at) = ?`);
      value.push(searchParams.get("created_at"));
    }

    if (conditions.length > 0) {
      query += ` AND ${conditions.join(' AND ')}`;
    }

    const total_only = searchParams.get("total_only") === "true";
    if (total_only) {
      const condStr = conditions.length > 0 ? ` AND ${conditions.join(' AND ')}` : "";
      const sumQuery = `SELECT COALESCE(SUM(w.amount), 0) AS grand_total FROM withdrawal w WHERE w.is_deleted = 0${condStr}`;
      const [sumRows] = await db.query(sumQuery, value);
      return NextResponse.json({ status: 200, success: true, grand_total: Number(sumRows[0].grand_total) });
    }

    query += ` ORDER BY id DESC LIMIT ? OFFSET ?`;
    value.push(Number(limit), Number(offset));

    const [rows] = await db.query(query, value);

    return NextResponse.json({
      status: 200,
      success: true,
      withdrawals: rows,
    });
  } catch (error) {
    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while fetching Withdrawals.",
      error: error.message,
    });
  }
}

// PUT - Update a customer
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

    // Parse form data
    const formData = await req.formData();

    const { searchParams } = new URL(req.url);
    const withdrawalId = parseInt(searchParams.get("id"));
    const name = formData.get("name");
    let bank_id = formData.get("bank_id");
    const payment_type = formData.get("payment_type");
    const withdrawal_date = formData.get("withdrawal_date") || null;
    const amount = parseFloat(formData.get("amount")); // Ensure it's a number
    const reason = formData.get("reason");
    const comment = formData.get("comment") || null;
    const updated_by = formData.get("updated_by");

    if (updated_by) {
      const [user] = await connection.execute(
        `SELECT u.id, a.name AS access_role, u.name, u.picture
         FROM users AS u
         LEFT JOIN user_access_role AS uar ON uar.user_id = u.id
         LEFT JOIN access AS a ON a.id = uar.access_type_id
         WHERE uar.user_id = ?`,
        [updated_by]
      );

      if (
        user.length === 0 ||
        (user[0].access_role !== "Admin" && user[0].access_role !== "Super Admin")
      ) {
        await connection.execute(`UPDATE withdrawal SET flag = 1 WHERE id = ?`, [withdrawalId]);
        try {
          await insertIntoApproval(formData, withdrawalId, updated_by);
          return NextResponse.json({
            status: 200,
            success: true,
            message: "Withdrawal record flagged for approval.",
          });
        } catch (approvalError) {
          await connection.execute(`UPDATE withdrawal SET flag = 0 WHERE id = ?`, [withdrawalId]);
          throw approvalError;
        }
      }
    }

    // Start transaction
    await connection.beginTransaction();

    // Fetch existing withdrawal details
    const [existingWithdrawal] = await connection.execute(
      "SELECT amount, bank_id FROM withdrawal WHERE id = ?",
      [withdrawalId]
    );

    if (existingWithdrawal.length === 0) {
      await connection.rollback();
      return NextResponse.json({
        status: 404,
        success: false,
        message: "Withdrawal record not found.",
      });
    }

    const oldAmount = parseFloat(existingWithdrawal[0].amount);
    const oldBankId = existingWithdrawal[0].bank_id;

    // Revert previous deduction
    if (oldBankId) {
      await connection.execute(
        "UPDATE bank_account SET remaining_balance = remaining_balance + ? WHERE id = ?",
        [oldAmount, oldBankId]
      );
    }

    // Bank amount deduction logic
    if (payment_type === "bank") {
      const [bank] = await connection.execute(
        "SELECT remaining_balance FROM bank_account WHERE id = ?",
        [bank_id]
      );

      if (bank.length > 0) {
        const remaining_balance = parseFloat(bank[0].remaining_balance) || 0;
        const withdrawal_amount = parseFloat(amount) || 0;

        if (remaining_balance < withdrawal_amount) {
          await connection.rollback();
          return NextResponse.json({
            status: 500,
            success: false,
            message: "Insufficient bank balance.",
          });
        }

        const new_remaining_balance = remaining_balance - withdrawal_amount;

        await connection.execute(
          "UPDATE bank_account SET remaining_balance = ? WHERE id = ?",
          [new_remaining_balance, bank_id]
        );
      }
    } else {
      const [bank] = await connection.execute(
        "SELECT id, remaining_balance FROM bank_account WHERE account_type = 'Office' LIMIT 1"
      );

      if (bank.length === 0) {
        await connection.rollback();
        return NextResponse.json({
          status: 500,
          success: false,
          message: "No office account found.",
        });
      }

      if (bank.length > 0) {
        const remaining_balance = parseFloat(bank[0].remaining_balance) || 0;
        const withdrawal_amount = parseFloat(amount) || 0;
        bank_id = bank[0].id;

        if (remaining_balance < withdrawal_amount) {
          await connection.rollback();
          return NextResponse.json({
            status: 500,
            success: false,
            message: "Insufficient bank balance.",
          });
        }

        const new_remaining_balance = remaining_balance - withdrawal_amount;

        await connection.execute(
          "UPDATE bank_account SET remaining_balance = ? WHERE id = ?",
          [new_remaining_balance, bank_id]
        );
      }
    }

    // Update withdrawal record
    const query = `
      UPDATE withdrawal SET name=?, payment_type=?, bank_id=?, withdrawal_date=?, amount=?, reason=?, comment=?, updated_by=?, updated_at=CURRENT_TIMESTAMP 
      WHERE id=?`;

    await connection.execute(query, [
      name,
      payment_type,
      bank_id,
      withdrawal_date,
      amount,
      reason,
      comment,
      updated_by,
      withdrawalId,
    ]);

    // Commit transaction
    await connection.commit();

    return NextResponse.json({
      status: 200,
      success: true,
      message: "Withdrawal updated successfully",
      withdrawalId,
    });
  } catch (error) {
    console.error("Error updating withdrawal:", error);
    await connection.rollback(); // Ensure rollback on error
    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while updating the withdrawal.",
      error: error.message,
    });
  } finally {
    connection.release(); // Release the connection back to the pool
  }
} 

// DELETE - Remove a customer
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
    const customerId = parseInt(searchParams.get("id"));
    const updated_by = searchParams.get("updated_by");

    if (updated_by) {
      const [user] = await connection.execute(
        `SELECT u.id, a.name AS access_role, u.name, u.picture
         FROM users AS u
         LEFT JOIN user_access_role AS uar ON uar.user_id = u.id
         LEFT JOIN access AS a ON a.id = uar.access_type_id
         WHERE uar.user_id = ?`,
        [updated_by]
      );

      if (
        user.length === 0 ||
        (user[0].access_role !== "Admin" && user[0].access_role !== "Super Admin")
      ) {
        await connection.execute(`UPDATE withdrawal SET flag = 1 WHERE id = ?`, [customerId]);
        try {
          await insertIntoApprovalDel(customerId, updated_by);
          return NextResponse.json({
            status: 200,
            success: true,
            message: "Withdrawal record flagged for approval.",
          });
        } catch (approvalError) {
          await connection.execute(`UPDATE withdrawal SET flag = 0 WHERE id = ?`, [customerId]);
          throw approvalError;
        }
      }
    }

    await connection.beginTransaction();

    const [existingWithdrawal] = await connection.execute(
      "SELECT id, amount, bank_id, is_deleted FROM withdrawal WHERE id = ?",
      [customerId]
    );

    if (existingWithdrawal.length === 0) {
      await connection.rollback();
      return NextResponse.json({
        status: 404,
        success: false,
        message: "withdrawal not found",
      });
    }

    const withdrawal = existingWithdrawal[0];

    if (Number(withdrawal.is_deleted) === 1) {
      await connection.rollback();
      return NextResponse.json({
        status: 404,
        success: false,
        message: "withdrawal already deleted",
      });
    }

    if (withdrawal.bank_id) {
      await connection.execute(
        "UPDATE bank_account SET remaining_balance = remaining_balance + ? WHERE id = ?",
        [parseFloat(withdrawal.amount || 0), withdrawal.bank_id]
      );
    }

    const query = `UPDATE withdrawal SET is_deleted = 1, flag = 0 WHERE id = ?`;

    const [result] = await connection.execute(query, [customerId]);

    if (result.affectedRows === 0) {
      await connection.rollback();
      return NextResponse.json({
        status: 404,
        success: false,
        message: "withdrawal not found",
      });
    }

    await connection.commit();

    return NextResponse.json({
      status: 200,
      success: true,
      message: "Withdrawal deleted successfully",
    });
  } catch (error) {
    await connection.rollback();
    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while deleting the customer.",
      error: error.message,
    });
  } finally {
    connection.release();
  }
}
