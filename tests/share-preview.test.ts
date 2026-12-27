import { expect, it } from "vitest";
import { cardQuery, sharePreview } from "@/lib/share-preview";

it("gives a shared page its own title, address and picture", () => {
  const m = sharePreview({ title: "T", description: "D", path: "/a?style=FIFA", image: "/a/preview?style=FIFA" });
  expect(m.openGraph).toMatchObject({ title: "T", description: "D", url: "/a?style=FIFA", images: [{ url: "/a/preview?style=FIFA", width: 1200, height: 630 }] });
  expect(m.twitter).toMatchObject({ card: "summary_large_image", title: "T", images: [{ url: "/a/preview?style=FIFA" }] });
});
it("falls back to the site picture", () => {
  expect(sharePreview({ title: "T", description: "D", path: "/squad" }).openGraph).toMatchObject({ images: [{ url: "/opengraph-image" }] });
});
it("keeps only what changes the look of a card", () => {
  expect(cardQuery({ style: "FIFA", country: "bd", utm_source: "x", number: ["1", "2"], color: "" })).toBe("?style=FIFA&country=bd");
  expect(cardQuery({})).toBe("");
  expect(cardQuery({ motto: "a&b" })).toBe("?motto=a%26b");
});

it("keeps the combined edition in a social image URL",()=>{
 expect(cardQuery({combined:"1",style:"Signature"})).toBe("?style=Signature&combined=1")
})
