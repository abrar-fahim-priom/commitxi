import "server-only";
import { readFile } from "node:fs/promises";
import sharp from "sharp";
import { artwork, type Design } from "./card";
import type { Card } from "../scoring/types";
export async function render(c: Card, d: Design, back = false) {
  let avatar = "";
  const url = new URL(c.avatarUrl);
  if (
    !back &&
    !d.photo &&
    url.origin === "https://avatars.githubusercontent.com"
  ) {
    try {
      const res = await fetch(url, {
        signal: AbortSignal.timeout(6000),
        next: { revalidate: 3600 },
      });
      if (res.ok)
        avatar =
          "data:image/jpeg;base64," +
          (
            await sharp(Buffer.from(await res.arrayBuffer()))
              .resize(620, 620)
              .jpeg()
              .toBuffer()
          ).toString("base64");
    } catch {
      /* keep the badge and stats if the avatar is unavailable */
    }
  }
  const flag =
    d.country && /^[a-z]{2,3}$/.test(d.country)
      ? await readFile(
          process.cwd() + "/public/badges/flags/" + d.country + ".png",
        )
          .then((b) => "data:image/png;base64," + b.toString("base64"))
          .catch(() => "")
      : "";
  return sharp(Buffer.from(artwork(c, d, avatar, flag, back)))
    .png()
    .toBuffer();
}
export function png(bytes: Buffer, cache = "private, no-store") {
  return new Response(new Uint8Array(bytes), {
    headers: { "Content-Type": "image/png", "Cache-Control": cache },
  });
}
