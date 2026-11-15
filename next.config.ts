import type { NextConfig } from "next";
import {} from "@sentry/nextjs";

const nextConfig: NextConfig = {
  /* config options here */
  reactStrictMode: false,
  experimental: {
    appDir: true,
  },
  swcMinify: true,
};

export default nextConfig;
