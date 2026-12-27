import { describe, expect, it } from "vitest";
import { CLUBS, ROSTER } from "@/lib/game/clubs";
import {
  autoFill, chemistry, cleanName, decodeTeam, emptySlots, encodeTeam, FORMATION_NAMES, links, readyTeam, reshuffle, shape, teamRating, trim,
} from "@/lib/game/squad";
import type { Player, Team } from "@/lib/game/types";

const SIZES = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
const full: Team = CLUBS[3];
const logins = (ps: (Player | null)[]) => ps.filter((p) => p !== null).map((p) => p.login.toLowerCase());
const expectUnique = (ps: (Player | null)[]) => expect(new Set(logins(ps)).size).toBe(logins(ps).length);
const decode = (q: string) => decodeTeam(new URLSearchParams(q));

describe.each(SIZES)("a team of %i", (n) => {
  it("has n slots on the pitch with only the first a keeper", () => {
    for (const f of FORMATION_NAMES) {
      const slots = shape(n, f);
      expect(slots).toHaveLength(n);
      expect(slots.map((s) => s.role === "GK")).toEqual(slots.map((_, i) => i === 0));
      for (const s of slots) {
        expect(s.x).toBeGreaterThan(0);
        expect(s.x).toBeLessThan(1);
        expect(s.y).toBeGreaterThan(0);
        expect(s.y).toBeLessThan(1);
      }
    }
  });

  it("links every slot to another one, without repeats", () => {
    for (const f of FORMATION_NAMES) {
      const all = links(f, n);
      expect(new Set(all.map(String)).size).toBe(all.length);
      for (const [i, j] of all) {
        expect(i).toBeGreaterThanOrEqual(0);
        expect(i).toBeLessThan(j);
        expect(j).toBeLessThan(n);
      }
      expect(new Set(all.flat()).size).toBe(n);
    }
  });

  it("keeps chemistry within 0..100, empty, unrelated or all sharing a language", () => {
    const p = ROSTER[0];
    const twins = Array.from({ length: n }, (_, i) => ({ ...p, login: `twin${i}` }));
    const strangers = twins.map((t) => ({ ...t, lang: null, country: "" }));
    for (const f of FORMATION_NAMES) {
      expect(chemistry(emptySlots(n), f)).toBe(0);
      expect(chemistry(strangers, f)).toBe(0);
      expect(chemistry(twins, f)).toBe(100);
      const real = chemistry(trim({ ...full, formation: f }, n, "best").players, f);
      expect(real).toBeGreaterThanOrEqual(0);
      expect(real).toBeLessThanOrEqual(100);
    }
  });

  it.each(["best", "spread"] as const)("trims an eleven down to n unique players (%s)", (how) => {
    const t = trim(full, n, how);
    expect(t.players).toHaveLength(n);
    expect(t.players.every(Boolean)).toBe(true);
    expectUnique(t.players);
    for (const l of logins(t.players)) expect(logins(full.players)).toContain(l);
  });

  it("fills up around the players already placed", () => {
    const last = n - 1;
    const current = emptySlots(n);
    current[last] = ROSTER[5];
    // The pool offers the placed player again, and everyone twice in another case.
    const pool = ROSTER.slice(0, 20).flatMap((p) => [p, { ...p, login: p.login.toUpperCase() }]);
    const out = autoFill(current, pool, "4-3-3");
    expect(out).toHaveLength(n);
    expect(out[last]).toBe(ROSTER[5]);
    expect(out.every(Boolean)).toBe(true);
    expectUnique(out);
    expect(current.filter(Boolean)).toHaveLength(1); // input untouched
  });

  it("keeps a low-rated captain when shrinking", () => {
    const captain = [...full.players].sort((a, b) => a.ovr - b.ovr)[0];
    const out = reshuffle(full.players, "4-3-3", n, captain.login.toUpperCase());
    expect(out).toHaveLength(n);
    expect(out.every(Boolean)).toBe(true);
    expectUnique(out);
    expect(out).toContain(captain);
  });
});

