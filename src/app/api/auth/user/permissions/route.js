export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { jwtVerify } from "jose";
import db from "../../../../lib/db_connec";

const JWT_SECRET = process.env.JWT_SECRET;

export async function GET(req) {
  try {
    const cookieHeader = req.headers.get("cookie") || "";
    const authCookie = cookieHeader
      .split(";")
      .map((c) => c.trim())
      .find((c) => c.startsWith("auth_token="));

    if (!authCookie || !JWT_SECRET) {
      return NextResponse.json({ success: false, permissions: [], access_role: "" });
    }

    const token = authCookie.split("=")[1];
    const { payload } = await jwtVerify(token, new TextEncoder().encode(JWT_SECRET));

    const accessId = payload.access_id;
    const accessRole = payload.access_role || "";

    if (!accessId) {
      return NextResponse.json({ success: true, permissions: [], access_role: accessRole });
    }

    // Ensure access_role_permissions table exists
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
        updated_by INT DEFAULT NULL,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        UNIQUE KEY unique_perm (access_id, module_key, sub_module_key)
      )
    `);

    const [rows] = await db.execute(
      `SELECT module_key, sub_module_key, can_see, can_add, can_edit, can_delete
       FROM access_role_permissions
       WHERE access_id = ?`,
      [accessId]
    );

    return NextResponse.json({
      success: true,
      permissions: rows,
      access_role: accessRole,
    });
  } catch (error) {
    return NextResponse.json({
      success: false,
      permissions: [],
      access_role: "",
      error: error.message,
    });
  }
}
