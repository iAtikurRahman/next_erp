export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import db from "../../../../lib/db_connec";
import validateServerToken from "../../server_validation";
import isValidRequestFromClient from "../../client_validation";

export async function GET(req) {
  try {
    const clientValidation = isValidRequestFromClient(req);
    if (!clientValidation.valid) {
      return NextResponse.json({ status: 401, success: false, message: clientValidation.message });
    }

    await validateServerToken();

    const [rows] = await db.query(`
      SELECT COLUMN_TYPE
      FROM INFORMATION_SCHEMA.COLUMNS
      WHERE TABLE_SCHEMA = DATABASE()
        AND TABLE_NAME = 'expenditure'
        AND COLUMN_NAME = 'type'
    `);

    if (!rows || rows.length === 0) {
      return NextResponse.json({ status: 404, success: false, message: "Column not found." });
    }

    const columnType = rows[0].COLUMN_TYPE; // e.g. enum('Maintenance','Labor','Others')
    const types = columnType
      .replace(/^enum\(/i, "")
      .replace(/\)$/, "")
      .split(",")
      .map((v) => v.replace(/'/g, "").trim());

    return NextResponse.json({ status: 200, success: true, types });
  } catch (error) {
    return NextResponse.json({ status: 500, success: false, message: error.message });
  }
}
