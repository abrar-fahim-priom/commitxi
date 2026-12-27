import { text } from "../xi/draw";

// Shared by the 1200x630 pictures that show when a link is pasted into a chat or post.
export const WIDTH = 1200, HEIGHT = 630;
export type Point = [number, number];

// "Commit XI" in Archivo, as an outline.
export const LOGO =
  "M19.5 0.5Q13.5 0.5 9.6 -1.1Q5.7 -2.8 3.7 -5.9Q1.8 -9.1 1.8 -13.8Q1.8 -20.6 6.3 -24.3Q10.8 -28 19.6 -28Q24.4 -28 28 -26.5Q31.6 -25 33.7 -22.3Q35.8 -19.7 35.8 -16.2L26.2 -16.2Q26.2 -17.6 25.3 -18.8Q24.5 -19.9 23 -20.5Q21.4 -21.2 19.4 -21.2Q16.8 -21.2 15.2 -20.2Q13.5 -19.3 12.7 -17.8Q12 -16.2 12 -14.3L12 -13.3Q12 -11.4 12.7 -9.9Q13.5 -8.3 15.1 -7.3Q16.7 -6.4 19.2 -6.4Q21.5 -6.4 23.1 -7Q24.7 -7.6 25.6 -8.6Q26.4 -9.7 26.4 -11.2L35.8 -11.2Q35.8 -7.8 33.8 -5.2Q31.9 -2.5 28.2 -1Q24.6 0.5 19.5 0.5ZM52.6 0.5Q48.2 0.5 44.9 -0.7Q41.6 -2 39.7 -4.4Q37.8 -6.8 37.8 -10.6Q37.8 -14.3 39.7 -16.7Q41.6 -19.2 44.9 -20.4Q48.2 -21.6 52.6 -21.6Q56.9 -21.6 60.2 -20.4Q63.6 -19.2 65.4 -16.7Q67.3 -14.3 67.3 -10.6Q67.3 -6.8 65.4 -4.4Q63.6 -2 60.2 -0.7Q56.9 0.5 52.6 0.5ZM52.6 -5.2Q54.5 -5.2 55.7 -5.8Q57 -6.5 57.5 -7.7Q58.1 -8.8 58.1 -10.2L58.1 -11Q58.1 -12.3 57.5 -13.5Q57 -14.6 55.7 -15.3Q54.5 -16 52.6 -16Q50.6 -16 49.4 -15.3Q48.2 -14.6 47.6 -13.5Q47 -12.3 47 -11L47 -10.2Q47 -8.8 47.6 -7.7Q48.2 -6.5 49.4 -5.8Q50.6 -5.2 52.6 -5.2ZM70 0L70 -21.1L77.2 -21.1L77.8 -17.7L78.2 -17.7Q79.2 -19.1 80.6 -19.9Q82 -20.8 83.7 -21.2Q85.3 -21.6 86.9 -21.6Q89.9 -21.6 91.9 -20.6Q93.9 -19.6 95 -17.7L95.4 -17.7Q96.4 -19.1 97.8 -19.9Q99.2 -20.8 100.8 -21.2Q102.4 -21.6 104.1 -21.6Q107.2 -21.6 109.2 -20.6Q111.2 -19.6 112.2 -17.5Q113.2 -15.5 113.2 -12.5L113.2 0L104.3 0L104.3 -11.4Q104.3 -12.2 104.1 -13Q103.8 -13.7 103.4 -14.2Q103 -14.8 102.3 -15.1Q101.6 -15.4 100.6 -15.4Q99.3 -15.4 98.3 -14.8Q97.2 -14.2 96.7 -13.2Q96.1 -12.2 96.1 -10.8L96.1 0L87.1 0L87.1 -11.4Q87.1 -12.2 86.9 -13Q86.7 -13.7 86.2 -14.2Q85.8 -14.8 85.1 -15.1Q84.4 -15.4 83.5 -15.4Q82.2 -15.4 81.1 -14.8Q80.1 -14.2 79.5 -13.2Q78.9 -12.2 78.9 -10.8L78.9 0ZM116.8 0L116.8 -21.1L124.1 -21.1L124.7 -17.7L125 -17.7Q126.1 -19.1 127.5 -19.9Q128.9 -20.8 130.5 -21.2Q132.1 -21.6 133.8 -21.6Q136.8 -21.6 138.8 -20.6Q140.8 -19.6 141.8 -17.7L142.2 -17.7Q143.2 -19.1 144.6 -19.9Q146 -20.8 147.7 -21.2Q149.3 -21.6 150.9 -21.6Q154 -21.6 156 -20.6Q158 -19.6 159.1 -17.5Q160.1 -15.5 160.1 -12.5L160.1 0L151.1 0L151.1 -11.4Q151.1 -12.2 150.9 -13Q150.7 -13.7 150.2 -14.2Q149.8 -14.8 149.1 -15.1Q148.4 -15.4 147.5 -15.4Q146.2 -15.4 145.1 -14.8Q144.1 -14.2 143.5 -13.2Q142.9 -12.2 142.9 -10.8L142.9 0L134 0L134 -11.4Q134 -12.2 133.7 -13Q133.5 -13.7 133.1 -14.2Q132.6 -14.8 131.9 -15.1Q131.2 -15.4 130.3 -15.4Q129 -15.4 128 -14.8Q126.9 -14.2 126.3 -13.2Q125.8 -12.2 125.8 -10.8L125.8 0ZM163.6 -23.6L163.6 -29L172.6 -29L172.6 -23.6ZM163.6 0L163.6 -21.1L172.6 -21.1L172.6 0ZM188.4 0.5Q185.5 0.5 183.4 -0.1Q181.3 -0.6 180.2 -2.1Q179.1 -3.6 179.1 -6.2L179.1 -15.5L174.9 -15.5L174.9 -21.1L179.4 -21.1L181.2 -27.5L188 -27.5L188 -21.1L194.1 -21.1L194.1 -15.5L188 -15.5L188 -8.4Q188 -6.8 188.8 -6Q189.5 -5.2 191.6 -5.2L194.1 -5.2L194.1 -0.3Q193.5 -0.1 192.4 0.1Q191.4 0.3 190.2 0.4Q189.1 0.5 188.4 0.5ZM205.3 0L218.4 -14.2L206.5 -27.5L219.2 -27.5L224.6 -21L225 -21L230.7 -27.5L242.4 -27.5L230.4 -14.6L243.5 0L230.8 0L224.2 -7.8L223.8 -7.8L217 0ZM245 0L245 -27.5L254.9 -27.5L254.9 0Z";

