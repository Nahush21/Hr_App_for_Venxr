import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // `npm run check` builds into its own folder so it never corrupts a running `npm run dev`.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // Hide the Next.js "N" badge shown during `npm run dev` (never shown in production).
  devIndicators: false,
  // Lets a phone on the same Wi-Fi load the dev server (npm run dev:lan).
  allowedDevOrigins: ["192.168.*.*", "10.*.*.*", "172.*.*.*", "*.trycloudflare.com"],
};

export default nextConfig;
