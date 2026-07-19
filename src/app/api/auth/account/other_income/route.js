export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import db from "../../../../lib/db_connec";
import validateServerToken from "../../server_validation";
import isValidRequestFromClient from "../../client_validation";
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

    // Parse JSON data
    const {
      income_source,
      consumer_name,
      income_date,
      amount,
      payment_method,
      bank_id,
      remarks,
      is_deleted,
      updated_by,
      created_by,
    } = await req.json();

    // Resolve bank_id: if cash, use office account id
    let resolvedBankId = bank_id || null;
    if (payment_method !== "Bank") {
      const [officeBank] = await connection.execute(
        `SELECT id FROM bank_account WHERE account_type = 'Office' ORDER BY id DESC LIMIT 1`
      );
      if (officeBank.length > 0) resolvedBankId = officeBank[0].id;
    }

    await connection.beginTransaction();

    // Insert other income record
    const query = `
      INSERT INTO other_income 
      (income_source, consumer_name, income_date, amount, payment_method, bank_id, remarks, is_deleted, updated_by, created_by, created_at, updated_at) 
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())`;

    const [result] = await connection.execute(query, [
      income_source,
      consumer_name,
      income_date,
      amount,
      payment_method,
      resolvedBankId,
      remarks,
      is_deleted,
      updated_by,
      created_by,
    ]);

    // Increase bank balance (income adds to bank)
    if (resolvedBankId) {
      await connection.execute(
        `UPDATE bank_account SET remaining_balance = remaining_balance + ? WHERE id = ?`,
        [parseFloat(amount) || 0, resolvedBankId]
      );
    }

    await connection.commit();

    // Return success response
    return NextResponse.json({
      status: 200,
      success: true,
      message: "Other Income record created successfully",
      otherIncomeId: result.insertId,
    });
  } catch (error) {
    await connection.rollback();
    console.error("Other Income creation error:", error);
    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while creating the Other Income record.",
      error: error.message,
    });
  } finally {
    connection.release();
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

    // Retrieve the `id` from the query parameters
    const id = req.nextUrl.searchParams.get("id");

    // Ensure the ID is valid
    if (!id) {
      return NextResponse.json({
        status: 400,
        success: false,
        message: "ID is required to update the record.",
      });
    }

    // Parse JSON data
    const formData = await req.json();

    const {
      income_source,
      consumer_name,
      income_date,
      amount,
      payment_method,
      bank_id,
      remarks,
      is_deleted,
      updated_by,
    } = formData;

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
        (user[0].access_role !== "Admin" &&
          user[0].access_role !== "Super Admin")
      ) {
        await connection.execute(`UPDATE other_income SET flag = 1 WHERE id = ?`, [id]);

        try {
          await insertIntoApproval({ ...formData, id }, updated_by);

          return NextResponse.json({
            status: 200,
            success: true,
            message: "Other Income record flagged for approval.",
          });
        } catch (approvalError) {
          await connection.execute(`UPDATE other_income SET flag = 0 WHERE id = ?`, [id]);
          throw approvalError;
        }
      }
    }

    // Convert the income_date to MySQL-compatible format
    const formattedIncomeDate = new Date(income_date)
      .toISOString()
      .slice(0, 19)
      .replace("T", " "); // For DATETIME or TIMESTAMP

    // Resolve bank_id: if cash, use office account id
    let resolvedBankId = bank_id || null;
    if (payment_method !== "Bank") {
      const [officeBank] = await connection.execute(
        `SELECT id FROM bank_account WHERE account_type = 'Office' ORDER BY id DESC LIMIT 1`
      );
      if (officeBank.length > 0) resolvedBankId = officeBank[0].id;
    }

    await connection.beginTransaction();

    // Fetch existing record to revert old bank balance
    const [existing] = await connection.execute(
      `SELECT amount, bank_id FROM other_income WHERE id = ?`,
      [id]
    );
    if (existing.length > 0) {
      const oldBankId = existing[0].bank_id;
      const oldAmount = parseFloat(existing[0].amount) || 0;
      // Revert old income from old bank
      if (oldBankId) {
        await connection.execute(
          `UPDATE bank_account SET remaining_balance = remaining_balance - ? WHERE id = ?`,
          [oldAmount, oldBankId]
        );
      }
    }

    // Prepare SQL query for updating the record
    const query = `
      UPDATE other_income 
      SET 
        income_source = ?, 
        consumer_name = ?, 
        income_date = ?, 
        amount = ?, 
        payment_method = ?, 
        bank_id = ?, 
        remarks = ?, 
        is_deleted = ?, 
        updated_by = ?, 
        updated_at = NOW() 
      WHERE id = ?`;

    const [result] = await connection.execute(query, [
      income_source,
      consumer_name,
      formattedIncomeDate,
      amount,
      payment_method,
      resolvedBankId,
      remarks,
      is_deleted,
      updated_by,
      id,
    ]);

    // Add new income to new bank
    if (resolvedBankId) {
      await connection.execute(
        `UPDATE bank_account SET remaining_balance = remaining_balance + ? WHERE id = ?`,
        [parseFloat(amount) || 0, resolvedBankId]
      );
    }

    await connection.commit();

    // Check if any row was updated
    if (result.affectedRows === 0) {
      return NextResponse.json({
        status: 404,
        success: false,
        message: "Record not found or no changes made.",
      });
    }

    // Return success response
    return NextResponse.json({
      status: 200,
      success: true,
      message: "Other Income record updated successfully",
    });
  } catch (error) {
    await connection.rollback();
    console.error("Other Income update error:", error);
    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while updating the Other Income record.",
      error: error.message,
    });
  } finally {
    connection.release();
  }
}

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

    // Extract query parameters to determine what data to fetch
    const { searchParams } = new URL(req.url);
    const type = searchParams.get("type");

    if (!type) {
      return NextResponse.json({
        status: 400,
        success: false,
        message: "Missing required query parameter: type",
      });
    }

    if (type === "payment_method" || type === "income_source") {
      let column;
      if (type === "payment_method") {
        column = "payment_method";
      } else if (type === "income_source") {
        column = "income_source";
      }

      // Query to fetch ENUM values dynamically
      const query = `
        SELECT COLUMN_TYPE 
        FROM INFORMATION_SCHEMA.COLUMNS 
        WHERE TABLE_NAME = 'other_income' 
        AND COLUMN_NAME = ? 
        AND TABLE_SCHEMA = DATABASE()
      `;

      const [rows] = await db.execute(query, [column]);

      if (rows.length === 0) {
        return NextResponse.json({
          status: 404,
          success: false,
          message: "Column not found",
        });
      }

      // Extract ENUM values from COLUMN_TYPE (which is like "enum('Cash','Bank')")
      const enumValues = rows[0].COLUMN_TYPE.match(/'([^']+)'/g).map((value) =>
        value.replace(/'/g, "")
      );

      return NextResponse.json({
        status: 200,
        success: true,
        data: enumValues,
      });
    } else if (type === "bank_account") {
      // Query to fetch bank account names and ids
      const query = `
        SELECT id, account_name 
        FROM bank_account
      `;

      const [rows] = await db.execute(query);

      return NextResponse.json({
        status: 200,
        success: true,
        data: rows,
      });
    } else {
      return NextResponse.json({
        status: 400,
        success: false,
        message:
          "Invalid type. Allowed values: payment_method, income_source, bank_account",
      });
    }
  } catch (error) {
    console.error("Error fetching data:", error);
    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while fetching data.",
      error: error instanceof Error ? error.message : "Unknown error",
    });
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

    // Retrieve the `id` from the query parameters
    const id = req.nextUrl.searchParams.get("id");
    const updated_by = req.nextUrl.searchParams.get("updated_by");

    // Ensure the ID is valid
    if (!id) {
      return NextResponse.json({
        status: 400,
        success: false,
        message: "ID is required to delete the record.",
      });
    }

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
        (user[0].access_role !== "Admin" &&
          user[0].access_role !== "Super Admin")
      ) {
        await connection.execute(`UPDATE other_income SET flag = 1 WHERE id = ?`, [id]);

        try {
          await insertIntoApprovalDel(id, updated_by);
          return NextResponse.json({
            status: 200,
            success: true,
            message: "Other Income record flagged for approval.",
          });
        } catch (approvalError) {
          await connection.execute(`UPDATE other_income SET flag = 0 WHERE id = ?`, [id]);
          throw approvalError;
        }
      }
    }

    // Soft delete query (set is_deleted = 1)
    const [existing] = await connection.execute(
      `SELECT amount, bank_id FROM other_income WHERE id = ? AND is_deleted = 0`,
      [id]
    );

    if (existing.length === 0) {
      return NextResponse.json({
        status: 404,
        success: false,
        message: "Record not found or already deleted.",
      });
    }

    await connection.beginTransaction();

    // Revert the income from bank (undo the addition)
    const oldBankId = existing[0].bank_id;
    const oldAmount = parseFloat(existing[0].amount) || 0;
    if (oldBankId) {
      await connection.execute(
        `UPDATE bank_account SET remaining_balance = remaining_balance - ? WHERE id = ?`,
        [oldAmount, oldBankId]
      );
    }

    const query = `
      UPDATE other_income 
      SET 
        is_deleted = 1,
        flag = 0,
        updated_at = NOW() 
      WHERE id = ? AND is_deleted = 0`;

    const [result] = await connection.execute(query, [id]);

    await connection.commit();

    // Check if any row was updated (record exists and is not already deleted)
    if (result.affectedRows === 0) {
      return NextResponse.json({
        status: 404,
        success: false,
        message: "Record not found or already deleted.",
      });
    }

    // Return success response
    return NextResponse.json({
      status: 200,
      success: true,
      message: "Other Income record soft-deleted successfully",
    });
  } catch (error) {
    await connection.rollback();
    console.error("Other Income soft delete error:", error);
    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while soft-deleting the Other Income record.",
      error: error.message,
    });
  } finally {
    connection.release();
  }
}
