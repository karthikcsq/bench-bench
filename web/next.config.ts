import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },
  turbopack: { root: path.resolve(__dirname) },
  devIndicators: false,
  agentRules: false,
  // Hosts other than localhost that may open the dev server, comma-separated in DEV_ORIGINS (set in .env.local).
  allowedDevOrigins: (process.env.DEV_ORIGINS ?? "").split(",").filter(Boolean),
  experimental: { cpus: 1, agentUpgrade: false },
};

export default nextConfig;
