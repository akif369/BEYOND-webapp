import type { NextConfig } from "next";
import { PHASE_DEVELOPMENT_SERVER } from "next/constants";

const nextConfig: NextConfig = {
  output: "export",
  trailingSlash: true,
  devIndicators: false,
  agentRules: false,
  experimental: { agentUpgrade: false },
};

export default function config(phase: string): NextConfig {
  if (phase === PHASE_DEVELOPMENT_SERVER) {
    const origin = process.env.BEYOND_DEV_API_ORIGIN ?? "http://127.0.0.1:5001";
    return {
      ...nextConfig,
      output: undefined,
      allowedDevOrigins: ["localhost", "127.0.0.1"],
      async rewrites() {
        return [{ source: "/api/v1/:path*", destination: `${origin}/api/v1/:path*` }];
      },
    };
  }
  return nextConfig;
}
