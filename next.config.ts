import type { NextConfig } from "next";

// Every page here is per-member, so nothing is cached.
const nextConfig: NextConfig = {
  // Vision board photos are shrunk in the browser first; this leaves room for one photo per upload.
  experimental: { serverActions: { bodySizeLimit: "6mb" } },
};

export default nextConfig;
