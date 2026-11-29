import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The shared package is TypeScript source, compiled as part of the app.
  transpilePackages: ["@calendy/core"],
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
