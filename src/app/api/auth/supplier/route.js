export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import db from "../../../lib/db_connec";
import validateServerToken from "../server_validation";
import isValidRequestFromClient from "../client_validation";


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

    // Extract fields from form data
    //auto genarate supplier_id which will be like Sup0001, Sup0002, Sup0003
    const [lastSupplier] = await db.execute('SELECT supplier_id FROM supplier ORDER BY supplier_id DESC LIMIT 1');
    const lastSupplierId = lastSupplier.length > 0 ? lastSupplier[0].supplier_id : 'Sup000';
    const lastSupplierNumber = parseInt(lastSupplierId.substring(3), 10);
    const newSupplierNumber = (lastSupplierNumber + 1).toString().padStart(3, '0');
    const supplier_id = `Sup${newSupplierNumber}`;
    const supplier_organization_name = formData.get('supplier_organization_name');
    const owner_name = formData.get('owner_name');
    const phone = formData.get('phone');
    const alternative_phone = formData.get('alternative_phone');
    const initial_balance = formData.get('initial_balance');
    const address = formData.get('address');
    const area_id = formData.get('area_id');
    const nid_number = formData.get('nid_number');
    const special_note = formData.get('special_note');
    const created_by = formData.get('created_by');
    const supplier_type = formData.get('supplier_type');

    // Prepare SQL query
    const query = `
    INSERT INTO supplier (
      supplier_id, 
      supplier_organization_name, 
      owner_name, 
      supplier_image, 
      phone, 
      alternative_phone, 
      initial_balance, 
      remaining_balance,
      address, 
      area_id, 
      nid_number, 
      nid_picture, 
      special_note, 
      created_by,
      supplier_type
    ) VALUES (
      ?, 
      ?, 
      ?, 
      ?, 
      ?, 
      ?, 
      ?, 
      ?, 
      ?, 
      ?, 
      ?, 
      ?, 
      ?, 
      ?,
      ?
    )`;

    // Execute the query
    const [result] = await db.execute(query, [
      supplier_id, 
      supplier_organization_name, 
      owner_name || null, 
      null, //`/assets/${supPictureName}`
      phone, 
      alternative_phone||null, 
      initial_balance || 0, 
      initial_balance || 0, 
      address, 
      area_id, 
      nid_number||null, 
      null, //`/assets/${nidPictureName}`
      special_note, 
      created_by,
      supplier_type || null
    ]);

    // Return success response
    return NextResponse.json({
      status: 200,
      success: true,
      message: "New supplier added successfully",
      supplierId: result.insertId,
    });
  } catch (error) {
    console.error('Product creation error:', error);
    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while creating new supplier.",
      error: error.message,
    });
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

    const { searchParams } = new URL(req.url);
    const pageParam = searchParams.get("page");
    const page = pageParam ? parseInt(pageParam, 10) : null;
    const limit = 10;
    const offset = page ? (page - 1) * limit : null;

    const filterOrgName = searchParams.get("org_name");
    const filterName = searchParams.get("name");
    const filterPhone = searchParams.get("phone");
    const filterAreaId = searchParams.get("area_id");
    const supplierId = searchParams.get("id");
    const orgOrName = searchParams.get("orgOrName");

    // Base query
    let query = `
      SELECT 
          DISTINCT s.id,
          s.supplier_id,
          s.supplier_organization_name,
          s.owner_name,
          s.supplier_image,
          s.phone,
          s.alternative_phone,
          s.official_phone,
          s.initial_balance,
          s.remaining_balance,
          s.address,
          s.area_id,
          a.name AS area_name,
          s.nid_number,
          s.nid_picture,
          s.special_note,
          s.updated_by,
          s.updated_at,
          s.created_by,
          s.created_at,
          s.supplier_type,
          u.name AS created_by_name
      FROM supplier s
      LEFT JOIN area_info a ON a.id = s.area_id
      LEFT JOIN users u ON u.id = s.created_by
    `;

    // Dynamic filtering conditions
    const values = [];
    const conditions = [];

    if (orgOrName) {
      conditions.push(`(s.supplier_organization_name LIKE ? OR s.owner_name LIKE ?)`);
      values.push(`%${orgOrName}%`, `%${orgOrName}%`);
    }

    if (filterOrgName) {
      conditions.push(`s.supplier_organization_name LIKE ?`);
      values.push(`%${filterOrgName}%`);
    }

    if (filterName) {
      conditions.push(`s.owner_name LIKE ?`);
      values.push(`%${filterName}%`);
    }

    if (filterPhone) {
      conditions.push(`s.phone LIKE ?`);
      values.push(`%${filterPhone}%`);
    }

    if (filterAreaId) {
      conditions.push(`s.area_id = ?`);
      values.push(filterAreaId);
    }

    if (supplierId) {
      conditions.push(`s.id = ?`);
      values.push(supplierId);
    }

    // Apply WHERE clause if conditions exist
    if (conditions.length > 0) {
      query += ` WHERE ` + conditions.join(" AND ");
    }

    // Get filtered total for correct pagination.
    const countQuery = `
      SELECT COUNT(*) AS total
      FROM supplier s
      LEFT JOIN area_info a ON a.id = s.area_id
      ${conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : ""}
    `;
    const [countRows] = await db.query(countQuery, values);
    const filteredTotal = countRows?.[0]?.total || 0;

    // Order and pagination (if page is valid)
    query += ` ORDER BY s.id DESC`;
    if (page) {
      query += ` LIMIT ? OFFSET ?`;
      values.push(limit, offset);
    }

    const [rows] = await db.query(query, values);

    return NextResponse.json({
      status: 200,
      success: true,
      suppliers: rows,
      total: filteredTotal,
    });
  } catch (error) {
    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while fetching suppliers.",
      error: error.message,
    });
  }
}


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

    // Parse form data
    const formData = await req.formData();

    // Extract id from url /sup/id
    const { searchParams } = new URL(req.url);
    const supplier_id = Number(searchParams.get("id"));    
    
    if (!supplier_id) {
      return NextResponse.json({
        status: 400,
        success: false,
        message: "Supplier ID is required for update.",
      });
    }

    const supplier_organization_name = formData.get('supplier_organization_name');
    const owner_name = formData.get('owner_name');
    const phone = formData.get('phone');
    const alternative_phone = formData.get('alternative_phone');
    const initial_balance = formData.get('initial_balance');
    const address = formData.get('address');
    const area_id = formData.get('area_id');
    const nid_number = formData.get('nid_number');
    const special_note = formData.get('special_note');
    const updated_by = formData.get('updated_by');
    const supplier_type = formData.get('supplier_type');

    // Prepare SQL query for update
    const query = `
    UPDATE supplier SET
      supplier_organization_name = ?,
      owner_name = ?,
      phone = ?,
      alternative_phone = ?,
      initial_balance = ?,
      remaining_balance = ?,
      address = ?,
      area_id = ?,
      nid_number = ?,
      special_note = ?,
      updated_by = ?,
      supplier_type = ?
    WHERE id = ?`;

    // Execute the query
    const [result] = await db.execute(query, [
      supplier_organization_name,
      owner_name || null,
      phone,
      alternative_phone || null,
      initial_balance || 0,
      initial_balance || 0,
      address||null,
      area_id||null,
      nid_number || null,
      special_note,
      updated_by,
      supplier_type || null,
      supplier_id,
    ]);

    if (result.affectedRows === 0) {
      return NextResponse.json({
        status: 404,
        success: false,
        message: "Supplier not found or no changes made.",
      });
    }

    // Return success response
    return NextResponse.json({
      status: 200,
      success: true,
      message: "Supplier updated successfully",
    });
  } catch (error) {
    console.error('Supplier update error:', error);
    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while updating supplier.",
      error: error.message,
    });
  }
}


export async function DELETE(req) {
  try {
    const { searchParams } = new URL(req.url);
    const productId = parseInt(searchParams.get("id"));

    const query = `DELETE FROM supplier WHERE id = ?`;

    const [result] = await db.execute(query, [productId]);

    if (result.affectedRows === 0) {
      return NextResponse.json({
        status: 404,
        success: false,
        message: "Product not found",
      });
    }

    return NextResponse.json({
      status: 200,
      success: true,
      message: "Product deleted successfully",
    });
  } catch (error) {
    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred while deleting the product.",
      error: error.message,
    });
  }
}
