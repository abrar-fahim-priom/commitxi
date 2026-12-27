import { describe, expect, it } from "vitest";
import { ROSTER } from "@/lib/game/clubs";
import { chanceOf, matchup, playShootout, reachGap, REACH, shootoutWinner, verdict, type Outcome, type PenSide } from "@/lib/game/penalties";
import type { Player } from "@/lib/game/types";

const kicks = (s: string): Outcome[] => [...s].map((c) => (c === "g" ? "goal" : c === "s" ? "save" : "miss"));
const rated = (v: number): Player => ({ ...ROSTER[0], ovr: v, stats: { pac: v, sho: v, pas: v, dri: v, def: v, phy: v } });

describe("shootoutWinner", () => {
  it.each([
    ["nothing taken", "", "", null],
    ["level part way", "gg", "gg", null],
    ["3-0 with two left to reply", "ggg", "mmm", 0],
    ["2-0 with two left to reply", "ggm", "mmm", null],
    ["3-0 with three left to reply", "ggg", "mm", null],
    ["away out of reach", "msm", "ggg", 1],
    ["5-4 after five", "ggggg", "ggggm", 0],
    ["4-5 after five", "ggggm", "ggggg", 1],
    ["4-4 with one kick to come", "ggggm", "gggg", null],
    ["level after five", "gggmm", "mmggg", null],
    ["sudden death, reply still to come", "gggmmg", "mmggg", null],
    ["sudden death won at home", "gggmmg", "mmgggs", 0],
    ["sudden death won away", "gggmmm", "mmgggg", 1],
    ["sudden death still level", "gggmmgg", "mmggggg", null],
  ] as const)("%s", (_, a, b, want) => {
    expect(shootoutWinner(kicks(a), kicks(b))).toBe(want);
    // The same shootout with the sides swapped.
    expect(shootoutWinner(kicks(b), kicks(a))).toBe(want === null ? null : want === 0 ? 1 : 0);
  });
});

const KIT = { a: "#ffffff", b: "#000000", pattern: "plain" } as const;
const solo = (v: number, login: string): PenSide => {
  const p = { ...rated(v), login };
  return { name: login, kit: KIT, takers: [p], keeper: p };
};
const RUNS = 3000;
const winRate = (a: number, b: number) => {
  let won = 0;
  for (let s = 0; s < RUNS; s++) won += playShootout([solo(a, "a"), solo(b, "b")], s).winner === 0 ? 1 : 0;
  return won / RUNS;
};

describe("a shootout played from stats", () => {
  it("is the same every time for the same seed, and not for another", () => {
    const sides: [PenSide, PenSide] = [solo(80, "a"), solo(78, "b")];
    expect(playShootout(sides, 7)).toEqual(playShootout(sides, 7));
    const kinds = new Set(Array.from({ length: 20 }, (_, s) => playShootout(sides, s).kicks.map((k) => k.outcome).join()));
    expect(kinds.size).toBeGreaterThan(10);
  });

  it("is fair between equals, and favours the better player without making it certain", () => {
    const even = winRate(80, 80), five = winRate(85, 80), ten = winRate(90, 80), twenty = winRate(95, 75);
    expect(even).toBeGreaterThan(0.46);
    expect(even).toBeLessThan(0.54);
    expect(five).toBeGreaterThan(even);
    expect(ten).toBeGreaterThan(five);
    expect(twenty).toBeGreaterThan(ten);
    expect(ten).toBeGreaterThan(0.65);
    expect(ten).toBeLessThan(0.85);
    expect(twenty).toBeGreaterThan(0.82);
    expect(twenty).toBeLessThan(0.98);
  });

  it("raises the chance with every attacking stat and lowers it with every keeping one", () => {
    const base = rated(70), up = (k: "sho" | "dri" | "phy" | "def") => ({ ...base, stats: { ...base.stats, [k]: 85 } });
    for (const k of ["sho", "dri", "phy"] as const) expect(chanceOf(up(k), base)).toBeGreaterThan(chanceOf(base, base));
    expect(chanceOf(base, up("def"))).toBeLessThan(chanceOf(base, base));
    expect(chanceOf(base, { ...base, ovr: 90 })).toBeLessThan(chanceOf(base, base));
  });

  it("always ends, with a score that matches the kicks and the winner", () => {
    for (let s = 0; s < 2000; s++) {
      const r = playShootout([solo(99, "a"), solo(99, "b")], s);
      const of = (side: 0 | 1) => r.kicks.filter((k) => k.side === side).map((k) => k.outcome);
      expect(shootoutWinner(of(0), of(1))).toBe(r.winner);
      expect(r.score[r.winner]).toBeGreaterThan(r.score[r.winner === 0 ? 1 : 0]);
      expect(of(0).length).toBeLessThanOrEqual(12);
      r.kicks.forEach((k, i) => expect(k.side).toBe(i % 2));
    }
  });

  it("puts the ball and the keeper where the outcome says", () => {
    const seen = new Set<Outcome>();
    for (let s = 0; s < 600; s++)
      for (const k of playShootout([solo(75, "a"), solo(82, "b")], s).kicks) {
        seen.add(k.outcome);
        const inside = Math.abs(k.aim.x) < 0.95 && k.aim.y < 0.95 && k.aim.y > 0;
        const gap = reachGap(k.aim, k.dive);
        if (k.outcome === "goal") { expect(inside).toBe(true); expect(gap).toBeGreaterThan(REACH); }
        if (k.outcome === "save") { expect(inside).toBe(true); expect(gap).toBeLessThan(REACH); }
        if (k.outcome === "miss") expect(Math.abs(k.aim.x) > 1.1 || k.aim.y > 1.1).toBe(true);
        if (k.outcome === "post") expect(Math.abs(k.aim.x) === 1 || k.aim.y === 1).toBe(true);
      }
    expect([...seen].sort()).toEqual(["goal", "miss", "post", "save"]);
  });

  it("gives every taker of a team a turn, and explains itself", () => {
    const team: PenSide = { ...solo(80, "a"), takers: ROSTER.slice(0, 3) };
    const sides: [PenSide, PenSide] = [team, solo(80, "b")];
    const r = playShootout(sides, 3);
    expect(r.kicks.filter((k) => k.side === 0).slice(0, 3).map((k) => k.taker.login)).toEqual(ROSTER.slice(0, 3).map((p) => p.login));
    expect(matchup(r.kicks[1], 0)).toBe("Finishing 80 against Defending 80");
    expect(verdict(sides, r)).toContain("% chance with each kick");
  });
});
