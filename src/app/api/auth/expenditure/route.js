export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import db from "../../../lib/db_connec";
import validateServerToken from "../server_validation";
import isValidRequestFromClient from "../client_validation";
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

    // Extract main expenditure fields
    const {
      type,
      other_type,
      expenditure_date,
      total_item_cost,
      other_cost,
      discount,
      total_amount,
      payment_type,
      bank_id,
      description,
      seller_name,
      transportion_cost,
      updated_by,
      created_by,
      expenditure_items, // Array of expenditure items
    } = formData;

    if (
      !expenditure_items ||
      !Array.isArray(expenditure_items) ||
      expenditure_items.length === 0
    ) {
      return NextResponse.json({
        status: 400,
        success: false,
        message: "No items found in the expenditure request.",
      });
    }

    // Start MySQL transaction
    await connection.beginTransaction();

    // If cash payment, resolve office bank id
    let resolvedBankId = bank_id || null;
    if (payment_type === 'cash') {
      const [officeBank] = await connection.query(
        `SELECT id FROM bank_account WHERE account_type = 'Office' ORDER BY id DESC LIMIT 1`
      );
      if (officeBank.length > 0) {
        resolvedBankId = officeBank[0].id;
      }
    }

    // Insert into expenditure table
    const expenditureQuery = `
      INSERT INTO expenditure (
        type, other_type, expenditure_date, total_item_cost, other_cost,
        discount, total_amount, payment_type, bank_id, description, seller_name, transportion_cost,
        updated_by, updated_at, created_by, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), ?, NOW())
    `;

    const [expenditureResult] = await connection.execute(expenditureQuery, [
      type,
      other_type || null,
      expenditure_date,
      total_item_cost,
      other_cost,
      discount,
      total_amount,
      payment_type,
      resolvedBankId,
      description || null,
      seller_name || null,
      transportion_cost || 0,
      updated_by,
      created_by,
    ]);

    const expenditureId = expenditureResult.insertId;

    // Update bank balance if applicable
    if (bank_id) {
      const [bankData] = await connection.query(
        `SELECT initial_balance, 
                COALESCE(remaining_balance, 0) AS adjusted_balance 
         FROM bank_account WHERE id = ?`,
        [bank_id]
      );

      if (bankData.length > 0) {
        const remaining_balance = parseFloat(bankData[0].adjusted_balance);
        const new_balance =  remaining_balance - Number(total_amount);

        await connection.execute(
          `UPDATE bank_account SET remaining_balance = ? WHERE id = ?`,
          [new_balance, bank_id]
        );
      }
    }

    if(payment_type=='cash'){
      const [officeBank] = await connection.query(
        `SELECT id, initial_balance,
                COALESCE(remaining_balance, 0) AS adjusted_balance
         FROM bank_account WHERE account_type = 'Office' ORDER BY id DESC LIMIT 1`
      );

      if (officeBank.length > 0) {
        const remaining_balance = parseFloat(officeBank[0].adjusted_balance);
        const new_balance = remaining_balance - Number(total_amount);

        await connection.execute(
          `UPDATE bank_account SET remaining_balance = ? WHERE id = ?`,
          [new_balance, officeBank[0].id]
        );
      } else {
        return NextResponse.json({
          status: 500,
          success: false,
          message: "No office bank account found.",
        });
      }
    }

    // Insert expenditure_items in bulk
    const itemQuery = `
      INSERT INTO expenditure_items (
        expenditure_id, item_name, quantity, unit_price, 
        total_price, updated_by, created_by
      ) VALUES ?
    `;

    const itemValues = expenditure_items.map((item) => [
      expenditureId,
      item.item_name,
      item.quantity,
      item.unit_price,
      item.total_price,
      updated_by,
      created_by,
    ]);

    console.log("Item Values:", JSON.stringify(itemValues, null, 2)); // Debugging log

    if (itemValues.length > 0) {
      await connection.query(itemQuery, [itemValues]);
    }

    // Commit transaction
    await connection.commit();

    return NextResponse.json({
      status: 200,
      success: true,
      message: "Expenditure record created successfully",
      expenditureId,
    });
  } catch (error) {
    await connection.rollback(); // Rollback transaction if error occurs
    console.error("Expenditure record creation error:", error);

    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while creating the expenditure record.",
      error: error.message,
    });
  } finally {
    connection.release(); // Release DB connection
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
        expe.id, 
        expe.type, 
        expe.other_type, 
        expe.expenditure_date, 
        expe.total_item_cost, 
        expe.other_cost, 
        expe.discount, 
        expe.flag, 
        expe.total_amount, 
        expe.payment_type, 
        expe.bank_id, 
        ba.account_name,
        expe.description,
        expe.seller_name,
        expe.transportion_cost, 
        expe.updated_by, 
        expe.updated_at, 
        expe.created_by, 
        expe.created_at,
        u.name AS created_by_name,
   
        (SELECT COUNT(id) FROM expenditure) AS total,
        COALESCE(CONCAT('[', GROUP_CONCAT(DISTINCT
          JSON_OBJECT(
            'id', expei.id,
            'item_name', expei.item_name,
            'quantity', expei.quantity,
            'unit_price', expei.unit_price,
            'total_price', expei.total_price
          )
        ), ']'), '[]') AS expenditure_items
      FROM 
        expenditure expe
      LEFT JOIN 
        expenditure_items expei ON expei.expenditure_id = expe.id
      LEFT JOIN 
        bank_account ba ON ba.id = expe.bank_id
      LEFT JOIN
        users u ON u.id = expe.created_by
    `;

    // Apply `id` filter if provided
    if (id) {
      query += ` WHERE expe.id = ?`;
      params.push(id);
    }

    const conditions = [];
    const type = searchParams.get("type");
    const start_date = searchParams.get("start_date");
    const end_date = searchParams.get("end_date");
    const description = searchParams.get("description");

    if (!id) {
      if (type) {
        conditions.push(`expe.type LIKE ?`);
        params.push(`%${type}%`);
      }
      if (start_date) {
        conditions.push(`DATE(expe.expenditure_date) >= ?`);
        params.push(start_date);
      }
      if (end_date) {
        conditions.push(`DATE(expe.expenditure_date) <= ?`);
        params.push(end_date);
      }
      if (description) {
        conditions.push(`expe.description LIKE ?`);
        params.push(`%${description}%`);
      }
      if (conditions.length > 0) {
        query += ` WHERE ${conditions.join(" AND ")}`;
      }
    }

    const total_only = searchParams.get("total_only") === "true";
    if (total_only) {
      const condStr = conditions.length > 0 ? ` WHERE ${conditions.join(" AND ")}` : "";
      const sumQuery = `SELECT COALESCE(SUM(expe.total_amount), 0) AS grand_total FROM expenditure expe${condStr}`;
      const sumParams = params.filter((_, i) => i < conditions.length ? true : false);
      // rebuild params for conditions only
      const condParams = [];
      if (!id) {
        if (type) condParams.push(`%${type}%`);
        if (start_date) condParams.push(start_date);
        if (end_date) condParams.push(end_date);
        if (description) condParams.push(`%${description}%`);
      }
      const [sumRows] = await db.query(sumQuery, condParams);
      return NextResponse.json({ status: 200, success: true, grand_total: Number(sumRows[0].grand_total) });
    }

    query += `
      GROUP BY expe.id
      ORDER BY expe.id DESC
      LIMIT ? OFFSET ?
    `;

    params.push(limit, offset);

    // ✅ Corrected the parameters passed to `db.query()`
    const [rows] = await db.query(query, params);

    return NextResponse.json({
      status: 200,
      success: true,
      data: rows,
    });
  } catch (error) {
    console.error("Error fetching expenditures:", error);
    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while fetching expenditures.",
      error: error.message,
    });
  }
}

// PUT - Update a customer
export async function PUT(req) {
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

    const formData = await req.json();

    const {
      id, // expenditure ID to update
      type,
      other_type,
      expenditure_date,
      total_item_cost,
      other_cost,
      discount,
      total_amount,
      payment_type,
      bank_id,
      description,
      seller_name,
      transportion_cost,
      updated_by,
      expenditure_items,
    } = formData;

    if (!id) {
      return NextResponse.json({
        status: 400,
        success: false,
        message: "Expenditure ID is required for update.",
      });
    }

    if (!Array.isArray(expenditure_items) || expenditure_items.length === 0) {
      return NextResponse.json({
        status: 400,
        success: false,
        message: "No expenditure items provided.",
      });
    }

    await connection.beginTransaction();

    //check if updated by in not admin or super admin
    if (updated_by) {
      const [user] = await connection.execute(
        `SELECT u.id, a.name AS access_role, u.name, u.picture 
        FROM users AS u
        LEFT JOIN user_access_role AS uar ON uar.user_id = u.id
        LEFT JOIN access AS a ON a.id = uar.access_type_id
        WHERE uar.user_id = ?`,
        [updated_by]
      );

      // Fixed condition: use access_role instead of role
      if (
        user.length === 0 ||
        (user[0].access_role !== "Admin" &&
          user[0].access_role !== "Super Admin")
      ) {
        await connection.execute(
          "SET SESSION TRANSACTION ISOLATION LEVEL READ COMMITTED;"
        );
        await connection.execute(
          `UPDATE expenditure SET flag = 1 WHERE id = ?`,
          [id]
        );

        try {
          await insertIntoApproval(formData, updated_by);
          await connection.commit();

          return NextResponse.json({
            status: 200,
            success: true,
            message: "Sale record flagged for approval.",
          });
        } catch (approvalError) {
          await connection.rollback();
          throw approvalError;
        }
      }
    }

    // Revert previous bank adjustments
    const [prevExpenditure] = await connection.query(
      `SELECT total_amount, payment_type, bank_id 
       FROM expenditure WHERE id = ?`,
      [id]
    );

    if (prevExpenditure.length === 0) {
      return NextResponse.json({
        status: 404,
        success: false,
        message: "Expenditure not found.",
      });
    }

    const prev = prevExpenditure[0];

    if (prev.payment_type === 'cash') {
      const [officeBank] = await connection.query(
        `SELECT id, remaining_balance 
         FROM bank_account WHERE account_type = 'Office' ORDER BY id DESC LIMIT 1`
      );
      if (officeBank.length > 0) {
        const refundBalance = parseFloat(officeBank[0].remaining_balance) + parseFloat(prev.total_amount);
        await connection.execute(
          `UPDATE bank_account SET remaining_balance = ? WHERE id = ?`,
          [refundBalance, officeBank[0].id]
        );
      }
    } else if (prev.bank_id) {
      const [bank] = await connection.query(
        `SELECT remaining_balance FROM bank_account WHERE id = ?`,
        [prev.bank_id]
      );
      if (bank.length > 0) {
        const refundBalance = parseFloat(bank[0].remaining_balance) + parseFloat(prev.total_amount);
        await connection.execute(
          `UPDATE bank_account SET remaining_balance = ? WHERE id = ?`,
          [refundBalance, prev.bank_id]
        );
      }
    }

    // If cash payment, resolve office bank id for update
    let resolvedBankIdUpdate = bank_id || null;
    if (payment_type === 'cash') {
      const [officeBank] = await connection.query(
        `SELECT id FROM bank_account WHERE account_type = 'Office' ORDER BY id DESC LIMIT 1`
      );
      if (officeBank.length > 0) {
        resolvedBankIdUpdate = officeBank[0].id;
      }
    }

    // Update expenditure table
    const updateQuery = `
      UPDATE expenditure SET
        type = ?, other_type = ?, expenditure_date = ?, total_item_cost = ?, other_cost = ?,
        discount = ?, total_amount = ?, payment_type = ?, bank_id = ?, description = ?,
        seller_name = ?, transportion_cost = ?, updated_by = ?, updated_at = NOW()
      WHERE id = ?
    `;

    await connection.execute(updateQuery, [
      type,
      other_type || null,
      expenditure_date,
      total_item_cost,
      other_cost,
      discount,
      total_amount,
      payment_type,
      resolvedBankIdUpdate,
      description || null,
      seller_name || null,
      transportion_cost || 0,
      updated_by,
      id,
    ]);

    // Adjust new balances
    if (payment_type === 'cash') {
      const [officeBank] = await connection.query(
        `SELECT id, remaining_balance 
         FROM bank_account WHERE account_type = 'Office' ORDER BY id DESC LIMIT 1`
      );
      if (officeBank.length > 0) {
        const new_balance = parseFloat(officeBank[0].remaining_balance) - Number(total_amount);
        await connection.execute(
          `UPDATE bank_account SET remaining_balance = ? WHERE id = ?`,
          [new_balance, officeBank[0].id]
        );
      }
    } else if (bank_id) {
      const [bank] = await connection.query(
        `SELECT remaining_balance FROM bank_account WHERE id = ?`,
        [bank_id]
      );
      if (bank.length > 0) {
        const new_balance = parseFloat(bank[0].remaining_balance) - Number(total_amount);
        await connection.execute(
          `UPDATE bank_account SET remaining_balance = ? WHERE id = ?`,
          [new_balance, bank_id]
        );
      }
    }

    // Delete old expenditure items
    await connection.execute(`DELETE FROM expenditure_items WHERE expenditure_id = ?`, [id]);

    // Insert new expenditure items
    const itemQuery = `
      INSERT INTO expenditure_items (
        expenditure_id, item_name, quantity, unit_price, 
        total_price, updated_by, created_by
      ) VALUES ?
    `;
    const itemValues = expenditure_items.map((item) => [
      id,
      item.item_name,
      item.quantity,
      item.unit_price,
      item.total_price,
      updated_by,
      updated_by, // created_by is assumed to remain same
    ]);

    await connection.query(itemQuery, [itemValues]);

    await connection.commit();

    return NextResponse.json({
      status: 200,
      success: true,
      message: "Expenditure record updated successfully.",
      expenditureId: id,
    });
  } catch (error) {
    await connection.rollback();
    console.error("Update Expenditure Error:", error);
    return NextResponse.json({
      status: 500,
      success: false,
      message: "Error updating expenditure.",
      error: error.message,
    });
  } finally {
    connection.release();
  }
}

// DELETE - Remove an expenditure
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
    const expenditureId = parseInt(searchParams.get("id"), 10);
    const formData = await req.formData();
    const updated_by = formData.get("updated_by");

    if (!expenditureId) {
      return NextResponse.json({
        status: 400,
        success: false,
        message: "Expenditure ID is required.",
      });
    }

    // Check if user is Non-Admin — flag for approval
    if (updated_by) {
      const [user] = await db.execute(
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
        await db.execute(`UPDATE expenditure SET flag = 1 WHERE id = ?`, [expenditureId]);
        try {
          await insertIntoApprovalDel(expenditureId, updated_by);
          return NextResponse.json({
            status: 200,
            success: true,
            message: "Expenditure record flagged for approval.",
          });
        } catch (approvalError) {
          await db.execute(`UPDATE expenditure SET flag = 0 WHERE id = ?`, [expenditureId]);
          throw approvalError;
        }
      }
    }

    await connection.beginTransaction();

    const [existingRows] = await connection.query(
      `SELECT total_amount, payment_type, bank_id FROM expenditure WHERE id = ?`,
      [expenditureId]
    );

    if (existingRows.length === 0) {
      await connection.rollback();
      return NextResponse.json({
        status: 404,
        success: false,
        message: "Expenditure not found",
      });
    }

    const expenditure = existingRows[0];

    if (expenditure.payment_type === "cash") {
      const [officeBank] = await connection.query(
        `SELECT id, remaining_balance
         FROM bank_account WHERE account_type = 'Office' ORDER BY id DESC LIMIT 1`
      );

      if (officeBank.length > 0) {
        const newBalance =
          parseFloat(officeBank[0].remaining_balance) +
          parseFloat(expenditure.total_amount);
        await connection.execute(
          `UPDATE bank_account SET remaining_balance = ? WHERE id = ?`,
          [newBalance, officeBank[0].id]
        );
      }
    } else if (expenditure.bank_id) {
      const [bank] = await connection.query(
        `SELECT remaining_balance FROM bank_account WHERE id = ?`,
        [expenditure.bank_id]
      );

      if (bank.length > 0) {
        const newBalance =
          parseFloat(bank[0].remaining_balance) +
          parseFloat(expenditure.total_amount);
        await connection.execute(
          `UPDATE bank_account SET remaining_balance = ? WHERE id = ?`,
          [newBalance, expenditure.bank_id]
        );
      }
    }

    await connection.execute(
      `DELETE FROM expenditure_items WHERE expenditure_id = ?`,
      [expenditureId]
    );

    const [result] = await connection.execute(
      `DELETE FROM expenditure WHERE id = ?`,
      [expenditureId]
    );

    if (result.affectedRows === 0) {
      await connection.rollback();
      return NextResponse.json({
        status: 404,
        success: false,
        message: "Expenditure not found",
      });
    }

    await connection.commit();

    return NextResponse.json({
      status: 200,
      success: true,
      message: "Expenditure deleted successfully",
    });
  } catch (error) {
    await connection.rollback();
    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while deleting the expenditure.",
      error: error.message,
    });
  } finally {
    connection.release();
  }
}
