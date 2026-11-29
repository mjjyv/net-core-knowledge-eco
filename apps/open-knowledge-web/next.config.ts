import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@ecosystem/contracts", "@ecosystem/rich-content", "@ecosystem/pkm-core"]
};

export default nextConfig;
