import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { CareerCabinet } from "@/components/game/scout/CareerCabinet";
import { FormGuide } from "@/components/game/scout/SkillPlot";
import { SAMPLE_CARDS } from "@/lib/github/samples";
import type { Card } from "@/lib/scoring/types";

const card = SAMPLE_CARDS[0];
const recap = (calendar: Card["calendar"]) =>
  renderToStaticMarkup(
    createElement(FormGuide, { card: { ...card, calendar } }),
  );

it("separates the highest weekday total from the busiest single date", () => {
  const html = recap([
    ["2026-01-01", 8],
    ["2026-01-02", 12],
    ["2026-01-08", 7],
  ]);
  expect(html).toContain("Thursday</em> is matchday");
  expect(html).toContain(
    'aria-label="Thursday, 15 contributions" aria-pressed="true"',
  );
  expect(html.indexOf('aria-label="Monday,')).toBeLessThan(
    html.indexOf('aria-label="Sunday,'),
  );
  expect(html).toContain("Longest streak</span><strong>2</strong>");
  expect(html).toContain("Daily average</span><strong>9.0</strong>");
  expect(html).toContain("Busiest day</span><strong>12</strong>");
  expect(html).toContain("Contributions on 2 Jan 2026");
  expect(html).toContain("Last 28 days</span><strong>27</strong>");
  expect(html).not.toContain("vs previous 28 days");
});

it("shows the change in contributions for two complete periods", () => {
  const html = recap(
    Array.from({ length: 56 }, (_, i) => [
      new Date(Date.UTC(2026, 0, i + 1)).toISOString().slice(0, 10),
      i < 28 ? 2 : 3,
    ]),
  );
  expect(html).toContain("+28 vs previous 28 days");
  expect(recap(undefined)).toBe("");
  expect(recap([["2026-01-01", 0]])).toBe("");
});

it("places earned silverware first and exposes shelf and close-up controls", () => {
  const html = renderToStaticMarkup(
    createElement(CareerCabinet, {
      card: {
        ...card,
        awards: [],
        years: [],
        activity: { days: 150, years: 1, repos: 0, recent: 150 },
        report: { ...card.report, metrics: [] },
      },
      onInspect: () => {},
    }),
  );
  expect(html).toContain("1 / 9 earned");
  expect(html).toContain('aria-label="Previous trophies"');
  expect(html).toContain('aria-label="Next trophies"');
  const [shelf, dialog] = html.split("<dialog");
  expect(shelf.match(/aria-haspopup="dialog"/g)).toHaveLength(9);
  expect(shelf.match(/<strong>(.*?)<\/strong>/)?.[1]).toBe("League Title");
  expect(shelf).toContain("Golden Boot");
  expect(shelf).toContain("0 / 25");
  expect(dialog).toContain('aria-labelledby="trophy-title"');
  expect(dialog).toContain('id="trophy-title">League Title');
  expect(dialog).toContain('aria-label="Close trophy"');
  expect(dialog).toContain("Next trophy");
});

it("uses singular labels for a single contribution", () => {
  const html = recap([["2026-01-01", 1]]);
  expect(html).toContain('aria-label="Thursday, 1 contribution"');
  expect(html).toContain("Contribution on 1 Jan 2026");
  expect(html).not.toContain("1 contributions");
});
