import type { Card, Position } from "../scoring/types";
import { canWrite, image, starRow, text, type Sources } from "./draw";

// The game's cards. The format follows eFootball's: a plain portrait rectangle,
// the photo filling it, rating over position in the corner with a crest below,
// the name on the photo, stars at the foot, and a different scene per card type.
// The scenes are ours, and each is made of something from GitHub.

export const W = 540, H = 760;
export type Kind = "squad" | "graph" | "streak" | "branch" | "legend" | "fame";
export const KINDS: Record<Kind, { label: string; accent: string }> = {
  squad: { label: "Squad", accent: "#6f8fb4" },
  graph: { label: "Contributor", accent: "#39d353" },
  streak: { label: "On a streak", accent: "#ff7a1a" },
  branch: { label: "Highlight", accent: "#38b6ff" },
  legend: { label: "Legend", accent: "#ff2f45" },
  fame: { label: "Hall of fame", accent: "#f0a35e" },
};
export function kindOf(c: Pick<Card, "finish" | "overall">): Kind {
  if (c.finish === "founder") return "fame";
  if (c.finish === "totw") return "streak";
  if (c.overall >= 93) return "fame";
  if (c.overall >= 89) return "legend";
  if (c.overall >= 83) return "branch";
  return c.overall >= 75 ? "graph" : "squad";
}

/** Football names used on cards and screens, in eFootball's style. */
const SHORT: Partial<Record<Position | "RB" | "LW", string>> = { ST: "CF", CAM: "AMF", CM: "CMF", CDM: "DMF", RW: "RWF", LW: "LWF" };
export const posName = (p: Position | "RB" | "LW", style?: "efootball" | "fifa") => (style === "fifa" ? p : (SHORT[p] ?? p));
export const starsFor = (ovr: number) => (ovr >= 89 ? 5 : ovr >= 82 ? 4 : ovr >= 75 ? 3 : ovr >= 66 ? 2 : 1);

/** Deterministic noise, so a person's card always looks the same. */
function noise(seed: string) {
  let h = 2166136261;
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}
const channel = (hex: string, i: number) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
const mix = (a: string, b: string, t: number) =>
  "#" + [0, 1, 2].map((i) => Math.round(channel(a, i) + (channel(b, i) - channel(a, i)) * t).toString(16).padStart(2, "0")).join("");

export interface FaceOptions {
  kind: Kind;
  accent: string;
  number: string;
  /** Large card. Small ones drop the details nobody could read. */
  full: boolean;
  src: Sources;
}
type FaceCard = Pick<Card, "login" | "name" | "position" | "overall">;
interface Scene {
  defs?: string;
  art: string;
  frame: string;
  side?: boolean; // the name runs down the left edge
  banner?: boolean;
  plate?: boolean;
  score?: string;
}

