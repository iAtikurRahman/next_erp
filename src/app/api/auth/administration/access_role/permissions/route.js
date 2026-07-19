export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import db from "../../../../../lib/db_connec";
import validateServerToken from "../../../server_validation";
import isValidRequestFromClient from "../../../client_validation";

// GET permissions for a specific access role
// Query params: ?access_id=X
export async function GET(req) {
  try {
    const clientValidation = await isValidRequestFromClient(req);
    if (!clientValidation.valid) {
      return NextResponse.json(
        { success: false, message: clientValidation.message },
        { status: 401 }
      );
    }

    await validateServerToken();

    const { searchParams } = new URL(req.url);
    const access_id = searchParams.get("access_id");

    if (!access_id) {
      return NextResponse.json(
        { success: false, message: "access_id is required." },
        { status: 400 }
      );
    }

    // Ensure the permissions table exists
    await db.execute(`
      CREATE TABLE IF NOT EXISTS access_role_permissions (
        id INT PRIMARY KEY AUTO_INCREMENT,
        access_id INT NOT NULL,
        module_key VARCHAR(100) NOT NULL,
        sub_module_key VARCHAR(100) NOT NULL DEFAULT '',
        can_see TINYINT(1) DEFAULT 0,
        can_add TINYINT(1) DEFAULT 0,
        can_edit TINYINT(1) DEFAULT 0,
        can_delete TINYINT(1) DEFAULT 0,
        updated_by INT,
        updated_at DATETIME,
        created_by INT,
        created_at DATETIME,
        UNIQUE KEY unique_permission (access_id, module_key, sub_module_key)
      )
    `);

    const [rows] = await db.execute(
      `SELECT module_key, sub_module_key, can_see, can_add, can_edit, can_delete
       FROM access_role_permissions
       WHERE access_id = ?`,
      [access_id]
    );

    return NextResponse.json(
      { success: true, data: rows },
      { status: 200 }
    );
  } catch (error) {
    console.error("Error fetching permissions:", error);
    return NextResponse.json(
      { success: false, message: "Failed to fetch permissions.", error: error.message },
      { status: 500 }
    );
  }
}

// POST - Save/update all permissions for a role (replaces existing ones)
// Body: { access_id, permissions: [{ module_key, sub_module_key, can_see, can_add, can_edit, can_delete }], updated_by }
export async function POST(req) {
  const connection = await db.getConnection();
  try {
    const clientValidation = isValidRequestFromClient(req);
    if (!clientValidation.valid) {
      connection.release();
      return NextResponse.json(
        { success: false, message: clientValidation.message },
        { status: 401 }
      );
    }

    await validateServerToken();

    const body = await req.json();
    const { access_id, permissions, updated_by } = body;

    if (!access_id || !Array.isArray(permissions)) {
      connection.release();
      return NextResponse.json(
        { success: false, message: "access_id and permissions array are required." },
        { status: 400 }
      );
    }

    // Ensure the permissions table exists
    await connection.execute(`
      CREATE TABLE IF NOT EXISTS access_role_permissions (
        id INT PRIMARY KEY AUTO_INCREMENT,
        access_id INT NOT NULL,
        module_key VARCHAR(100) NOT NULL,
        sub_module_key VARCHAR(100) NOT NULL DEFAULT '',
        can_see TINYINT(1) DEFAULT 0,
        can_add TINYINT(1) DEFAULT 0,
        can_edit TINYINT(1) DEFAULT 0,
        can_delete TINYINT(1) DEFAULT 0,
        updated_by INT,
        updated_at DATETIME,
        created_by INT,
        created_at DATETIME,
        UNIQUE KEY unique_permission (access_id, module_key, sub_module_key)
      )
    `);

    await connection.beginTransaction();

    // Delete existing permissions for this role
    await connection.execute(
      `DELETE FROM access_role_permissions WHERE access_id = ?`,
      [access_id]
    );

    // Insert new permissions one by one to avoid bulk-insert syntax issues
    if (permissions.length > 0) {
      const insertQuery = `
        INSERT INTO access_role_permissions
        (access_id, module_key, sub_module_key, can_see, can_add, can_edit, can_delete, updated_by, updated_at, created_by, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, NOW(), ?, NOW())
      `;
      for (const p of permissions) {
        await connection.execute(insertQuery, [
          access_id,
          p.module_key,
          p.sub_module_key || "",
          p.can_see ? 1 : 0,
          p.can_add ? 1 : 0,
          p.can_edit ? 1 : 0,
          p.can_delete ? 1 : 0,
          updated_by || null,
          updated_by || null,
        ]);
      }
    }

    await connection.commit();
    connection.release();

    return NextResponse.json(
      { success: true, message: "Permissions saved successfully." },
      { status: 200 }
    );
  } catch (error) {
    await connection.rollback();
    connection.release();
    console.error("Error saving permissions:", error);
    return NextResponse.json(
      { success: false, message: "Failed to save permissions.", error: error.message },
      { status: 500 }
    );
  }
}
