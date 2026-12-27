import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import CustomMatch from "@/components/game/CustomMatch";
import { CLUBS, inRoster } from "@/lib/game/clubs";
import { PERSONAL, WORK } from "@/lib/identity";
const render = (locked: boolean, source = "ai") =>
  renderToStaticMarkup(
    createElement(CustomMatch, {
      initial: [inRoster(WORK)!],
      rival: CLUBS[0],
      customAway: true,
      source,
      locked,
      cancel: () => {},
      onReady: () => {},
    }),
  );
it("shows a single search with pictured quick picks for either side", () => {
  const html = render(false);
  expect(html).not.toContain("<textarea");
  expect(html).toContain("Search GitHub players");
  expect(html).toContain("Add @torvalds to Home");
  expect(html).toContain("Add @torvalds to Away");
  expect(html).toContain("Linus Torvalds");
  expect(html).toContain("Remove @" + PERSONAL + " from Home");
  expect(html).not.toContain("Add @" + PERSONAL);
  expect(html).not.toContain(WORK);
  expect(html).toContain("Review lineups");
  expect(html).not.toContain("Kick off");
});
it("preserves a challenge opponent", () => {
  const html = render(true);
  expect(html).not.toContain("<select");
  expect(html).toContain(CLUBS[0].name);
  expect(html).not.toContain("Add @torvalds to Away");
});
it("retains both sets of players when editing", () => {
  const html = render(false, "custom");
  expect(html).toContain("Remove @" + CLUBS[0].players[0].login + " from Away");
  expect(html).toContain("Pick at least two");
});
