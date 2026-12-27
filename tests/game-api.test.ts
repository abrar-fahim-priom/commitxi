import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { scoutMany, teamFromRepo } from "@/lib/game/api";
import { SAMPLE_CARDS } from "@/lib/github/samples";

const names = (n: number) => Array.from({ length: n }, (_, i) => `someone-new-${i}`);
let waits: Record<string, number>, busy: number, most: number;

beforeEach(() => {
  vi.useFakeTimers();
  waits = {};
  busy = most = 0;
  vi.stubGlobal("fetch", vi.fn(async (url: string) => {
    if (url.startsWith("/api/callup")) return Response.json({ logins: names(14) });
    const login = decodeURIComponent(url.split("/").pop()!);
    most = Math.max(most, ++busy);
    await new Promise((r) => setTimeout(r, waits[login] ?? 4000));
    busy--;
    return waits[login] === 1 ? Response.json({ error: "no" }, { status: 404 }) : Response.json({ ...SAMPLE_CARDS[0], login });
  }));
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

const timed = async <T,>(job: Promise<T>) => {
  const from = Date.now();
  let took = -1;
  void job.then(() => { took = Date.now() - from; });
  await vi.advanceTimersByTimeAsync(120_000);
  return { got: await job, took };
};

describe("scoutMany", () => {
  it("loads seven at a time and waits for everyone by default", async () => {
    waits["someone-new-3"] = 30_000;
    const { got, took } = await timed(scoutMany(names(14)));
    expect(got).toHaveLength(14);
    expect(most).toBe(7);
    expect(took).toBe(30_000);
  });

  it("leaves stragglers behind once enough have arrived", async () => {
    waits["someone-new-0"] = 30_000;
    const seen: string[] = [];
    const { got, took } = await timed(scoutMany(names(14), (p) => seen.push(p.login), 11));
    expect(got).toHaveLength(12); // six free lanes, two rounds
    expect(took).toBeLessThan(10_500);
    expect(seen).toEqual(got.map((p) => p.login)); // nobody turns up after the team is picked
  });

  it("skips people who cannot be loaded", async () => {
    waits["someone-new-1"] = 1;
    expect((await timed(scoutMany(names(3)))).got).toHaveLength(2);
  });
});

it("teamFromRepo fields eleven and reports each arrival", async () => {
  const seen: number[] = [];
  const { got } = await timed(teamFromRepo("owner/thing", (_, of) => seen.push(of)));
  expect(got.players).toHaveLength(11);
  expect(got.name).toBe("thing");
  expect(seen).toHaveLength(14);
  expect(new Set(seen)).toEqual(new Set([14]));
});
