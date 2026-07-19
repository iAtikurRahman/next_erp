export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import db from "../../../../lib/db_connec";
import validateServerToken from "../../server_validation";
import isValidRequestFromClient from "../../client_validation";

export async function POST(req) {
  let connection;
  try {
    const clientValidation = isValidRequestFromClient(req);
    if (!clientValidation.valid) {
      return NextResponse.json({ status: 401, success: false, message: clientValidation.message });
    }

    await validateServerToken();

    const body = await req.json();
    const {
      investment_date, amount, investment_type, investment_bank_id,
      interest_rate, duration_months, maturity_date, reference_number,
      payment_type, bank_id, status, matured_amount, closing_date, remarks, updated_by, created_by
    } = body;

    connection = await db.getConnection();
    await connection.beginTransaction();

    const query = `
      INSERT INTO investment 
      (investment_date, amount, investment_type, investment_bank_id, interest_rate, 
       duration_months, maturity_date, reference_number, payment_type, bank_id, status, matured_amount,
       closing_date, remarks, is_deleted, updated_by, created_by, created_at, updated_at) 
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, NOW(), NOW())`;

    const [result] = await connection.execute(query, [
      investment_date, amount, investment_type || "Fixed Deposit (FD)", investment_bank_id || null,
      interest_rate || null, duration_months || null, maturity_date || null,
      reference_number || null, payment_type || "Cash", bank_id || null, status || "Active", matured_amount || null,
      closing_date || null, remarks || null, updated_by, created_by
    ]);

    if (payment_type === "Bank" && bank_id) {
      const numericAmount = parseFloat(amount) || 0;
      const [bankRows] = await connection.execute(
        "SELECT remaining_balance FROM bank_account WHERE id = ? FOR UPDATE",
        [bank_id]
      );
      if (bankRows.length > 0) {
        const currentBalance = parseFloat(bankRows[0].remaining_balance) || 0;
        const newBalance = currentBalance - numericAmount;
        await connection.execute(
          "UPDATE bank_account SET remaining_balance = ? WHERE id = ?",
          [newBalance, bank_id]
        );
      }
    }

    if (status === "Closed" && matured_amount && bank_id) {
      const numericMatured = parseFloat(matured_amount) || 0;
      if (numericMatured > 0) {
        const [bankRows] = await connection.execute(
          "SELECT remaining_balance FROM bank_account WHERE id = ? FOR UPDATE",
          [bank_id]
        );
        if (bankRows.length > 0) {
          const currentBalance = parseFloat(bankRows[0].remaining_balance) || 0;
          await connection.execute(
            "UPDATE bank_account SET remaining_balance = ? WHERE id = ?",
            [currentBalance + numericMatured, bank_id]
          );
        }
      }
    }

    await connection.commit();

    return NextResponse.json({ status: 200, success: true, message: "Investment created successfully", investmentId: result.insertId });
  } catch (error) {
    if (connection) await connection.rollback();
    console.error("Investment creation error:", error);
    return NextResponse.json({ status: 500, success: false, message: "An error occurred while creating the investment.", error: error.message });
  } finally {
    if (connection) connection.release();
  }
}

