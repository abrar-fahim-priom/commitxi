import { SITE } from "@/config/site";
import type { MetadataRoute } from "next";
import { SAMPLE_LOGINS } from "@/lib/github/samples";

// Home + the showcase profiles (real, indexable example cards). Per-user pages
// are generated on demand, so they aren't enumerated here.
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: SITE, changeFrequency: "weekly", priority: 1 },
    ...SAMPLE_LOGINS.map((login) => ({
      url: `${SITE}/${login}`,
      changeFrequency: "weekly" as const,
      priority: 0.7,
    })),
  ];
}
