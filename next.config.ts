import type { NextConfig } from "next";

// cacheComponents is off on purpose: every screen here reads the session
// cookie, so pages are dynamic anyway. Turning it on means wrapping each
// cookie read in <Suspense>, which is time we don't have in a 4h build.
const nextConfig: NextConfig = {
  // Spec 07: the share page is reachable by anyone with the link. Keep it out of search engines and
  // never send its URL (which is the secret) as a Referer to other sites.
  async headers() {
    return [
      {
        // Spec 10: the calendar feed URL is a secret too.
        source: "/api/calendar/:token*",
        headers: [
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
          { key: "Referrer-Policy", value: "no-referrer" },
        ],
      },
      {
        source: "/booking/:token*",
        headers: [
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
          { key: "Referrer-Policy", value: "no-referrer" },
        ],
      },
    ];
  },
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
