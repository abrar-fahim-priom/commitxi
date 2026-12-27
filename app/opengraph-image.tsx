import { homePoster } from "@/lib/og/poster";
import { loadCard } from "@/lib/scout";

export const runtime = "nodejs";
export const alt = "Commit XI. Three developers' player cards in a floodlit stadium.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/jpeg";

// All three are in the built-in samples, so this never needs GitHub.
export default async function Image() {
  const got = await Promise.all(["torvalds", "t3dotgg", "ThePrimeagen"].map((l) => loadCard(l)));
  return homePoster(got.flatMap((r) => ("card" in r ? [r.card] : [])));
}
