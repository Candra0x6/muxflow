import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    cpus: 4,
    workerThreads: false,
  },
  productionBrowserSourceMaps: false,
  transpilePackages: ["@muxflow/w-compat"],
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
