import { expect, it } from "vitest";
import { customFixture, parseLineup } from "@/lib/game/custom";
import { CLUBS, ROSTER } from "@/lib/game/clubs";
import { createMatch } from "@/lib/game/engine";
const scout = async (users: string[]) =>
  users.map((login, i) => ({ ...ROSTER[i], login })).reverse();
it("accepts pasted lists and catches duplicate or invalid usernames", () => {
  expect(parseLineup("@Abrar-fahim-priom, Torvalds\n@dhh", "home")).toEqual([
    "abrar-fahim-priom",
    "torvalds",
    "dhh",
  ]);
  for (const s of [
    "",
    "one",
    "foo @FOO",
    "foo bar--user",
    "foo bad/handle",
    Array.from({ length: 12 }, (_, i) => "p" + i).join(","),
  ])
    expect(() => parseLineup(s, "home")).toThrow();
});
it("uses just the requested players even if they arrive out of order", async () => {
  const { home, away } = await customFixture(
    "a,b,c",
    "x,y,z",
    null,
    scout,
    "Madrid",
  );
  expect(home.name).toBe("Madrid");
  expect(home.players.map((p) => p.login).sort()).toEqual(["a", "b", "c"]);
  expect(away.players.map((p) => p.login).sort()).toEqual(["x", "y", "z"]);
  expect(() =>
    createMatch(home, away, { seed: 123, level: [0.5, 0.5] }),
  ).not.toThrow();
});
it("rejects mismatched, overlapping and incomplete custom lineups", async () => {
  await expect(customFixture("a b", "c d e", null, scout, "")).rejects.toThrow(
    "same number",
  );
  await expect(customFixture("a b", "c B", null, scout, "")).rejects.toThrow(
    "one side",
  );
  await expect(
    customFixture("a b", "", CLUBS[0], async () => [], ""),
  ).rejects.toThrow("@a, @b");
  expect((await customFixture("a b", "", CLUBS[0], scout, "")).away).toBe(
    CLUBS[0],
  );
});

it("doesn't silently bench a custom pick or field a player on both sides", async () => {
  const opponent = { ...CLUBS[0], players: CLUBS[0].players.slice(0, 2) };
  const shared = opponent.players[0].login.toUpperCase();
  await expect(customFixture("a b c", "", opponent, scout, "")).rejects.toThrow(
    "only 2",
  );
  await expect(
    customFixture(shared + " zz", "", opponent, scout, ""),
  ).rejects.toThrow("also playing");
});
