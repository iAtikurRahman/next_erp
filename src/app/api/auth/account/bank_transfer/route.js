export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import db from "../../../../lib/db_connec";
import validateServerToken from "../../server_validation";
import isValidRequestFromClient from "../../client_validation";
import { insertIntoApproval, insertIntoApprovalDel } from "./helper";


export async function POST(req) {
  let connection;

  try {
    connection = await db.getConnection();
    await connection.beginTransaction();

    const clientValidation = isValidRequestFromClient(req);
    if (!clientValidation.valid) {
      throw new Error(clientValidation.message);
    }

    await validateServerToken();
    const formData = await req.json();
    let { from_bank_id, to_bank_id, amount, remarks, created_by } = formData;

    if (!from_bank_id || !to_bank_id || !amount || !created_by) {
      throw new Error("from_bank_id, to_bank_id, amount, and created_by are required fields");
    }

    // Convert amount to number
    amount = parseFloat(amount);

    if (isNaN(amount) || amount <= 0) {
      throw new Error("Invalid transfer amount");
    }

    const [sourceBank] = await connection.query(
      "SELECT IFNULL(remaining_balance, 0) AS remaining_balance FROM bank_account WHERE id = ? FOR UPDATE",
      [from_bank_id]
    );

    if (sourceBank.length === 0) {
      throw new Error("Invalid from_bank_id");
    }

    const sourceBalance = parseFloat(sourceBank[0].remaining_balance || 0);
    const runningBalance = sourceBalance - amount;

    await connection.query(
      "UPDATE bank_account SET remaining_balance = ? WHERE id = ?",
      [runningBalance, from_bank_id]
    );

    const [destinationBank] = await connection.query(
      "SELECT IFNULL(remaining_balance, 0) AS remaining_balance FROM bank_account WHERE id = ? FOR UPDATE",
      [to_bank_id]
    );

    if (destinationBank.length === 0) {
      throw new Error("Invalid to_bank_id");
    }

    const destinationBalance = parseFloat(destinationBank[0].remaining_balance || 0);
    const newDestinationBalance = destinationBalance + amount;

    await connection.query(
      "UPDATE bank_account SET remaining_balance = ? WHERE id = ?",
      [newDestinationBalance, to_bank_id]
    );

    const [result] = await connection.execute(
      "INSERT INTO bank_transfer (from_bank_id, to_bank_id, amount, remarks, created_by, updated_by, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, CONVERT_TZ(NOW(), '+00:00', '+06:00'), CONVERT_TZ(NOW(), '+00:00', '+06:00'))",
      [from_bank_id, to_bank_id, amount, remarks, created_by, created_by]
    );

    await connection.commit();

    return NextResponse.json({
      status: 200,
      success: true,
      message: "Bank transfer completed successfully",
      transactionId: result.insertId,
    });

  } catch (error) {
    if (connection) await connection.rollback();
    console.error("Bank transfer error:", error);

    return NextResponse.json({
      status: 500,
      success: false,
      message: error.message || "An error occurred while processing the bank transfer.",
    });

  } finally {
    if (connection) connection.release();
  }
}



