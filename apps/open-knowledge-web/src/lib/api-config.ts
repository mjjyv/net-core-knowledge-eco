export const DEFAULT_BACKEND_URL = "http://localhost:5086";

/**
 * URL công khai tuyệt đối dùng cho WebSocket (SignalR) và tài nguyên cần host trực tiếp.
 */
export function getPublicApiBaseUrl(): string {
  if (process.env.NEXT_PUBLIC_API_BASE_URL) {
    return process.env.NEXT_PUBLIC_API_BASE_URL.replace(/\/+$/, "");
  }
  if (typeof document !== "undefined") {
    const runtimeBase = document.documentElement.dataset.apiBase;
    if (runtimeBase) {
      return runtimeBase.replace(/\/+$/, "");
    }
  }
  return DEFAULT_BACKEND_URL.replace(/\/+$/, "");
}

/**
 * Base URL cho REST API chạy trên trình duyệt: mặc định dùng cùng origin ("" -> /api/v1/...)
 * qua Next.js rewrites để tránh lỗi CORS giữa localhost và 127.0.0.1.
 */
export function getClientApiBaseUrl(): string {
  return (process.env.NEXT_PUBLIC_API_BASE_URL || "").replace(/\/+$/, "");
}

/**
 * URL nội bộ dùng cho Next.js Server Components & Route Handlers (BFF).
 */
export function getInternalApiBaseUrl(): string {
  return (
    process.env.API_INTERNAL_BASE_URL ||
    process.env.NEXT_PUBLIC_API_BASE_URL ||
    DEFAULT_BACKEND_URL
  ).replace(/\/+$/, "");
}
