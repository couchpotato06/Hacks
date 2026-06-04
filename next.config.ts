import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Next.js's dev server blocks cross-origin requests by default; allow ngrok
  // (and any other tunnel host) to hit the dev server.
  allowedDevOrigins: ["*.ngrok-free.app", "*.ngrok.io", "*.ngrok.app", "*.trycloudflare.com"],
};

export default nextConfig;
