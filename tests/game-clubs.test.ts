import { describe, expect, it } from "vitest";
import { anyClub, clubById, CLUBS, draftOptions, inRoster, loanTeam, ROSTER } from "@/lib/game/clubs";
import { mulberry } from "@/lib/game/engine";
import { emptySlots, FORMATIONS } from "@/lib/game/squad";
import type { Player } from "@/lib/game/types";

const logins = (ps: Player[]) => ps.map((p) => p.login.toLowerCase());

describe("the roster", () => {
  it("lists everyone once with sane numbers", () => {
    expect(new Set(logins(ROSTER)).size).toBe(ROSTER.length);
    for (const p of ROSTER) for (const v of [p.ovr, ...Object.values(p.stats)]) {
      expect(v).toBeGreaterThan(0);
      expect(v).toBeLessThanOrEqual(99);
    }
  });
  it("is looked up without regard to case", () => {
    expect(inRoster(ROSTER[0].login.toUpperCase())).toBe(ROSTER[0]);
    expect(inRoster("nobody-by-this-name")).toBeNull();
  });
});

describe("the groups you can play", () => {
  it("has six, each harder than the last", () => {
    expect(CLUBS).toHaveLength(6);
    expect(new Set(CLUBS.map((c) => c.id)).size).toBe(6);
    const levels = CLUBS.map((c) => c.level);
    expect(levels).toEqual([...new Set(levels)].sort((a, b) => a - b));
    expect(clubById("systems")?.name).toBe("Systems XI");
    expect(CLUBS).toContain(anyClub());
    expect(clubById("nope")).toBeNull();
    expect(clubById(null)).toBeNull();
  });
  it.each(CLUBS.map((c) => [c.name, c] as const))("%s fields eleven different people", (_, club) => {
    expect(club.players).toHaveLength(11);
    expect(club.players.every(Boolean)).toBe(true);
    expect(new Set(logins(club.players)).size).toBe(11);
    expect(FORMATIONS).toHaveProperty([club.formation]);
  });
});

describe("the draft", () => {
  it.each([2, 5, 8, 11])("always offers three new faces while drafting %i", (n) => {
    const rng = mulberry(n);
    const team = emptySlots(n);
    for (let i = 0; i < n; i++) {
      const three = draftOptions(team, "4-2-3-1", i, rng);
      expect(new Set(logins(three)).size).toBe(3);
      const taken = logins(team.filter((p) => p !== null));
      for (const l of logins(three)) expect(taken).not.toContain(l);
      team[i] = three[i % 3];
    }
  });
  it("is repeatable with a seeded rng", () => {
    const go = () => draftOptions(emptySlots(5), "4-3-3", 2, mulberry(3));
    expect(go()).toEqual(go());
  });
  it("lends eleven different people to somebody without a team", () => {
    const club = loanTeam(mulberry(8));
    expect(club.players.every(Boolean)).toBe(true);
    expect(new Set(logins(club.players)).size).toBe(11);
  });
});
