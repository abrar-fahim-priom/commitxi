import type { Card, Position } from "../scoring/types";
import { canWrite, image, starRow, text, type Sources } from "./draw";

export const W = 540,
  H = 760;
export type Kind =
  | "squad"
  | "graph"
  | "streak"
  | "branch"
  | "legend"
  | "fame"
  | "bigtime"
  | "neon"
  | "vortex"
  | "showtime";
export const KINDS: Record<Kind, { label: string; accent: string }> = {
  bigtime: { label: "Big Time", accent: "#ff9236" },
  neon: { label: "Neon", accent: "#56ff84" },
  vortex: { label: "Vortex", accent: "#b6ff43" },
  showtime: { label: "Show Time", accent: "#ec78ff" },
  squad: { label: "Standard", accent: "#acd1ed" },
  graph: { label: "Contributor", accent: "#62ffdc" },
  streak: { label: "Featured", accent: "#ff994c" },
  branch: { label: "Highlight", accent: "#61c6ff" },
  legend: { label: "Legendary", accent: "#e3adff" },
  fame: { label: "Epic", accent: "#56eda6" },
};
export const editionArt = (kind: Kind) => `/cards/xi/${kind}.jpg`;
export function kindOf(c: Pick<Card, "finish" | "overall">): Kind {
  if (c.finish === "founder") return "fame";
  if (c.finish === "totw") return "streak";
  if (c.overall >= 93) return "fame";
  if (c.overall >= 89) return "legend";
  if (c.overall >= 83) return "branch";
  return c.overall >= 75 ? "graph" : "squad";
}

/** Football names used on cards and screens, in eFootball's style. */
const SHORT: Partial<Record<Position | "RB" | "LW", string>> = {
  ST: "CF",
  CAM: "AMF",
  CM: "CMF",
  CDM: "DMF",
  RW: "RWF",
  LW: "LWF",
};
export const posName = (
  p: Position | "RB" | "LW",
  style?: "efootball" | "fifa",
) => (style === "fifa" ? p : (SHORT[p] ?? p));
export const starsFor = (ovr: number) =>
  ovr >= 89 ? 5 : ovr >= 82 ? 4 : ovr >= 75 ? 3 : ovr >= 66 ? 2 : 1;

