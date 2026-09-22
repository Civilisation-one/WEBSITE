import type { NextResponse } from "next/server";

type AuthCookieSession = {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
};

const REFRESH_MAX_AGE = 60 * 60 * 24 * 30;

export function normalizedAccessMaxAge(expiresIn: number): number {
  if (!Number.isFinite(expiresIn) || expiresIn <= 0) {
    throw new Error("Invalid access-token lifetime");
  }
  return Math.max(60, Math.min(Math.floor(expiresIn), 60 * 60 * 24));
}

export function setAuthCookies(response: NextResponse, session: AuthCookieSession) {
  const secure = process.env.NODE_ENV === "production";
  response.cookies.set("cv1_access_token", session.accessToken, {
    httpOnly: true,
    secure,
    sameSite: "lax",
    path: "/",
    maxAge: normalizedAccessMaxAge(session.expiresIn),
  });
  response.cookies.set("cv1_refresh_token", session.refreshToken, {
    httpOnly: true,
    secure,
    sameSite: "strict",
    path: "/api/auth",
    maxAge: REFRESH_MAX_AGE,
  });
}

export function clearAuthCookies(response: NextResponse) {
  const secure = process.env.NODE_ENV === "production";
  response.cookies.set("cv1_access_token", "", {
    httpOnly: true,
    secure,
    sameSite: "lax",
    path: "/",
    expires: new Date(0),
  });
  response.cookies.set("cv1_refresh_token", "", {
    httpOnly: true,
    secure,
    sameSite: "strict",
    path: "/api/auth",
    expires: new Date(0),
  });
}
