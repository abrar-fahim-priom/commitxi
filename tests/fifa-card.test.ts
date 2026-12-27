import { describe, expect, it } from "vitest";
import { SAMPLE_CARDS } from "@/lib/github/samples";
import { artwork, colorFor, design, families, FIFA, query, SIGNATURE, sizeOf } from "@/lib/xi/card";
import { posName } from "@/lib/xi/faces";
import { fifaArt, fifaFace, fifaInk } from "@/lib/xi/fifa";
import type { Finish } from "@/lib/scoring/types";

const card = SAMPLE_CARDS[0];
const finishes: Finish[] = ["bronze", "silver", "gold", "totw", "toty", "icon", "founder"];

describe("FIFA-style card", () => {
  it("keeps the style numbers that code and links rely on", () => {
    expect(families[FIFA]).toBe("FIFA");
    expect(families[SIGNATURE]).toBe("Signature");
  });
  it("is chosen by ?style=FIFA and survives a round trip", () => {
    const d = design(card, new URLSearchParams("style=fifa"));
    expect(d.family).toBe(FIFA);
    expect(d.color).toBe(colorFor(card, FIFA));
    expect(design(card, query(d))).toEqual(d);
    expect(sizeOf(d)).toEqual({ width: 810, height: 1230 });
  });
  it.each(finishes)("draws the %s tier art", (finish) => {
    const c = { ...card, finish, founder: undefined };
    const svg = fifaFace(c, { ink: fifaInk(c), full: true, src: { art: fifaArt(c) } }, "t");
    expect(svg).toContain(`href="${fifaArt(c)}"`);
    expect(svg).not.toContain("undefined");
    expect(svg).not.toContain("NaN");
  });
  it("shows the six numbers only on the large card", () => {
    const draw = (full: boolean, pac: number) => fifaFace({ ...card, stats: { ...card.stats, pac } }, { ink: "#000000", full, src: {} }, "t");
    expect(draw(true, 11)).not.toBe(draw(true, 88));
    expect(draw(false, 11)).toBe(draw(false, 88));
  });
  it("falls back to the login for names the font cannot write, and never prints markup", () => {
    const draw = (name: string) => fifaFace({ ...card, name }, { ink: "#000000", full: true, src: {} }, "t");
    expect(draw("李小龙")).toBe(draw(card.login.toUpperCase()));
    expect(draw("<script>x</script>")).not.toContain("script");
  });
  it("refuses art from anywhere but the card folder", () => {
    expect(fifaFace(card, { ink: "#000000", full: true, src: { art: "https://evil.example/a.png" } }, "t")).not.toContain("evil");
  });
  it("has a different back", () => {
    const d = design(card, new URLSearchParams("style=FIFA"));
    expect(artwork(card, d, "", "", true)).not.toBe(artwork(card, d, "", ""));
  });
});
it("names positions to match the card style", () => {
  expect([posName("ST"), posName("ST", "efootball"), posName("ST", "fifa"), posName("LW", "fifa")]).toEqual(["CF", "CF", "ST", "LW"]);
});
