// Canvas renderer for the match. Reads a Match, never changes it.
import { groundFor, HEAT, type Actor, type Ground, type Match } from "./engine";
import type { Kit } from "./types";

const DEPTH = 0.86; // the pitch leans away from the camera a touch
const LINE = "rgba(255,255,255,.92)";
// The same ground as lib/three/stadium.ts. Your touches light the grass up; theirs turn it blue.
const NIGHT = "#070a18", INK = "#080b19";
const BASE = ["#12602f", "#0f5429"];
const HOME_HEAT = ["#1d8143", "#2fa457", "#5fce7f", "#b2f5c0"];
const AWAY_HEAT = ["#0f5144", "#0f4756", "#133d6b", "#1c3785"];
const TILE = 20;
const BOARDS = ["git push origin main", "LGTM", "works on my machine", "rebase, don't argue", "404: defence not found", "ship it on Friday", "TODO: score", "merge conflict? play on"];

export interface View {
  w: number;
  h: number;
  dpr: number;
  tall: boolean; // portrait: attack goes up the screen
  cx: number;
  cy: number;
  s: number;
  g: Ground;
}

export function makeView(w: number, h: number, dpr: number, g: Ground = groundFor(11)): View {
  const tall = h > w * 1.05;
  // Move in closer on a small pitch, until all of it fits.
  const z = Math.max(0.72, Math.min(1, g.f * 1.3));
  const s = tall ? Math.max(w / (42 * z), h / (92 * z)) : Math.max(h / (42 * z), w / (112 * z));
  return { w, h, dpr, tall, cx: g.w / 2, cy: g.h / 2, s, g };
}

export function follow(v: View, x: number, y: number, dt: number) {
  const k = 1 - Math.exp(-dt * 3.2);
  const halfX = (v.tall ? v.h / DEPTH : v.w) / v.s / 2;
  const halfY = (v.tall ? v.w : v.h / DEPTH) / v.s / 2;
  const mx = 6, my = 6;
  const lim = (c: number, half: number, size: number, m: number) =>
    half * 2 >= size + m * 2 ? size / 2 : Math.max(half - m, Math.min(size + m - half, c));
  v.cx += (lim(x, halfX, v.g.w, mx) - v.cx) * k;
  v.cy += (lim(y, halfY, v.g.h, my) - v.cy) * k;
}

function project(v: View, x: number, y: number, z = 0): [number, number] {
  return v.tall
    ? [(y - v.cy) * v.s + v.w / 2, (v.cx - x) * v.s * DEPTH + v.h / 2 - z * v.s * 0.9]
    : [(x - v.cx) * v.s + v.w / 2, (y - v.cy) * v.s * DEPTH + v.h / 2 - z * v.s * 0.9];
}

export interface Assets {
  faces: Map<string, HTMLCanvasElement>;
  grass: HTMLCanvasElement;
  levels: Int8Array;
  kits: [Kit, Kit];
  font: string;
}

