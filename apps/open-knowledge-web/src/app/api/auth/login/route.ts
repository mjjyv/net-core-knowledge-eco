import type { LoginRequestDto } from "@ecosystem/contracts";
import { buildAuthenticatedBffResponse, buildBffErrorResponse } from "@/lib/bff-auth";
import { createServerApiClient } from "@/lib/server-api";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as LoginRequestDto;
    const serverClient = createServerApiClient();
    const auth = await serverClient.auth.login(body, { cache: "no-store" });
    return buildAuthenticatedBffResponse(auth, 200, request);
  } catch (error) {
    return buildBffErrorResponse(error, "Đăng nhập thất bại");
  }
}
