import { isFounder, PERSONAL } from "@/lib/identity";
import { pickToken } from "@/lib/github/tokens";

// Who to call up: a repository's top contributors ("facebook/react") or the
// people a user follows ("@torvalds"). Returns logins only; the squad screen
// scouts each one through /api/card, which has its own cache and error handling.
const REPO = /^([a-z\d][a-z\d-]{0,38})\/(?!\.{1,2}$)([\w.-]{1,100})$/i;
const USER = /^@([a-z\d-]{1,39})$/i;
const LIMIT = 14; // a full team, plus cover for anyone who fails to load

export async function GET(req: Request) {
  const from = (new URL(req.url).searchParams.get("from") ?? "")
    .trim()
    .replace(/^https?:\/\/(www\.)?github\.com\//i, "")
    .replace(/(\.git)?\/?$/, "");
  const repo = from.match(REPO), user = from.match(USER);
  if (!repo && !user)
    return Response.json({ error: "Use a repository like vercel/next.js, or @username for the people they follow." }, { status: 400 });

  const path = repo
    ? `repos/${repo[1]}/${encodeURIComponent(repo[2])}/contributors?per_page=40`
    : `users/${user![1]}/following?per_page=40`;
  const token = pickToken(from)?.token;
  try {
    const res = await fetch("https://api.github.com/" + path, {
      headers: { Accept: "application/vnd.github+json", ...(token ? { Authorization: "Bearer " + token } : null) },
      next: { revalidate: 3600 },
      signal: AbortSignal.timeout(8000),
    });
    if (res.status === 404) return Response.json({ error: `GitHub has no ${repo ? "repository" : "user"} called ${from}.` }, { status: 404 });
    if (res.status === 403 || res.status === 429)
      return Response.json({ error: "GitHub is rate-limiting us. Try again in a few minutes." }, { status: 429 });
    if (!res.ok) throw new Error(String(res.status));
    const list = res.status === 204 ? [] : ((await res.json()) as { login?: string; type?: string }[]);
    const candidates = list
      .filter((p) => p.login && p.type === "User" && !/(\[bot\]|-bot)$|^bot-/i.test(p.login))
      .map((p) => isFounder(p.login!) ? PERSONAL : p.login!);
    const logins = [...new Set(candidates)].slice(0, LIMIT);
    return Response.json({ logins }, { headers: { "Cache-Control": "public, max-age=600, s-maxage=3600" } });
  } catch {
    return Response.json({ error: "Could not reach GitHub. Try again in a moment." }, { status: 502 });
  }
}
