import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { GET } from "@/app/api/wrapped/[username]/route";
import { PERSONAL, WORK } from "@/lib/identity";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/redis", () => ({ redis: null }));
vi.mock("next/cache", () => ({ unstable_cache: (fn: unknown) => fn }));

const call = (username = "alice", year = "2025") =>
  GET(
    new Request("http://localhost/api/wrapped/" + username + "?year=" + year),
    {
      params: Promise.resolve({ username }),
    },
  );
const now = "2026-04-17T16:30:34.005Z";
const github = vi.fn<(url: string, init: RequestInit) => Promise<Response>>();

function calendarResponse(init: RequestInit, omitDay = false) {
  const {
    variables: { login },
    query,
  } = JSON.parse(String(init.body));
  const [, from, to] = /from: "([^"]+)", to: "([^"]+)"/.exec(query)!;
  const contributionDays = [];
  for (let day = Date.parse(from); day <= Date.parse(to); day += 86_400_000) {
    const date = new Date(day).toISOString().slice(0, 10);
    const contributionCount = date.endsWith("-01")
      ? login === WORK
        ? 3
        : 2
      : 0;
    contributionDays.push({ date, contributionCount });
  }
  if (omitDay) contributionDays.pop();
  return {
    databaseId: login === PERSONAL ? 130240077 : login === WORK ? 254402759 : 1,
    contributionsCollection: {
      contributionCalendar: { weeks: [{ contributionDays }] },
    },
  };
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(now));
  vi.stubEnv("GITHUB_TOKENS", "");
  vi.stubEnv("GITHUB_TOKEN", "test-token");
  vi.stubGlobal("fetch", github);
  github.mockImplementation(async (_, init) =>
    Response.json({ data: { user: calendarResponse(init) } }),
  );
});
afterEach(() => {
  github.mockReset();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it("returns all days of a completed UTC season, including real zeroes", async () => {
  const res = await call();
  const { calendar } = await res.json();
  expect(calendar).toHaveLength(365);
  expect(calendar[0]).toEqual(["2025-01-01", 2]);
  expect(calendar.at(-1)).toEqual(["2025-12-31", 0]);
  expect(github).toHaveBeenCalledTimes(1);
  expect(res.headers.get("Cache-Control")).toContain("s-maxage=86400");
});

it("bounds the current season by today, including the partial UTC day", async () => {
  const res = await call("alice", "2026");
  const { calendar } = await res.json();
  expect(calendar).toHaveLength(107);
  expect(calendar.at(-1)).toEqual(["2026-04-17", 0]);
  expect(github.mock.calls[0][1].body).toContain(now);
  expect(res.headers.get("Cache-Control")).toContain("s-maxage=900");
});

it("shares verified combined results across aliases, keeping all 366 days", async () => {
  const [a, b] = await Promise.all([
    call(PERSONAL, "2024"),
    call("@" + WORK.toUpperCase(), "2024"),
  ]);
  const { calendar } = await a.json();
  expect(calendar).toHaveLength(366);
  expect(calendar[0]).toEqual(["2024-01-01", 5]);
  expect(calendar[59]).toEqual(["2024-02-29", 0]);
  expect(calendar.at(-1)).toEqual(["2024-12-31", 0]);
  expect(await b.json()).toEqual({ calendar });
  expect(github).toHaveBeenCalledTimes(4);
});

it("splits an over-budget year on day boundaries", async () => {
  github.mockResolvedValueOnce(
    Response.json({ errors: [{ type: "RESOURCE_LIMITS_EXCEEDED" }] }),
  );
  const { calendar } = await (await call()).json();
  expect(github).toHaveBeenCalledTimes(3);
  expect(calendar).toHaveLength(365);
  expect(calendar[181]).toEqual(["2025-07-01", 2]);
  expect(calendar[182]).toEqual(["2025-07-02", 0]);
});

it("fails closed on an unexpected linked account ID", async () => {
  github.mockImplementationOnce(async (_, init) =>
    Response.json({
      data: { user: { ...calendarResponse(init), databaseId: 0 } },
    }),
  );
  const res = await call(WORK);
  expect(res.status).toBe(400);
  expect(await res.json()).not.toHaveProperty("calendar");
});

it("rejects incomplete or malformed data and lets a later retry succeed", async () => {
  github.mockImplementationOnce(async (_, init) =>
    Response.json({ data: { user: calendarResponse(init, true) } }),
  );
  github.mockResolvedValueOnce(Response.json({}));
  github.mockImplementationOnce(async (_, init) =>
    Response.json({
      data: { user: calendarResponse(init) },
      errors: [{ type: "INTERNAL" }],
    }),
  );
  for (let attempt = 0; attempt < 3; attempt++) {
    const res = await call();
    expect(res.status).toBe(502);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(await res.json()).not.toHaveProperty("calendar");
  }
  expect((await call()).status).toBe(200);
});

it("surfaces missing accounts, rate limits and configuration failures", async () => {
  github.mockResolvedValueOnce(Response.json({ data: { user: null } }));
  expect((await call()).status).toBe(404);
  github.mockResolvedValueOnce(new Response("", { status: 429 }));
  expect((await call()).status).toBe(429);
  vi.stubEnv("GITHUB_TOKEN", "");
  expect((await call()).status).toBe(503);
  expect(github).toHaveBeenCalledTimes(2);
});

it("rejects invalid names, ambiguous, malformed or out-of-range years before calling GitHub", async () => {
  for (const year of [
    "",
    "x",
    "202",
    "2025&year=2024",
    "2027",
    "2007",
    "2025.0",
  ]) {
    expect((await call("alice", year)).status).toBe(400);
  }
  expect((await call("a/b")).status).toBe(400);
  expect(github).not.toHaveBeenCalled();
});