function rgb(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const apart = (a: string, b: string) => {
  const p = rgb(a), q = rgb(b);
  return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
};
export const inkOn = (hex: string) => {
  const [r, g, b] = rgb(hex);
  return r * 0.299 + g * 0.587 + b * 0.114 > 150 ? INK : "#ffffff";
};
/** If the shirts are too alike, the away side changes. */
export function resolveKits(home: Kit, away: Kit): [Kit, Kit] {
  if (apart(home.a, away.a) > 110) return [home, away];
  const swapped = { ...away, a: away.b, b: away.a };
  if (apart(home.a, swapped.a) > 110) return [home, swapped];
  return [home, { a: apart(home.a, "#ff7a00") > 150 ? "#ff7a00" : "#ffffff", b: "#1c1c3c", pattern: "plain" }];
}

function initialFace(name: string) {
  const c = document.createElement("canvas");
  c.width = c.height = 96;
  const g = c.getContext("2d")!;
  g.fillStyle = "#dfe4f2";
  g.beginPath();
  g.arc(48, 48, 48, 0, 7);
  g.fill();
  g.fillStyle = INK;
  g.font = "700 50px sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(name[0].toUpperCase(), 48, 52);
  return c;
}

export function loadAssets(m: Match, font: string): Assets {
  const faces = new Map<string, HTMLCanvasElement>();
  for (const a of m.actors) {
    const key = a.info.login;
    if (faces.has(key)) continue;
    faces.set(key, initialFace(key));
    const img = new Image();
    img.onload = () => {
      const c = document.createElement("canvas");
      c.width = c.height = 96;
      const g = c.getContext("2d")!;
      g.beginPath();
      g.arc(48, 48, 48, 0, 7);
      g.clip();
      g.drawImage(img, 0, 0, 96, 96);
      faces.set(key, c);
    };
    try {
      const u = new URL(a.info.avatar);
      u.searchParams.set("s", "96");
      img.src = u.href;
    } catch {
      /* keep the initial */
    }
  }
  const grass = document.createElement("canvas");
  grass.width = HEAT.cols * TILE;
  grass.height = HEAT.rows * TILE;
  return {
    faces,
    grass,
    levels: new Int8Array(HEAT.cols * HEAT.rows).fill(-9),
    kits: resolveKits(m.teams[0].kit, m.teams[1].kit),
    font,
  };
}

const level = (n: number) => (n <= 0.3 ? 0 : n < 2 ? 1 : n < 5 ? 2 : n < 11 ? 3 : 4);

function mow(m: Match, as: Assets) {
  const g = as.grass.getContext("2d")!;
  for (let i = 0; i < as.levels.length; i++) {
    const h = level(m.heat[0][i]), a = level(m.heat[1][i]);
    const l = m.heat[0][i] >= m.heat[1][i] ? h : -a;
    if (l === as.levels[i]) continue;
    as.levels[i] = l;
    const x = i % HEAT.cols, y = Math.floor(i / HEAT.cols);
    const base = BASE[Math.floor(x / 4) % 2];
    g.fillStyle = "#0b4422";
    g.fillRect(x * TILE, y * TILE, TILE, TILE);
    g.fillStyle = l > 0 ? HOME_HEAT[l - 1] : l < 0 ? AWAY_HEAT[-l - 1] : base;
    g.beginPath();
    g.roundRect(x * TILE + 1, y * TILE + 1, TILE - 2, TILE - 2, 3.5);
    g.fill();
  }
}

function shape(c: CanvasRenderingContext2D, v: View, pts: [number, number][], close = false) {
  c.beginPath();
  pts.forEach(([x, y], i) => {
    const [X, Y] = project(v, x, y);
    if (i) c.lineTo(X, Y);
    else c.moveTo(X, Y);
  });
  if (close) c.closePath();
}
const arc = (x: number, y: number, r: number, from = 0, to = Math.PI * 2) =>
  Array.from({ length: 33 }, (_, i): [number, number] => {
    const t = from + ((to - from) * i) / 32;
    return [x + Math.cos(t) * r, y + Math.sin(t) * r];
  });

function pitch(c: CanvasRenderingContext2D, v: View, m: Match, as: Assets) {
  c.fillStyle = NIGHT;
  c.fillRect(0, 0, v.w, v.h);
  // the strip of grass outside the lines
  const o1 = project(v, -4, -2.4), o2 = project(v, v.g.w + 4, v.g.h + 4);
  c.fillStyle = "#0a3a1e";
  c.fillRect(Math.min(o1[0], o2[0]), Math.min(o1[1], o2[1]), Math.abs(o2[0] - o1[0]), Math.abs(o2[1] - o1[1]));
  mow(m, as);
  c.save();
  if (v.tall) {
    const [ox, oy] = project(v, v.g.w, 0);
    // x runs up the screen, y runs right.
    c.transform(0, (-v.s * DEPTH * v.g.w) / as.grass.width, (v.s * v.g.h) / as.grass.height, 0, ox, oy + v.s * DEPTH * v.g.w);
  } else {
    const [ox, oy] = project(v, 0, 0);
    c.transform((v.s * v.g.w) / as.grass.width, 0, 0, (v.s * DEPTH * v.g.h) / as.grass.height, ox, oy);
  }
  c.drawImage(as.grass, 0, 0);
  c.restore();
  // Floodlights: brightest in the middle, falling away to the corners.
  const [mx, my] = project(v, v.g.w / 2, v.g.h / 2);
  const far = v.g.w * v.s * 0.62;
  const light = c.createRadialGradient(mx, my, 0, mx, my, far);
  light.addColorStop(0, "rgba(214,232,255,.15)");
  light.addColorStop(0.45, "rgba(180,205,255,.03)");
  light.addColorStop(1, "rgba(5,8,24,.42)");
  c.fillStyle = light;
  c.fillRect(0, 0, v.w, v.h);

  c.strokeStyle = LINE;
  c.lineWidth = Math.max(1.5, v.s * 0.14);
  c.lineJoin = "round";
  const H = v.g.h / 2, W = v.g.w, f = v.g.f;
  shape(c, v, [[0, 0], [W, 0], [W, v.g.h], [0, v.g.h]], true);
  c.stroke();
  shape(c, v, [[W / 2, 0], [W / 2, v.g.h]]);
  c.stroke();
  shape(c, v, arc(W / 2, H, 9.15 * f), true);
  c.stroke();
  for (const [gx, d] of [[0, 1], [W, -1]] as const) {
    shape(c, v, [[gx, H - 20.16 * f], [gx + d * 16.5 * f, H - 20.16 * f], [gx + d * 16.5 * f, H + 20.16 * f], [gx, H + 20.16 * f]]);
    c.stroke();
    shape(c, v, [[gx, H - 9.16 * f], [gx + d * 5.5 * f, H - 9.16 * f], [gx + d * 5.5 * f, H + 9.16 * f], [gx, H + 9.16 * f]]);
    c.stroke();
    const a = Math.acos(5.5 / 9.15);
    shape(c, v, arc(gx + d * 11 * f, H, 9.15 * f, d > 0 ? -a : Math.PI - a, d > 0 ? a : Math.PI + a));
    c.stroke();
  }
  c.fillStyle = LINE;
  for (const x of [11 * f, W / 2, W - 11 * f]) {
    const [X, Y] = project(v, x, H);
    c.beginPath();
    c.arc(X, Y, Math.max(2, v.s * 0.22), 0, 7);
    c.fill();
  }
}

function boards(c: CanvasRenderingContext2D, v: View, as: Assets) {
  const h = v.s * 1.5;
  c.font = `700 ${h * 0.56}px ${as.font}`;
  c.textBaseline = "middle";
  c.textAlign = "center";
  const span = v.tall ? v.g.h / 4 : v.g.w / 6;
  const count = v.tall ? 4 : 6;
  for (let i = 0; i < count; i++) {
    const from = i * span, to = from + span;
    const [x0, y0] = v.tall ? project(v, v.g.w + 3.6, from) : project(v, from, -2.6);
    const [x1] = v.tall ? project(v, v.g.w + 3.6, to) : project(v, to, -2.6);
    c.fillStyle = i % 2 ? "#ffe14a" : "#23327e";
    c.fillRect(x0, y0 - h, x1 - x0, h);
    c.fillStyle = i % 2 ? INK : "#fff";
    c.fillText(BOARDS[i % BOARDS.length], (x0 + x1) / 2, y0 - h / 2, (x1 - x0) * 0.92);
  }
}

function goal(c: CanvasRenderingContext2D, v: View, gx: number) {
  const d = gx === 0 ? -1 : 1, H = v.g.h / 2, deep = 2.2;
  const p = (x: number, y: number, z: number) => project(v, x, y, z);
  const quad = (q: [number, number][]) => {
    c.beginPath();
    q.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.closePath();
  };
  c.fillStyle = "rgba(255,255,255,.16)";
  const a = H - v.g.goal.half, b = H + v.g.goal.half, back = gx + d * deep, t = v.g.goal.height;
  for (const q of [
    [p(gx, a, 0), p(gx, a, t), p(back, a, t * 0.7), p(back, a, 0)],
    [p(gx, b, 0), p(gx, b, t), p(back, b, t * 0.7), p(back, b, 0)],
    [p(back, a, 0), p(back, a, t * 0.7), p(back, b, t * 0.7), p(back, b, 0)],
    [p(gx, a, t), p(gx, b, t), p(back, b, t * 0.7), p(back, a, t * 0.7)],
  ]) {
    quad(q);
    c.fill();
  }
  c.strokeStyle = "rgba(255,255,255,.5)";
  c.lineWidth = 1;
  c.beginPath();
  for (let i = 0; i <= 10; i++) {
    const y = a + ((b - a) * i) / 10;
    const [x0, y0] = p(gx, y, t), [x1, y1] = p(back, y, t * 0.7), [x2, y2] = p(back, y, 0);
    c.moveTo(x0, y0);
    c.lineTo(x1, y1);
    c.lineTo(x2, y2);
  }
  c.stroke();
  c.strokeStyle = "#fff";
  c.lineWidth = Math.max(3, v.s * 0.26);
  c.lineCap = "round";
  const posts = [p(gx, a, 0), p(gx, a, t), p(gx, b, t), p(gx, b, 0)];
  c.beginPath();
  posts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.stroke();
}

export function paintShirt(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, kit: Kit) {
  c.save();
  c.beginPath();
  c.roundRect(x, y, w, h, w * 0.24);
  c.clip();
  c.fillStyle = kit.a;
  c.fillRect(x, y, w, h);
  c.fillStyle = kit.b;
  if (kit.pattern === "stripes") for (let i = 0; i < 3; i++) c.fillRect(x + w * (0.1 + i * 0.32), y, w * 0.16, h);
  if (kit.pattern === "hoops") for (let i = 0; i < 2; i++) c.fillRect(x, y + h * (0.22 + i * 0.42), w, h * 0.2);
  if (kit.pattern === "halves") c.fillRect(x + w / 2, y, w / 2, h);
  if (kit.pattern === "sash") {
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + w * 0.35, y);
    c.lineTo(x + w, y + h * 0.75);
    c.lineTo(x + w, y + h);
    c.lineTo(x + w * 0.7, y + h);
    c.lineTo(x, y + h * 0.3);
    c.fill();
  }
  c.restore();
}

