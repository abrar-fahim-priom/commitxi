import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/redis", () => ({ redis: null }));

import { GET } from "@/app/api/callup/route";

const github = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>();
const call = (from?: string) => GET(new Request("http://localhost/api/callup" + (from === undefined ? "" : "?from=" + encodeURIComponent(from))));
const user = (login: string, type = "User") => ({ login, type });

beforeEach(() => {
  vi.stubGlobal("fetch", github);
  vi.stubEnv("GITHUB_TOKENS", "");
  vi.stubEnv("GITHUB_TOKEN", "");
  github.mockResolvedValue(Response.json([user("alice")]));
});
afterEach(() => {
  github.mockReset();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("/api/callup", () => {
  it.each([undefined, "", "   ", "torvalds", "@", "@a_b", "a/b/c", "-a/b", "a/b?x=1", "@" + "a".repeat(40)])("answers 400 to %j without asking GitHub", async (from) => {
    const res = await call(from);
    expect(res.status).toBe(400);
    expect((await res.json()).error).toBeTruthy();
    expect(github).not.toHaveBeenCalled();
  });

  // BUG: ".." passes the repository pattern, and fetch collapses it to /repos/contributors.
  it("answers 400 to a dot-dot repository", async () => {
    expect((await call("octocat/..")).status).toBe(400);
  });

  it.each([
    ["vercel/next.js", "/repos/vercel/next.js/contributors"],
    ["https://github.com/vercel/next.js.git", "/repos/vercel/next.js/contributors"],
    [" https://www.github.com/facebook/react/ ", "/repos/facebook/react/contributors"],
    ["@torvalds", "/users/torvalds/following"],
  ])("looks up %j", async (from, path) => {
    expect((await call(from)).status).toBe(200);
    const url = new URL(github.mock.calls[0][0]);
    expect(url.origin).toBe("https://api.github.com");
    expect(url.pathname).toBe(path);
  });

  it("sends a token only when there is one", async () => {
    await call("a/b");
    expect(github.mock.calls[0][1]?.headers).not.toHaveProperty("Authorization");
    vi.stubEnv("GITHUB_TOKEN", "fake");
    await call("a/b");
    expect(github.mock.calls[1][1]?.headers).toHaveProperty("Authorization", "Bearer fake");
  });

  it("leaves out bots and organisations, and stops at fourteen", async () => {
    const people = Array.from({ length: 20 }, (_, i) => user(`dev${i}`));
    github.mockResolvedValue(
      Response.json([user("dependabot[bot]", "Bot"), user("renovate[bot]"), user("k8s-ci-bot"), user("acme", "Organization"), { type: "Anonymous" }, user("abbott"), ...people]),
    );
    const { logins } = await (await call("a/b")).json();
    expect(logins).toEqual(["abbott", ...people.slice(0, 13).map((p) => p.login)]);
  });

  // BUG: the "$" in the route's bot pattern also binds to "^bot-", so only the exact login "bot-" matches.
  it("leaves out accounts named bot-something", async () => {
    github.mockResolvedValue(Response.json([user("bot-runner"), user("alice")]));
    expect((await (await call("a/b")).json()).logins).toEqual(["alice"]);
  });

  it("returns nobody for an empty repository", async () => {
    github.mockResolvedValue(new Response(null, { status: 204 }));
    const res = await call("a/empty");
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ logins: [] });
  });

  it.each([
    [404, 404],
    [403, 429],
    [429, 429],
    [500, 502],
  ])("turns GitHub's %i into %i", async (theirs, ours) => {
    github.mockResolvedValue(Response.json({ message: "no" }, { status: theirs }));
    const res = await call("a/b");
    expect(res.status).toBe(ours);
    expect((await res.json()).error).toBeTruthy();
    expect(res.headers.get("Cache-Control")).toBeNull();
  });

  it("answers 502 when GitHub cannot be reached", async () => {
    github.mockRejectedValue(new Error("offline"));
    expect((await call("a/b")).status).toBe(502);
  });
});
