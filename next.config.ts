import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  output: "standalone",
  // Native / Node-only packages stay out of the bundle.
  serverExternalPackages: ["better-sqlite3", "@node-rs/argon2", "@react-pdf/renderer", "archiver"],
  // The PDF route reads fonts from disk; make sure standalone output ships them.
  outputFileTracingIncludes: {
    "/api/documents/[id]/pdf": ["./src/assets/fonts/**/*"],
  },
  experimental: {
    serverActions: { bodySizeLimit: "5mb" }, // logo / QR uploads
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