function person(c: CanvasRenderingContext2D, v: View, m: Match, a: Actor, as: Assets) {
  const u = Math.max(v.s, 11); // keep faces readable on a phone
  const [x, y] = project(v, a.x, a.y);
  if (x < -u * 4 || x > v.w + u * 4 || y < -u * 2 || y > v.h + u * 6) return;
  const kit = a.slot === 0 ? { a: a.side === 0 ? "#ffe14a" : "#ff8a3d", b: INK, pattern: "plain" as const } : as.kits[a.side];
  const controlled = m.human && m.control === a.id;
  const speed = Math.hypot(a.vx, a.vy);

  // One shadow for each bank of lights.
  c.fillStyle = "rgba(2,8,14,.24)";
  for (const [dx, dy] of [[0, 0], [-0.75, 0.16], [0.75, 0.16]]) {
    c.beginPath();
    c.ellipse(x + dx * u, y + dy * u, u * 0.98, u * 0.38, 0, 0, 7);
    c.fill();
  }
  if (controlled) {
    c.strokeStyle = m.streak >= m.streakFull ? "#ff5a36" : "#ffe14a";
    c.lineWidth = Math.max(2.5, u * 0.18);
    c.beginPath();
    c.ellipse(x, y, u * 1.3, u * 0.62, 0, 0, 7);
    c.stroke();
  }

  c.save();
  c.translate(x, y);
  const lean = a.slide > 0 ? 1.25 : a.stun > 0.4 ? 1.35 : Math.abs(a.dive) > 0.12 ? a.dive * 1.35 : 0;
  if (lean) {
    const flat = v.tall ? Math.sign(a.fy || 1) : Math.sign(a.fx || 1);
    const sign = Math.abs(a.dive) > 0.12 && a.slide <= 0 && a.stun <= 0.4 ? (v.tall ? 1 : 0.55) : -flat;
    c.rotate(lean * sign);
  }
  const bob = speed > 0.8 ? Math.abs(Math.sin(a.stride)) * u * 0.14 : 0;
  c.translate(0, -bob);
  // legs
  const swing = speed > 0.8 ? Math.sin(a.stride) * u * 0.34 : 0;
  c.strokeStyle = kit.b === "#ffffff" ? "#dfe4f2" : kit.b === "#16181d" || kit.b === INK ? "#39415f" : kit.b;
  c.lineWidth = u * 0.3;
  c.lineCap = "round";
  c.beginPath();
  c.moveTo(-u * 0.24, -u * 0.62);
  c.lineTo(-u * 0.24 + swing, -u * 0.08 + bob);
  c.moveTo(u * 0.24, -u * 0.62);
  c.lineTo(u * 0.24 - swing, -u * 0.08 + bob);
  c.stroke();
  // shirt and arms
  c.strokeStyle = kit.a;
  c.lineWidth = u * 0.28;
  c.beginPath();
  c.moveTo(-u * 0.5, -u * 1.3);
  c.lineTo(-u * 0.78, -u * 0.92 - swing * 0.4);
  c.moveTo(u * 0.5, -u * 1.3);
  c.lineTo(u * 0.78, -u * 0.92 + swing * 0.4);
  c.stroke();
  paintShirt(c, -u * 0.58, -u * 1.55, u * 1.16, u * 1.05, kit);
  // the big head is the point: you should recognise people
  const r = u * 1.02;
  c.fillStyle = "#fff";
  c.beginPath();
  c.arc(0, -u * 2.3, r + Math.max(1.5, u * 0.1), 0, 7);
  c.fill();
  c.drawImage(as.faces.get(a.info.login)!, -r, -u * 2.3 - r, r * 2, r * 2);
  c.restore();

  if (controlled) {
    const top = y - u * 3.75;
    if (m.charge > 0) {
      const w = u * 3.4;
      c.fillStyle = INK;
      c.fillRect(x - w / 2 - 2, top - 5, w + 4, 11);
      c.fillStyle = m.charge > 0.88 ? "#ff4d63" : "#ffe14a";
      c.fillRect(x - w / 2, top - 3, w * m.charge, 7);
    } else {
      c.font = `700 ${Math.max(11, u * 0.78)}px ${as.font}`;
      c.textAlign = "center";
      c.textBaseline = "alphabetic";
      c.lineWidth = 4;
      c.strokeStyle = INK;
      c.fillStyle = "#fff";
      c.lineJoin = "round";
      c.strokeText(a.info.login, x, top + 3);
      c.fillText(a.info.login, x, top + 3);
    }
  }
}

