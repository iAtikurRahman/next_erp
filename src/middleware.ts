import { NextRequest, NextResponse } from "next/server";
import { jwtVerify, SignJWT } from "jose";

const JWT_SECRET = process.env.JWT_SECRET;

const redirectToLogin = (req: NextRequest) => {
  const loginUrl = req.nextUrl.clone();
  loginUrl.pathname = "/";
  loginUrl.searchParams.set("next", req.nextUrl.pathname);

  const response = NextResponse.redirect(loginUrl);
  response.cookies.delete("auth_token");
  response.cookies.delete("refresh_token");
  return response;
};

export async function middleware(req: NextRequest) {
  if (!JWT_SECRET) return redirectToLogin(req);

  const secret = new TextEncoder().encode(JWT_SECRET);
  const authToken = req.cookies.get("auth_token")?.value;
  const refreshToken = req.cookies.get("refresh_token")?.value;

  const cookieOptions = {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    maxAge: 60 * 60, // 1h
    path: "/",
  };

  // 1. Access token still valid — renew refresh_token to slide the 1h window
  if (authToken) {
    try {
      await jwtVerify(authToken, secret);

      if (refreshToken) {
        try {
          const { payload } = await jwtVerify(refreshToken, secret);
          const newRefreshToken = await new SignJWT({
            id: payload.id,
            access_id: payload.access_id,
            access_role: payload.access_role,
            name: payload.name,
            picture: payload.picture,
          })
            .setProtectedHeader({ alg: "HS256" })
            .setExpirationTime("1h")
            .sign(secret);
          const response = NextResponse.next();
          response.cookies.set("refresh_token", newRefreshToken, cookieOptions);
          return response;
        } catch {
          // refresh_token invalid — still allow (auth_token is valid)
        }
      }

      return NextResponse.next();
    } catch {
      // auth_token expired — fall through to refresh
    }
  }

  // 2. Access token expired — try refresh_token
  if (refreshToken) {
    try {
      const { payload } = await jwtVerify(refreshToken, secret);

      const tokenPayload = {
        id: payload.id,
        access_id: payload.access_id,
        access_role: payload.access_role,
        name: payload.name,
        picture: payload.picture,
      };

      const newAuthToken = await new SignJWT(tokenPayload)
        .setProtectedHeader({ alg: "HS256" })
        .setExpirationTime("1h")
        .sign(secret);

      const newRefreshToken = await new SignJWT(tokenPayload)
        .setProtectedHeader({ alg: "HS256" })
        .setExpirationTime("1h")
        .sign(secret);

      const response = NextResponse.next();
      response.cookies.set("auth_token", newAuthToken, cookieOptions);
      response.cookies.set("refresh_token", newRefreshToken, cookieOptions);
      return response;
    } catch {
      return redirectToLogin(req);
    }
  }

  return redirectToLogin(req);
}

export const config = {
  matcher: ["/module/:path*", "/dashboard/:path*", "/profile/:path*"],
};
