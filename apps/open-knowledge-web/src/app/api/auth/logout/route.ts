import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { clearRefreshTokenCookie, REFRESH_TOKEN_COOKIE_NAME } from "@/lib/auth-cookies";
import { createServerApiClient } from "@/lib/server-api";

export async function POST(request: Request) {
  const cookieStore = await cookies();
  const refreshToken = cookieStore.get(REFRESH_TOKEN_COOKIE_NAME)?.value;
  const authHeader = request.headers.get("authorization");
  const accessToken = authHeader?.startsWith("Bearer ") ? authHeader.slice(7).trim() : null;

  if (refreshToken && accessToken) {
    try {
      const serverClient = createServerApiClient(accessToken);
      await serverClient.auth.logout({ refreshToken }, { cache: "no-store" });
    } catch {
      // Vẫn xóa cookie phía BFF dù token đã hết hạn hoặc bị thu hồi trước đó
    }
  }

  const response = NextResponse.json({ loggedOut: true }, { status: 200 });
  clearRefreshTokenCookie(response, request);
  return response;
}