const stop = (o: number, c: string, a = 1) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`;
const rect = (inset: number, width: number, paint: string) =>
  `<rect x="${inset}" y="${inset}" width="${W - inset * 2}" height="${H - inset * 2}" fill="none" stroke="${paint}" stroke-width="${width}"/>`;

function squadScene(c: FaceCard, o: FaceOptions, id: string): Scene {
  const base = "#1c2530", rnd = noise(c.login);
  // Brushed diagonal strokes, like a pitch cut on the bias.
  const strokes = Array.from({ length: 22 }, (_, i) => {
    const y = -60 + i * 48 + rnd() * 20, w = 10 + rnd() * 34;
    return `<path d="M-40 ${y + 330}L600 ${y - 60}" stroke="${mix(base, o.accent, 0.2 + rnd() * 0.65)}" stroke-width="${w.toFixed(0)}" opacity="${(0.35 + rnd() * 0.5).toFixed(2)}"/>`;
  }).join("");
  return {
    defs: `<clipPath id="${id}p"><path d="M206 30H510V350L206 ${o.full ? 420 : 440}Z"/></clipPath>`,
    art: `<rect width="${W}" height="${H}" fill="${base}"/>${strokes}
      <path d="M0 470L540 250V${H}H0Z" fill="${base}" opacity=".72"/>
      <g clip-path="url(#${id}p)">${image(o.src.photo, 158, 30, 400, 400)}</g>
      <path d="M206 ${o.full ? 420 : 440}L510 350" stroke="#fff" stroke-width="5" opacity=".85"/>`,
    frame: rect(5, 10, mix(o.accent, "#ffffff", 0.35)),
  };
}

function graphScene(c: FaceCard, o: FaceOptions): Scene {
  const rnd = noise(c.login), cell = 27, base = "#0d1117";
  const levels = [mix(base, o.accent, 0.12), mix(base, o.accent, 0.35), mix(base, o.accent, 0.6), mix(base, o.accent, 0.82), mix(o.accent, "#ffffff", 0.3)];
  let squares = "";
  for (let col = 0; col < 9; col++)
    for (let row = 0; row < 29; row++) {
      const r = rnd(), tone = rnd();
      // Solid for the first five columns, then it breaks up over the photo.
      if (col > 4 && r > 0.8 - (col - 4) * 0.2) continue;
      const level = Math.min(4, Math.floor(tone * tone * 5.4));
      squares += `<rect x="${col * cell + 4}" y="${row * cell + 2}" width="${cell - 4}" height="${cell - 4}" rx="4" fill="${levels[level]}"/>`;
    }
  return {
    art: `${image(o.src.photo, 90, 0, 450, H)}<rect width="${5 * cell + 2}" height="${H}" fill="${base}"/>${squares}
      <rect width="${5 * cell}" height="${H}" fill="${base}" opacity=".5"/>`,
    frame: rect(5, 10, o.accent) + rect(12, 3, base),
    side: true,
  };
}

function streakScene(c: FaceCard, o: FaceOptions): Scene {
  const a = o.accent, dark = "#160a04";
  const chevrons = Array.from({ length: 6 }, (_, i) => `<path d="M22 ${392 + i * 34}l22 16l22 -16v14l-22 16l-22 -16Z" fill="${a}" opacity="${(1 - i * 0.14).toFixed(2)}"/>`).join("");
  const lines = Array.from({ length: 30 }, (_, i) => `<path d="M452 ${i * 28 - 30}l110 -26" stroke="${dark}" stroke-width="5" opacity=".35"/>`).join("");
  return {
    // A frame knocked slightly off square, as if the card is moving.
    art: `${image(o.src.photo, 0, 0, W, H)}
      <path d="M0 0H540V760H0ZM16 34L454 14L478 706L30 742Z" fill-rule="evenodd" fill="${a}"/>${lines}
      <g transform="translate(468 44) rotate(88)">${text("ON A STREAK", 0, 0, 54, { fill: dark, anchor: "start", max: 640, spacing: 22 })}</g>
      ${o.full ? chevrons : ""}`,
    frame: rect(4, 8, mix(a, "#ffffff", 0.45)),
    banner: true,
  };
}

function branchScene(c: FaceCard, o: FaceOptions, id: string): Scene {
  const rnd = noise(c.login), b = "#ff4fb8", night = "#070b22";
  // Glowing branches that fork and merge up both edges.
  const run = (x: number, dir: 1 | -1, colour: string) => {
    let y = H + 20, cx = x, d = `M${x} ${y}`, dots = "";
    while (y > -20) {
      const step = 70 + rnd() * 80, out = cx === x ? x + dir * (34 + rnd() * 34) : x;
      d += `L${cx.toFixed(0)} ${(y - step * 0.55).toFixed(0)}L${out.toFixed(0)} ${(y - step).toFixed(0)}`;
      dots += `<circle cx="${out.toFixed(0)}" cy="${(y - step).toFixed(0)}" r="9" fill="${night}" stroke="${colour}" stroke-width="6"/>`;
      cx = out; y -= step;
    }
    return `<g fill="none" stroke-linejoin="round"><path d="${d}" stroke="${colour}" stroke-width="26" opacity=".22"/><path d="${d}" stroke="${colour}" stroke-width="12" opacity=".6"/><path d="${d}" stroke="#fff" stroke-width="4"/></g>${dots}`;
  };
  return {
    defs: `<radialGradient id="${id}v" cx=".56" cy=".4" r=".62">${stop(0.35, night, 0)}${stop(1, night, 0.95)}</radialGradient>
      <linearGradient id="${id}f" x2="1" y2="1">${stop(0, o.accent)}${stop(1, b)}</linearGradient>`,
    art: `${image(o.src.photo, 0, 0, W, H)}<rect width="${W}" height="${H}" fill="url(#${id}v)"/>
      ${run(502, -1, o.accent)}${run(134, -1, b)}${run(470, -1, b)}
      <rect width="112" height="${H}" fill="${night}" opacity=".62"/>`,
    frame: rect(5, 10, `url(#${id}f)`),
    side: true,
  };
}

