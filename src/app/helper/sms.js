import db from "../lib/db_connec";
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

export const fmtSmsAmount = (v) => {
  const n = Number(v) || 0;
  if (n % 1 === 0) return n.toLocaleString('en-US');
  return n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

/**
 * Send SMS using configured gateway
 * @param {string} phone - recipient phone number
 * @param {string} moduleName - module key (e.g. "sale")
 * @param {Object} variables - placeholder values e.g. { total_amount, due_amount, invoice_no }
 */
export async function sendModuleSms(phone, moduleName, variables = {}) {
  try {
    // 1. Fetch active SMS gateway config
    const [configRows] = await db.execute(
      "SELECT * FROM sms_gateway_config WHERE is_deleted = 0 LIMIT 1"
    );
    const config = configRows[0];
    if (!config || !config.api_url) {
      console.log("[SMS] No active gateway config found.");
      return;
    }

    // 2. Fetch active template for this module
    const [templateRows] = await db.execute(
      "SELECT * FROM sms_templates WHERE module = ? AND is_deleted = 0 LIMIT 1",
      [moduleName]
    );
    const template = templateRows[0];
    if (!template || !template.message_body) {
      console.log(`[SMS] No active template found for module: ${moduleName}`);
      return;
    }

    // 3. Replace placeholders in message body
    let message = template.message_body;
    for (const [key, value] of Object.entries(variables)) {
      message = message.replaceAll(`{${key}}`, value ?? "");
    }

    // 4. Decrypt credentials
    const username = config.username || "";
    const password = decrypt(config.api_password);

    // 5. Build GET URL with query parameters
    const params = new URLSearchParams({
      user: username,
      password: password,
      to: phone,
      text: message,
    });

    const fullUrl = `${config.api_url}?${params.toString()}`;

    console.log("[SMS] ======= SMS REQUEST DEBUG =======");
    console.log("[SMS] URL:", fullUrl);
    console.log("[SMS] ====================================");

    const response = await fetch(fullUrl, { method: "GET" });

    const result = await response.text();
    console.log(`[SMS] Sent to ${phone} via ${config.provider_name}. Response:`, result);
  } catch (err) {
    console.error("[SMS] Failed to send SMS:", err.message);
  }
}
