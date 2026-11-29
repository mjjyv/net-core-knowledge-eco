import { EcosystemApiError, type AuthResponseDto } from "@ecosystem/contracts";
import { NextResponse } from "next/server";
import { setRefreshTokenCookie, toClientSession } from "./auth-cookies";

export function buildAuthenticatedBffResponse(
  auth: AuthResponseDto,
  status = 200,
  request?: Request
): NextResponse {
  const response = NextResponse.json(
    {
      authenticated: true,
      session: toClientSession(auth)
    },
    { status }
  );

  setRefreshTokenCookie(response, auth.refreshToken, request);
  return response;
}

export function buildBffErrorResponse(error: unknown, fallbackMessage: string): NextResponse {
  if (error instanceof EcosystemApiError) {
    return NextResponse.json(
      error.problem ?? {
        status: error.statusCode,
        title: fallbackMessage,
        detail: error.message
      },
      { status: error.statusCode }
    );
  }

  return NextResponse.json(
    {
      status: 502,
      title: fallbackMessage,
      detail: error instanceof Error ? error.message : "Không thể kết nối tới máy chủ ASP.NET Core WebAPI."
    },
    { status: 502 }
  );
}
