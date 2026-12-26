import { execSync } from "node:child_process";
import type { NextConfig } from "next";

/** The commit this build is made from: BUILD_SHA (set by the deploy command), Vercel's own variable, or the local checkout. */
function buildSha(): string {
  const given = process.env.BUILD_SHA?.trim() || process.env.VERCEL_GIT_COMMIT_SHA?.trim();
  if (given) return given;
  try {
    const sha = execSync("git rev-parse HEAD", { stdio: ["ignore", "pipe", "ignore"] }).toString().trim();
    const dirty = execSync("git status --porcelain", { stdio: ["ignore", "pipe", "ignore"] }).toString().trim().length > 0;
    return dirty ? `${sha}-dirty` : sha;
  } catch {
    return "unknown";
  }
}
const BUILD_SHA = buildSha();

const nextConfig: NextConfig = {
  env: { NEXT_PUBLIC_BUILD_SHA: BUILD_SHA, NEXT_PUBLIC_BUILT_AT: new Date().toISOString() },
  /* config options here */
  cacheComponents: true,
  // Statement uploads (CSV or PDF, up to 4 MB) arrive as server action bodies; the default cap is 1 MB.
  experimental: { serverActions: { bodySizeLimit: "5mb" } },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(self)" },
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
          // Which commit built this deployment (also at /api/health), so a live page can be matched to a commit.
          { key: "X-FinTrack-Build", value: BUILD_SHA },
        ],
      },
      // Every page refuses to be framed except the embeddable calculators under /embed, which any site may show.
      ...["/", "/:path((?!embed/).*)"].map((source) => ({ source, headers: [{ key: "X-Frame-Options", value: "DENY" }] })),
      { source: "/embed/:path*", headers: [{ key: "Content-Security-Policy", value: "frame-ancestors *" }] },
      // Private areas and non-page endpoints are never indexed, whatever a page inside sets.
      ...["/app/:path*", "/api/:path*", "/auth/:path*"].map((source) => ({ source, headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] })),
    ];
  },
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
