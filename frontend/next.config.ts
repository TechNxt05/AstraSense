import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Object pages are made on first visit, so their server function needs the data files.
  outputFileTracingIncludes: { "/asteroid/**": ["./public/data/*.json"], "/planet/**": ["./public/data/*.json"] },
};

export default nextConfig;
