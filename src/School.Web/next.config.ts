import type { NextConfig } from "next";

const isCloudflareStatic =
  process.env.CLOUDFLARE === "1" ||
  process.env.CF_PAGES === "1" ||
  process.env.STATIC_EXPORT === "1";

const nextConfig: NextConfig = {
  output: isCloudflareStatic ? "export" : "standalone",
  images: {
    unoptimized: true,
  },
  experimental: {
    serverActions: {
      allowedOrigins: ["*"],
    },
  },
  env: {
    NEXT_PUBLIC_API_URL:
      process.env.NEXT_PUBLIC_API_URL || "https://school-api-jpx1.onrender.com/api/v1",
  },
};

export default nextConfig;
