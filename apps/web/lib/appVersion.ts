/** The deployed commit. Vercel fills this in; "dev" elsewhere. */
export const APP_VERSION = process.env.NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? "dev";
