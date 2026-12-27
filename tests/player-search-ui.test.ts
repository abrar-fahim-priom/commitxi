import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { inRoster } from "@/lib/game/clubs";
import { PERSONAL, WORK } from "@/lib/identity";
import PlayerSearch from "@/components/game/PlayerSearch";
import HomeDuel from "@/components/game/HomeDuel";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

it("puts a pictured search on both sides and keeps the combined player in one corner", () => {
  const html = renderToStaticMarkup(
    createElement(HomeDuel, { who: inRoster(WORK)!, mine: true }),
  );
  expect(html.match(/role="combobox"/g)).toHaveLength(2);
  expect(html.match(/class="ps-selected"/g)).toHaveLength(2);
  expect(html).toContain("Abrar Fahim Priom");
  expect(html).toContain("@" + PERSONAL);
  expect(html).not.toContain(WORK);
  expect(html).toContain("@ThePrimeagen");
});

it("doesn't place a searched player on both sides when they match the default rival", () => {
  const html = renderToStaticMarkup(
    createElement(HomeDuel, { who: inRoster("ThePrimeagen")!, mine: true }),
  );
  expect(html.match(/@ThePrimeagen/g)).toHaveLength(1);
  expect(html).toContain("@torvalds");
});

it("distinguishes signing one player from replacing a team by call-up", () => {
  const sign = renderToStaticMarkup(
    createElement(PlayerSearch, {
      label: "GitHub username",
      action: "Sign",
      onPick: vi.fn(),
    }),
  );
  const group = renderToStaticMarkup(
    createElement(PlayerSearch, {
      label: "Repository or GitHub account",
      action: "Call up",
      onCallUp: vi.fn(),
    }),
  );
  expect(sign).toContain('placeholder="Search GitHub"');
  expect(sign).toContain('aria-expanded="false"');
  expect(group).toContain('placeholder="owner/repo or @user"');
  expect(group).toContain("Call up");
});
