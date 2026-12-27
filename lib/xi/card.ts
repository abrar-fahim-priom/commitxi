import type { Card } from "../scoring/types";
import { STATS } from "../scoring/constants";
import { pickFlag } from "../flagPriority";
import { image, label, type Sources } from "./draw";
import { FIFA_H, FIFA_TIER, fifaArt, fifaFace, fifaInk } from "./fifa";
import { editionArt, face, H, KINDS, kindOf, posName, type Kind } from "./faces";

// Matchday picks the scene from the rating. The rest force one.
export const families = ["Matchday", "Squad", "Graph", "Streak", "Branch", "Legend", "Fame", "Signature", "FIFA", "BigTime", "Neon", "Vortex", "ShowTime"];
export const SIGNATURE = 7; // embedded on people's sites, so its look does not change
export const FIFA = 8;
export const finishes = ["Satin", "Foil", "Chrome"];
export type Design = {
  family: number;
  color: string;
  number: string;
  country: string;
  motto: string;
  finish: string;
  photo?: string;
  crest?: string;
};
const kindFor = (card: Card, family: number) => (family ? (families[family].toLowerCase() as Kind) : kindOf(card));
export const familyLabel = (family: number) => family > 0 && family !== SIGNATURE && family !== FIFA ? KINDS[families[family].toLowerCase() as Kind].label : families[family];
export function familyIndex(style?: string | null) {
  const requested = typeof style === "string" ? style.toLowerCase() : "";
  return families.findIndex((v,i) => v.toLowerCase() === requested || familyLabel(i).toLowerCase() === requested);
}
export const studioFamilies = ["BigTime","Neon","Vortex","ShowTime","Fame","Legend","Branch","Streak","Graph","Squad","Matchday","Signature"].map(familyIndex);
export const backgroundFor = (card: Card, family: number) =>
  family === SIGNATURE ? "" : family === FIFA ? fifaArt(card) : editionArt(kindFor(card, family));
export const colorFor = (card: Card, family: number) =>
  family === SIGNATURE ? "#dc9567" : family === FIFA ? fifaInk(card) : (card.founder?.accent ?? KINDS[kindFor(card, family)].accent);
/** Export size in pixels. */
export const sizeOf = (d: Design) => ({ width: 810, height: d.family === SIGNATURE ? 1200 : d.family === FIFA ? FIFA_H * 1.5 : H * 1.5 });

/** Read a design from a link. Unspecified or retired styles use FIFA. */
export function design(card: Card, q = new URLSearchParams()): Design {
  const found = familyIndex(q.get("style"));
  const family = found < 0 ? FIFA : found;
  const color = q.get("color") || "";
  return {
    family,
    color: /^[a-f0-9]{6}$/i.test(color) ? "#" + color : colorFor(card, family),
    number: /^\d{1,2}$/.test(q.get("number") || "") ? q.get("number")! : "11",
    country: q.get("country") === "none" ? "" : pickFlag(q.get("country"), card.country) || "",
    motto: (q.get("motto") || card.archetype).slice(0, 34),
    finish: finishes.find((f) => f === q.get("finish")) || "Satin",
  };
}
export function query(d: Design) {
  return new URLSearchParams({
    style: familyLabel(d.family),
    color: d.color.slice(1),
    number: d.number,
    country: d.country || "none",
    motto: d.motto,
    finish: d.finish,
  });
}

const svg = (body: string, h = 800) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="810" height="${h * 1.5}" viewBox="0 0 540 ${h}">${body}</svg>`;

export function artwork(c: Card, d: Design, portrait: string, flag: string, back = false, logo = "", art = "") {
  const src: Sources = { photo: d.photo || portrait, flag, logo: (d.family === FIFA && d.crest) || logo, art };
  if (d.family === SIGNATURE) return signature(c, d, src, back);
  const shine = d.finish === "Satin" ? "" : `<defs><linearGradient id="foil" x2="1" y2=".6"><stop offset=".2" stop-color="#fff" stop-opacity="0"/><stop offset=".38" stop-color="${d.finish === "Chrome" ? "#fff" : "#8ff5e4"}" stop-opacity=".5"/><stop offset=".5" stop-color="${d.finish === "Chrome" ? "#fff" : "#f7a8ff"}" stop-opacity=".22"/><stop offset=".66" stop-color="#fff" stop-opacity="0"/><stop offset=".9" stop-color="${d.finish === "Chrome" ? "#fff" : "#ffe27a"}" stop-opacity=".34"/></linearGradient></defs><rect width="540" height="${H}" rx="7" fill="url(#foil)"/>`;
  if (d.family === FIFA) {
    const body = back ? image(art, 0, 0, 540, FIFA_H, "none") + `<rect x="66" y="142" width="408" height="534" rx="10" fill="${light(d.color) ? "#070d1f" : "#fffdf2"}" opacity=".8"/><g transform="translate(43 66) scale(.84)">${reverse(c, d, d.color, d.color, FIFA_TIER[c.finish])}</g>` : fifaFace(c, { ink: d.color, full: true, src }, "m");
    return svg(body + (shine && `<mask id="shape" mask-type="alpha" style="mask-type:alpha">${image(art, 0, 0, 540, FIFA_H, "none")}</mask><g mask="url(#shape)">${shine.replace(/height="\d+" rx="7"/, `height="${FIFA_H}"`)}</g>`), FIFA_H);
  }
  const kind = kindFor(c, d.family);
  if (!back) return svg(face(c, { kind, accent: d.color, number: d.number, full: true, src }, "m") + (d.crest ? image(d.crest, 436, 34, 72, 72) : "") + shine, H);
  return svg(`${image(art,0,0,540,H,"none")}<rect x="8" y="8" width="524" height="744" rx="16" fill="#070c19" opacity=".79"/>${reverse(c, d, "#ffffff", d.color, KINDS[kind].label)}${shine}`, H);
}

