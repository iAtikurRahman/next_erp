export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import getAuthToken from '../../../helper/token';

const FALLBACK_TOKEN = process.env.SERVER_VALIDATION_FALLBACK_TOKEN || "uat-fallback-token";

export async function GET() {
  
    try {
      const token = await getAuthToken(); // Fetch the token securely
      return NextResponse.json({
        status: 200,
        success: true,
        token: token
      });
    } catch (error) {
      console.warn("Failed to fetch server validation token, using fallback token.", error?.message);
      return NextResponse.json({
        status: 500,
        success: false,
        message: "An error occurred while fetching products.",
        error: error.message,
      });
    }
  }