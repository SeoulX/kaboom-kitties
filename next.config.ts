import type { NextConfig } from "next";
import path from "node:path";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // Allow remote clients (LAN + public IP) to use the dev server. The dev server
  // otherwise blocks cross-origin requests to its internal (HMR) endpoints.
  allowedDevOrigins: ["192.168.3.239", "110.235.136.162"],
  turbopack: {
    root: path.resolve(__dirname),
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
