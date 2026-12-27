import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import CustomMatch from "@/components/game/CustomMatch";
import { CLUBS } from "@/lib/game/clubs";
const render = (locked: boolean) =>
  renderToStaticMarkup(
    createElement(CustomMatch, {
      initial: "abrar-fahim-priom",
      rival: CLUBS[0],
      customAway: true,
      locked,
      cancel: () => {},
      onReady: () => {},
    }),
  );
it("shows both username fields and keeps kickoff behind a review step", () => {
  const html = render(false);
  expect(html).toContain("abrar-fahim-priom</textarea>");
  expect(html.match(/<textarea[^>]*>/g)).toHaveLength(2);
  expect(html).not.toContain("disabled");
  expect(html).toContain("Review lineups");
  expect(html).not.toContain("Kick off");
});
it("preserves a challenge opponent", () => {
  const html = render(true);
  expect(html).not.toContain("<select");
  expect(html).toContain(CLUBS[0].name);
});
