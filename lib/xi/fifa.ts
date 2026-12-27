import { CARD_THEME } from "../../components/finishTheme";
import type { Card, Finish, Position, StatKey, Stats } from "../scoring/types";
import { cardDisplayName } from "../text";
import din from "./din.json";
import { image, type Sources } from "./draw";

// GitFut's original FIFA-style card, as SVG so it can be used everywhere the
// eFootball-style ones are: the tier art from public/cards, the photo feathered
// into it, and the text in DIN. Positions come from components/PlayerCard.tsx.

export const FIFA_W = 540, FIFA_H = 820;
type FifaCard = Pick<Card, "login" | "name" | "position" | "overall" | "finish" | "stats" | "founder">;
type Font = "n" | "c" | "b"; // numbers, condensed labels, bold
const fonts = din as unknown as Record<Font, Record<string, [number, string]>>;

export const fifaArt = (c: Pick<Card, "finish" | "founder">) => c.founder?.art ?? CARD_THEME[c.finish].bg;
export const fifaInk = (c: Pick<Card, "finish" | "founder">) => c.founder?.ink ?? CARD_THEME[c.finish].ink;
export const FIFA_TIER: Record<Finish, string> = {
  bronze: "Bronze", silver: "Silver", gold: "Gold", totw: "Team of the week", toty: "Team of the year", icon: "Icon", founder: "Founder",
};
// The photo fades to these towards its edges, so it sits in the art.
const EDGE: Record<Finish, [string, string]> = {
  bronze: ["#6a4527", "#321f0e"], silver: ["#aabcd2", "#464e5a"], gold: ["#f3d679", "#9c7621"],
  totw: ["#4a78d2", "#0e2350"], toty: ["#4a78d2", "#0e2350"], icon: ["#f3d679", "#785a1e"], founder: ["#000000", "#000000"],
};

function write(font: Font, value: string, x: number, y: number, size: number, ink: string, o: { max?: number; middle?: boolean; spacing?: number } = {}) {
  let width = 0, paths = "";
  for (const ch of value) {
    const g = fonts[font][ch];
    if (!g) continue;
    if (g[1]) paths += `<path transform="translate(${width.toFixed(1)} 0)" d="${g[1]}"/>`;
    width += g[0] + (o.spacing ?? 0);
  }
  const k = Math.min(size / 100, (o.max ?? 420) / (width || 1));
  return `<g fill="${ink}" transform="translate(${(o.middle ? x - (width * k) / 2 : x).toFixed(1)} ${y}) scale(${k.toFixed(4)})">${paths}</g>`;
}
const canWrite = (s: string) => /\S/.test(s) && Array.from(s).every((ch) => fonts.b[ch]);
const two = (n: number) => String(Math.round(n)).padStart(2, "0");
const CELLS: [StatKey, string, number, number][] = [
  ["pac", "PAC", 115, 583], ["dri", "DRI", 305, 583],
  ["sho", "SHO", 115, 645], ["def", "DEF", 305, 645],
  ["pas", "PAS", 115, 707], ["phy", "PHY", 305, 707],
];

export interface FifaOptions {
  ink: string;
  /** Large card. Small ones swap the six numbers for a bigger name. */
  full: boolean;
  src: Sources;
}
export function fifaFace(c: FifaCard & { position: Position; stats: Stats }, o: FifaOptions, id: string): string {
  const { ink, full, src } = o;
  const [mid, edge] = EDGE[c.finish];
  const rule = (x: number, y: number, w: number, h: number) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${ink}" opacity=".5"/>`;
  const shown = cardDisplayName(c.name).normalize("NFC").toUpperCase();
  const name = canWrite(shown) ? shown : c.login.toUpperCase();
  // The photo box, its soft oval, and a fade at the top and bottom.
  const [px, py, pw, ph] = full ? [146, 70, 367, 378] : [168, 76, 350, 440];
  const oval = `cx=".52" cy=".4" r="1" gradientTransform="translate(.52 .4) scale(.66 .88) translate(-.52 -.4)"`;
  const stop = (at: number, colour: string, a: number) => `<stop offset="${at}" stop-color="${colour}" stop-opacity="${a}"/>`;
  const defs = `<defs>
    <radialGradient id="${id}o" ${oval}>${stop(0.56, "#fff", 1)}${stop(0.8, "#fff", 0)}</radialGradient>
    <radialGradient id="${id}t" ${oval}>${stop(0.46, mid, 0)}${stop(0.78, mid, 0.25)}${stop(1, edge, 0.45)}</radialGradient>
    <linearGradient id="${id}v" x2="0" y2="1">${stop(0.01, "#fff", 0)}${stop(0.2, "#fff", 1)}${stop(0.74, "#fff", 1)}${stop(1, "#fff", 0)}</linearGradient>
    <mask id="${id}m" maskUnits="userSpaceOnUse" x="${px}" y="${py}" width="${pw}" height="${ph}"><rect x="${px}" y="${py}" width="${pw}" height="${ph}" fill="url(#${id}o)"/></mask>
    <mask id="${id}n" maskUnits="userSpaceOnUse" x="${px}" y="${py}" width="${pw}" height="${ph}"><rect x="${px}" y="${py}" width="${pw}" height="${ph}" fill="url(#${id}v)"/></mask></defs>`;
  // Square photos lose more off the bottom than the top, which keeps faces in.
  const photo = image(src.photo, px, py, pw, ph, "xMidYMin slice");
  let out = defs + image(src.art, 0, 0, FIFA_W, FIFA_H, "none");
  if (photo) out += `<g mask="url(#${id}n)"><g mask="url(#${id}m)">${photo}<rect x="${px}" y="${py}" width="${pw}" height="${ph}" fill="url(#${id}t)"/></g></g>`;

  // Some logos are black, so the dark cards give them a white disc.
  const dark = ["totw", "toty", "founder"].includes(c.finish);
  const badge = (x: number, y: number, size: number) => {
    const inset = dark ? size * 0.19 : 0;
    const logo = image(src.logo, x + inset, y + inset, size - inset * 2, size - inset * 2, "xMidYMid meet");
    return logo && dark ? `<circle cx="${x + size / 2}" cy="${y + size / 2}" r="${size / 2}" fill="#fff"/>${logo}` : logo;
  };

  if (!full) {
    out += write("n", two(c.overall), 124, 206, 158, ink, { middle: true, max: 150 });
    out += write("c", c.position, 124, 286, 84, ink, { middle: true, max: 130 });
    out += badge(84, 312, 80);
    return out + rule(90, 552, 360, 4) + write("b", name, 270, 654, 118, ink, { middle: true, max: 390 });
  }
  out += rule(105, 255, 55, 2) + rule(105, 335, 55, 2) + rule(90, 525, 360, 2) + rule(240, 735, 60, 2) + rule(269, 545, 2, 165);
  out += write("n", two(c.overall), 88, 185, 120, ink, { max: 130 }) + write("c", c.position, 135, 242, 50, ink, { middle: true, spacing: 2 });
  out += image(src.flag, 95, 272, 80, 47, "xMidYMid meet") + badge(103, 346, 64);
  out += write("b", name, 270, 507, 70, ink, { middle: true });
  for (const [key, tag, x, y] of CELLS) out += write("b", two(c.stats[key]), x, y, 55, ink) + write("c", tag, x + 60, y - 1, 50, ink, { spacing: 2 });
  if(c.login.toLowerCase()==="abrar-fahim-priom")out+=write("c","FOUNDER XI",270,767,23,ink,{middle:true,spacing:3});
  return out;
}
