import { readFile } from "node:fs/promises";
import sharp from "sharp";
import { editionArt, KINDS, type Kind } from "@/lib/xi/faces";
import { expect, it } from "vitest";
import {
  design,
  query,
  families,
  artwork,
  backgroundFor,
  studioFamilies,
  familyIndex,
  FIFA,
} from "@/lib/xi/card";
import { SAMPLE_CARDS } from "@/lib/github/samples";
const profile = { ...SAMPLE_CARDS[0], country: "bd" };
it.each(families)("round trips %s through a live URL", (style) => {
  const d = design(
    profile,
    new URLSearchParams({
      style,
      number: "10",
      finish: "Chrome",
      motto: "A & B",
      color: "dc9567",
    }),
  );
  expect(families[d.family]).toBe(style);
  expect(design(profile, new URLSearchParams(String(query(d))))).toEqual(d);
  expect(artwork(profile, d, "", "", true)).not.toEqual(
    artwork(profile, d, "", "", false),
  );
});
it("preserves an explicit flag removal", () => {
  const d = design(profile);
  expect(d.country).toBe("bd");
  expect(design(profile, query({ ...d, country: "" })).country).toBe("");
});
it("rejects unsupported styles and unsafe paint values", () => {
  expect(
    design(
      profile,
      new URLSearchParams({
        style: "bad",
        color: "url(file)",
        number: "100",
        finish: "bad",
      }),
    ),
  ).toEqual(design(profile));
});

it("offers each appearance once in Studio and keeps old links working", () => {
  expect(new Set(studioFamilies)).toEqual(
    new Set(families.map((_, i) => i).filter((i) => i !== FIFA)),
  );
  expect(design(profile).family).toBe(FIFA);
  expect(familyIndex("Legendary")).toBe(familyIndex("Legend"));
  expect(familyIndex("Epic")).toBe(familyIndex("Fame"));
  expect(familyIndex("Show Time")).toBe(familyIndex("ShowTime"));
});

it.each(Object.keys(KINDS) as Kind[])(
  "uses the bundled %s artwork on both sides",
  async (kind) => {
    const d = design(
      profile,
      new URLSearchParams({ style: KINDS[kind].label }),
    );
    const path = backgroundFor(profile, d.family);
    expect(path).toBe(editionArt(kind));
    const bytes = await readFile("public" + path);
    expect((await sharp(bytes).metadata()).width).toBe(810);
    const plate = "data:image/jpeg;base64," + bytes.toString("base64");
    for (const back of [false, true]) {
      const svg = artwork(profile, d, "", "", back, "", plate);
      expect(svg.includes(plate)).toBe(true);
      const png = await sharp(Buffer.from(svg)).resize(120).png().toBuffer();
      expect(png.byteLength).toBeGreaterThan(2500);
    }
  },
);
