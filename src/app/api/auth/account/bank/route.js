export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import db from "../../../../lib/db_connec";
import validateServerToken from "../../server_validation";
import isValidRequestFromClient from "../../client_validation";

// POST - Create a new bank
export async function POST(req) {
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

    const account_name = formData.get("account_name");
    const account_type = formData.get("account_type");
    const created_by = parseInt(formData.get("created_by")) || null;
    const updated_by = parseInt(formData.get("updated_by")) || null;

    if (!account_name || !account_type || !created_by) {
      return NextResponse.json({
        status: 400,
        success: false,
        message: "account_name, account_type and created_by are required fields",
      });
    }

    // Check: Only one "Office" type bank account is allowed
    if (account_type.toLowerCase() === "office") {
      const [existingOffice] = await db.execute(
        "SELECT id, account_name FROM bank_account WHERE LOWER(account_type) = 'office' AND is_deleted = 0 LIMIT 1"
      );
      if (existingOffice.length > 0) {
        return NextResponse.json(
          {
            status: 400,
            success: false,
            message: `"Office" টাইপের একটি ব্যাংক অ্যাকাউন্ট ইতোমধ্যে বিদ্যমান রয়েছে (${existingOffice[0].account_name})। Office টাইপে শুধুমাত্র একটি অ্যাকাউন্ট রাখা সম্ভব।`,
          },
          { status: 400 }
        );
      }
    }

    const account_number = formData.get("account_number") || null;
    const branch_name = formData.get("branch_name") || null;
    const routing_number = formData.get("routing_number") || null;
    const description = formData.get("description") || null;
    const initial_balance = formData.get("initial_balance") || 0;

    const query = `
      INSERT INTO bank_account (
    account_name, 
    account_number, 
    branch_name, 
    account_type, 
    routing_number, 
    description, 
    initial_balance, 
    remaining_balance, 
    updated_by, 
    updated_at, 
    created_by
) VALUES (
    ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), ?
)`;

    const [result] = await db.execute(query, [
      account_name,
      account_number,
      branch_name,
      account_type,
      routing_number,
      description,
      initial_balance,
      initial_balance,
      updated_by,
      created_by,
    ]);




    return NextResponse.json({
      status: 200,
      success: true,
      message: "Bank account created successfully",
      bankId: result.insertId,
    });

  } catch (error) {
    console.error("Bank account creation error:", error);
    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while creating the bank account.",
      error: error.message,
    });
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
    const pageParam = searchParams.get("page");
    const page = pageParam ? parseInt(pageParam, 10) : null;

    const account_name = searchParams.get("account_name") || "";
    const account_number = searchParams.get("account_number") || "";
    const branch_name = searchParams.get("branch_name") || "";
    const account_type = searchParams.get("account_type") || "";
    const routing_number = searchParams.get("routing_number") || "";

    const limit = 10;
    const offset = page ? (page - 1) * limit : null;

    let values = [];
    let query = `
      SELECT 
        ba.id, 
        ba.account_name, 
        ba.account_number, 
        ba.branch_name, 
        ba.account_type, 
        ba.routing_number, 
        ba.description,
        ba.initial_balance, 
        ba.updated_by, 
        ba.updated_at, 
        ba.created_by, 
        ba.created_at,
        u.name AS created_by_name,
        (SELECT COUNT(*) FROM bank_account WHERE is_deleted = 0) AS total
      FROM bank_account ba
      LEFT JOIN users u ON u.id = ba.created_by
    `;

    const conditions = ['ba.is_deleted = 0'];
    if (account_name) {
      conditions.push(`ba.account_name LIKE ?`);
      values.push(`%${account_name}%`);
    }
    if (account_number) {
      conditions.push(`ba.account_number LIKE ?`);
      values.push(`%${account_number}%`);
    }
    if (branch_name) {
      conditions.push(`ba.branch_name LIKE LOWER(?)`);
      values.push(`%${branch_name}%`);
    }
    if (account_type) {
      conditions.push(`ba.account_type LIKE ?`);
      values.push(`%${account_type}%`);
    }
    if (routing_number) {
      conditions.push(`ba.routing_number LIKE ?`);
      values.push(`%${routing_number}%`);
    }

    if (conditions.length > 0) {
      query += ` WHERE ${conditions.join(" AND ")} `;
    }

    query += ` ORDER BY ba.id DESC`;

    if (page) {
      query += ` LIMIT ? OFFSET ?`;
      values.push(limit, offset);
    }

    const [rows] = await db.query(query, values);

    return NextResponse.json({
      status: 200,
      success: true,
      banks: rows,
    });

  } catch (error) {
    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while fetching bank accounts.",
      error: error.message,
    });
  }
}

// PUT - Update a customer
export async function PUT(req) {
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
  
      // Extract the ID from URL search parameters
      const { searchParams } = new URL(req.url);
      const Id = parseInt(searchParams.get("id"));
  
      // Validate the ID
      if (isNaN(Id)) {
        return NextResponse.json({
          status: 400,
          success: false,
          message: "Invalid ID parameter",
        });
      }
  
      // Get the existing bank account details from the database
      const [existingAccount] = await db.execute(
        `SELECT * FROM bank_account WHERE id = ?`,
        [Id]
      );
  
      if (existingAccount.length === 0) {
        return NextResponse.json({
          status: 404,
          success: false,
          message: "Bank account not found",
        });
      }
  
      // Parse form data
      const formData = await req.formData();
  
      const account_name = formData.get("account_name");
      const account_number = formData.get("account_number");
      const branch_name = formData.get("branch_name");
      const account_type = formData.get("account_type");
      const routing_number = formData.get("routing_number");
      const description = formData.get("description");
      const updated_by = formData.get("updated_by");
      const created_by = formData.get("created_by");
  
      // Validate required fields
      if (!account_name || !account_type) {
        return NextResponse.json({
          status: 400,
          success: false,
          message: "Account name and account number are required",
        });
      }
  
      // Update bank account in the database
      const query = `
        UPDATE bank_account
        SET
          account_name = ?, 
          account_number = ?, 
          branch_name = ?, 
          account_type = ?, 
          routing_number = ?, 
          description = ?,
          updated_by = ?, 
          updated_at = NOW(), 
          created_by = ?
        WHERE id = ?`;
  
      const [result] = await db.execute(query, [
        account_name,
        account_number || null,
        branch_name || null,
        account_type,
        routing_number || null,
        description || null,
        updated_by,
        created_by,
        Id,
      ]);
  
      // Check if update was successful
      if (result.affectedRows === 0) {
        return NextResponse.json({
          status: 400,
          success: false,
          message: "Failed to update bank account",
        });
      }
  
      return NextResponse.json({
        status: 200,
        success: true,
        message: "Bank account updated successfully",
      });
    } catch (error) {
      console.error("Bank account update error:", error);
      return NextResponse.json({
        status: 500,
        success: false,
        message: "An error occurred while updating the bank account.",
        error: error.message,
      });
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
    const customerId = parseInt(searchParams.get("id"));

    const query = `UPDATE bank_account SET is_deleted = 1 WHERE id = ?`;

    const [result] = await db.execute(query, [customerId]);

    if (result.affectedRows === 0) {
      return NextResponse.json({
        status: 404,
        success: false,
        message: "bank_account not found",
      });
    }

    return NextResponse.json({
      status: 200,
      success: true,
      message: "Account deleted successfully",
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