// GET - Retrieve customers
export async function GET(req) {
  let connection;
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
    const from_bank = searchParams.get("from_bank") || "";
    const to_bank = searchParams.get("to_bank") || "";
    const amount = searchParams.get("amount") || "";
    const date = searchParams.get("date") || "";
    const limit = 10;
    const offset = (page - 1) * limit;

    let values = [];
    let query = `
  SELECT 
    bt.id, 
    bt.from_bank_id,
    ba1.account_name AS source_bank, 
    bt.to_bank_id, 
    ba2.account_name AS destination_bank, 
    bt.amount, 
    bt.remarks, 
    bt.flag,
    bt.updated_by, 
    bt.updated_at, 
    bt.created_by, 
    bt.created_at,
    u.name AS created_by_name,
    (SELECT COUNT(id) FROM bank_transfer) AS total
  FROM bank_transfer AS bt
  LEFT JOIN bank_account AS ba1 ON ba1.id = bt.from_bank_id
  LEFT JOIN bank_account AS ba2 ON ba2.id = bt.to_bank_id
  LEFT JOIN users u ON u.id = bt.created_by`;

const conditions = [];

if (from_bank) {
  conditions.push(`ba1.account_name LIKE ?`);
  values.push(`%${from_bank}%`);
}
if (to_bank) {
  conditions.push(`ba2.account_name LIKE ?`);
  values.push(`%${to_bank}%`);
}
if (amount) {
  conditions.push(`bt.amount = ?`); // Changed from LIKE to =
  values.push(amount);
}
if (date) {
  conditions.push(`DATE(bt.created_at) = ?`);
  values.push(date);
}

if (conditions.length > 0) {
  query += ` WHERE ${conditions.join(" AND ")}`;
}

// Here, directly insert the limit and offset values
query += ` ORDER BY bt.id DESC LIMIT ${limit} OFFSET ${offset}`; // Remove the placeholders for LIMIT and OFFSET

// Open DB connection
connection = await db.getConnection();
const [rows] = await connection.execute(query, values);


    return NextResponse.json({
      status: 200,
      success: true,
      data: rows,
    });
  } catch (error) {
    console.error("Error fetching bank transfers:", error);
    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while fetching bank transfers.",
      error: error.message,
    });
  } finally {
    if (connection) connection.release(); // Ensure DB connection is released
  }
}


