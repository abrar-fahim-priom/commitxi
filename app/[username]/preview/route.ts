import { publicEdition } from "@/lib/github/combined";
import { playerPoster } from "@/lib/og/poster";
import { loadCard } from "@/lib/scout";
import { design } from "@/lib/xi/card";

// The picture for a shared player link. It is a route rather than an
// opengraph-image file because it has to follow ?style= and the other card
// options. It is not under /api, which robots.txt closes to link crawlers.
export const runtime = "nodejs";
export async function GET(req: Request, { params }: { params: Promise<{ username: string }> }) {
  const { username } = await params;
  const q = new URL(req.url).searchParams;
  const res = await loadCard(username, publicEdition(username, q.get("combined")));
  if ("error" in res) return Response.redirect(new URL("/opengraph-image", req.url), 302);
  return playerPoster(res.card, design(res.card, q));
}
