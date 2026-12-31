import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // PGlite loads its wasm/data files relative to its own module path, which the
  // bundler rewrites to a virtual /ROOT path. Keep it external so the embedded
  // zero-config database works in dev and production builds as well.
  serverExternalPackages: ["@electric-sql/pglite"],
  async headers() {
    return [
      {
        // Rarely-changing brand assets: cache them so repeat visits don't
        // re-download the logo on every navigation.
        source: "/brand/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=86400" }],
      },
      {
        source: "/bg/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=86400" }],
      },
      {
        source: "/pets/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=86400" }],
      },
      {
        // Feature photos in the cabinet — same long cache.
        source: "/features/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=86400" }],
      },
    ];
  },
};

export default nextConfig;
