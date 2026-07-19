import { NextResponse } from "next/server";

export async function POST() {
  const response = NextResponse.json({
    status: 200,
    success: true,
    message: "Logged out successfully",
  });

  const clearOptions = {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 0,
    path: "/",
  };

  response.cookies.set("auth_token", "", clearOptions);
  response.cookies.set("refresh_token", "", clearOptions);

  return response;
}