/** Is this ink pale enough to need a dark panel behind it? */
const light = (hex: string) => [1, 3, 5].reduce((sum, i) => sum + parseInt(hex.slice(i, i + 2), 16), 0) > 380;

function reverse(c: Card, d: Design, ink: string, accent: string, tier: string) {
  return (
    label("COMMIT XI", 270, 145, 67, ink, 380) +
    label("@" + c.login, 270, 209, 44, ink, 412) +
    label(d.motto, 270, 288, 51, accent, 440) +
    [c.rating?.path || c.archetype, c.topLanguage || "OPEN SOURCE", tier + " / " + c.overall, ...c.report.metrics.slice(0, 3).map((m) => m.label + "   " + m.value)]
      .map((v, i) => label(v, 270, 375 + i * 54, 42, ink, 405))
      .join("") +
    label(familyLabel(d.family), 270, 716, 28, ink, 185)
  );
}

function signature(c: Card, d: Design, src: Sources, back: boolean) {
  const a = d.color, ink = "#fff8e9", dark = "#151615", bg = "#201e1d";
  const outline = "M40 6H500Q534 6 534 40V760Q534 794 500 794H40Q6 794 6 760V40Q6 6 40 6Z";
  const frame = "M145 437V229A173 173 0 0 1 491 229V437Z";
  const name = /^[\x20-\x7EÀ-ž]+$/.test(c.name) ? c.name : c.login;
  const rings = Array.from({ length: 7 }, (_, i) => `<circle cx="318" cy="229" r="${183 + i * 8}" stroke="${a}" opacity=".35" fill="none"/>`).join("");
  const front = `${rings}
 <path d="${frame}" fill="${a}" stroke="${ink}" stroke-width="3"/>
 <g clip-path="url(#photo)">${image(src.photo, 26, 26, 511, 465)}
 <rect y="320" width="540" height="180" fill="url(#fade)"/></g>
 <g transform="translate(0 108)">
 <path d="M33 -18H151V185L92 208L33 185Z" fill="${dark}" stroke="${a}" stroke-width="3"/>
 ${label(c.overall, 92, 75, 115, a, 99)}${label(posName(c.position), 92, 130, 55, ink, 94)}
 ${src.flag ? image(src.flag, 65, 148, 54, 33) : label(d.country || "XI", 92, 176, 34, ink, 90)}</g>
 ${d.crest ? image(d.crest, 54, 339, 72, 72) : label("#" + d.number, 90, 392, 43, a, 78)}
 ${label(name, 270, 545, 76, ink, 456)}${label(c.combined ? "Personal + work" : "@" + c.login, 270, 581, 30, a, 423, 9)}
 <path d="M47 595H493" stroke="${ink}" opacity=".5"/>
 ${STATS.map((k, i) => label(k, 83 + i * 75, 635, 34, a, 61) + label(c.stats[k], 83 + i * 75, 690, 60, ink, 63)).join("")}
 ${label("COMMIT XI     /     Signature", 270, 744, 31, ink, 345, 11)}`;
  return svg(`<defs>
 <clipPath id="card"><path d="${outline}"/></clipPath><clipPath id="photo"><path d="${frame}"/></clipPath>
 <linearGradient id="fade" x2="0" y2="1"><stop stop-color="${bg}" stop-opacity="0"/><stop offset="1" stop-color="${bg}"/></linearGradient>
 <linearGradient id="foil" x2="1" y2=".5"><stop stop-color="${a}"/><stop offset=".35" stop-color="#fff" stop-opacity=".1"/><stop offset=".55" stop-color="${d.finish === "Chrome" ? "#fff" : "#b0ffff"}"/><stop offset=".72" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="${a}"/></linearGradient>
 </defs><g clip-path="url(#card)"><path d="${outline}" fill="${bg}"/>${back ? reverse(c, d, ink, a, KINDS[kindOf(c)].label) : front}
 <path d="${outline}" fill="url(#foil)" opacity="${d.finish === "Satin" ? 0.055 : d.finish === "Chrome" ? 0.26 : 0.18}"/>
 <path d="${outline}" fill="none" stroke="url(#foil)" stroke-width="18"/><path d="${outline}" fill="none" stroke="${a}" stroke-width="6"/></g>`);
}
