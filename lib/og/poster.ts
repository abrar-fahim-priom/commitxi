import "server-only";
import sharp from "sharp";
import type { Card } from "../scoring/types";
import { design, FIFA, type Design } from "../xi/card";
import { canWrite, text } from "../xi/draw";
import { posName } from "../xi/faces";
import { render } from "../xi/render";
import { HEIGHT, LOGO, squares, WIDTH, type Point } from "./pitch";

const INK = "#0c2a17";
export const cardName = (c: Pick<Card, "name" | "login">) => (canWrite(c.name) && c.name.trim() ? c.name.trim() : c.login);

/** One card, sized and tilted, ready to lay on the pitch around a centre point. */
async function placed(card: Card, d: Design, height: number, tilt: number, [cx, cy]: Point) {
  const input = await sharp(await render(card, d)).resize({ height }).rotate(tilt, { background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
  const { width = 0, height: h = 0 } = await sharp(input).metadata();
  return { input, left: Math.round(cx - width / 2), top: Math.round(cy - h / 2) };
}
const pitch = (route: Point[], over: string) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}">
  <rect width="100%" height="100%" fill="#1f7a3d"/>${squares(route)}${over}</svg>`);
// JPEG, because chat apps skip previews that are slow or heavy.
const reply = async (base: Buffer, layers: { input: Buffer; left: number; top: number }[]) =>
  new Response(new Uint8Array(await sharp(base).composite(layers).jpeg({ quality: 86 }).toBuffer()), {
    headers: { "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800" },
  });

/** Preview for a player's page: who they are, next to the card the link shows. */
export async function playerPoster(card: Card, d: Design) {
  const left = { fill: INK, anchor: "start" as const };
  return reply(
    pitch([[60, 140], [330, 150], [560, 90], [760, 250], [940, 560]], `
      <g fill="none" stroke="#fff" stroke-width="4"><path d="M930 0V630"/><circle cx="930" cy="315" r="250"/></g>
      <path d="M0 0H330V92H0z" fill="#1c6b36"/><path d="${LOGO}" transform="translate(40 60)" fill="#fff"/>
      <rect x="40" y="250" width="620" height="310" rx="8" fill="#fbfdfa"/>
      ${text(cardName(card), 80, 340, 70, { ...left, max: 540 })}
      ${text(`${card.overall} ${posName(card.position, d.family === FIFA ? "fifa" : "efootball")}, ${card.archetype}`, 80, 410, 40, { ...left, max: 540 })}
      ${text("Sign them, or take them on", 80, 482, 32, { fill: "#3d5a48", anchor: "start", max: 540 })}
      ${text("in a football game made of GitHub.", 80, 522, 32, { fill: "#3d5a48", anchor: "start", max: 540 })}`),
    [await placed(card, d, 540, 4, [930, 315])],
  );
}

/** Preview for a head to head: both cards, facing off. */
export async function duelPoster(a: Card, b: Card) {
  return reply(
    pitch([[0, 560], [330, 470], [600, 330], [860, 200], [1200, 90]], `
      <g fill="none" stroke="#fff" stroke-width="4"><path d="M600 0V630"/><circle cx="600" cy="315" r="190"/></g>
      <path d="M468 0H732V74H468z" fill="#1c6b36"/><path d="${LOGO}" transform="translate(${600 - 104} 48) scale(.8)" fill="#fff"/>
      ${text("VS", 600, 372, 170, { edge: INK, max: 240 })}
      <rect x="470" y="500" width="260" height="92" rx="8" fill="#fbfdfa"/>
      ${text("Penalty shootout", 600, 540, 29, { fill: INK, max: 230 })}${text("Five each", 600, 574, 24, { fill: "#3d5a48", max: 230 })}`),
    await Promise.all([placed(a, design(a), 530, -4, [248, 315]), placed(b, design(b), 530, 4, [952, 315])]),
  );
}
