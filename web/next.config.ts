import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },
  turbopack: { root: path.resolve(__dirname) },
  agentRules: false,
  // Let the dev server answer pages and hot reload when opened over Tailscale or the LAN.
  allowedDevOrigins: ["m5", "localhost", "127.0.0.1", "127.0.0.1"],
  experimental: { agentUpgrade: false },
};

export default nextConfig;
