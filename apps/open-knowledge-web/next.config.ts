import type { NextConfig } from "next";

const internalApiBase = (
  process.env.API_INTERNAL_BASE_URL ||
  process.env.NEXT_PUBLIC_API_BASE_URL ||
  "http://localhost:5086"
).replace(/\/+$/, "");

const nextConfig: NextConfig = {
  transpilePackages: ["@ecosystem/contracts", "@ecosystem/rich-content", "@ecosystem/pkm-core"],
  async rewrites() {
    return [
      {
        source: "/api/v1/:path*",
        destination: `${internalApiBase}/api/v1/:path*`
      },
      {
        source: "/health",
        destination: `${internalApiBase}/health`
      },
      {
        source: "/uploads/:path*",
        destination: `${internalApiBase}/uploads/:path*`
      }
    ];
  }
};

export default nextConfig;
