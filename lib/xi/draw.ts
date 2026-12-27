import glyphs from "./glyphs.json";
import names from "./names.json";

/** Everything a card can show that is not text. Data URIs, or safe URLs on screen. */
export interface Sources {
  photo?: string;
  flag?: string;
  logo?: string;
  /** Background art, for the FIFA-style card. */
  art?: string;
}

/** Text as paths from the bundled font, so browser and server exports match. */
export function label(
  value: string | number,
  x: number,
  y: number,
  size: number,
  fill: string,
  max = 490,
  spacing = 3,
  anchor: "start" | "middle" | "end" = "middle",
) {
  const chars = Array.from(String(value).normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toUpperCase());
  let width = 0;
  const paths = chars
    .map((ch) => {
      const [advance, path] = glyphs[ch as keyof typeof glyphs] || glyphs["?"];
      const segment = `<path transform="translate(${width} 0)" d="${path}"/>`;
      width += Number(advance) + spacing;
      return segment;
    })
    .join("");
  const scale = Math.min(size / 100, max / (width || 1));
  const left = anchor === "start" ? x : anchor === "end" ? x - width * scale : x - (width * scale) / 2;
  return `<g fill="${fill}" transform="translate(${left} ${y}) scale(${scale})">${paths}</g>`;
}

const archivo = names as unknown as Record<string, [number, string]>;
export const canWrite = (s: string) => Array.from(s.normalize("NFC")).every((ch) => archivo[ch]);
export interface TextStyle {
  fill?: string;
  max?: number;
  anchor?: "start" | "middle" | "end";
  /** A dark edge, for text that sits on a photo. */
  edge?: string;
  spacing?: number;
}
/** Mixed-case text in Archivo, as paths. */
export function text(value: string | number, x: number, y: number, size: number, o: TextStyle = {}) {
  const { fill = "#fff", max = 480, anchor = "middle", edge, spacing = -1.5 } = o;
  let width = 0, paths = "";
  for (const ch of String(value).normalize("NFC")) {
    const g = archivo[ch];
    if (!g) continue;
    if (g[1]) paths += `<path transform="translate(${width.toFixed(1)} 0)" d="${g[1]}"/>`;
    width += g[0] + spacing;
  }
  const k = Math.min(size / 100, max / (width || 1));
  const left = anchor === "start" ? x : anchor === "end" ? x - width * k : x - (width * k) / 2;
  const line = edge ? ` stroke="${edge}" stroke-width="${(7 / k / 1.4).toFixed(1)}" stroke-linejoin="round" paint-order="stroke"` : "";
  return `<g fill="${fill}"${line} transform="translate(${left.toFixed(1)} ${y}) scale(${k.toFixed(4)})">${paths}</g>`;
}

// Anything else, quotes above all, is dropped rather than escaped.
const DATA = /^data:image\/(png|jpeg|webp|svg\+xml);base64,[a-zA-Z0-9+/=]+$/;
const URL_OK = /^(https:\/\/(avatars\.githubusercontent\.com|cdn\.jsdelivr\.net)\/|\/badges\/|\/cards\/)[\w./?=&%@:+-]+$/;
export function image(src: string | undefined, x: number, y: number, w: number, h: number, fit = "xMidYMid slice") {
  if (!src || !(DATA.test(src) || URL_OK.test(src))) return "";
  return `<image x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="${fit}" href="${src.replaceAll("&", "&amp;")}"/>`;
}

const STAR = Array.from({ length: 10 }, (_, i) => {
  const r = i % 2 ? 0.45 : 1, a = (Math.PI * i) / 5 - Math.PI / 2;
  return `${(0.5 + (Math.cos(a) * r) / 2).toFixed(3)} ${(0.5 + (Math.sin(a) * r) / 2).toFixed(3)}`;
}).join(" ");
export function starRow(x: number, y: number, size: number, n: number, on: string, off: string) {
  return Array.from({ length: 5 }, (_, i) =>
    `<polygon points="${STAR}" transform="translate(${x + i * size * 1.12} ${y}) scale(${size})" fill="${i < n ? on : off}" opacity="${i < n ? 1 : 0.22}"/>`).join("");
}
