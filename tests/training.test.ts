import { it, expect } from "vitest";
import { STATS } from "@/lib/scoring/constants";
import { cabinet, drill, frame, press, tick } from "@/lib/game/training";
import { SAMPLE_CARDS } from "@/lib/github/samples";
import { isFounder, PERSONAL, WORK } from "@/lib/identity";
import { ROSTER, inRoster } from "@/lib/game/clubs";
import { design, FIFA, SIGNATURE } from "@/lib/xi/card";
it("defaults to FIFA, keeps explicit styles and shows one combined founder card", () => {
  expect(design(SAMPLE_CARDS[0]).family).toBe(FIFA);
  expect(
    design(SAMPLE_CARDS[0], new URLSearchParams("style=Signature")).family,
  ).toBe(SIGNATURE);
  expect(
    design(SAMPLE_CARDS[0], new URLSearchParams("style=Matchday")).family,
  ).toBe(0);
  expect(ROSTER.filter(p => isFounder(p.login))).toHaveLength(1);
  expect(inRoster(WORK)).toBe(inRoster(PERSONAL));
  expect(inRoster(PERSONAL)).toMatchObject({ login: PERSONAL, combined: true });
});
it.each(STATS)("finishes %s on time and locks scores", (k) => {
  const r = drill(k, 70);
  for (let i = 0; i < 1000; i++) {
    tick(r, 0.022);
    press(r, i % 2 ? -1 : 1);
  }
  expect(r.done).toBe(true);
  expect(r.t).toBe(r.length);
  expect(r.score).toBeGreaterThanOrEqual(0);
  expect(r.score).toBeLessThanOrEqual(100);
  const end = { ...r };
  tick(r, 2);
  press(r, 1);
  expect(r).toEqual(end);
});
it("requires alternating sprint steps", () => {
  const r = drill("pac", 90);
  press(r, 1);
  press(r, 1);
  expect(r.step).toBe(1);
  for (let i = 0; i < 29; i++) press(r, i % 2 ? 1 : -1);
  expect(r.score).toBe(100);
});
it.each(["dri", "pas", "def"] as const)(
  "accepts one correct %s input per gate",
  (k) => {
    const r = drill(k, 62);
    let last = -1;
    while (!r.done) {
      const f = frame(r);
      if (f.i !== last && f.open) {
        last = f.i;
        press(r, f.side);
        press(r, f.side);
        expect(r.step).toBe(last + 1);
      }
      tick(r, 0.02);
    }
    expect(r.score).toBe(100);
  },
);
it("penalizes tackling before the cue", () => {
  const r = drill("def", 91);
  press(r, frame(r).side);
  tick(r, 1);
  press(r, frame(r).side);
  expect(r.score).toBe(0);
});
it("scores accurate finishing across five moving targets", () => {
  const r = drill("sho", 75);
  while (!r.done) {
    const f = frame(r);
    if (Math.abs(f.marker - f.target) < 0.02) press(r, 1);
    tick(r, 0.01);
  }
  expect(r.step).toBe(5);
  expect(r.score).toBe(100);
});
it("rewards regulating stamina", () => {
  const r = drill("phy", 63);
  while (!r.done) {
    r.held = r.stamina > 0.6;
    tick(r, 0.02);
  }
  expect(r.score).toBe(100);
});
it("leaves trophies locked with no available metrics", () => {
  const c = SAMPLE_CARDS[0];
  expect(
    cabinet({
      ...c,
      activity: undefined,
      awards: [],
      report: { ...c.report, metrics: [] },
      years: [],
    }).every((t) => t.count < t.goal),
  ).toBe(true);
});

it("keeps seasonal honours separate from GitHub milestones", () => {
  const c = SAMPLE_CARDS[0];
  const list = cabinet({
    ...c,
    awards: [{ key: "ballon_dor", year: 2024, reason: "Standout season" }],
    report: {
      ...c.report,
      metrics: c.report.metrics.map((m) =>
        m.label === "Stars earned" ? { ...m, value: 100 } : m,
      ),
    },
  });
  expect(new Set(list.map((a) => a.id)).size).toBe(9);
  expect(list.find((a) => a.id === "ballon_dor")?.detail).toContain("2024");
  expect(list.find((a) => a.id === "golden_boot")?.count).toBe(0);
  expect(list.find((a) => a.id === "star")?.count).toBe(100);
});
