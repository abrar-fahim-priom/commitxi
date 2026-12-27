import glyphs from "./glyphs.json";
import type { Card } from "../scoring/types";
import { STATS } from "../scoring/constants";
import { pickFlag } from "../flagPriority";

export const families = ["Heritage", "Epic", "Voltage", "Archive", "Signature"];
export const colors = ["#f6c874", "#b59aff", "#dbfa22", "#ff673d", "#dc9567"];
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
export function design(card: Card, q = new URLSearchParams()): Design {
  const family = Math.max(
    0,
    families.findIndex(
      (v) => v.toLowerCase() === q.get("style")?.toLowerCase(),
    ),
  );
  const color = q.get("color") || "";
  return {
    family,
    color: /^[a-f0-9]{6}$/i.test(color) ? "#" + color : colors[family],
    number: /^\d{1,2}$/.test(q.get("number") || "") ? q.get("number")! : "11",
    country:
      q.get("country") === "none"
        ? ""
        : pickFlag(q.get("country"), card.country) || "",
    motto: (q.get("motto") || card.archetype).slice(0, 34),
    finish: finishes.find((f) => f === q.get("finish")) || "Satin",
  };
}
export function query(d: Design) {
  return new URLSearchParams({
    style: families[d.family],
    color: d.color.slice(1),
    number: d.number,
    country: d.country || "none",
    motto: d.motto,
    finish: d.finish,
  });
}
// Paths from the bundled Bebas Neue font make browser and server exports match.
function type(
  value: string | number,
  x: number,
  y: number,
  size: number,
  fill: string,
  max = 490,
  spacing = 3,
) {
  const chars = Array.from(
    String(value)
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .toUpperCase(),
  );
  let width = 0;
  const paths = chars
    .map((ch) => {
      const [advance, path] = glyphs[ch as keyof typeof glyphs] || glyphs["?"];
      const segment =
        '<path transform="translate(' + width + ' 0)" d="' + path + '"/>';
      width += Number(advance) + spacing;
      return segment;
    })
    .join("");
  const scale = Math.min(size / 100, max / (width || 1));
  return `<g fill="${fill}" transform="translate(${x - (width * scale) / 2} ${y}) scale(${scale})">${paths}</g>`;
}
function image(
  src: string | undefined,
  x: number,
  y: number,
  w: number,
  h: number,
) {
  return src && /^data:image\/(png|jpeg|webp);base64,[a-zA-Z0-9+/=]+$/.test(src)
    ? `<image x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice" href="${src}"/>`
    : "";
}
export function artwork(
  c: Card,
  d: Design,
  portrait: string,
  flag: string,
  back = false,
) {
  const f = d.family,
    a = d.color,
    white = "#fff8e9",
    dark = "#151615",
    ink = f === 3 ? dark : white;
  const bg = ["#211b16", "#201836", "#13151b", "#f5e5bf", "#201e1d"][f];
  const label = (
    v: string | number,
    x: number,
    y: number,
    size: number,
    max = 490,
    color = ink,
    space = 3,
  ) => type(v, x, y, size, color, max, space);
  const outline = [
    "M270 4 Q390 60 534 48 L518 624 Q508 713 270 792 Q32 713 22 624 L6 48 Q150 60 270 4Z",
    "M32 6H465L534 75V766L506 794H32L6 768V32Z",
    "M6 6H534V702L442 794H6Z",
    "M8 8H532V792H8Z",
    "M40 6H500Q534 6 534 40V760Q534 794 500 794H40Q6 794 6 760V40Q6 6 40 6Z",
  ][f];
  const photoFrame = [
    "M151 120Q300 52 480 112V376Q367 508 151 425Z",
    "M124 59H459L515 114V459H74Z",
    "M185 28H518V372L427 466H100Z",
    "M36 99H504V487H36Z",
    "M145 437V229A173 173 0 0 1 491 229V437Z",
  ][f];
  const name = /^[\x20-\x7EÀ-ž]+$/.test(c.name) ? c.name : c.login;
  const striped = Array.from(
    { length: 15 },
    (_, i) =>
      `<path d="M-200 ${i * 31 + 290}l800 -440" stroke="${a}" stroke-width="${f === 2 ? 13 : 2}" opacity=".4"/>`,
  ).join("");
  const extra =
    f === 4
      ? Array.from(
          { length: 7 },
          (_, i) =>
            `<circle cx="318" cy="229" r="${183 + i * 8}" stroke="${a}" opacity=".35" fill="none"/>`,
        ).join("")
      : f === 3
        ? ""
        : striped;
  const badgeY = f === 3 ? 115 : 108;
  const front = `${extra}
 <path d="${photoFrame}" fill="${a}" stroke="${ink}" stroke-width="3"/>
 <g clip-path="url(#photo)">${image(d.photo || portrait, 26, 26, 511, 465)}
 <rect y="320" width="540" height="180" fill="url(#fade)"/></g>
 ${f === 3 ? label("COMMIT XI   /   ARCHIVE", 270, 72, 49, 420, dark, 10) : ""}
 ${f === 2 ? '<path d="M534 306L366 464H450L534 390Z" fill="' + a + '"/>' : ""}
 <g transform="translate(0 ${badgeY})">
 <path d="M33 -18H151V185L92 208L33 185Z" fill="${dark}" stroke="${a}" stroke-width="3"/>
 ${label(c.overall, 92, 75, 115, 99, a)}${label(c.position, 92, 130, 55, 94, white)}
 ${flag ? image(flag, 65, 148, 54, 33) : label(d.country || "XI", 92, 176, 34, 90, white)}</g>
 ${d.crest ? image(d.crest, 54, 339, 72, 72) : label("#" + d.number, 90, 392, 43, 78, f === 3 ? white : a)}
 ${label(name, 270, 545, 76, 456)}${label("@" + c.login, 270, 581, 30, 423, f === 3 ? dark : a, 9)}
 <path d="M47 595H493" stroke="${ink}" opacity=".5"/>
 ${STATS.map((k, i) => label(k, 83 + i * 75, 635, 34, 61, f === 3 ? dark : a) + label(c.stats[k], 83 + i * 75, 690, 60, 63)).join("")}
 ${label(f === 0 ? "COMMIT XI" : "COMMIT XI     /     " + families[f], 270, 744, 31, f === 0 ? 165 : 345, ink, 11)}
 ${f === 3 ? '<path d="M32 762H508" stroke="' + a + '" stroke-width="12"/>' : ""}`;
  const reverse = back
    ? label("COMMIT XI", 270, 145, 67, 380) +
      label("@" + c.login, 270, 209, 44, 412) +
      label(d.motto, 270, 288, 51, 440, f === 3 ? dark : a) +
      [
        c.rating?.path || c.archetype,
        c.topLanguage || "OPEN SOURCE",
        c.finishLabel + " / " + c.overall,
        ...c.report.metrics.slice(0, 3).map((m) => m.label + "   " + m.value),
      ]
        .map((v, i) => label(v, 270, 375 + i * 54, 42, 405))
        .join("") +
      label(families[f], 270, 716, 28, 185)
    : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" width="810" height="1200" viewBox="0 0 540 800"><defs>
 <clipPath id="card"><path d="${outline}"/></clipPath><clipPath id="photo"><path d="${photoFrame}"/></clipPath>
 <linearGradient id="fade" x2="0" y2="1"><stop stop-color="${bg}" stop-opacity="0"/><stop offset="1" stop-color="${bg}"/></linearGradient>
 <linearGradient id="foil" x2="1" y2=".5"><stop stop-color="${a}"/><stop offset=".35" stop-color="#fff" stop-opacity=".1"/><stop offset=".55" stop-color="${d.finish === "Chrome" ? "#fff" : "#b0ffff"}"/><stop offset=".72" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="${a}"/></linearGradient>
 </defs><g clip-path="url(#card)"><path d="${outline}" fill="${bg}"/>${back ? reverse : front}
 <path d="${outline}" fill="url(#foil)" opacity="${d.finish === "Satin" ? 0.055 : d.finish === "Chrome" ? 0.26 : 0.18}"/>
 <path d="${outline}" fill="none" stroke="url(#foil)" stroke-width="18"/><path d="${outline}" fill="none" stroke="${a}" stroke-width="6"/></g></svg>`;
}
