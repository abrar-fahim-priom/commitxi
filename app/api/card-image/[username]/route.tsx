import { publicEdition } from "@/lib/github/combined";
import { loadCard } from "@/lib/scout";
import { design } from "@/lib/xi/card";
import { png, render } from "@/lib/xi/render";
export const runtime = "nodejs";
export async function GET(
  request: Request,
  { params }: { params: Promise<{ username: string }> },
) {
  const q = new URL(request.url).searchParams;
  const { username } = await params;
  const result = await loadCard(username, publicEdition(username, q.get("combined")));
  if ("error" in result)
    return Response.json(
      { error: result.error.message },
      { status: result.error.type === "notfound" ? 404 : 503 },
    );

  return png(
    await render(result.card, design(result.card, q), q.get("side") === "back"),
    "public, max-age=600, s-maxage=3600, stale-while-revalidate=86400",
  );
}