function drawBall(c: CanvasRenderingContext2D, v: View, m: Match) {
  const b = m.ball, u = Math.max(v.s, 11);
  const [sx, sy] = project(v, b.x, b.y);
  c.fillStyle = "rgba(2,8,14,.5)";
  c.beginPath();
  c.ellipse(sx, sy, u * 0.42, u * 0.2, 0, 0, 7);
  c.fill();
  const y = sy - b.z * v.s * 0.9 - u * 0.36, r = u * 0.42;
  if (b.shot?.force) {
    c.strokeStyle = "rgba(255,90,54,.75)";
    c.lineWidth = r * 1.7;
    c.lineCap = "round";
    const [tx, ty] = project(v, b.x - b.vx * 0.09, b.y - b.vy * 0.09, Math.max(0, b.z - b.vz * 0.09));
    c.beginPath();
    c.moveTo(tx, ty - u * 0.36);
    c.lineTo(sx, y);
    c.stroke();
  }
  c.fillStyle = "#fff";
  c.strokeStyle = INK;
  c.lineWidth = Math.max(1.4, u * 0.08);
  c.beginPath();
  c.arc(sx, y, r, 0, 7);
  c.fill();
  c.stroke();
  c.fillStyle = INK;
  for (let i = 0; i < 3; i++) {
    const t = b.spin * 0.9 + (i * Math.PI * 2) / 3;
    c.beginPath();
    c.arc(sx + Math.cos(t) * r * 0.52, y + Math.sin(t) * r * 0.52, r * 0.24, 0, 7);
    c.fill();
  }
}

export function draw(c: CanvasRenderingContext2D, v: View, m: Match, as: Assets) {
  c.setTransform(v.dpr, 0, 0, v.dpr, 0, 0);
  pitch(c, v, m, as);
  boards(c, v, as);
  // The goal at the top of a portrait pitch sits behind everyone.
  goal(c, v, v.g.w);
  if (!v.tall) goal(c, v, 0);
  const order = v.tall ? (a: { x: number }) => -a.x : (a: { y: number }) => a.y;
  const all = [...m.actors].sort((a, b) => order(a) - order(b));
  const by = order(m.ball);
  let done = false;
  for (const a of all) {
    if (!done && order(a) > by) {
      drawBall(c, v, m);
      done = true;
    }
    person(c, v, m, a, as);
  }
  if (!done) drawBall(c, v, m);
  if (v.tall) goal(c, v, 0);
}
