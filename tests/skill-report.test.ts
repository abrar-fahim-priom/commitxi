import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { SkillReport } from "@/components/game/scout/SkillReport";
import { SAMPLE_CARDS } from "@/lib/github/samples";
import type { Card, StatKey } from "@/lib/scoring/types";

const card = SAMPLE_CARDS[0];
function render(skill: StatKey, profile: Card = card) {
  return renderToStaticMarkup(
    createElement(SkillReport, { card: profile, skill }),
  );
}

it("keeps the six skill reports paired with their GitHub measures", () => {
  const labels = {
    pac: ["Active days", "Contributions"],
    sho: ["Stars earned", "Followers"],
    pas: ["PRs in 12 months", "Followers"],
    dri: ["Languages", "Public repos"],
    def: ["Code reviews", "Issues"],
    phy: ["Contributions", "Years recorded"],
  };
  for (const [key, pair] of Object.entries(labels)) {
    const html = render(key as StatKey);
    for (const label of pair) expect(html).toContain(label + "</dt>");
  }
});

it("distinguishes missing activity from zero recent contributions", () => {
  expect(render("pac", { ...card, activity: undefined })).not.toContain(
    "Contributions</dt>",
  );
  const html = render("pac", {
    ...card,
    activity: { days: 0, years: 1, repos: 0, recent: 0 },
  });
  expect(html).toContain("Contributions</dt><dd>0</dd>");
});
