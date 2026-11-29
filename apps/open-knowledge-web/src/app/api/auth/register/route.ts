import type { UserRegisterDto } from "@ecosystem/contracts";
import { buildAuthenticatedBffResponse, buildBffErrorResponse } from "@/lib/bff-auth";
import { createServerApiClient } from "@/lib/server-api";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as UserRegisterDto;
    const serverClient = createServerApiClient();
    const auth = await serverClient.auth.register(body, { cache: "no-store" });
    return buildAuthenticatedBffResponse(auth, 201, request);
  } catch (error) {
    return buildBffErrorResponse(error, "Đăng ký tài khoản thất bại");
  }
}