// PUT - Update a customer
export async function PUT(req) {
  let connection;

  try {
    connection = await db.getConnection();
    await connection.beginTransaction();

    // ✅ Validate client
    const clientValidation = isValidRequestFromClient(req);
    if (!clientValidation.valid) {
      throw new Error(clientValidation.message);
    }

    await validateServerToken();

    // ✅ Extract ID
    const { searchParams } = new URL(req.url);
    const id = Number(searchParams.get("id"));
    if (isNaN(id)) {
      return NextResponse.json({
        status: 400,
        success: false,
        message: "Invalid ID parameter",
      });
    }

    // ✅ Get form data
    const formData = await req.json();
    const {
      from_bank_id,
      to_bank_id,
      amount,
      remarks,
      updated_by,
    } = formData;

    const numericAmount = Number(amount); // ensure number

    if (!id || !from_bank_id || !to_bank_id || !numericAmount || !updated_by) {
      throw new Error("id, from_bank_id, to_bank_id, amount, and updated_by are required fields");
    }

    if (updated_by) {
      const [user] = await connection.execute(
        `SELECT u.id, a.name AS access_role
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
        await connection.rollback();
        await db.execute("UPDATE bank_transfer SET flag = 1 WHERE id = ?", [id]);
        try {
          await insertIntoApproval(formData, id, updated_by);
        } catch (approvalError) {
          await db.execute("UPDATE bank_transfer SET flag = 0 WHERE id = ?", [id]);
          throw approvalError;
        }
        return NextResponse.json({
          status: 200,
          success: true,
          message: "Bank transfer record flagged for approval.",
          approval_pending: true,
        });
      }
    }

    // ✅ Fetch existing transfer
    const [existingTransfer] = await connection.query(
      "SELECT * FROM bank_transfer WHERE id = ?",
      [id]
    );
    if (existingTransfer.length === 0) {
      throw new Error("Invalid transaction ID");
    }

    const prevAmount = Number(existingTransfer[0].amount);
    const prevFromBank = Number(existingTransfer[0].from_bank_id);
    const prevToBank = Number(existingTransfer[0].to_bank_id);

    // ✅ Rollback previous balances
    await connection.query(
      "UPDATE bank_account SET remaining_balance = remaining_balance + ? WHERE id = ?",
      [prevAmount, prevFromBank]
    );

    await connection.query(
      "UPDATE bank_account SET remaining_balance = remaining_balance - ? WHERE id = ?",
      [prevAmount, prevToBank]
    );

    // ✅ Deduct new source bank balance
    const [sourceBank] = await connection.query(
      "SELECT IFNULL(remaining_balance, 0) AS remaining_balance FROM bank_account WHERE id = ? FOR UPDATE",
      [from_bank_id]
    );
    if (sourceBank.length === 0) throw new Error("Invalid from_bank_id");

    const sourceBalance = Number(sourceBank[0].remaining_balance);
    const runningBalance = sourceBalance - numericAmount;

    await connection.query(
      "UPDATE bank_account SET remaining_balance = ? WHERE id = ?",
      [runningBalance, from_bank_id]
    );

    // ✅ Add to new destination bank
    const [destinationBank] = await connection.query(
      "SELECT IFNULL(remaining_balance, 0) AS remaining_balance FROM bank_account WHERE id = ? FOR UPDATE",
      [to_bank_id]
    );
    if (destinationBank.length === 0) throw new Error("Invalid to_bank_id");

    const destinationBalance = Number(destinationBank[0].remaining_balance);
    const newDestinationBalance = destinationBalance + numericAmount;

    await connection.query(
      "UPDATE bank_account SET remaining_balance = ? WHERE id = ?",
      [newDestinationBalance, to_bank_id]
    );

    // ✅ Update transfer record
    await connection.query(
      "UPDATE bank_transfer SET from_bank_id = ?, to_bank_id = ?, amount = ?, remarks = ?, updated_by = ?, updated_at = CONVERT_TZ(NOW(), '+00:00', '+06:00') WHERE id = ?",
      [from_bank_id, to_bank_id, numericAmount, remarks, updated_by, id]
    );

    await connection.commit();

    return NextResponse.json({
      status: 200,
      success: true,
      message: "Bank transfer updated successfully",
      transactionId: id,
    });

  } catch (error) {
    if (connection) await connection.rollback();
    console.error("Bank transfer update error:", error);

    return NextResponse.json({
      status: 500,
      success: false,
      message: error.message || "An error occurred while updating the bank transfer.",
    });
  } finally {
    if (connection) connection.release();
  }
}  

// DELETE - Remove a customer
export async function DELETE(req) {
  let connection;

  try {
    connection = await db.getConnection();
    await connection.beginTransaction();

    // ✅ Validate client
    const clientValidation = isValidRequestFromClient(req);
    if (!clientValidation.valid) {
      throw new Error(clientValidation.message);
    }

    await validateServerToken();

    // ✅ Extract ID
    const { searchParams } = new URL(req.url);
    const id = Number(searchParams.get("id"));
    const updated_by = searchParams.get("updated_by");
    if (isNaN(id)) {
      return NextResponse.json({
        status: 400,
        success: false,
        message: "Invalid ID parameter",
      });
    }

    if (updated_by) {
      const [user] = await connection.execute(
        `SELECT u.id, a.name AS access_role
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
        await connection.rollback();
        await db.execute("UPDATE bank_transfer SET flag = 1 WHERE id = ?", [id]);
        try {
          await insertIntoApprovalDel(id, updated_by);
        } catch (approvalError) {
          await db.execute("UPDATE bank_transfer SET flag = 0 WHERE id = ?", [id]);
          throw approvalError;
        }
        return NextResponse.json({
          status: 200,
          success: true,
          message: "Bank transfer record flagged for approval.",
          approval_pending: true,
        });
      }
    }

    // ✅ Fetch transfer record
    const [existingTransfer] = await connection.query(
      "SELECT * FROM bank_transfer WHERE id = ?",
      [id]
    );
    if (existingTransfer.length === 0) {
      throw new Error("Invalid transaction ID");
    }

    const amount = Number(existingTransfer[0].amount);
    const from_bank_id = Number(existingTransfer[0].from_bank_id);
    const to_bank_id = Number(existingTransfer[0].to_bank_id);

    // ✅ Rollback source bank balance
    await connection.query(
      "UPDATE bank_account SET remaining_balance = remaining_balance + ? WHERE id = ?",
      [amount, from_bank_id]
    );

    // ✅ Rollback destination bank balance
    await connection.query(
      "UPDATE bank_account SET remaining_balance = remaining_balance - ? WHERE id = ?",
      [amount, to_bank_id]
    );

    // ✅ Delete transfer record
    await connection.query("DELETE FROM bank_transfer WHERE id = ?", [id]);

    await connection.commit();

    return NextResponse.json({
      status: 200,
      success: true,
      message: "Bank transfer deleted successfully",
      transactionId: id,
    });

  } catch (error) {
    if (connection) await connection.rollback();
    console.error("Bank transfer delete error:", error);

    return NextResponse.json({
      status: 500,
      success: false,
      message: error.message || "An error occurred while deleting the bank transfer.",
    });
  } finally {
    if (connection) connection.release();
  }
}

