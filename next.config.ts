import type { NextConfig } from "next";

const domain =
  process.env.VERCEL_ENV === "preview"
    ? process.env.VERCEL_URL
    : process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL;
const site = new URL(
  process.env.NEXT_PUBLIC_SITE_URL ||
    (domain
      ? `https://${domain}`
      : `http://localhost:${process.env.PORT || 3000}`),
);
if (
  !["http:", "https:"].includes(site.protocol) ||
  site.username ||
  site.password ||
  site.pathname !== "/" ||
  site.search ||
  site.hash
) {
  throw new Error(
    "NEXT_PUBLIC_SITE_URL must be an HTTP(S) origin without a path.",
  );
}

const nextConfig: NextConfig = {
  env: { NEXT_PUBLIC_SITE_URL: site.origin },
  // The Dockerfile consumes the standalone server. Vercel uses Next's default output.
  output: process.env.BUILD_STANDALONE === "1" ? "standalone" : undefined,
  serverExternalPackages: ["sharp"],
  // The server reads these assets by computed filename for PNGs and social previews.
  outputFileTracingIncludes: {
    "/*": [
      "./app/fonts/*.otf",
      "./app/fonts/BebasNeue-Regular.ttf",
      "./public/editions/*.png",
      "./public/cards/**/*",
      "./public/badges/flags/*.png",
      "./public/awards/still/*.png",
    ],
  },
  async redirects() {
    return [{ source: "/cup", destination: "/match", permanent: true }];
  },
  async rewrites() {
    return {
      beforeFiles: ["username", "github"].map((key) => ({
        source: "/",
        has: [
          {
            type: "query" as const,
            key,
            value: "@?(?<handle>[A-Za-z0-9-]{1,39})",
          },
        ],
        destination: "/u/:handle",
      })),
      afterFiles: [
        {
          source: "/:username([a-zA-Z0-9-]+).png",
          destination: "/api/card-image/:username",
        },
      ],
      fallback: [],
    };
  },
};

export default nextConfig;
