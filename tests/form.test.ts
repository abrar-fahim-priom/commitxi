import { expect, it } from "vitest";
import { form } from "@/lib/game/form";
it("deduplicates overlapping GitHub calendars and never joins a gap into a streak", () => {
  const d = form([
    ["2026-01-02", 2],
    ["2026-01-01", 1],
    ["2026-01-02", 2],
    ["2026-01-04", 5],
    ["2026-01-05", 0],
  ])!;
  expect(d.total).toBe(8);
  expect(d.longest).toBe(2);
  expect(d.active).toBe(3);
  expect(d.day).toBe("Sunday");
  expect(d.peak.date).toBe("2026-01-04");
  expect(d.weeks.map((w) => w.value)).toEqual([8, 0]);
  expect(d.complete).toBe(false);
});
it("compares two distinct 28-day windows", () => {
  const data = form(
    Array.from({ length: 56 }, (_, i) => [
      new Date(Date.UTC(2026, 0, i + 1)).toISOString().slice(0, 10),
      i < 28 ? 1 : 4,
    ]),
  )!;
  expect(data.complete).toBe(true);
  expect(data.recent).toBe(112);
  expect(data.before).toBe(28);
  expect(data.longest).toBe(56);
});
it("allows samples with no calendar", () => expect(form([])).toBeNull());
