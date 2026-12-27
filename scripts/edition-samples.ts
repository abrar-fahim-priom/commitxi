import { readFileSync } from "node:fs";
import { artwork, backgroundFor, design, families } from "../lib/xi/card";
import { SAMPLE_CARDS } from "../lib/github/samples";
import sharp from "sharp";
const c = {
  ...SAMPLE_CARDS[0],
  login: "commit-xi",
  name: "Arif Noor",
  overall: 92,
  position: "ST" as const,
  stats: { pac: 96, sho: 94, pas: 84, dri: 91, def: 64, phy: 87 },
};
const data = (path: string, mime: string) =>
  "data:image/" + mime + ";base64," + readFileSync(path).toString("base64");
Promise.all(
  families.map((style) =>
    sharp(
      Buffer.from(
        artwork(
          c,
          design(c, new URLSearchParams({ style, country: "bd" })),
          data("public/striker.jpg", "jpeg"),
          data("public/badges/flags/bd.png", "png"),
          false,
          "",
          backgroundFor(c, families.indexOf(style))
            ? data(
                "public" + backgroundFor(c, families.indexOf(style)),
                style === "FIFA" ? "png" : "jpeg",
              )
            : "",
        ),
      ),
    )
      .png({ palette: true, quality: 95 })
      .toFile("public/editions/" + style + ".png"),
  ),
);
