import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { clearRefreshTokenCookie, REFRESH_TOKEN_COOKIE_NAME } from "@/lib/auth-cookies";
import { buildAuthenticatedBffResponse } from "@/lib/bff-auth";
import { createServerApiClient } from "@/lib/server-api";

export async function POST(request: Request) {
  const cookieStore = await cookies();
  const refreshToken = cookieStore.get(REFRESH_TOKEN_COOKIE_NAME)?.value;

  if (!refreshToken) {
    return NextResponse.json({ authenticated: false, session: null }, { status: 200 });
  }

  try {
    const serverClient = createServerApiClient();
    const auth = await serverClient.auth.refresh({ refreshToken }, { cache: "no-store" });
    return buildAuthenticatedBffResponse(auth, 200, request);
  } catch {
    const response = NextResponse.json({ authenticated: false, session: null }, { status: 401 });
    clearRefreshTokenCookie(response, request);
    return response;
  }
}
