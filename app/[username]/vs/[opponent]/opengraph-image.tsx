import { isFounder, PERSONAL } from "@/lib/identity";
import { after } from "next/server";
import { recordScout } from "@/lib/analytics";
import { duelPoster } from "@/lib/og/poster";
import { SITE } from "@/config/site";
import { loadCard } from "@/lib/scout";

export const runtime = "nodejs";
export const alt = "Two Commit XI player cards, head to head in a penalty shootout";
export const size = { width: 1200, height: 630 };
export const contentType = "image/jpeg";

export default async function Image({ params }: { params: Promise<{ username: string; opponent: string }> }) {
  const { username, opponent } = await params;
  if (isFounder(username) && isFounder(opponent)) return Response.redirect(new URL("/" + PERSONAL + "/preview?combined=1", SITE), 302);
  const [a, b] = await Promise.all([loadCard(username), loadCard(opponent)]);
  if ("error" in a || "error" in b) return Response.redirect(new URL("/opengraph-image", SITE), 302);
  after(() => Promise.all([recordScout(), recordScout()]));
  return duelPoster(a.card, b.card);
}
