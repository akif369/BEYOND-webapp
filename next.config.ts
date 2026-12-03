import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "export",
  trailingSlash: true,
  devIndicators: false,
  agentRules: false,
  experimental: { agentUpgrade: false },
};

export default nextConfig;
