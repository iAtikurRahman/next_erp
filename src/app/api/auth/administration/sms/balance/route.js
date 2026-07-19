export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import db from "../../../../../lib/db_connec";
import validateServerToken from "../../../server_validation";
import isValidRequestFromClient from "../../../client_validation";
import crypto from "crypto";

const ENCRYPTION_KEY = (process.env.SMS_ENCRYPTION_KEY || "sorna_sms_default_key_32bytes!!").slice(0, 32).padEnd(32, "0");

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
    const config = rows[0];
    if (!config || !config.api_url) {
      return NextResponse.json({ status: 400, success: false, message: "SMS gateway not configured." });
    }

    const username = config.username || "";
    const password = decrypt(config.api_password);

    const params = new URLSearchParams({ user: username, password });
    const apiOrigin = new URL(config.api_url).origin;
    const balanceUrl = `${apiOrigin}/balance?${params.toString()}`;

    console.log("[SMS Balance] URL:", balanceUrl);

    const response = await fetch(balanceUrl, { method: "GET", cache: "no-store" });
    const result = await response.text();

    console.log("[SMS Balance] Raw response:", result);

    // Parse JSON response and extract "AVAILABLE BALANCE =" key
    let balance = null;
    try {
      const json = JSON.parse(result);
      const balanceValue = json["AVAILABLE BALANCE ="];
      if (balanceValue !== undefined) balance = parseFloat(balanceValue);
    } catch {}

    if (balance === null) {
      return NextResponse.json(
        { status: 200, success: false, message: "Balance not found in response.", url: balanceUrl, raw: result },
        { headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
      );
    }

    return NextResponse.json(
      { status: 200, success: true, balance, raw: result },
      { headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
    );
  } catch (error) {
    return NextResponse.json({ status: 500, success: false, message: error.message });
  }
}
