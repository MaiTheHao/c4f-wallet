import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Vercel tự tối ưu output cho Next.js; standalone chỉ dùng cho Docker/self-host.
  output: process.env.VERCEL ? undefined : "standalone",
};

export default nextConfig;