export interface FaceOptions {
  kind: Kind;
  accent: string;
  number: string;
  /** Large card. Small ones drop the details nobody could read. */
  full: boolean;
  src: Sources;
}
type FaceCard = Pick<Card, "login" | "name" | "position" | "overall">;
function podium(kind: Kind, accent: string, stars: number, id: string) {
  const rim = kind === "showtime" ? "#c18aff" : "#ebba64";
  const badge = (
    x: number,
    letters: string,
  ) => `<g transform="translate(${x} 687)">
  <path d="M-25 0 -13 -21H13L25 0 13 21H-13Z" stroke="#103c4b" stroke-width="12"/>
  <path d="M-25 0 -13 -21H13L25 0 13 21H-13Z" fill="#071020" stroke="#37ffff" stroke-width="4"/>
  ${text(letters, 0, 8, 22, { fill: "#61ffff", spacing: 0, max: 32 })}</g>`;
  return `<defs><linearGradient id="${id}rim" x2=".8" y2=".5"><stop stop-color="${rim}"/><stop offset=".36" stop-color="#fffad8"/><stop offset=".56" stop-color="${rim}"/><stop offset=".8" stop-color="#714831"/><stop offset="1" stop-color="${rim}"/></linearGradient></defs>
  <g stroke="url(#${id}rim)" stroke-width="5" fill="#100e1b">
    <path d="M50 755 106 739 132 689 270 675 408 689 434 739 490 755Z"/>
    <path d="M137 731 155 673Q159 655 181 655H359Q381 655 385 673L403 731 365 758H175Z"/>
  </g>
  <path d="M173 660H367" stroke="${accent}" stroke-width="3"/>
  ${kind === "showtime" ? badge(270, "XI") : badge(236, "</>") + badge(304, "XI")}
  ${starRow(270 - 25 * 2.74, 720, 25, stars, "#ffdf28", "#fff")}`;
}
// The plate and portrait are separate so shared images, downloads and match
// tiles can use the same composition without a background-removal service.
export function face(c: FaceCard, o: FaceOptions, id: string): string {
  const name = canWrite(c.name) && c.name.trim() ? c.name.trim() : c.login;
  const { full, kind, accent, src } = o;
  const special = ["bigtime", "neon", "vortex", "showtime"].includes(kind);
  const premium = kind === "fame" || kind === "legend";
  const edge = "rgba(2,5,14,.64)";
  const ink = premium ? "#ffe4a2" : "#f4fbff";
  const x = full ? 93 : 104;
  const y = full ? 119 : 156;
  const crestY = full ? 215 : 250;
  const portrait = image(src.photo, 35, 39, 536, 536);
  const stars = full ? 36 : 48;
  const card = `<rect x="8" y="8" width="524" height="744" rx="16"/>`;
  return `<defs>
    <clipPath id="${id}cut"><rect width="540" height="760" rx="${special ? 4 : 22}"/></clipPath>
    <radialGradient id="${id}fade" cx=".5" cy=".48" r=".5">
      <stop offset=".53" stop-color="white"/>
      <stop offset=".77" stop-color="white" stop-opacity=".86"/>
      <stop offset="1" stop-color="white" stop-opacity="0"/>
    </radialGradient>
    <mask id="${id}photo" maskUnits="userSpaceOnUse" x="0" y="0" width="540" height="760">
      <rect x="35" y="39" width="536" height="536" fill="url(#${id}fade)"/>
    </mask>
    <radialGradient id="${id}shade" cx=".12" cy=".14" r=".39">
      <stop stop-color="#030815" stop-opacity=".74"/><stop offset="1" stop-color="#030815" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="${id}foot" x2="0" y2="1">
      <stop offset=".57" stop-color="#020411" stop-opacity="0"/>
      <stop offset=".78" stop-color="#020411" stop-opacity=".78"/>
      <stop offset="1" stop-color="#020411" stop-opacity=".48"/>
    </linearGradient>
    </defs><g clip-path="url(#${id}cut)">
    <rect width="540" height="760" fill="#0a1629"/>
    ${image(src.art || editionArt(kind), 0, 0, W, H, "none")}
    ${portrait ? `<g mask="url(#${id}photo)">${portrait}</g>` : text(name.slice(0, 2).toUpperCase(), 300, 355, 156, { fill: ink, edge })}
    <g fill="url(#${id}shade)">${card}</g><g fill="url(#${id}foot)">${card}</g>
    ${text(c.overall, x, y, full ? 113 : 142, { fill: special ? "#ffda27" : "#fff", edge, max: full ? 145 : 178, spacing: -5 })}
    ${text(posName(c.position), x, y + (full ? 59 : 66), full ? 62 : 70, { edge, max: full ? 137 : 165 })}
    ${special && full ? image(src.flag, x - 49, 198, 98, 63) : ""}
    ${special && full && src.flag ? "" : src.logo ? `<circle cx="${x}" cy="${crestY + 33}" r="34" fill="white" stroke="${ink}" stroke-width="3"/>${image(src.logo, x - 23, crestY + 10, 46, 46, "xMidYMid meet")}` : ""}
    ${full && !special ? image(src.flag, x - 30, crestY + (src.logo ? 84 : 0), 60, 40) : ""}
    ${full ? text(KINDS[kind].label.toUpperCase(), 270, 562, 23, { fill: ink, spacing: 5, edge }) : ""}
    ${text(full ? name : name.split(/\s+/).pop()!, 270, full ? 635 : 622, full ? 65 : 96, { edge, max: 459 })}
    ${
      special && full
        ? podium(kind, accent, starsFor(c.overall), id)
        : `    <path d="M42 663H498" stroke="${accent}" stroke-width="2" opacity=".8"/>
    ${starRow(270 - stars * 2.74, full ? 684 : 678, stars, starsFor(c.overall), "#ffdb65", "#fff")}
`
    }
    ${full ? text(o.number, 62, 715, 33, { fill: ink, max: 64, edge }) + (special && src.logo && src.flag ? `<circle cx="474" cy="701" r="28" fill="#fff"/>${image(src.logo, 455, 682, 38, 38, "xMidYMid meet")}` : text("XI", 474, 715, 34, { fill: ink, edge })) : ""}
    </g>`;
}
