import type { NextConfig } from "next";

// cacheComponents is off on purpose: every screen here reads the session
// cookie, so pages are dynamic anyway. Turning it on means wrapping each
// cookie read in <Suspense>, which is time we don't have in a 4h build.
const nextConfig: NextConfig = {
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
