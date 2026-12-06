import type { NextConfig } from "next";

const internalApiBase = (
  process.env.API_INTERNAL_BASE_URL ||
  process.env.NEXT_PUBLIC_API_BASE_URL ||
  "http://localhost:5086"
).replace(/\/+$/, "");

const nextConfig: NextConfig = {
  poweredByHeader: false,
  transpilePackages: ["@ecosystem/contracts", "@ecosystem/rich-content", "@ecosystem/pkm-core"],
  async headers() {
    const securityHeaders = [
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "X-Frame-Options", value: "DENY" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
      { key: "X-Permitted-Cross-Domain-Policies", value: "none" }
    ];

    if (process.env.NODE_ENV === "production") {
      securityHeaders.push({
        key: "Strict-Transport-Security",
        value: "max-age=31536000; includeSubDomains"
      });
    }

    return [
      {
        source: "/:path*",
        headers: securityHeaders
      }
    ];
  },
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
