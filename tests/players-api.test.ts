import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { GET } from "@/app/api/players/route";
import { PERSONAL, WORK } from "@/lib/identity";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/redis", () => ({ redis: null }));

const github = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>();
const call = (query: string) =>
  GET(
    new Request("http://localhost/api/players?q=" + encodeURIComponent(query)),
  );
const user = (login: string) => ({
  login,
  type: "User",
  avatar_url: "https://avatars.githubusercontent.com/" + login,
});

beforeEach(() => {
  vi.stubGlobal("fetch", github);
  vi.stubEnv("GITHUB_TOKENS", "");
  vi.stubEnv("GITHUB_TOKEN", "");
});
afterEach(() => {
  github.mockReset();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it.each(["", "a", "-abc", "abc--x", "octo in:email", "a/b", "x".repeat(40)])(
  "rejects invalid username fragments %j without a GitHub request",
  async (fragment) => {
    expect((await call(fragment)).status).toBe(400);
    expect(github).not.toHaveBeenCalled();
  },
);

it("uses one cached search, keeps public fields only, and bounds the results", async () => {
  github.mockResolvedValue(
    Response.json({
      items: [
        { ...user("dev-org"), type: "Organization" },
        { ...user("Dev-One"), name: "One", id: 99 },
        user("dev-one"),
        ...Array.from({ length: 8 }, (_, i) => user("dev-" + i)),
      ],
    }),
  );
  const res = await call(" @Dev- ");
  const { players } = await res.json();
  expect(players).toHaveLength(6);
  expect(players[0]).toEqual({
    login: "Dev-One",
    name: "One",
    avatar: user("Dev-One").avatar_url,
  });
  expect(players[1]).toEqual({
    login: "dev-0",
    name: null,
    avatar: user("dev-0").avatar_url,
  });
  expect(res.headers.get("Cache-Control")).toContain("s-maxage=3600");
  expect(github).toHaveBeenCalledTimes(1);
  const [url, init] = github.mock.calls[0];
  const target = new URL(url);
  expect(target.origin + target.pathname).toBe(
    "https://api.github.com/search/users",
  );
  expect(target.searchParams.get("q")).toBe("dev- in:login type:user");
  expect(init?.headers).not.toHaveProperty("Authorization");
});

it("fetches GitHub display names and photos together for deployed search", async () => {
  vi.stubEnv("GITHUB_TOKEN", "fake");
  github.mockResolvedValue(
    Response.json({
      data: {
        search: {
          nodes: [
            {
              login: "dev",
              name: "A Developer",
              type: "User",
              avatar_url: "https://avatars.githubusercontent.com/u/1",
            },
            null,
            {},
          ],
        },
      },
    }),
  );
  expect((await (await call("dev")).json()).players).toEqual([
    {
      login: "dev",
      name: "A Developer",
      avatar: "https://avatars.githubusercontent.com/u/1",
    },
  ]);
  expect(github).toHaveBeenCalledTimes(1);
  const [url, init] = github.mock.calls[0];
  expect(url).toBe("https://api.github.com/graphql");
  expect(JSON.parse(String(init?.body)).variables.term).toBe(
    "dev in:login type:user",
  );
  expect(init?.headers).toHaveProperty("Authorization", "Bearer fake");
});

it("returns the same combined suggestion for either exact account or both in search", async () => {
  const direct = await (await call(PERSONAL)).json();
  expect(direct.players).toMatchObject([
    { login: PERSONAL, name: "Abrar Fahim Priom" },
  ]);
  expect(await (await call("@" + WORK.toUpperCase())).json()).toEqual(direct);
  expect(github).not.toHaveBeenCalled();
  github.mockResolvedValue(
    Response.json({ items: [user(WORK), user(PERSONAL)] }),
  );
  expect(await (await call("abrar")).json()).toEqual(direct);
  expect(github.mock.calls[0][1]?.headers).not.toHaveProperty("Authorization");
});

it.each([
  [403, 429],
  [429, 429],
  [500, 502],
])(
  "handles GitHub status %i without caching errors",
  async (status, expected) => {
    github.mockResolvedValue(
      Response.json({ message: "upstream detail" }, { status }),
    );
    const res = await call("dev");
    expect(res.status).toBe(expected);
    expect(res.headers.has("Cache-Control")).toBe(false);
    expect(await res.json()).toEqual({
      players: [],
      error: expect.any(String),
    });
  },
);
