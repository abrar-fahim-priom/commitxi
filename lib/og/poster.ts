import "server-only";
import sharp from "sharp";
import type { Card } from "../scoring/types";
import { design, FIFA, type Design } from "../xi/card";
import { canWrite, text } from "../xi/draw";
import { KINDS, kindOf, posName } from "../xi/faces";
import { render } from "../xi/render";
import { HEIGHT, LOGO, night, WIDTH, type Point } from "./pitch";

export const cardName = (c: Pick<Card, "name" | "login">) => (canWrite(c.name) && c.name.trim() ? c.name.trim() : c.login);

/** One card, sized and tilted, ready to lay on the pitch around a centre point. */
async function placed(card: Card, d: Design, height: number, tilt: number, [cx, cy]: Point) {
  const input = await sharp(await render(card, d)).resize({ height }).rotate(tilt, { background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
  const { width = 0, height: h = 0 } = await sharp(input).metadata();
  return { input, left: Math.round(cx - width / 2), top: Math.round(cy - h / 2) };
}
const base = (tone: string, words: string, over: string) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}">${night(tone, words)}${over}</svg>`);
const logo = (x: number, y: number, k = 1) => `<path d="${LOGO}" transform="translate(${x} ${y}) scale(${k})" fill="#fff"/>`;
const shade = `<defs><linearGradient id="shade"><stop stop-color="#070a18" stop-opacity=".95"/><stop offset=".45" stop-color="#070a18" stop-opacity=".78"/><stop offset=".68" stop-color="#070a18" stop-opacity="0"/></linearGradient></defs><rect width="100%" height="100%" fill="url(#shade)"/>`;
// JPEG, because chat apps skip previews that are slow or heavy.
const reply = async (under: Buffer, layers: { input: Buffer; left: number; top: number }[]) =>
  new Response(new Uint8Array(await sharp(under).composite(layers).jpeg({ quality: 88 }).toBuffer()), {
    headers: { "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800" },
  });
const left = { anchor: "start" as const, max: 590 };
const toneFor = (c: Card) => KINDS[kindOf(c)].accent;

/** Preview for a player's page: their name in lights, next to the card the link shows. */
export async function playerPoster(card: Card, d: Design) {
  const name = cardName(card), tone = toneFor(card);
  const [one, ...rest] = name.split(/\s+/);
  const lines = rest.length ? [one, rest.join(" ")] : [one];
  return reply(
    base(tone, name.toUpperCase(), shade + logo(60, 84) +
      lines.map((l, i) => text(l, 58, (lines.length > 1 ? 250 : 310) + i * 108, 124, { ...left, spacing: -4 })).join("") +
      text(`${card.overall} ${posName(card.position, d.family === FIFA ? "fifa" : "efootball")}, ${card.archetype}`, 60, 448, 50, { ...left, fill: "#ffe14a" }) +
      text(card.combined ? "Personal + work  /  Combined XI" : "@"+card.login, 60, 540, 36, { ...left, fill: "#cfd7fb" })),
    [await placed(card, d, 560, 4, [935, 315])],
  );
}

/** Preview for a head to head: both cards, facing off. */
export async function duelPoster(a: Card, b: Card) {
  return reply(
    base(toneFor(a), `${a.login} V ${b.login}`.toUpperCase(), logo(600 - 104, 62, 0.8) + text("V", 600, 330, 210, { max: 240 }) +
      `<path d="M482 486H730L718 592H470Z" fill="#ffe14a"/>` + text("Five penalties", 600, 532, 32, { fill: "#080b19", max: 220 }) + text("One winner", 600, 572, 32, { fill: "#080b19", max: 220 })),
    await Promise.all([placed(a, design(a), 545, -5, [245, 315]), placed(b, design(b), 545, 5, [955, 315])]),
  );
}

/** Preview for the site itself: three cards under the lights. */
export async function homePoster(cards: Card[]) {
  const [mid, l, r] = cards;
  return reply(
    base("#6f8dff", "COMMIT XI", shade + logo(60, 84) + text("Your GitHub", 58, 268, 88, { ...left, spacing: -3 }) + text("is a footballer.", 58, 358, 88, { ...left, spacing: -3 }) +
      text("Get your card. Play your friends.", 60, 452, 36, { ...left, max: 500, fill: "#cfd7fb" })),
    [await placed(l, design(l), 430, -10, [792, 338]), await placed(r, design(r), 430, 10, [1082, 338]), await placed(mid, design(mid), 530, 0, [937, 318])],
  );
}
