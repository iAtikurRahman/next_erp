export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import db from "../../../../lib/db_connec";
import validateServerToken from "../../server_validation";
import isValidRequestFromClient from "../../client_validation";
import { insertIntoApproval,insertIntoApprovalDel } from "./helper";
import { formatMySQLDate2iso } from "../../../../helper/date_formate";
import { sendModuleSms, fmtSmsAmount } from "../../../../helper/sms";

// POST - Create a new customer
export async function POST(req) {
  const connection = await db.getConnection();
  await connection.beginTransaction();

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

    const formData = await req.formData();

    const [rows] = await connection.query(
      `SELECT id AS max_id FROM payment ORDER BY id DESC LIMIT 1`
    );
    const max_id = rows.length > 0 ? rows[0].max_id : 0;
    const transaction_id = `TRS-ERP-${String((max_id || 0) + 1).padStart(5, "0")}`;


    const transaction_type = formData.get("transaction_type"); // "receive" or "payment"
    const payment_type = formData.get("payment_type");
    const bank_id = formData.get("bank_id");
    const type = formData.get("type");
    const customer_supplier_id = formData.get("customer_supplier_id") || null;
    const payroll_id = formData.get("payroll_id") || null;
    const payment_date = formData.get("payment_date");
    const payment_amount = parseFloat(formData.get("payment_amount")); // parsed once here
    const description = formData.get("description");
    const created_by = formData.get("created_by");
    const updated_by = formData.get("updated_by");

    const isReceive = transaction_type === "receive";
    let officeAccountId = null;
    let officeRemainingBalance = null;

    if (payment_type === "cash") {
      const [officeBank] = await connection.query(
        `SELECT id,
                COALESCE(remaining_balance, 0) AS adjusted_balance
         FROM bank_account
         WHERE account_type = 'Office'
         ORDER BY id DESC
         LIMIT 1`
      );

      if (officeBank.length === 0) {
        return NextResponse.json({
          status: 500,
          success: false,
          message: "No office bank account found.",
        });
      }

      officeAccountId = Number(officeBank[0].id);
      officeRemainingBalance = parseFloat(officeBank[0].adjusted_balance);
    }

    if (!isReceive) {
      if (payment_type === "cash" && officeAccountId) {
        // balance check removed
      } else if (bank_id) {
        const [bankData] = await connection.query(
          `SELECT COALESCE(remaining_balance, 0) AS adjusted_balance
           FROM bank_account
           WHERE id = ?
           FOR UPDATE`,
          [bank_id]
        );

        if (bankData.length === 0) {
          return NextResponse.json({
            status: 400,
            success: false,
            message: "Selected account not found.",
          });
        }

        // balance check removed
      }
    }

    //insert into payment
    const [result] = await connection.execute(
      `INSERT INTO payment (
          transaction_id, transaction_type, payment_type, bank_id, type,
          customer_supplier_id, payroll_id, payment_date, payment_amount, description,
          updated_by, created_by, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CONVERT_TZ(NOW(), '+00:00', '+06:00'))`,
      [
        transaction_id,
        transaction_type,
        payment_type,
        bank_id,
        type,
        customer_supplier_id,
        payroll_id,
        payment_date,
        payment_amount,
        description,
        updated_by,
        created_by,
      ]
    );

    // Update bank balance if applicable
    if (payment_type !== "cash" && bank_id) {
      const [bankData] = await connection.query(
        `SELECT initial_balance, 
                COALESCE(remaining_balance, 0) AS adjusted_balance 
         FROM bank_account WHERE id = ?`,
        [bank_id]
      );

      if (bankData.length > 0) {
        const remaining_balance = parseFloat(bankData[0].adjusted_balance);
        const new_balance = isReceive
          ? remaining_balance + payment_amount
          : remaining_balance - payment_amount;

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
         FROM bank_account WHERE id = ? LIMIT 1`,
        [officeAccountId]
      );

      if (officeBank.length > 0) {
        const remaining_balance = parseFloat(officeBank[0].adjusted_balance);
        const new_balance = isReceive
          ? remaining_balance + payment_amount
          : remaining_balance - payment_amount;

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

    // If payroll type, mark payroll as paid
    if (type === "payroll" && payroll_id) {
      await connection.execute(
        `UPDATE payroll SET is_paid = 1 WHERE id = ?`,
        [payroll_id]
      );
    }

    // If loan allocation type, mark loan as received
    if (type === "loan allocation" && customer_supplier_id) {
      await connection.execute(
        `UPDATE loan SET is_received = 1 WHERE id = ?`,
        [customer_supplier_id]
      );
    }

    // If loan payment type, mark loan repayment as paid
    if (type === "loan payment" && customer_supplier_id) {
      await connection.execute(
        `UPDATE loan_repayments SET is_paid = 1 WHERE id = ?`,
        [customer_supplier_id]
      );
    }

    // Update customer remaining_balance
    if (type === 'customer' && customer_supplier_id) {
      if (transaction_type === 'receive') {
        await connection.execute(
          `UPDATE customer SET remaining_balance = remaining_balance - ? WHERE id = ?`,
          [payment_amount, customer_supplier_id]
        );
      } else if (transaction_type === 'payment') {
        await connection.execute(
          `UPDATE customer SET remaining_balance = remaining_balance + ? WHERE id = ?`,
          [payment_amount, customer_supplier_id]
        );
      }
    }

    // Update supplier remaining_balance
    // stored column is updated directly; GET formula uses initial_balance + dynamic calcs
    if (type === 'supplier' && customer_supplier_id) {
      if (transaction_type === 'receive') {
        await connection.execute(
          `UPDATE supplier SET remaining_balance = remaining_balance + ? WHERE id = ?`,
          [payment_amount, customer_supplier_id]
        );
      } else if (transaction_type === 'payment') {
        await connection.execute(
          `UPDATE supplier SET remaining_balance = remaining_balance - ? WHERE id = ?`,
          [payment_amount, customer_supplier_id]
        );
      }
    }

    await connection.commit();

    // Send SMS for customer receive/payment
    if (type === 'customer' && customer_supplier_id && (transaction_type === 'receive' || transaction_type === 'payment')) {
      try {
        const [customerRows] = await db.execute(
          "SELECT phone, remaining_balance FROM customer WHERE id = ?",
          [customer_supplier_id]
        );
        const customer = customerRows[0];
        if (customer?.phone) {
          const smsModule = transaction_type === 'receive' ? 'customer receive' : 'customer payment';
          sendModuleSms(customer.phone, smsModule, {
            amount: fmtSmsAmount(payment_amount),
            due_amount: fmtSmsAmount(customer.remaining_balance),
            transaction_no: transaction_id,
          });
        }
      } catch (smsErr) {
        console.error("[SMS] Error sending customer payment SMS:", smsErr.message);
      }
    }

    // Send SMS for supplier receive/payment
    if (type === 'supplier' && customer_supplier_id && (transaction_type === 'receive' || transaction_type === 'payment')) {
      try {
        const [supplierRows] = await db.execute(
          "SELECT phone, remaining_balance FROM supplier WHERE id = ?",
          [customer_supplier_id]
        );
        const supplier = supplierRows[0];
        if (supplier?.phone) {
          const smsModule = transaction_type === 'receive' ? 'supplier receive' : 'supplier payment';
          sendModuleSms(supplier.phone, smsModule, {
            amount: fmtSmsAmount(payment_amount),
            due_amount: fmtSmsAmount(supplier.remaining_balance),
            transaction_no: transaction_id,
          });
        }
      } catch (smsErr) {
        console.error("[SMS] Error sending supplier payment SMS:", smsErr.message);
      }
    }

    return NextResponse.json({
      status: 200,
      success: true,
      message: "Payment record created successfully",
      paymentId: result.insertId,
      transaction_id,
    });
  } catch (error) {
    console.error("Error creating payment record:", error);
    await connection.rollback();

    return NextResponse.json({
      status: 500,
      success: false,
      message: error.message || "An error occurred while creating the payment record.",
      error: error.message || "Unknown error",
    });
  } finally {
    connection.release();
  }
}  

// GET - Retrieve customers
export async function GET(req) {
  console.log("check payment")
  try {
    // Validate the client request token
    const clientValidation = isValidRequestFromClient(req);
    if (!clientValidation.valid) {
      return NextResponse.json({
        status: 401,
        success: false,
        message: clientValidation.message,
      }, { status: 401 });
    }
    
    // Validate the server token
    try {
      await validateServerToken();
    } catch {
      return NextResponse.json({
        status: 401,
        success: false,
        message: "Server token validation failed",
      }, { status: 401 });
    }
    
    const { searchParams } = new URL(req.url);
    const page = parseInt(searchParams.get("page"), 10) || 1;
    const limit = 10;
    const offset = (page - 1) * limit;
    
    // Check if this is a request for all data (for PDF generation)
    const fetchAll = searchParams.get("fetchAll") === "true";
    console.log("Payment API - fetchAll:", fetchAll, "page:", page, "limit:", limit);
    
    let value = [];
    let query = `
      SELECT 
        p.id,
        p.transaction_id,
        p.transaction_type,
        p.payment_type,
        p.bank_id,
        ba.account_name,
        p.type,
        p.customer_supplier_id,
        p.payroll_id,
        COALESCE(c.owner_name, s.owner_name) AS owner_name,
        COALESCE(
          c.customer_organization_name,
          s.supplier_organization_name,
          CONCAT(COALESCE(o.name, ''), ' (', pr.payroll_month, ', ', pr.payroll_year, ')'),
          CASE WHEN p.type = 'loan allocation' THEN CONCAT(COALESCE(lba.account_name, 'Loan'), ' (', COALESCE(la.loan_number, ''), ')') END
        ) AS organization_name,
        p.payment_date,
        p.payment_amount,
        p.description,
        p.flag,
        p.updated_by,
        p.updated_at,
        p.created_by,
        u.name AS created_by_name,
        p.created_at,
        (SELECT COUNT(id) FROM payment) AS total 
      FROM 
        payment AS p 
      LEFT JOIN
        bank_account AS ba ON p.bank_id = ba.id 
      LEFT JOIN 
        customer c ON (c.id = p.customer_supplier_id AND p.type = 'customer') 
      LEFT JOIN 
        supplier s ON (s.id = p.customer_supplier_id AND p.type = 'supplier')
      LEFT JOIN
        payroll pr ON (pr.id = p.payroll_id AND p.type = 'payroll')
      LEFT JOIN
        offices o ON o.id = pr.office_id
      LEFT JOIN
        loan la ON (la.id = p.customer_supplier_id AND p.type = 'loan allocation')
      LEFT JOIN
        bank_account lba ON lba.id = la.bank_id
      LEFT JOIN
        users u ON u.id = p.created_by
    `;
    
    const conditions = [];
    
    // Helper function to check if parameter exists and is not empty
    const getValidParam = (paramName) => {
      const param = searchParams.get(paramName);
      return param && param.trim() !== '' ? param : null;
    };
    
    const transactionType = getValidParam("transaction_type");
    if (transactionType) {
      conditions.push(`p.transaction_type = ?`);
      value.push(transactionType);
    }
    
    const paymentType = getValidParam("payment_type");
    if (paymentType) {
      conditions.push(`p.payment_type = ?`);
      value.push(paymentType);
    }
    
    const ownerName = getValidParam("owner_name");
    if (ownerName) {
      conditions.push(`LOWER(COALESCE(c.owner_name, s.owner_name)) LIKE LOWER(?)`);
      value.push(`%${ownerName}%`);
    }
    
    const organizationName = getValidParam("organization_name");
    if (organizationName) {
      conditions.push(`LOWER(COALESCE(
        c.customer_organization_name,
        s.supplier_organization_name,
        CONCAT(COALESCE(o.name, ''), ' (', pr.payroll_month, ', ', pr.payroll_year, ')'),
        CASE WHEN p.type = 'loan allocation' THEN CONCAT(COALESCE(lba.account_name, 'Loan'), ' (', COALESCE(la.loan_number, ''), ')') END
      )) LIKE LOWER(?)`);
      value.push(`%${organizationName}%`);
    }
    
    const type = getValidParam("type");
    if (type) {
      conditions.push(`p.type = ?`);
      value.push(type);
    }
    
    const customerSupplierId = getValidParam("customer_supplier_id");
    if (customerSupplierId) {
      conditions.push(`p.customer_supplier_id = ?`);
      value.push(customerSupplierId);
    }

    const paymentId = getValidParam("id");
    if (paymentId) {
      conditions.push(`p.id = ?`);
      value.push(paymentId);
    }
    
    const customerId = getValidParam("customer_id");
    if (customerId) {
      conditions.push(`p.type = 'customer' AND p.customer_supplier_id = ?`);
      value.push(customerId);
    }
    
    const supplierId = getValidParam("supplier_id");
    if (supplierId) {
      conditions.push(`p.type = 'supplier' AND p.customer_supplier_id = ?`);
      value.push(supplierId);
    }
    
    // Fix date parameter handling - check for both camelCase and snake_case versions
    const rawStart = getValidParam("startDate") || getValidParam("start_date");
    const rawEnd = getValidParam("endDate") || getValidParam("end_date");

    const isValidDate = (dateStr) => {
      if (!dateStr) return false;
      const d = new Date(dateStr);
      return !isNaN(d.getTime());
    };

    if (isValidDate(rawStart) && isValidDate(rawEnd)) {
      conditions.push(`DATE(p.payment_date) >= DATE(?) AND DATE(p.payment_date) <= DATE(?)`);
      value.push(formatMySQLDate2iso(rawStart), formatMySQLDate2iso(rawEnd))
    } else if (isValidDate(rawStart)) {
      conditions.push(`DATE(p.payment_date) >= DATE(?)`);
      value.push(formatMySQLDate2iso(rawStart));
    } else if (isValidDate(rawEnd)) {
      conditions.push(`DATE(p.payment_date) <= DATE(?)`);
      value.push(formatMySQLDate2iso(rawEnd));
    }

    
    if (conditions.length > 0) {
      query += ` WHERE ${conditions.join(' AND ')} `;
    }
    
    // Add total count as a separate query for accurate pagination
    const countQuery = `
      SELECT COUNT(*) as total FROM payment AS p 
      LEFT JOIN customer c ON (c.id = p.customer_supplier_id AND p.type = 'customer') 
      LEFT JOIN supplier s ON (s.id = p.customer_supplier_id AND p.type = 'supplier')
      LEFT JOIN payroll pr ON (pr.id = p.payroll_id AND p.type = 'payroll')
      LEFT JOIN offices o ON o.id = pr.office_id
      LEFT JOIN loan la ON (la.id = p.customer_supplier_id AND p.type = 'loan allocation')
      LEFT JOIN bank_account lba ON lba.id = la.bank_id
      ${conditions.length > 0 ? ` WHERE ${conditions.join(' AND ')}` : ''}
    `;
    
    if (fetchAll) {
      // For PDF generation, get all data without pagination
      query += `ORDER BY p.id DESC`;
      const [rows] = await db.query(query, value);
      const [totalCount] = await db.query(countQuery, value);

      const whereClause = conditions.length > 0 ? ` WHERE ${conditions.join(' AND ')}` : '';
      const sumQuery = `
        SELECT
          COALESCE(SUM(CASE WHEN p.transaction_type = 'receive' THEN p.payment_amount ELSE 0 END), 0) AS receive_total,
          COALESCE(SUM(CASE WHEN p.transaction_type = 'payment' THEN p.payment_amount ELSE 0 END), 0) AS payment_total
        FROM payment AS p
        LEFT JOIN customer c ON (c.id = p.customer_supplier_id AND p.type = 'customer')
        LEFT JOIN supplier s ON (s.id = p.customer_supplier_id AND p.type = 'supplier')
        LEFT JOIN payroll pr ON (pr.id = p.payroll_id AND p.type = 'payroll')
        LEFT JOIN offices o ON o.id = pr.office_id
        LEFT JOIN loan la ON (la.id = p.customer_supplier_id AND p.type = 'loan allocation')
        LEFT JOIN bank_account lba ON lba.id = la.bank_id
        ${whereClause}
      `;
      const [sumRows] = await db.query(sumQuery, value);
      
      return NextResponse.json({
        status: 200,
        success: true,
        payments: rows,
        receive_total: Number(sumRows[0].receive_total),
        payment_total: Number(sumRows[0].payment_total),
        pagination: {
          total: totalCount[0].total,
          page: 1,
          limit: totalCount[0].total,
          totalPages: 1
        }
      });
    } else {
      // Normal pagination for table display
      query += `ORDER BY p.id DESC LIMIT ? OFFSET ?`;
      value.push(limit, offset);
      
      // Execute the queries
      const [rows] = await db.query(query, value);
      const [totalCount] = await db.query(countQuery, value.slice(0, -2)); // Remove limit and offset
      
      const whereClause = conditions.length > 0 ? ` WHERE ${conditions.join(' AND ')}` : '';
      const sumQuery = `
        SELECT
          COALESCE(SUM(CASE WHEN p.transaction_type = 'receive' THEN p.payment_amount ELSE 0 END), 0) AS receive_total,
          COALESCE(SUM(CASE WHEN p.transaction_type = 'payment' THEN p.payment_amount ELSE 0 END), 0) AS payment_total
        FROM payment AS p
        LEFT JOIN customer c ON (c.id = p.customer_supplier_id AND p.type = 'customer')
        LEFT JOIN supplier s ON (s.id = p.customer_supplier_id AND p.type = 'supplier')
        LEFT JOIN payroll pr ON (pr.id = p.payroll_id AND p.type = 'payroll')
        LEFT JOIN offices o ON o.id = pr.office_id
        LEFT JOIN loan la ON (la.id = p.customer_supplier_id AND p.type = 'loan allocation')
        LEFT JOIN bank_account lba ON lba.id = la.bank_id
        ${whereClause}
      `;
      const [sumRows] = await db.query(sumQuery, value.slice(0, -2));
      
      return NextResponse.json({
        status: 200,
        success: true,
        payments: rows,
        receive_total: Number(sumRows[0].receive_total),
        payment_total: Number(sumRows[0].payment_total),
        pagination: {
          total: totalCount[0].total,
          page,
          limit,
          totalPages: Math.ceil(totalCount[0].total / limit)
        }
      });
    }
  } catch (error) {
    console.error("Error while fetching payments:", error);
    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while fetching payments.",
      error: error.message,
    });
  }
}

// PUT - Update a customer
export async function PUT(req) {
  const connection = await db.getConnection();
  await connection.beginTransaction();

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

  
    // Get the ID from the query parameters
    const url = new URL(req.url);
    const payment_id = url.searchParams.get("id");

    const formData = await req.formData();
    const new_transaction_type = formData.get("transaction_type"); // "receive" or "payment"
    const new_payment_type = formData.get("payment_type");
    const new_bank_id = formData.get("bank_id");
    const new_type = formData.get("type");
    const new_customer_supplier_id = formData.get("customer_supplier_id") || null;
    const new_payroll_id = formData.get("payroll_id") || null;
    const new_payment_date = formData.get("payment_date");
    const new_payment_amount = parseFloat(formData.get("payment_amount"));
    const new_description = formData.get("description");
    const updated_by = formData.get("updated_by");

    const isReceive = new_transaction_type === "receive";

    // Fetch the old payment record
    const [oldData] = await connection.query(`SELECT * FROM payment WHERE id = ?`, [payment_id]);

    if (oldData.length === 0) {
      return NextResponse.json({
        status: 404,
        success: false,
        message: "Payment record not found.",
      });
    }

    //check if updated by in not admin or super admin
    if (updated_by) {
      const [user] = await db.execute(`SELECT u.id, a.name AS access_role, u.name, u.picture 
        FROM users AS u
        LEFT JOIN user_access_role AS uar ON uar.user_id = u.id
        LEFT JOIN access AS a ON a.id = uar.access_type_id
        WHERE uar.user_id = ?`, [updated_by]);
      // Fixed condition: use access_role instead of role
      if (user.length === 0 || (user[0].access_role !== "Admin" && user[0].access_role !== "Super Admin")) {
        await db.execute("SET SESSION TRANSACTION ISOLATION LEVEL READ COMMITTED;");
        await db.execute(`UPDATE payment SET flag = 1 WHERE id = ?`, [payment_id]);
        
        try {
          await insertIntoApproval(formData,payment_id,updated_by);
          
          return NextResponse.json({
            status: 200,
            success: true,
            message: "Payment record flagged for approval.",
            approval_pending: true,
          });
        } catch (approvalError) {
          await db.execute(`UPDATE payment SET flag = 0 WHERE id = ?`, [payment_id]);
          throw approvalError;
        }
      }
    }

    const old = oldData[0];
    let officeAccountId = null;

    if (old.payment_type === "cash" || new_payment_type === "cash") {
      const [officeBank] = await connection.query(
        `SELECT id
         FROM bank_account
         WHERE account_type = 'Office'
         ORDER BY id DESC
         LIMIT 1`
      );

      if (officeBank.length > 0) {
        officeAccountId = Number(officeBank[0].id);
      }
    }

    // Reverse old bank balance
    if (
      old.bank_id &&
      !(old.payment_type === "cash" && officeAccountId && Number(old.bank_id) === officeAccountId)
    ) {
      const [bank] = await connection.query(
        `SELECT remaining_balance FROM bank_account WHERE id = ?`,
        [old.bank_id]
      );

      if (bank.length > 0) {
        const balance = parseFloat(bank[0].remaining_balance);
        const reversed = old.transaction_type === "receive"
          ? balance - parseFloat(old.payment_amount)
          : balance + parseFloat(old.payment_amount);

        await connection.execute(
          `UPDATE bank_account SET remaining_balance = ? WHERE id = ?`,
          [reversed, old.bank_id]
        );
      }
    }

    // Reverse office cash if cash
    if (old.payment_type === "cash" && officeAccountId) {
      const [office] = await connection.query(
        `SELECT id, remaining_balance FROM bank_account WHERE id = ? LIMIT 1`,
        [officeAccountId]
      );

      if (office.length > 0) {
        const balance = parseFloat(office[0].remaining_balance);
        const reversed = old.transaction_type === "receive"
          ? balance - parseFloat(old.payment_amount)
          : balance + parseFloat(old.payment_amount);

        await connection.execute(
          `UPDATE bank_account SET remaining_balance = ? WHERE id = ?`,
          [reversed, office[0].id]
        );
      }
    }

    // Now update the main payment table
    await connection.execute(
      `UPDATE payment SET
        transaction_type = ?, payment_type = ?, bank_id = ?, type = ?,
        customer_supplier_id = ?, payroll_id = ?, payment_date = ?, payment_amount = ?, description = ?, updated_by = ?, updated_at = CONVERT_TZ(NOW(), '+00:00', '+06:00')
       WHERE id = ?`,
      [
        new_transaction_type, new_payment_type, new_bank_id, new_type,
        new_customer_supplier_id, new_payroll_id, new_payment_date, new_payment_amount,
        new_description, updated_by, payment_id,
      ]
    );

    // Update new bank balance
    if (
      new_bank_id &&
      !(new_payment_type === "cash" && officeAccountId && Number(new_bank_id) === officeAccountId)
    ) {
      const [bank] = await connection.query(
        `SELECT remaining_balance FROM bank_account WHERE id = ?`,
        [new_bank_id]
      );

      if (bank.length > 0) {
        const balance = parseFloat(bank[0].remaining_balance);
        if (!isReceive && balance < new_payment_amount) {
          throw new Error("Insufficient balance in selected account.");
        }
        const updated = isReceive
          ? balance + new_payment_amount
          : balance - new_payment_amount;

        await connection.execute(
          `UPDATE bank_account SET remaining_balance = ? WHERE id = ?`,
          [updated, new_bank_id]
        );
      }
    }

    // Update new office balance if cash
    if (new_payment_type === "cash" && officeAccountId) {
      const [office] = await connection.query(
        `SELECT id, remaining_balance FROM bank_account WHERE id = ? LIMIT 1`,
        [officeAccountId]
      );

      if (office.length > 0) {
        const balance = parseFloat(office[0].remaining_balance);
        if (!isReceive && balance < new_payment_amount) {
          throw new Error("Insufficient balance in Office account.");
        }
        const updated = isReceive
          ? balance + new_payment_amount
          : balance - new_payment_amount;

        await connection.execute(
          `UPDATE bank_account SET remaining_balance = ? WHERE id = ?`,
          [updated, office[0].id]
        );
      }
    }

    // Reverse old customer/supplier balance, then apply new
    // --- Customer ---
    if (old.type === 'customer' && old.customer_supplier_id) {
      if (old.transaction_type === 'receive') {
        // was subtracted, add back
        await connection.execute(
          `UPDATE customer SET remaining_balance = remaining_balance + ? WHERE id = ?`,
          [parseFloat(old.payment_amount), old.customer_supplier_id]
        );
      } else if (old.transaction_type === 'payment') {
        // was added, subtract back
        await connection.execute(
          `UPDATE customer SET remaining_balance = remaining_balance - ? WHERE id = ?`,
          [parseFloat(old.payment_amount), old.customer_supplier_id]
        );
      }
    }
    if (new_type === 'customer' && new_customer_supplier_id) {
      if (new_transaction_type === 'receive') {
        await connection.execute(
          `UPDATE customer SET remaining_balance = remaining_balance - ? WHERE id = ?`,
          [new_payment_amount, new_customer_supplier_id]
        );
      } else if (new_transaction_type === 'payment') {
        await connection.execute(
          `UPDATE customer SET remaining_balance = remaining_balance + ? WHERE id = ?`,
          [new_payment_amount, new_customer_supplier_id]
        );
      }
    }

    // --- Supplier ---
    // stored column tracks payment/receive directly; reverse old then apply new
    if (old.type === 'supplier' && old.customer_supplier_id) {
      if (old.transaction_type === 'receive') {
        await connection.execute(
          `UPDATE supplier SET remaining_balance = remaining_balance - ? WHERE id = ?`,
          [parseFloat(old.payment_amount), old.customer_supplier_id]
        );
      } else if (old.transaction_type === 'payment') {
        await connection.execute(
          `UPDATE supplier SET remaining_balance = remaining_balance + ? WHERE id = ?`,
          [parseFloat(old.payment_amount), old.customer_supplier_id]
        );
      }
    }
    if (new_type === 'supplier' && new_customer_supplier_id) {
      if (new_transaction_type === 'receive') {
        await connection.execute(
          `UPDATE supplier SET remaining_balance = remaining_balance + ? WHERE id = ?`,
          [new_payment_amount, new_customer_supplier_id]
        );
      } else if (new_transaction_type === 'payment') {
        await connection.execute(
          `UPDATE supplier SET remaining_balance = remaining_balance - ? WHERE id = ?`,
          [new_payment_amount, new_customer_supplier_id]
        );
      }
    }

    await connection.commit();

    return NextResponse.json({
      status: 200,
      success: true,
      message: "Payment record updated successfully.",
      approval_pending: false,
    });

  } catch (error) {
    console.error("Error updating payment:", error);
    await connection.rollback();

    return NextResponse.json({
      status: 500,
      success: false,
      message: error.message || "Failed to update payment record.",
      error: error.message,
    });
  } finally {
    connection.release();
  }
}  

// DELETE - Remove a customer
export async function DELETE(req) {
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
    const id = parseInt(searchParams.get("id"));
    let updated_by = searchParams.get("updated_by");

    try {
      const formData = await req.formData();
      updated_by = formData.get("updated_by") || updated_by;
    } catch (error) {
      // Ignore body parsing errors for DELETE and rely on query param fallback.
    }

    if (!updated_by) {
      return NextResponse.json({
        status: 400,
        success: false,
        message: "updated_by is required.",
      });
    }

    //check if updated by in not admin or super admin
    if (updated_by) {
      const [user] = await db.execute(`SELECT u.id, a.name AS access_role, u.name, u.picture 
        FROM users AS u
        LEFT JOIN user_access_role AS uar ON uar.user_id = u.id
        LEFT JOIN access AS a ON a.id = uar.access_type_id
        WHERE uar.user_id = ?`, [updated_by]);
      // Fixed condition: use access_role instead of role
      if (user.length === 0 || (user[0].access_role !== "Admin" && user[0].access_role !== "Super Admin")) {
        await db.execute("SET SESSION TRANSACTION ISOLATION LEVEL READ COMMITTED;");
        await db.execute(`UPDATE payment SET flag = 1 WHERE id = ?`, [id]);
        
        try {
          await insertIntoApprovalDel(null,id,updated_by);
          
          return NextResponse.json({
            status: 200,
            success: true,
            message: "Payment record flagged for approval.",
            approval_pending: true,
          });
        } catch (approvalError) {
          await db.execute(`UPDATE payment SET flag = 0 WHERE id = ?`, [id]);
          throw approvalError;
        }
      }
    }

    //check the payment record exists
    const [existing] = await db.execute(`SELECT * FROM payment WHERE id = ?`, [id]);
    if (existing.length === 0) {
      return NextResponse.json({
        status: 404,
        success: false,
        message: "Payment record not found.",
      });
    }
    // Reverse bank balance if applicable
    const oldPayment = existing[0];
    const transaction_type = oldPayment.transaction_type; // 'payment','receive'
    const payment_amount = parseFloat(oldPayment.payment_amount);
    let officeAccountId = null;

    if (oldPayment.payment_type === "cash") {
      const [office] = await db.execute(
        `SELECT id
         FROM bank_account
         WHERE account_type = 'Office'
         ORDER BY id DESC
         LIMIT 1`
      );
      if (office.length > 0) {
        officeAccountId = Number(office[0].id);
      }
    }

    if (
      oldPayment.bank_id &&
      !(oldPayment.payment_type === "cash" && officeAccountId && Number(oldPayment.bank_id) === officeAccountId)
    ) {
      await db.execute(`UPDATE bank_account SET remaining_balance = 
        CASE 
          WHEN ? = 'receive' THEN remaining_balance - ?
          WHEN ? = 'payment' THEN remaining_balance + ?
          ELSE remaining_balance
        END
        WHERE id = ?`,
        [transaction_type, payment_amount, transaction_type, payment_amount, oldPayment.bank_id]);
    }

    if (oldPayment.payment_type === "cash" && officeAccountId) {
      await db.execute(
        `UPDATE bank_account
         SET remaining_balance =
           CASE
             WHEN ? = 'receive' THEN remaining_balance - ?
             WHEN ? = 'payment' THEN remaining_balance + ?
             ELSE remaining_balance
           END
         WHERE id = ?`,
        [transaction_type, payment_amount, transaction_type, payment_amount, officeAccountId]
      );
    }
    

    // If payroll type, mark payroll as unpaid
    if (oldPayment.type === "payroll" && oldPayment.payroll_id) {
      await db.execute(
        `UPDATE payroll SET is_paid = 0 WHERE id = ?`,
        [oldPayment.payroll_id]
      );
    }

    // If loan allocation type, mark loan as not received
    if (oldPayment.type === "loan allocation" && oldPayment.customer_supplier_id) {
      await db.execute(
        `UPDATE loan SET is_received = 0 WHERE id = ?`,
        [oldPayment.customer_supplier_id]
      );
    }

    // If loan payment type, mark loan repayment as not paid
    if (oldPayment.type === "loan payment" && oldPayment.customer_supplier_id) {
      await db.execute(
        `UPDATE loan_repayments SET is_paid = 0 WHERE id = ?`,
        [oldPayment.customer_supplier_id]
      );
    }

    // Reverse customer/supplier remaining_balance on delete
    if (oldPayment.type === 'customer' && oldPayment.customer_supplier_id) {
      if (transaction_type === 'receive') {
        // was subtracted, add back
        await db.execute(
          `UPDATE customer SET remaining_balance = remaining_balance + ? WHERE id = ?`,
          [payment_amount, oldPayment.customer_supplier_id]
        );
      } else if (transaction_type === 'payment') {
        // was added, subtract back
        await db.execute(
          `UPDATE customer SET remaining_balance = remaining_balance - ? WHERE id = ?`,
          [payment_amount, oldPayment.customer_supplier_id]
        );
      }
    } else if (oldPayment.type === 'supplier' && oldPayment.customer_supplier_id) {
      // Reverse both types from stored column
      if (transaction_type === 'receive') {
        await db.execute(
          `UPDATE supplier SET remaining_balance = remaining_balance - ? WHERE id = ?`,
          [payment_amount, oldPayment.customer_supplier_id]
        );
      } else if (transaction_type === 'payment') {
        await db.execute(
          `UPDATE supplier SET remaining_balance = remaining_balance + ? WHERE id = ?`,
          [payment_amount, oldPayment.customer_supplier_id]
        );
      }
    }

    const query = `DELETE FROM payment WHERE id = ?`;

    await db.execute(query, [id]);


    return NextResponse.json({
      status: 200,
      success: true,
      message: "Payment deleted successfully",
      approval_pending: false,
    });
  } catch (error) {
    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while deleting the customer.",
      error: error.message,
    });
  }
}
