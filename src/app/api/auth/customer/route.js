export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import fs from "fs/promises";
import path from "path";
import db from "../../../lib/db_connec";
import validateServerToken from "../server_validation";
import isValidRequestFromClient from "../client_validation";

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
    const customer_organization_name = formData.get(
      "customer_organization_name"
    );
    const owner_name = formData.get("owner_name");
    const phone = formData.get("phone");
    const alternative_phone = formData.get("alternative_phone");
    const initial_balance = formData.get("initial_balance");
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
      await fs.writeFile(
        customerImagePath,
        Buffer.from(await customer_image.arrayBuffer())
      );
    }

    if (nidImageName) {
      const nidImagePath = path.join(uploadDir, nidImageName);
      await fs.writeFile(
        nidImagePath,
        Buffer.from(await nid_picture.arrayBuffer())
      );
    }

    const query = `
      INSERT INTO customer (
        customer_id,
        customer_organization_name,
        owner_name,
        customer_image,
        phone,
        alternative_phone,
        initial_balance,
        remaining_balance,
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
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
    `;

    const [result] = await db.execute(query, [
      customer_id,
      customer_organization_name,
      owner_name,
      customerImageName ? `/assets/${customerImageName}` : null,
      phone,
      alternative_phone || null,
      initial_balance || 0,
      initial_balance || 0,
      address,
      area_id,
      nid_number || null,
      nidImageName ? `/assets/${nidImageName}` : null,
      customer_type,
      special_note || null,
      credit_limit || 0,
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

export async function GET(req) {
  try {
    // ✅ Client validation
    const clientValidation = isValidRequestFromClient(req);
    if (!clientValidation.valid) {
      return NextResponse.json({
        status: 401,
        success: false,
        message: clientValidation.message,
      });
    }

    // ✅ Server validation
    await validateServerToken();

    // ✅ Extract query params
    const { searchParams } = new URL(req.url);
    const page = searchParams.get("page") ? parseInt(searchParams.get("page"), 10) : null;
    const id = parseInt(searchParams.get("id"), 10);
    const filterName = searchParams.get("name");
    const filterOrgName = searchParams.get("org_name");
    const filterOrgorName = searchParams.get("orgOrName");
    const filterPhone = searchParams.get("phone");
    const filterAreaId = searchParams.get("area_id");
    const filterAreaName = searchParams.get("area_name");

    const limit = 10;
    const offset = page ? (page - 1) * limit : null;

    // ✅ Dynamic conditions
    const conditions = [];
    const values = [];

    if (id) {
      conditions.push(`c.id = ?`);
      values.push(id);
    }

    if (filterName) {
      conditions.push(`c.owner_name LIKE ?`);
      values.push(`%${filterName}%`);
    }

    if (filterOrgorName) {
      conditions.push(`(c.owner_name LIKE ? OR c.customer_organization_name LIKE ?)`);
      values.push(`%${filterOrgorName}%`, `%${filterOrgorName}%`);
    }

    if (filterOrgName) {
      conditions.push(`c.customer_organization_name LIKE ?`);
      values.push(`%${filterOrgName}%`);
    }

    if (filterPhone) {
      conditions.push(`(c.phone LIKE ? OR c.alternative_phone LIKE ? OR c.official_phone LIKE ?)`);
      values.push(`%${filterPhone}%`, `%${filterPhone}%`, `%${filterPhone}%`);
    }

    if (filterAreaId) {
      conditions.push(`c.area_id = ?`);
      values.push(filterAreaId);
    }

    if (filterAreaName) {
      conditions.push(`a.name LIKE ?`);
      values.push(`%${filterAreaName}%`);
    }

    // ✅ WHERE clause
    let whereClause = "";
    if (conditions.length > 0) {
      whereClause = `WHERE ` + conditions.join(" AND ");
    }

    // ✅ Main query
    let query = `
      SELECT
        c.id,
        c.customer_id,
        c.customer_organization_name,
        c.owner_name,
        c.customer_image,
        c.phone,
        c.alternative_phone,
        c.official_phone,
        c.initial_balance,
        c.remaining_balance,
        c.address,
        c.area_id,
        a.name AS area_name,
        c.nid_number,
        c.nid_picture,
        c.customer_type,
        c.credit_limit,
        c.special_note,
        c.updated_by,
        c.updated_at,
        c.created_by,
        c.created_at,
        u.name AS created_by_name
      FROM customer c
      LEFT JOIN area_info AS a ON c.area_id = a.id
      LEFT JOIN users u ON u.id = c.created_by
      ${whereClause}
      ORDER BY c.id DESC
    `;

    // ✅ Build values array for main query
    const queryValues = [...values];

    // ✅ Pagination only if `page` provided
    if (page && page > 0) {
      query += ` LIMIT ? OFFSET ?`;
      queryValues.push(limit, offset);
    }

    // ✅ Count query (respects filters!)
    let countQuery = `
      SELECT COUNT(*) as total_count
      FROM customer c
      LEFT JOIN area_info AS a ON c.area_id = a.id
      ${whereClause}
    `;
    const [countRows] = await db.query(countQuery, values);

    // ✅ Execute data query
    const [rows] = await db.query(query, queryValues);

    return NextResponse.json({
      status: 200,
      success: true,
      total: countRows[0].total_count,
      page: page || null,
      limit: page ? limit : null,
      customers: rows,
    });

  } catch (error) {
    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while fetching customers.",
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
    const [singlecustomer] = await db.execute(
      `SELECT * FROM customer WHERE id = ?`,
      [customerId]
    );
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
    const customer_organization_name = formData.get(
      "customer_organization_name"
    );
    const owner_name = formData.get("owner_name");
    const phone = formData.get("phone");
    const alternative_phone = formData.get("alternative_phone");
    const official_phone = formData.get("official_phone");
    const initial_balance = formData.get("initial_balance");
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
      const oldCustomerImagePath = path.join(
        process.cwd(),
        "public",
        oldCustomerImage
      );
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

    const customerImageName =
      customer_image && customer_image.size > 0
        ? `${Date.now()}_customer_${customer_image.name}`
        : null;
    const nidImageName =
      nid_picture && nid_picture.size > 0
        ? `${Date.now()}_nid_${nid_picture.name}`
        : null;

    if (customerImageName) {
      const customerImagePath = path.join(uploadDir, customerImageName);
      await fs.writeFile(
        customerImagePath,
        Buffer.from(await customer_image.arrayBuffer())
      );
    }

    if (nidImageName) {
      const nidImagePath = path.join(uploadDir, nidImageName);
      await fs.writeFile(
        nidImagePath,
        Buffer.from(await nid_picture.arrayBuffer())
      );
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
          initial_balance = ?,
          remaining_balance = ?,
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
      alternative_phone || null,
      official_phone || null,
      initial_balance || 0,
      initial_balance || 0,
      address,
      area_id,
      nid_number,
      customer_type,
      special_note || null,
      credit_limit || 0,
      updated_by,
      customerImageName
        ? `/assets/${customerImageName}`
        : singlecustomer[0].customer_image,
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
    console.error("Customer update error:", error);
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
