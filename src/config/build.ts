/**
 * Which build is this? Set once at build time by next.config.ts (BUILD_SHA from the deploy command, or Vercel's own commit variable, or
 * the local git checkout) and exposed on every response as the X-FinTrack-Build header and at /api/health, so any live page can be
 * matched to a commit. "unknown" means the build was made without Git and without BUILD_SHA: treat it as unverified.
 */
export const BUILD_SHA = process.env.NEXT_PUBLIC_BUILD_SHA || "unknown";
export const BUILT_AT = process.env.NEXT_PUBLIC_BUILT_AT || "unknown";
export const shortSha = (sha: string = BUILD_SHA) => (/^[0-9a-f]{7,40}$/i.test(sha) ? sha.slice(0, 7) : sha);
