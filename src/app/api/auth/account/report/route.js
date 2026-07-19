export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import db from "../../../../lib/db_connec";
import validateServerToken from "../../server_validation";
import isValidRequestFromClient from "../../client_validation";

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
      const page = parseInt(searchParams.get("page"), 10) || 1;
      const flag = searchParams.get("flag")
    //   const time_range = searchParams.get("time_range")
    //   const start_date = searchParams.get("start_date")
    //   const end_date = searchParams.get("end_date")
    //   const search = searchParams.get("search")

      const limit = 10;
      const offset = (page - 1) * limit;

      let rows = [];

    switch (flag) {
      case "customer":
        [rows] = await db.query("SELECT * FROM customer LIMIT ? OFFSET ?", [limit, offset]);
        break;
      case "supplier":
        [rows] = await db.query("SELECT * FROM supplier LIMIT ? OFFSET ?", [limit, offset]);
        break;
      case "sale":
        [rows] = await db.query("SELECT * FROM sale LIMIT ? OFFSET ?", [limit, offset]);
        break;
      case "production":
        [rows] = await db.query("SELECT * FROM production LIMIT ? OFFSET ?", [limit, offset]);
        break;
      default:
        return NextResponse.json({
          status: 400,
          success: false,
          message: "Invalid flag value provided.",
        });
    }     
  
      return NextResponse.json({
        status: 200,
        success: true,
        data: rows,
      });
    } catch (error) {
      console.error("Error while fetching payments:", error);
      return NextResponse.json({
        status: 500,
        success: false,
        message: "An error occurred while fetching payments.",
        error: error.message,
      });
    }
  } 