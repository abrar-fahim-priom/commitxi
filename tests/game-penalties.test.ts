import { describe, expect, it } from "vitest";
import { ROSTER } from "@/lib/game/clubs";
import { mulberry } from "@/lib/game/engine";
import { aiDive, aiShot, shootoutWinner, strike, wobble, ZONES, type Outcome } from "@/lib/game/penalties";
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

describe("strike", () => {
  const keeper = rated(80);
  const never = () => {
    throw new Error("should not need luck");
  };
  it("misses outside the frame, wherever the keeper goes", () => {
    for (const aim of [{ x: 1.05, y: 0.5 }, { x: -1.05, y: 0.5 }, { x: 0, y: 1.05 }]) expect(strike(aim, aim, keeper, never)).toBe("miss");
  });
  it("is saved when the keeper guesses right and scores when they do not", () => {
    for (const z of ZONES) {
      expect(strike(z, z, keeper, never)).toBe("save");
      expect(strike(z, { x: z.x > 0 ? -0.72 : 0.72, y: z.y }, keeper, never)).toBe("goal");
    }
  });
  it("is a coin toss at full stretch", () => {
    const dive = { x: 0, y: 0.5 }, aim = { x: 0.4, y: 0.5 };
    expect(strike(aim, dive, keeper, () => 0.1)).toBe("save");
    expect(strike(aim, dive, keeper, () => 0.9)).toBe("goal");
  });
  it("gives a better keeper a longer reach", () => {
    const dive = { x: 0, y: 0.5 }, aim = { x: 0.36, y: 0.5 };
    expect(strike(aim, dive, rated(99), never)).toBe("save");
    expect(strike(aim, dive, rated(40), never)).toBe("goal");
  });
});

describe("aim and AI", () => {
  it.each([1, 40, 75, 99])("wobbles just past the frame and no further (shooting %i)", (sho) => {
    const at = Array.from({ length: 1200 }, (_, i) => wobble(i / 60, sho));
    const xs = at.map((s) => s.x), ys = at.map((s) => s.y);
    expect(Math.max(...xs)).toBeGreaterThan(1);
    expect(Math.max(...xs)).toBeLessThanOrEqual(1.12);
    expect(Math.min(...xs)).toBeGreaterThanOrEqual(-1.12);
    expect(Math.max(...ys)).toBeLessThanOrEqual(1.12);
    expect(Math.min(...ys)).toBeGreaterThanOrEqual(-0.12 - 1e-9);
  });

  it("is calmer for a better finisher", () => {
    const travel = (sho: number) => {
      let d = 0;
      for (let i = 1; i < 600; i++) d += Math.abs(wobble(i / 60, sho).x - wobble((i - 1) / 60, sho).x);
      return d;
    };
    expect(travel(99)).toBeLessThan(travel(50));
  });

  /** 300 kicks by an AI taker against an AI keeper. */
  function kickAll(sho: number) {
    const rng = mulberry(5), seen = new Set<Outcome>();
    for (let i = 0; i < 300; i++) {
      const { aim, tell } = aiShot(rated(sho), rng);
      const dive = aiDive(rng);
      expect(ZONES).toContain(dive);
      expect([-1, 0, 1]).toContain(tell);
      expect(aim.y).toBeGreaterThanOrEqual(0.05);
      expect(Math.abs(aim.x)).toBeLessThan(1.2);
      seen.add(strike(aim, dive, rated(70), rng));
    }
    return [...seen].sort();
  }
  it("has a poor AI taker score, miss and get saved", () => expect(kickAll(50)).toEqual(["goal", "miss", "save"]));

  // BUG: from about 68 shooting the spread is too small to ever leave the frame, though aiShot says it "sometimes misses".
  it("has a decent AI taker miss now and then", () => expect(kickAll(75)).toContain("miss"));
});
