export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import fs from "fs/promises";
import path from "path";
import db from "../../../../lib/db_connec";
import validateServerToken from "../../server_validation";
import isValidRequestFromClient from "../../client_validation";

// POST - Create a new customer
export async function POST(req) {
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

    const customer_id = formData.get("customer_id");
    const customer_organization_name = formData.get("customer_organization_name");
    const owner_name = formData.get("owner_name");
    const phone = formData.get("phone");
    const alternative_phone = formData.get("alternative_phone");
    const official_phone = formData.get("official_phone");
    const address = formData.get("address");
    const area_id = formData.get("area_id");
    const nid_number = formData.get("nid_number");
    const customer_type = formData.get("customer_type");
    const special_note = formData.get("special_note");
    const credit_limit = formData.get("credit_limit");
    const updated_by = formData.get("updated_by");
    const created_by = formData.get("created_by");

    // Handle file uploads
    const customer_image = formData.get("customer_image");
    const nid_picture = formData.get("nid_picture");

    const uploadDir = path.join(process.cwd(), "public", "assets");
    await fs.mkdir(uploadDir, { recursive: true });

    const customerImageName = customer_image
      ? `${Date.now()}_customer_${customer_image.name}`
      : null;
    const nidImageName = nid_picture
      ? `${Date.now()}_nid_${nid_picture.name}`
      : null;

    if (customerImageName) {
      const customerImagePath = path.join(uploadDir, customerImageName);
      await fs.writeFile(customerImagePath, Buffer.from(await customer_image.arrayBuffer()));
    }

    if (nidImageName) {
      const nidImagePath = path.join(uploadDir, nidImageName);
      await fs.writeFile(nidImagePath, Buffer.from(await nid_picture.arrayBuffer()));
    }
    console.log('here is the data to insert',customer_id,
      customer_organization_name,
      owner_name,
      customerImageName ? `/assets/${customerImageName}` : null,
      phone,
      alternative_phone,
      official_phone,
      address,
      area_id,
      nid_number,
      nidImageName ? `/assets/${nidImageName}` : null,
      customer_type,
      special_note,
      credit_limit,
      updated_by,
      created_by)

    const query = `
      INSERT INTO customer (
        customer_id,
        customer_organization_name,
        owner_name,
        customer_image,
        phone,
        alternative_phone,
        official_phone,
        address,
        area_id,
        nid_number,
        nid_picture,
        customer_type,
        special_note,
        credit_limit,
        updated_by,
        created_by,
        updated_at,
        created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
    `;

    const [result] = await db.execute(query, [
      customer_id,
      customer_organization_name,
      owner_name,
      customerImageName ? `/assets/${customerImageName}` : null,
      phone,
      alternative_phone,
      official_phone,
      address,
      area_id,
      nid_number,
      nidImageName ? `/assets/${nidImageName}` : null,
      customer_type,
      special_note,
      credit_limit,
      updated_by,
      created_by,
    ]);

    return NextResponse.json({
      status: 200,
      success: true,
      message: "Customer created successfully",
      customerId: result.insertId,
    });
  } catch (error) {
    console.error("Customer creation error:", error);
    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while creating the customer.",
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
    const page = parseInt(searchParams.get("page"), 10) || 1;
    const limit = 10;
    const offset = (page - 1) * limit;

    let value = [];
    let query = `
      SELECT 
        p.id,
        p.transaction_id,
        p.transaction_type,
        p.payment_type,
        p.bank_id,
        p.customer_supplier_id,
        CASE 
          WHEN s.owner_name IS NOT NULL THEN s.owner_name
          ELSE c.owner_name
        END AS owner_name,
        CASE 
          WHEN s.id IS NOT NULL THEN s.id
          ELSE c.id
        END AS owner_id,
        p.sale_id,
        p.payment_date,
        p.payment_amount,
        p.description,
        p.updated_by,
        p.updated_at,
        p.created_by,
        p.created_at,
        (SELECT COUNT(id) FROM payment) AS total
      FROM 
        payment AS p
      LEFT JOIN supplier AS s ON (s.id = p.customer_supplier_id AND p.transaction_type = 'payment')
      LEFT JOIN customer AS c ON (c.id = p.customer_supplier_id AND p.transaction_type = 'receive')
    `;

    const conditions = [];
    if (searchParams.get("customer_supplier_id")) {
      conditions.push(`p.customer_supplier_id = ?`);
      value.push(searchParams.get("customer_supplier_id"));
    }
    if (searchParams.get("transaction_type")) {
      conditions.push(`p.transaction_type = ?`);
      value.push(searchParams.get("transaction_type"));
    }
    if (searchParams.get("payment_type")) {
      conditions.push(`p.payment_type = ?`);
      value.push(searchParams.get("payment_type"));
    }
    if (searchParams.get("payment_date")) {
      conditions.push(`p.payment_date = ?`);
      value.push(searchParams.get("payment_date"));
    }

    if (conditions.length > 0) {
      query += `WHERE ${conditions.join(' AND ')} `;
    }

    query += `ORDER BY p.id DESC LIMIT ? OFFSET ?`;
    value.push(limit, offset);

    const [rows] = await db.query(query, value);

    return NextResponse.json({
      status: 200,
      success: true,
      payments: rows,
    });
  } catch (error) {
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
  
      // Get the existing customer
      const [singlecustomer] = await db.execute(`SELECT * FROM customer WHERE id = ?`, [customerId]);
      if (singlecustomer.length === 0) {
        return NextResponse.json({
          status: 404,
          success: false,
          message: "Customer not found",
        });
      }
  
      // Parse form data
      const formData = await req.formData();
  
      const customer_id = formData.get("customer_id");
      const customer_organization_name = formData.get("customer_organization_name");
      const owner_name = formData.get("owner_name");
      const phone = formData.get("phone");
      const alternative_phone = formData.get("alternative_phone");
      const official_phone = formData.get("official_phone");
      const address = formData.get("address");
      const area_id = formData.get("area_id");
      const nid_number = formData.get("nid_number");
      const customer_type = formData.get("customer_type");
      const special_note = formData.get("special_note");
      const credit_limit = formData.get("credit_limit");
      const updated_by = formData.get("updated_by");
  
      // Handle file deletions and uploads
      const oldCustomerImage = singlecustomer[0].customer_image;
      const oldNidImage = singlecustomer[0].nid_picture;
  
      if (oldCustomerImage) {
        const oldCustomerImagePath = path.join(process.cwd(), "public", oldCustomerImage);
        if (await fs.stat(oldCustomerImagePath).catch(() => false)) {
          await fs.unlink(oldCustomerImagePath);
        }
      }
  
      if (oldNidImage) {
        const oldNidImagePath = path.join(process.cwd(), "public", oldNidImage);
        if (await fs.stat(oldNidImagePath).catch(() => false)) {
          await fs.unlink(oldNidImagePath);
        }
      }
  
      const customer_image = formData.get("customer_image");
      const nid_picture = formData.get("nid_picture");
  
      const uploadDir = path.join(process.cwd(), "public", "assets");
      await fs.mkdir(uploadDir, { recursive: true });
  
      const customerImageName = customer_image && customer_image.size > 0
        ? `${Date.now()}_customer_${customer_image.name}`
        : null;
      const nidImageName = nid_picture && nid_picture.size > 0
        ? `${Date.now()}_nid_${nid_picture.name}`
        : null;
  
      if (customerImageName) {
        const customerImagePath = path.join(uploadDir, customerImageName);
        await fs.writeFile(customerImagePath, Buffer.from(await customer_image.arrayBuffer()));
      }
  
      if (nidImageName) {
        const nidImagePath = path.join(uploadDir, nidImageName);
        await fs.writeFile(nidImagePath, Buffer.from(await nid_picture.arrayBuffer()));
      }
  
      const query = `
        UPDATE customer
        SET 
          customer_id = ?,
          customer_organization_name = ?,
          owner_name = ?,
          phone = ?,
          alternative_phone = ?,
          official_phone = ?,
          address = ?,
          area_id = ?,
          nid_number = ?,
          customer_type = ?,
          special_note = ?,
          credit_limit = ?,
          updated_by = ?,
          updated_at = CURRENT_TIMESTAMP,
          customer_image = ?,
          nid_picture = ?
        WHERE id = ?
      `;
  
      const [result] = await db.execute(query, [
        customer_id,
        customer_organization_name,
        owner_name,
        phone,
        alternative_phone,
        official_phone,
        address,
        area_id,
        nid_number,
        customer_type,
        special_note,
        credit_limit,
        updated_by,
        customerImageName ? `/assets/${customerImageName}` : singlecustomer[0].customer_image,
        nidImageName ? `/assets/${nidImageName}` : singlecustomer[0].nid_picture,
        customerId,
      ]);
  
      if (result.affectedRows === 0) {
        return NextResponse.json({
          status: 404,
          success: false,
          message: "Customer not found",
        });
      }
  
      return NextResponse.json({
        status: 200,
        success: true,
        message: "Customer updated successfully",
      });
    } catch (error) {
      return NextResponse.json({
        status: 500,
        success: false,
        message: "An error occurred while updating the customer.",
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

    const query = `DELETE FROM customer WHERE id = ?`;

    const [result] = await db.execute(query, [customerId]);

    if (result.affectedRows === 0) {
      return NextResponse.json({
        status: 404,
        success: false,
        message: "Customer not found",
      });
    }

    return NextResponse.json({
      status: 200,
      success: true,
      message: "Customer deleted successfully",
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