describe("squad edges", () => {
  it("trims by rating for best, and across the range for spread", () => {
    const sorted = full.players.map((p) => p.ovr).sort((a, b) => b - a);
    const best = trim(full, 3, "best").players.map((p) => p.ovr).sort((a, b) => b - a);
    expect(best).toEqual(sorted.slice(0, 3));
    const spread = trim(full, 3, "spread").players.map((p) => p.ovr).sort((a, b) => b - a);
    expect(spread).toEqual([sorted[1], sorted[5], sorted[9]]);
  });

  it("does not grow a team by trimming it", () => {
    const small = trim(full, 4, "best");
    expect(trim(small, 9, "best")).toBe(small);
  });

  it("leaves slots empty when the pool runs out", () => {
    const out = autoFill(emptySlots(5), ROSTER.slice(0, 2), "4-3-3");
    expect(logins(out).sort()).toEqual(logins(ROSTER.slice(0, 2)).sort());
  });

  it("is not ready below two players", () => {
    const one = emptySlots(11);
    expect(readyTeam({ ...full, players: one })).toBeNull();
    one[4] = ROSTER[0];
    expect(readyTeam({ ...full, players: one })).toBeNull();
    expect(readyTeam({ ...full, players: [ROSTER[0]] })).toBeNull();
  });

  it("closes the gaps in a partly filled team", () => {
    const players = emptySlots(11);
    [2, 6, 10].forEach((slot, i) => (players[slot] = ROSTER[i]));
    const t = readyTeam({ ...full, players })!;
    expect(t.players).toHaveLength(3);
    expect(logins(t.players).sort()).toEqual(logins(ROSTER.slice(0, 3)).sort());
    expect(t.kit).toEqual(full.kit);
  });

  it("keeps a complete team in the order it was picked", () => {
    const players = [ROSTER[3], ROSTER[1], ROSTER[2]];
    expect(readyTeam({ ...full, players })!.players).toEqual(players);
  });

  it("rates an empty team 0 and ignores the gaps in a partial one", () => {
    expect(teamRating(emptySlots(5), "4-3-3")).toBe(0);
    const partial = emptySlots(5);
    partial[4] = { ...ROSTER[0], pos: "ST", ovr: 80 };
    expect(teamRating(partial, "4-3-3")).toBe(80);
  });
});

describe("team links", () => {
  it.each([2, 5, 11])("survive a round trip with %i players", (n) => {
    const t: Team = { ...trim(full, n, "best"), name: "Señor Dev's & Co.", formation: "3-5-2", kit: { a: "#12abef", b: "#000000", pattern: "sash" } };
    expect(decode(encodeTeam(t))).toEqual({ name: t.name, kit: t.kit, formation: "3-5-2", logins: t.players.map((p) => p.login) });
  });

  const many = (n: number) => Array.from({ length: n }, (_, i) => `dev${i}`).join(".");
  it.each([
    ["no players", ""],
    ["one player", "xi=torvalds"],
    ["twelve players", "xi=" + many(12)],
    ["a duplicate", "xi=torvalds.gaearon.torvalds"],
    ["a duplicate in another case", "xi=torvalds.Torvalds"],
    ["a gap", "xi=torvalds..gaearon"],
    ["an underscore", "xi=torvalds.a_b"],
    ["a path", "xi=torvalds.a/b"],
    ["markup", "xi=torvalds.<b>"],
    ["only a hyphen", "xi=torvalds.-"],
    ["a login over 39 characters", "xi=torvalds." + "a".repeat(40)],
  ])("reject %s", (_, q) => expect(decode(q)).toBeNull());

  it("fall back when the kit or formation is nonsense", () => {
    const fallback = { kit: { a: "#ffffff", b: "#17324d", pattern: "plain" }, formation: "4-3-3", name: "Mystery team" };
    expect(decode("xi=a.b")).toMatchObject(fallback);
    expect(decode("xi=a.b&k=red.12345.99&f=9-0-1&n=<>")).toMatchObject(fallback);
    expect(decode("xi=a.b&k=..-1&f=constructor")).toMatchObject(fallback);
  });

  it("clean the name", () => {
    expect(decode("xi=a.b&n=" + encodeURIComponent('  <script>"Hi"   there</script> '))!.name).toBe("scriptHi therescript");
    expect(decode("xi=a.b&n=" + "x".repeat(60))!.name).toHaveLength(22);
    expect(cleanName("Łódź & Söhne")).toBe("Łódź & Söhne");
  });

  // BUG: cleanName trims before cutting to 22 characters, so the cut can end on a space.
  it("leave no trailing space when a long name is cut", () => {
    expect(cleanName("a".repeat(21) + " united")).toBe("a".repeat(21));
  });
});
