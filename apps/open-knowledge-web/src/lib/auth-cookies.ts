import type { AuthResponseDto, ClientAuthSession } from "@ecosystem/contracts";
import { NextResponse } from "next/server";

export const REFRESH_TOKEN_COOKIE_NAME = "ecosystem_refresh_token";
const SEVEN_DAYS_SECONDS = 7 * 24 * 60 * 60;

export function isHttpsRequest(request?: Request): boolean {
  if (!request) {
    return false;
  }

  const forwardedProto = request.headers.get("x-forwarded-proto");
  if (forwardedProto) {
    return forwardedProto.split(",")[0]?.trim().toLowerCase() === "https";
  }

  return request.url.startsWith("https://");
}

export function toClientSession(auth: AuthResponseDto): ClientAuthSession {
  return {
    accessToken: auth.accessToken,
    expiresAt: auth.expiresAt,
    user: auth.user
  };
}

export function setRefreshTokenCookie(
  response: NextResponse,
  refreshToken: string,
  request?: Request
): void {
  response.cookies.set(REFRESH_TOKEN_COOKIE_NAME, refreshToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: isHttpsRequest(request),
    path: "/",
    maxAge: SEVEN_DAYS_SECONDS
  });
}

export function clearRefreshTokenCookie(response: NextResponse, request?: Request): void {
  response.cookies.set(REFRESH_TOKEN_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: isHttpsRequest(request),
    path: "/",
    maxAge: 0
  });
}
