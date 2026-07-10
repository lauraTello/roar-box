import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: ['192.168.1.4', '192.168.1.6', '192.168.1.*'],
  reactStrictMode: false,
};

export default nextConfig;