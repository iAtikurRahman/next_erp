export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import db from "../../../../../lib/db_connec";
import validateServerToken from "../../../server_validation";
import isValidRequestFromClient from "../../../client_validation";
import crypto from "crypto";

const ENCRYPTION_KEY = (process.env.SMS_ENCRYPTION_KEY || "sorna_sms_default_key_32bytes!!").slice(0, 32).padEnd(32, "0");
const IV_LENGTH = 16;

function encrypt(text) {
  if (!text) return "";
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv("aes-256-cbc", Buffer.from(ENCRYPTION_KEY), iv);
  const encrypted = Buffer.concat([cipher.update(String(text)), cipher.final()]);
  return iv.toString("hex") + ":" + encrypted.toString("hex");
}

function decrypt(text) {
  if (!text) return "";
  try {
    const [ivHex, encryptedHex] = String(text).split(":");
    if (!ivHex || !encryptedHex) return "";
    const iv = Buffer.from(ivHex, "hex");
    const encryptedText = Buffer.from(encryptedHex, "hex");
    const decipher = crypto.createDecipheriv("aes-256-cbc", Buffer.from(ENCRYPTION_KEY), iv);
    const decrypted = Buffer.concat([decipher.update(encryptedText), decipher.final()]);
    return decrypted.toString();
  } catch {
    return "";
  }
}

export async function GET(req) {
  try {
    const clientValidation = isValidRequestFromClient(req);
    if (!clientValidation.valid) {
      return NextResponse.json({ status: 401, success: false, message: clientValidation.message });
    }
    await validateServerToken();

    const [rows] = await db.execute("SELECT * FROM sms_gateway_config WHERE is_deleted = 0 LIMIT 1");
    if (!rows[0]) {
      return NextResponse.json({ status: 200, success: true, data: null });
    }
    const d = rows[0];
    return NextResponse.json({
      status: 200,
      success: true,
      data: {
        id: d.id,
        provider: d.provider_name || "",
        api_url: d.api_url || "",
        api_key: d.api_key || "",
        sender_id: d.sender_id || "",
        is_active: !d.is_deleted,
        api_userid: d.username || "",
        api_password: decrypt(d.api_password),
      },
    });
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

    const { provider, api_url, api_key, sender_id, is_active, created_by, updated_by, api_userid, api_password } = await req.json();
    const isDeleted = is_active ? 0 : 1;
    const now = new Date().toISOString().slice(0, 19).replace("T", " ");
    const encryptedPassword = encrypt(api_password || "");

    const [existing] = await db.execute("SELECT id FROM sms_gateway_config LIMIT 1");

    if (existing.length > 0) {
      await db.execute(
        "UPDATE sms_gateway_config SET provider_name=?, api_url=?, api_key=?, sender_id=?, is_deleted=?, updated_by=?, updated_at=?, username=?, api_password=? WHERE id=?",
        [provider || "", api_url || "", api_key || "", sender_id || "", isDeleted, updated_by || null, now, api_userid || "", encryptedPassword, existing[0].id]
      );
    } else {
      await db.execute(
        "INSERT INTO sms_gateway_config (provider_name, api_url, api_key, sender_id, is_deleted, created_by, created_at, updated_by, updated_at, username, api_password) VALUES (?,?,?,?,?,?,?,?,?,?,?)",
        [provider || "", api_url || "", api_key || "", sender_id || "", isDeleted, created_by || null, now, updated_by || null, now, api_userid || "", encryptedPassword]
      );
    }

    return NextResponse.json({ status: 200, success: true, message: "SMS configuration saved successfully." });
  } catch (error) {
    return NextResponse.json({ status: 500, success: false, message: error.message });
  }
}
