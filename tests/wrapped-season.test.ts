import { describe, it, expect } from "vitest";
import { season, chapters } from "@/lib/wrapped/season";
import type { Card } from "@/lib/scoring/types";
const player = {
  login: "sample",
  report: { metrics: [] },
  position: "ST",
  overall: 75,
  topLanguage: "Rust",
} as unknown as Card;
describe("Wrapped", () => {
  it("counts a calendar date once, respects the selected year and keeps the current rating separate", () => {
    const s = season(
      player,
      [
        ["2024-02-29", 3],
        ["2023-12-31", 99],
        ["2024-02-28", 1],
        ["2024-02-29", 0],
      ],
      2024,
    );
    expect(s.stats.total).toBe(4);
    expect(s.stats.longest).toBe(2);
    expect(s.peak).toBe("29 Feb 2024");
    expect(s.summaries).toHaveLength(chapters.length);
    expect(s.summaries[5]).toContain("Current 75 ST");
  });
  it("never awards an inactive player a matchday or best day", () => {
    const s = season(player, [["2025-03-20", 0]]);
    expect(s.summaries[2]).toBe("No matchday yet.");
    expect(s.summaries[4]).toBe("No peak day yet.");
    expect(() => season(player, [])).toThrow(/No daily/);
  });
  it("reports a tie without making the first weekday the winner", () => {
    const s = season(player, [
      ["2025-02-10", 1],
      ["2025-02-11", 1],
    ]);
    expect(s.matchLabel).toBe("1 contribution each");
    expect(s.summaries[2]).toContain("tied");
  });
  it("includes all 366 days in a leap year", () => {
    const days = Array.from({ length: 366 }, (_, i): [string, number] => [
      new Date(Date.UTC(2024, 0, 1 + i)).toISOString().slice(0, 10),
      1,
    ]);
    expect(season(player, days, 2024).stats.longest).toBe(366);
    expect(season(player, days).stats.longest).toBe(365);
  });
});