function legendScene(c: FaceCard, o: FaceOptions, id: string): Scene {
  const a = o.accent, dark = "#1a0508", hot = mix(a, "#ffffff", 0.6);
  // Hard-edged beams that bend in from each side and frame the player.
  const beam = (x: number, w: number, colour: string) => {
    const l = `M${x} 0L${x + 66} 0L${x - 14} 250L${x + 52} 470L${x - 30} ${H}`;
    return `<path d="${l}" fill="none" stroke="${colour}" stroke-width="${w}" stroke-linejoin="miter"/>`;
  };
  const side = [[-6, 58, dark], [18, 34, mix(a, dark, 0.45)], [40, 18, a], [44, 5, hot], [74, 9, mix(a, dark, 0.2)], [96, 5, a]]
    .map(([x, w, col]) => beam(x as number, w as number, col as string)).join("");
  return {
    defs: `<linearGradient id="${id}f" x2=".6" y2="1">${stop(0, "#fff3c4")}${stop(0.3, "#b98a2c")}${stop(0.55, "#ffe9a3")}${stop(1, "#8a611a")}</linearGradient>
      <linearGradient id="${id}d" x2="0" y2="1">${stop(0.55, dark, 0)}${stop(0.86, dark, 0.92)}</linearGradient>`,
    art: `${image(o.src.photo, 0, 0, W, H)}<rect width="${W}" height="${H}" fill="url(#${id}d)"/>
      ${side}<g transform="translate(${W} 0) scale(-1 1)">${side}</g>`,
    frame: rect(9, 18, `url(#${id}f)`) + rect(21, 3, dark) + `<path d="M0 0H74L52 22H22V96L0 118ZM540 0H466L488 22H518V96L540 118Z" fill="url(#${id}f)"/>`,
    plate: true,
  };
}

function fameScene(c: FaceCard, o: FaceOptions, id: string): Scene {
  const a = o.accent, dark = "#24100a", rnd = noise(c.login), cx = 270, cy = 330;
  // A year of commits as wheels: 53 marks to a turn.
  const wheel = (r: number, size: number, gap: number) => Array.from({ length: 53 }, (_, i) => {
    const t = rnd();
    return `<rect x="${cx - size / 2}" y="${cy - r}" width="${size}" height="${gap}" rx="3" transform="rotate(${(i * 360) / 53} ${cx} ${cy})" fill="${mix(dark, a, 0.25 + t * 0.75)}"/>`;
  }).join("");
  const ring = (r: number, w: number, op = 1) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${a}" stroke-width="${w}" opacity="${op}"/>`;
  return {
    defs: `<radialGradient id="${id}b" cx=".5" cy=".43" r=".75">${stop(0, mix(a, dark, 0.35))}${stop(1, dark)}</radialGradient>
      <clipPath id="${id}p"><circle cx="${cx}" cy="${cy}" r="228"/></clipPath>
      <linearGradient id="${id}f" x2=".7" y2="1">${stop(0, mix(a, "#ffffff", 0.75))}${stop(0.4, a)}${stop(0.6, mix(a, "#ffffff", 0.5))}${stop(1, mix(a, dark, 0.45))}</linearGradient>
      <linearGradient id="${id}d" x2="0" y2="1">${stop(0.5, dark, 0)}${stop(0.76, dark, 0.95)}</linearGradient>`,
    art: `<rect width="${W}" height="${H}" fill="url(#${id}b)"/>${wheel(462, 40, 30)}${ring(424, 3, 0.7)}${wheel(412, 34, 40)}${ring(364, 8)}${wheel(352, 26, 34)}${ring(310, 3, 0.8)}${wheel(298, 22, 42)}${ring(246, 12)}
      <g clip-path="url(#${id}p)">${image(o.src.photo, cx - 228, cy - 228, 456, 456)}</g>${ring(231, 5)}
      <rect width="${W}" height="${H}" fill="url(#${id}d)"/>`,
    frame: rect(8, 16, `url(#${id}f)`) + rect(19, 3, dark),
    plate: true,
    score: "#f6ff4a",
  };
}
const SCENES: Record<Kind, (c: FaceCard, o: FaceOptions, id: string) => Scene> = {
  squad: squadScene, graph: graphScene, streak: streakScene, branch: branchScene, legend: legendScene, fame: fameScene,
};

