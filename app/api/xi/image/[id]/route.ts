import { account, edition, live, object } from "@/lib/xi/db";
import { png } from "@/lib/xi/render";
import { scoutCard } from "@/lib/scout";
export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params,
    q = new URL(req.url).searchParams;
  const item = await edition(id, (await account(req))?.id);
  if (!item) return new Response(null, { status: 404 });
  const back = q.get("side") === "back";
  if (q.has("live")) {
    const c = await scoutCard(item.subject);
    if (!c.githubId || c.githubId !== item.card.githubId)
      return new Response(null, { status: 409 });
    return png(await live(id, item.design, c, back));
  }
  const bytes = await object(id + "/" + (back ? "back" : "front"));
  return bytes ? png(bytes) : new Response(null, { status: 404 });
}
