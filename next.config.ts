import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Mobil/LAN IP üzerinden geliştirme (HMR + /_next kaynakları)
  allowedDevOrigins: ["192.168.1.132", "127.0.0.1", "localhost"],
};

export default nextConfig;