/** A fixed 0..1 value per square, so every build draws the same picture. */
function scatter(i: number) {
  let h = Math.imul(i + 7, 2654435761);
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  return ((h ^ (h >>> 13)) >>> 0) / 2 ** 32;
}


/** The night stadium from lib/three/stadium.ts, drawn flat: crowd, floodlights,
 *  LED boards with the name on them, and the pitch running away from you. */
export function night(tone: string, words: string) {
  let crowd = "";
  for (let i = 0; i < 2400; i++) {
    const row = Math.floor(scatter(i) * 30), x = scatter(i + 5000) * WIDTH, up = row > 15 ? 26 : 0;
    const y = 352 - row * 9 - up - Math.pow((x - 600) / 600, 2) * (8 + row * 1.6), n = scatter(i + 9000);
    const phone = n > 0.965;
    crowd += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${phone ? 3 : 2.1}" fill="${phone ? "#eef3ff" : n > 0.48 ? tone : "#5a69ad"}" opacity="${phone ? 0.95 : (0.25 + n * 0.5).toFixed(2)}"/>`;
  }
  const bands = Array.from({ length: 7 }, (_, i) => {
    const y = (v: number) => 402 + 228 * Math.pow(v, 1.7);
    return `<rect y="${y(i / 7)}" width="${WIDTH}" height="${y((i + 0.5) / 7) - y(i / 7)}" fill="#12642f"/>`;
  }).join("");
  const boards = [150, 600, 1050].map((x) => text(words, x, 393, 30, { max: 380 })).join("");
  const lamps = [[90, 34], [150, 30], [210, 27], [990, 27], [1050, 30], [1110, 34]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="95" fill="url(#lamp)"/>`).join("");
  return `<defs>
    <linearGradient id="sky" x2="0" y2="1"><stop stop-color="#060817"/><stop offset="1" stop-color="#131b42"/></linearGradient>
    <radialGradient id="lamp"><stop stop-color="#fff"/><stop offset=".16" stop-color="#dfe8ff" stop-opacity=".65"/><stop offset=".5" stop-color="#9db6ff" stop-opacity=".13"/><stop offset="1" stop-color="#9db6ff" stop-opacity="0"/></radialGradient>
    <radialGradient id="wash" cx=".5" cy=".45" r=".6"><stop stop-color="${tone}" stop-opacity=".3"/><stop offset="1" stop-color="${tone}" stop-opacity="0"/></radialGradient>
    <linearGradient id="far" x2="0" y2="1"><stop stop-color="#070a18" stop-opacity=".35"/><stop offset=".35" stop-color="#070a18" stop-opacity="0"/><stop offset="1" stop-color="#070a18" stop-opacity=".45"/></linearGradient>
  </defs>
  <rect width="100%" height="100%" fill="url(#sky)"/>${crowd}
  <path d="M0 66Q600 92 1200 66" fill="none" stroke="${tone}" stroke-width="4" opacity=".8"/>${lamps}
  <rect y="402" width="${WIDTH}" height="228" fill="#0e5429"/>${bands}
  <g fill="none" stroke="#eaf2ff" stroke-width="3" opacity=".7"><path d="M-40 416H1240M330 416L250 470H950L870 416"/><ellipse cx="600" cy="640" rx="420" ry="96"/></g>
  <rect y="402" width="${WIDTH}" height="228" fill="url(#far)"/>
  <rect y="358" width="${WIDTH}" height="44" fill="${tone}"/><rect y="358" width="${WIDTH}" height="44" fill="#070a18" opacity=".62"/>${boards}
  <rect width="100%" height="100%" fill="url(#wash)"/>`;
}