export async function PUT(req) {
  let connection;
  try {
    const clientValidation = isValidRequestFromClient(req);
    if (!clientValidation.valid) {
      return NextResponse.json({ status: 401, success: false, message: clientValidation.message });
    }

    await validateServerToken();

    const id = req.nextUrl.searchParams.get("id");
    if (!id) {
      return NextResponse.json({ status: 400, success: false, message: "ID is required to update." });
    }

    const body = await req.json();
    const {
      investment_date, amount, investment_type, investment_bank_id,
      interest_rate, duration_months, maturity_date, reference_number,
      payment_type, bank_id, status, matured_amount, closing_date, remarks, updated_by
    } = body;

    connection = await db.getConnection();
    await connection.beginTransaction();

    const [oldRows] = await connection.execute(
      "SELECT id, amount, payment_type, bank_id, status, matured_amount FROM investment WHERE id = ? AND is_deleted = 0",
      [id]
    );
    if (oldRows.length === 0) {
      await connection.rollback();
      return NextResponse.json({ status: 404, success: false, message: "Record not found." });
    }
    const oldRecord = oldRows[0];
    const oldAmount = parseFloat(oldRecord.amount) || 0;
    const oldPaymentType = oldRecord.payment_type;
    const oldBankId = oldRecord.bank_id;
    const oldStatus = oldRecord.status;
    const oldMaturedAmount = parseFloat(oldRecord.matured_amount) || 0;

    if (oldStatus === "Closed" && status !== "Closed") {
      await connection.rollback();
      return NextResponse.json({
        status: 400,
        success: false,
        message: "Cannot change status from Closed. Closed investments are final."
      });
    }

    if (oldPaymentType === "Bank" && oldBankId) {
      await connection.execute(
        "UPDATE bank_account SET remaining_balance = remaining_balance + ? WHERE id = ?",
        [oldAmount, oldBankId]
      );
    }

    if (oldStatus === "Closed" && oldMaturedAmount > 0 && oldBankId) {
      await connection.execute(
        "UPDATE bank_account SET remaining_balance = remaining_balance - ? WHERE id = ?",
        [oldMaturedAmount, oldBankId]
      );
    }

    const query = `
      UPDATE investment 
      SET investment_date = ?, amount = ?, investment_type = ?, investment_bank_id = ?,
          interest_rate = ?, duration_months = ?, maturity_date = ?, reference_number = ?,
          payment_type = ?, bank_id = ?, status = ?, matured_amount = ?, closing_date = ?, remarks = ?, updated_by = ?, updated_at = NOW() 
      WHERE id = ? AND is_deleted = 0`;

    const [result] = await connection.execute(query, [
      investment_date, amount, investment_type || "Fixed Deposit (FD)", investment_bank_id || null,
      interest_rate || null, duration_months || null, maturity_date || null,
      reference_number || null, payment_type || "Cash", bank_id || null, status || "Active", matured_amount || null,
      closing_date || null, remarks || null, updated_by, id
    ]);

    if (result.affectedRows === 0) {
      await connection.rollback();
      return NextResponse.json({ status: 404, success: false, message: "Record not found or no changes made." });
    }

    if (payment_type === "Bank" && bank_id) {
      const numericAmount = parseFloat(amount) || 0;
      const [bankRows] = await connection.execute(
        "SELECT remaining_balance FROM bank_account WHERE id = ? FOR UPDATE",
        [bank_id]
      );
      if (bankRows.length > 0) {
        const currentBalance = parseFloat(bankRows[0].remaining_balance) || 0;
        const newBalance = currentBalance - numericAmount;
        await connection.execute(
          "UPDATE bank_account SET remaining_balance = ? WHERE id = ?",
          [newBalance, bank_id]
        );
      }
    }

    if (status === "Closed" && matured_amount && bank_id) {
      const numericMatured = parseFloat(matured_amount) || 0;
      if (numericMatured > 0) {
        const [bankRows] = await connection.execute(
          "SELECT remaining_balance FROM bank_account WHERE id = ? FOR UPDATE",
          [bank_id]
        );
        if (bankRows.length > 0) {
          const currentBalance = parseFloat(bankRows[0].remaining_balance) || 0;
          await connection.execute(
            "UPDATE bank_account SET remaining_balance = ? WHERE id = ?",
            [currentBalance + numericMatured, bank_id]
          );
        }
      }
    }

    await connection.commit();

    return NextResponse.json({ status: 200, success: true, message: "Investment updated successfully" });
  } catch (error) {
    if (connection) await connection.rollback();
    console.error("Investment update error:", error);
    return NextResponse.json({ status: 500, success: false, message: "An error occurred while updating.", error: error.message });
  } finally {
    if (connection) connection.release();
  }
}

export async function DELETE(req) {
  let connection;
  try {
    const clientValidation = isValidRequestFromClient(req);
    if (!clientValidation.valid) {
      return NextResponse.json({ status: 401, success: false, message: clientValidation.message });
    }

    await validateServerToken();

    const id = req.nextUrl.searchParams.get("id");
    if (!id) {
      return NextResponse.json({ status: 400, success: false, message: "ID is required to delete." });
    }

    connection = await db.getConnection();
    await connection.beginTransaction();

    const [oldRows] = await connection.execute(
      "SELECT amount, payment_type, bank_id, status, matured_amount FROM investment WHERE id = ? AND is_deleted = 0",
      [id]
    );
    if (oldRows.length === 0) {
      await connection.rollback();
      return NextResponse.json({ status: 404, success: false, message: "Record not found or already deleted." });
    }
    const oldRecord = oldRows[0];

    if (oldRecord.payment_type === "Bank" && oldRecord.bank_id) {
      const oldAmount = parseFloat(oldRecord.amount) || 0;
      await connection.execute(
        "UPDATE bank_account SET remaining_balance = remaining_balance + ? WHERE id = ?",
        [oldAmount, oldRecord.bank_id]
      );
    }

    if (oldRecord.status === "Closed" && oldRecord.matured_amount && oldRecord.bank_id) {
      const oldMatured = parseFloat(oldRecord.matured_amount) || 0;
      if (oldMatured > 0) {
        await connection.execute(
          "UPDATE bank_account SET remaining_balance = remaining_balance - ? WHERE id = ?",
          [oldMatured, oldRecord.bank_id]
        );
      }
    }

    const query = `UPDATE investment SET is_deleted = 1, updated_at = NOW() WHERE id = ? AND is_deleted = 0`;
    const [result] = await connection.execute(query, [id]);

    if (result.affectedRows === 0) {
      await connection.rollback();
      return NextResponse.json({ status: 404, success: false, message: "Record not found or already deleted." });
    }

    await connection.commit();

    return NextResponse.json({ status: 200, success: true, message: "Investment deleted successfully" });
  } catch (error) {
    if (connection) await connection.rollback();
    console.error("Investment delete error:", error);
    return NextResponse.json({ status: 500, success: false, message: "An error occurred while deleting.", error: error.message });
  } finally {
    if (connection) connection.release();
  }
}
