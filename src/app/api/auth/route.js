import { NextResponse } from "next/server";
import jwt from "jsonwebtoken";
import db from "../../lib/db_connec";
import validateServerToken from "../auth/server_validation";
import isValidRequestFromClient from "../auth/client_validation";

const JWT_SECRET = process.env.JWT_SECRET;

export async function POST(req) {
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

    // Extracting data from the request body
    const { email, password } = await req.json();

    const [result] = await db.execute(
      `SELECT u.id, a.id AS access_id, a.name AS access_role, u.name, u.picture 
      FROM users AS u
      LEFT JOIN user_access_role AS uar ON uar.user_id = u.id
      LEFT JOIN access AS a ON a.id = uar.access_type_id
      WHERE uar.user_name = ? AND uar.password = ? AND uar.status = 'active'`,
      [email, password]
    );

    // Check credentials
    if (result && result[0] && result[0]?.access_role) {
      const user = result[0];
      const tokenPayload = {
        id: user.id,
        access_id: user.access_id,
        access_role: user.access_role,
        name: user.name,
        picture: user.picture,
      };

      const token = jwt.sign(tokenPayload, JWT_SECRET, { expiresIn: "1h" });
      const refreshToken = jwt.sign(tokenPayload, JWT_SECRET, { expiresIn: "1h" });

      const cookieOptions = {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: 60 * 60,
        path: "/",
      };

      const response = NextResponse.json({
        status: 200,
        success: true,
        token,
        message: `Login successful as ${user.access_role}`,
      });

      response.cookies.set("auth_token", token, cookieOptions);
      response.cookies.set("refresh_token", refreshToken, cookieOptions);

      return response;
    } else {
      return NextResponse.json({
        status: 200,
        success: false,
        token: null,
        message: "Login unsuccessful",
      });
    }
  } catch (error) {
    // Handle unexpected errors
    return NextResponse.json({
      status: 500,
      success: false,
      message: "An error occurred during the login process.",
    });
  }
}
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
      await validateServerToken(req);

      // Extracting data from the request param
      const { searchParams } = new URL(req.url);
      const token = searchParams.get("token");
      if (!token) {
        return NextResponse.json({
          status: 400,
          success: false,
          message: "Token query parameter is required.",
        });
      }

      const decodedToken = jwt.verify(token, JWT_SECRET);

      return NextResponse.json({
          status: 200,
          success: true,
          token: decodedToken,
          message: `here is the decoded token.`,
      });
  } catch (error) {
      // Handle unexpected errors
      return NextResponse.json({
          status: 401,
          success: false,
          message: "Token decoding failed or token expired.",
          error: error.message,
      });
  }
}
