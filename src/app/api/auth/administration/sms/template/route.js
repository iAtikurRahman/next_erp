export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import db from "../../../../../lib/db_connec";
import validateServerToken from "../../../server_validation";
import isValidRequestFromClient from "../../../client_validation";

export async function GET(req) {
  try {
    const clientValidation = isValidRequestFromClient(req);
    if (!clientValidation.valid) {
      return NextResponse.json({ status: 401, success: false, message: clientValidation.message });
    }
    await validateServerToken();

    const { searchParams } = new URL(req.url);
    if (searchParams.get("modules") === "true") {
      const [cols] = await db.execute(
        "SELECT COLUMN_TYPE FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'sms_templates' AND COLUMN_NAME = 'module'"
      );
      const raw = cols[0]?.COLUMN_TYPE || "";
      const values = raw.replace(/^enum\(|\)$/g, "").split(",").map((v) => v.replace(/'/g, "").trim()).filter(Boolean);
      return NextResponse.json({ status: 200, success: true, data: values });
    }

    const [rows] = await db.execute("SELECT * FROM sms_templates WHERE is_deleted = 0 ORDER BY id DESC");
    const data = rows.map((r) => ({ ...r, is_active: !r.is_deleted }));
    return NextResponse.json({ status: 200, success: true, data });
  } catch (error) {
    return NextResponse.json({ status: 500, success: false, message: error.message });
  }
}

export async function POST(req) {
  try {
    const clientValidation = isValidRequestFromClient(req);
    if (!clientValidation.valid) {
      return NextResponse.json({ status: 401, success: false, message: clientValidation.message });
    }
    await validateServerToken();

    const { template_name, module, message_body, is_active, created_by, updated_by } = await req.json();

    if (!template_name || !message_body) {
      return NextResponse.json({ status: 400, success: false, message: "Template name and message body are required." });
    }

    if (module) {
      const [existing] = await db.execute(
        "SELECT id FROM sms_templates WHERE module = ? AND is_deleted = 0 LIMIT 1",
        [module]
      );
      if (existing.length > 0) {
        return NextResponse.json({ status: 400, success: false, message: `"${module}" module-এর জন্য ইতিমধ্যে একটি template আছে। একই module-এ একাধিক template যোগ করা যাবে না।` });
      }
    }

    const isDeleted = is_active === false ? 1 : 0;
    const now = new Date().toISOString().slice(0, 19).replace("T", " ");

    await db.execute(
      "INSERT INTO sms_templates (template_name, module, message_body, is_deleted, created_by, created_at, updated_by, updated_at) VALUES (?,?,?,?,?,?,?,?)",
      [template_name, module || null, message_body, isDeleted, created_by || null, now, updated_by || null, now]
    );

    return NextResponse.json({ status: 200, success: true, message: "Template created successfully." });
  } catch (error) {
    return NextResponse.json({ status: 500, success: false, message: error.message });
  }
}

export async function PUT(req) {
  try {
    const clientValidation = isValidRequestFromClient(req);
    if (!clientValidation.valid) {
      return NextResponse.json({ status: 401, success: false, message: clientValidation.message });
    }
    await validateServerToken();

    const { id, template_name, module, message_body, is_active, updated_by } = await req.json();

    if (!id) {
      return NextResponse.json({ status: 400, success: false, message: "ID is required." });
    }
    const isDeleted = is_active ? 0 : 1;
    const now = new Date().toISOString().slice(0, 19).replace("T", " ");

    await db.execute(
      "UPDATE sms_templates SET template_name=?, module=?, message_body=?, is_deleted=?, updated_by=?, updated_at=? WHERE id=?",
      [template_name, module || null, message_body, isDeleted, updated_by || null, now, id]
    );

    return NextResponse.json({ status: 200, success: true, message: "Template updated successfully." });
  } catch (error) {
    return NextResponse.json({ status: 500, success: false, message: error.message });
  }
}

export async function DELETE(req) {
  try {
    const clientValidation = isValidRequestFromClient(req);
    if (!clientValidation.valid) {
      return NextResponse.json({ status: 401, success: false, message: clientValidation.message });
    }
    await validateServerToken();

    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json({ status: 400, success: false, message: "ID is required." });
    }

    await db.execute("UPDATE sms_templates SET is_deleted=1 WHERE id=?", [id]);
    return NextResponse.json({ status: 200, success: true, message: "Template deleted successfully." });
  } catch (error) {
    return NextResponse.json({ status: 500, success: false, message: error.message });
  }
}
