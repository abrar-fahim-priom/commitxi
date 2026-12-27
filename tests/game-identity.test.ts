import { afterEach, expect, it, vi } from "vitest";
import {
  scoutMany,
  scoutPlayer,
  teamFromLink,
  teamFromRepo,
} from "@/lib/game/api";
import { inRoster, ROSTER } from "@/lib/game/clubs";
import { customFixture, parseLineup } from "@/lib/game/custom";
import { decodeTeam, encodeTeam } from "@/lib/game/squad";
import { SAMPLE_CARDS } from "@/lib/github/samples";
import { PERSONAL, WORK } from "@/lib/identity";

afterEach(() => vi.unstubAllGlobals());

const oldWork = { ...ROSTER[0], login: WORK, ovr: 68 };
const oldPersonal = { ...ROSTER[0], login: PERSONAL, ovr: 54 };
const combined = inRoster(PERSONAL)!;
const live = {
  ...SAMPLE_CARDS[0],
  login: PERSONAL,
  overall: 87,
  combined: [{ login: PERSONAL }, { login: WORK }],
};

it("scouts both handles once and prefers a live combined card", async () => {
  const fetch = vi.fn(async () => Response.json(live));
  vi.stubGlobal("fetch", fetch);
  expect(await scoutMany(["@" + WORK.toUpperCase(), PERSONAL])).toMatchObject([
    { login: PERSONAL, combined: true, ovr: 87 },
  ]);
  expect(fetch).toHaveBeenCalledExactlyOnceWith(
    "/api/card/" + PERSONAL + "?combined=1",
  );
});

it("uses the combined roster entry for old cached responses and offline lookups", async () => {
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValueOnce(Response.json({ ...live, combined: undefined }))
      .mockRejectedValueOnce(new Error("offline")),
  );
  expect(combined.combined).toBe(true);
  expect(await scoutPlayer("https://github.com/" + WORK)).toBe(combined);
  expect(await scoutPlayer(PERSONAL)).toBe(combined);
});

it("keeps one slot for both handles on old challenges and repository call-ups", async () => {
  vi.stubGlobal("fetch", async (url: string) =>
    Response.json(
      url.startsWith("/api/callup")
        ? { logins: [WORK, "torvalds", PERSONAL] }
        : live,
    ),
  );
  const link = decodeTeam(
    new URLSearchParams({ xi: [WORK, "torvalds", PERSONAL].join(".") }),
  )!;
  expect(link.logins).toEqual([PERSONAL, "torvalds"]);
  const team = await teamFromLink(link, ROSTER);
  expect(team.players).toMatchObject([
    { login: PERSONAL, ovr: 87 },
    { login: "torvalds" },
  ]);
  expect(encodeTeam(team)).not.toContain(WORK);
  const repo = await teamFromRepo("user/repo");
  expect(repo.players).toHaveLength(2);
  expect(repo.players).toContainEqual(
    expect.objectContaining({ login: PERSONAL, ovr: 87 }),
  );
});

it("treats the two handles as one in custom lineups and on opposing sides", async () => {
  expect(parseLineup("@" + WORK + " torvalds", "home")).toEqual([
    PERSONAL,
    "torvalds",
  ]);
  expect(() => parseLineup(WORK + " " + PERSONAL, "home")).toThrow(/twice/);
  await expect(
    customFixture(
      WORK + " torvalds",
      PERSONAL + " gaearon",
      null,
      scoutMany,
      "",
    ),
  ).rejects.toThrow(/one side/);
});

it("merges old saves while preserving the captain, unrelated players and a newer signed card", async () => {
  vi.resetModules();
  const s = await import("@/lib/game/store");
  const saved = {
    ...s.EMPTY,
    captain: WORK,
    players: [oldWork, ROSTER[1], oldPersonal],
    bench: [oldPersonal, ROSTER[2]],
  };
  vi.stubGlobal("localStorage", {
    getItem: () => JSON.stringify(saved),
    setItem: vi.fn(),
  });
  expect(s.currentSave()).toMatchObject({
    captain: PERSONAL,
    players: [combined, ROSTER[1], null],
    bench: [ROSTER[2]],
  });
  expect(s.sign(oldWork)).toBe("already");
  const newer = { ...combined, ovr: 87 };
  s.save({ players: [ROSTER[1], newer], bench: [oldWork] });
  expect(s.currentSave().players).toEqual([ROSTER[1], newer]);
  expect(s.currentSave().bench).toEqual([]);
});
