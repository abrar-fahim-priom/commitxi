import { expect, it } from "vitest";
import { design, query, families, artwork } from "@/lib/xi/card";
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
