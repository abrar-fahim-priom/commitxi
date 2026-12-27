// Next injects the resolved public origin at build time, including in client bundles.
export const SITE = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
export const HOST = new URL(SITE).host;
export const REPO = "abrar-fahim-priom/gitfut";
export const REPO_URL = `https://github.com/${REPO}`;
