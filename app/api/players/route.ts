import roster from "@/data/roster.json";
import { pickToken } from "@/lib/github/tokens";
import { canonicalLogin, isFounder, PERSONAL } from "@/lib/identity";

type Suggestion = { login: string; name: string | null; avatar: string };
type User = { login: string; name?: string; avatar_url: string; type: string };

const LIMIT = 6;
const founder = roster.find((p) => p.login === PERSONAL)!;
const combined = {
  login: PERSONAL,
  name: founder.name,
  avatar: founder.avatar,
};

function success(players: Suggestion[]) {
  return Response.json(
    { players },
    {
      headers: { "Cache-Control": "public, max-age=300, s-maxage=3600" },
    },
  );
}

function failure(status: number, error: string) {
  return Response.json({ players: [], error }, { status });
}

export async function GET(req: Request) {
  const query = (new URL(req.url).searchParams.get("q") ?? "")
    .trim()
    .replace(/^@/, "")
    .toLowerCase();
  // A trailing dash is valid while the visitor is still typing.
  if (!/^[a-z\d][a-z\d-]{1,38}$/.test(query) || query.includes("--"))
    return failure(400, "Type at least two characters of a GitHub username.");
  if (isFounder(query)) return success([combined]);

  const term = query + " in:login type:user";
  const params = new URLSearchParams({
    q: term,
    per_page: "8",
  });
  const token = pickToken(query)?.token;
  try {
    // GitHub's REST user search omits display names. Request them with the
    // avatars in a single query, retaining public REST search for local demos.
    const res = await fetch(
      token
        ? "https://api.github.com/graphql"
        : "https://api.github.com/search/users?" + params,
      {
        ...(token
          ? {
              method: "POST",
              headers: {
                Authorization: "Bearer " + token,
                "Content-Type": "application/json",
              },
              body: JSON.stringify({
                query: `query PlayerSearch($term: String!) {
            search(query: $term, type: USER, first: 8) {
              nodes { type: __typename ... on User { login name avatar_url: avatarUrl(size: 96) } }
            }
          }`,
                variables: { term },
              }),
            }
          : { headers: { Accept: "application/vnd.github+json" } }),
        next: { revalidate: 3600 },
        signal: AbortSignal.timeout(5000),
      },
    );
    if (res.status === 403 || res.status === 429)
      return failure(
        429,
        "GitHub search is busy. Enter the full username or try again later.",
      );
    if (!res.ok) throw new Error(String(res.status));
    const body = await res.json();
    if (body.errors?.some((e: { type: string }) => e.type === "RATE_LIMITED"))
      return failure(429, "GitHub search is busy. Try a full username.");
    const items: (User | null)[] = token ? body.data.search.nodes : body.items;
    const players = new Map<string, Suggestion>();
    for (const user of items) {
      if (user?.type !== "User" || !user.login || !user.avatar_url) continue;
      const id = canonicalLogin(user.login);
      if (players.has(id)) continue;
      players.set(
        id,
        id === PERSONAL
          ? combined
          : {
              login: user.login,
              name: user.name ?? null,
              avatar: user.avatar_url,
            },
      );
      if (players.size === LIMIT) break;
    }
    return success([...players.values()]);
  } catch {
    return failure(
      502,
      "GitHub search is unavailable. Enter the full username.",
    );
  }
}
