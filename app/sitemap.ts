import { SITE } from "@/config/site";
import type { MetadataRoute } from "next";
import { SAMPLE_LOGINS } from "@/lib/github/samples";

// The game's own pages plus the sample developers. Other developer pages are
// made on demand, so they are not listed here.
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: SITE, changeFrequency: "weekly", priority: 1 },
    ...["squad", "match", "cup"].map((page) => ({
      url: `${SITE}/${page}`,
      changeFrequency: "monthly" as const,
      priority: 0.8,
    })),
    ...SAMPLE_LOGINS.map((login) => ({
      url: `${SITE}/${login}`,
      changeFrequency: "weekly" as const,
      priority: 0.6,
    })),
  ];
}
