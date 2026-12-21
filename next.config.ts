import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Sandpack's preview never hides its loading overlay under Strict Mode's double mount.
  reactStrictMode: false,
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