export function face(c: FaceCard, o: FaceOptions, id: string): string {
  const s = SCENES[o.kind](c, o, id);
  const name = canWrite(c.name) && c.name.trim() ? c.name.trim() : c.login;
  const edge = "rgba(0,0,0,.55)";
  const stars = starsFor(c.overall);
  const frameless = s.plate ? 34 : 26;
  const x = o.full ? 86 : 100;

  // Rating, position, crest: one plain stack in the corner.
  const big = o.full ? 104 : 148, small = o.full ? 50 : 72, y0 = frameless + big * 0.74;
  const crestY = y0 + small + (o.full ? 26 : 30), crest = o.full ? 66 : 84;
  let out = text(c.overall, x, y0, big, { fill: s.score ?? "#fff", edge, max: 150, spacing: -3 });
  out += text(posName(c.position), x, y0 + small * 0.98, small, { edge, max: 140 });
  if (o.src.logo) out += `<circle cx="${x}" cy="${crestY + crest / 2}" r="${crest / 2}" fill="#fff"/>${image(o.src.logo, x - crest * 0.31, crestY + crest * 0.19, crest * 0.62, crest * 0.62, "xMidYMid meet")}`;
  const flagY = o.src.logo ? crestY + crest + 12 : crestY;
  if (o.src.flag && o.full) out += image(o.src.flag, x - 31, flagY, 62, 42);

  if (s.plate) {
    const gold = `url(#${id}f)`;
    out += `<path d="M96 ${H - 12}L136 ${H - 112}H404L444 ${H - 12}Z" fill="#12100f" stroke="${gold}" stroke-width="6"/>`;
    if (o.full) out += `<path d="M270 ${H - 104}l24 14v26l-24 14l-24 -14v-26Z" fill="#12100f" stroke="${gold}" stroke-width="5"/>` + text("XI", 270, H - 69, 24, { fill: s.score ?? "#ffe9a3", spacing: 0 });
  }
  const starSize = o.full ? 28 : s.plate ? 42 : 52, starY = s.plate ? H - (o.full ? 47 : 76) : H - starSize - 24;
  const starX = 270 - (starSize * 1.12 * 5 - starSize * 0.12) / 2;

  if (o.full && s.side) {
    const from = flagY + (o.src.flag ? 62 : 14);
    out += `<g transform="translate(${x - 17} ${from}) rotate(90)">${text(name, 0, 0, 50, { edge, anchor: "start", max: H - from - 34 })}</g>`;
  } else {
    const label = o.full ? name : (name.split(/\s+/).pop() ?? name);
    const y = s.plate ? H - 134 : starY - (o.full ? 26 : 24);
    if (s.banner) out += `<path d="M20 ${y - (o.full ? 54 : 88)}L472 ${y - (o.full ? 74 : 108)}L475 ${y + (o.full ? 60 : 82)}L25 ${y + (o.full ? 72 : 96)}Z" fill="#160a04" opacity=".9"/><g transform="rotate(-2.4 60 ${y})">${text(label, 48, y + 8, o.full ? 56 : 92, { anchor: "start", max: 400 })}</g>`;
    else out += text(label, 270, y, o.full ? 60 : 100, { edge, max: s.plate ? 440 : 474 });
  }
  out += starRow(starX, starY, starSize, stars, "#ffe11a", "#fff");
  if (o.full) {
    out += `<g opacity=".95">${s.banner || s.plate ? "" : `<circle cx="490" cy="${H - 50}" r="23" fill="none" stroke="#fff" stroke-width="5"/>${text("XI", 490, H - 42, 24, { spacing: 0 })}`}</g>`;
    if (o.number && !s.side && !s.banner) out += text(o.number, 56, H - 38, 40, { edge, max: 60 });
  }
  return `<defs><clipPath id="${id}c"><rect width="${W}" height="${H}" rx="7"/></clipPath>
    <radialGradient id="${id}s" cx="0" cy="0" r="1" gradientTransform="scale(.62 .6)">${stop(0, "#000", 0.78)}${stop(0.5, "#000", 0.45)}${stop(1, "#000", 0)}</radialGradient>
    <linearGradient id="${id}n" x2="0" y2="1">${stop(0.58, "#05080c", 0)}${stop(0.82, "#05080c", 0.72)}${stop(1, "#05080c", 0.88)}</linearGradient>${s.defs ?? ""}</defs>
    <g clip-path="url(#${id}c)">${s.art}<rect width="${W}" height="${H}" fill="url(#${id}s)"/>${s.plate || s.banner ? "" : `<rect width="${W}" height="${H}" fill="url(#${id}n)"/>`}${s.frame}${out}</g>`;
}
