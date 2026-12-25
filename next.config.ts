import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Hostinger Web Apps (and similar sandboxes) break Turbopack's loopback
  // worker TCP during `next build`; production build uses `--webpack`.
  serverExternalPackages: ["@libsql/client", "libsql"],
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "**.supabase.co",
        pathname: "/storage/v1/object/public/**",
      },
    ],
  },
  experimental: {
    optimizePackageImports: ["lucide-react"],
    // Helps local/dev Turbopack when worker TCP is restricted.
    turbopackPluginRuntimeStrategy: "workerThreads",
  },
  // Keep for `next dev` (Turbopack); webpack production CSS uses PostCSS.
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
