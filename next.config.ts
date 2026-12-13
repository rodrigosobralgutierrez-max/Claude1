import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  serverExternalPackages: ["twilio", "@prisma/client", "bcryptjs"],
};

export default nextConfig;
