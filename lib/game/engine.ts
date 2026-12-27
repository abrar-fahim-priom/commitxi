// The match. Pure and deterministic: the same seed and inputs always give the
// same game, which is what lets the tests play hundreds of them headlessly.
// Units are metres and seconds. The home side always attacks towards +x.
import { chemistry, fit, shape } from "./squad";
import type { Player, Team } from "./types";

export type Side = 0 | 1;
/** A full-size pitch. Smaller teams play on a smaller one, see Ground. */
export const PITCH = { w: 105, h: 68 } as const;
export interface Ground {
  w: number;
  h: number;
  /** Size against a full pitch, 0..1. The markings shrink with it. */
  f: number;
  goal: { half: number; height: number };
  box: { depth: number; half: number };
}
export function groundFor(n: number): Ground {
  const f = 0.34 + 0.06 * n; // eleven a side is full size, two a side just under half
  return {
    w: PITCH.w * f, h: PITCH.h * f, f,
    goal: { half: 4.6 * (0.55 + 0.45 * f), height: 2.7 }, // a little generous, for fun
    box: { depth: 16.5 * f, half: 20 * f },
  };
}
/** The pitch is a contribution graph: one column per week of the year. */
export const HEAT = { cols: 53, rows: 34 } as const;
export const HALF_SECONDS = 60;
/** Passes needed for a force push. */
export const streakFor = (n: number) => Math.min(10, n + 2);
/** In teams this small the keeper leaves the goal when their side attacks. */
const RUSH_MAX = 4;

const GRAVITY = 14;
const REACH = 1.35;

export type TalkKey = "ship" | "review" | "refactor";

export interface Input {
  /** Desired direction in pitch space, length 0..1. */
  x: number;
  y: number;
  sprint: boolean;
  pass: boolean; // held
  shoot: boolean; // held
}
export const IDLE: Input = { x: 0, y: 0, sprint: false, pass: false, shoot: false };

export interface Actor {
  id: number;
  side: Side;
  slot: number; // 0 is the goalkeeper
  info: Player;
  /** Guarding the goal right now. A rush keeper drops this to join an attack. */
  keeper: boolean;
  /** 0..1 skills after position fit and chemistry. */
  k: { pac: number; sho: number; pas: number; dri: number; def: number; phy: number; gk: number };
  x: number;
  y: number;
  vx: number;
  vy: number;
  fx: number;
  fy: number;
  stun: number;
  cool: number; // cannot touch the ball
  slide: number;
  think: number;
  energy: number;
  dive: number; // -1..1 while a keeper is diving
  stride: number;
  goals: number;
  assists: number;
  shots: number;
  passes: number;
  completed: number;
  tackles: number;
  saves: number;
}

export type EventKind =
  | "kickoff" | "goal" | "save" | "miss" | "post" | "tackle" | "half" | "full" | "corner" | "force" | "streak";
export interface MatchEvent {
  kind: EventKind;
  minute: number;
  side: Side;
  who?: string;
  other?: string;
  id: number;
}

type Phase = "kickoff" | "play" | "restart" | "goal" | "half" | "full";

export interface Match {
  teams: [Team, Team];
  ground: Ground;
  goalie: [number, number];
  streakFull: number;
  actors: Actor[];
  ball: {
    x: number; y: number; z: number; vx: number; vy: number; vz: number;
    owner: number | null;
    last: number | null;
    prev: number | null; // for assists
    target: number | null;
    shot: null | { side: Side; by: number; age: number; force: boolean };
    spin: number;
  };
  phase: Phase;
  phaseT: number;
  restart: null | { side: Side; taker: number; x: number; y: number; kind: "throw" | "corner" | "goalkick" };
  kickoffSide: Side;
  half: 1 | 2;
  clock: number; // seconds within the current half
  score: [number, number];
  control: number | null;
  human: boolean;
  level: [number, number];
  talk: [TalkKey | null, TalkKey | null];
  streak: number;
  charge: number;
  held: { pass: boolean; shoot: boolean };
  switchCool: number;
  protect: number;
  heat: [Float32Array, Float32Array];
  heatT: number;
  possession: [number, number];
  events: MatchEvent[];
  nextEvent: number;
  rng: () => number;
}

export function mulberry(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const dist = (ax: number, ay: number, bx: number, by: number) => Math.hypot(ax - bx, ay - by);
const gauss = (r: () => number) => r() + r() + r() - 1.5; // roughly -1.5..1.5, centred
const dir = (s: Side) => (s === 0 ? 1 : -1);
const goalX = (m: Match, attacking: Side) => (attacking === 0 ? m.ground.w : 0);
const slotsOf = (t: Team) => shape(t.players.length, t.formation);
/** Distance to the segment a→b, used to see whether a passing lane is open. */
function lane(px: number, py: number, ax: number, ay: number, bx: number, by: number) {
  const dx = bx - ax, dy = by - ay;
  const t = clamp(((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1);
  return dist(px, py, ax + dx * t, ay + dy * t);
}

export function minute(m: Match) {
  return Math.min(m.half === 1 ? 45 : 90, Math.floor((m.half - 1) * 45 + (m.clock / HALF_SECONDS) * 45) + 1);
}

export interface MatchOptions {
  seed?: number;
  /** AI sharpness per side, 0..1. */
  level?: [number, number];
  human?: boolean;
}

export function createMatch(home: Team, away: Team, o: MatchOptions = {}): Match {
  const rng = mulberry(o.seed ?? 1);
  const teams: [Team, Team] = [home, away];
  const actors: Actor[] = [];
  const size = Math.max(home.players.length, away.players.length);
  const ground = groundFor(size);
  teams.forEach((t, s) => {
    const boost = 1 + chemistry(t.players, t.formation) / 2500; // up to +4%
    t.players.forEach((p, i) => {
      const slot = slotsOf(t)[i];
      // With few players everyone does a bit of everything, and one gap decides less.
      const f = (1 - (1 - fit(p.pos, slot.role)) * ground.f) * boost;
      // 40 → 0, 99 → 1. Overall is mixed in so a specialist is never helpless.
      const n = (v: number) => {
        const k = clamp(((0.75 * v + 0.25 * p.ovr) * f - 40) / 59, 0.02, 1.08);
        return 0.65 + (k - 0.65) * (0.3 + 0.7 * ground.f);
      };
      const st = p.stats;
      actors.push({
        id: actors.length,
        side: s as Side,
        slot: i,
        info: p,
        keeper: i === 0,
        k: { pac: n(st.pac), sho: n(st.sho), pas: n(st.pas), dri: n(st.dri), def: n(st.def), phy: n(st.phy), gk: n(0.6 * st.def + 0.4 * p.ovr) },
        x: 0, y: 0, vx: 0, vy: 0, fx: dir(s as Side), fy: 0,
        stun: 0, cool: 0, slide: 0, think: rng() * 0.3, energy: 1, dive: 0, stride: rng() * 6,
        goals: 0, assists: 0, shots: 0, passes: 0, completed: 0, tackles: 0, saves: 0,
      });
    });
  });
  const m: Match = {
    teams, actors, ground, goalie: [0, home.players.length], streakFull: streakFor(size),
    ball: { x: ground.w / 2, y: ground.h / 2, z: 0, vx: 0, vy: 0, vz: 0, owner: null, last: null, prev: null, target: null, shot: null, spin: 0 },
    phase: "kickoff", phaseT: 0, restart: null, kickoffSide: 0,
    half: 1, clock: 0, score: [0, 0],
    control: null, human: !!o.human, level: o.level ?? [0.6, 0.6], talk: [null, null],
    streak: 0, charge: 0, held: { pass: false, shoot: false }, switchCool: 0, protect: 0,
    heat: [new Float32Array(HEAT.cols * HEAT.rows), new Float32Array(HEAT.cols * HEAT.rows)],
    heatT: 0, possession: [0, 0], events: [], nextEvent: 1, rng,
  };
  for (const a of actors) {
    const [x, y] = kickoffSpot(m, a);
    a.x = x;
    a.y = y;
  }
  if (m.human) m.control = nearest(m, 0, ground.w / 2, ground.h / 2).id;
  log(m, "kickoff", 0);
  return m;
}

function log(m: Match, kind: EventKind, side: Side, who?: Actor | null, other?: Actor | null) {
  m.events.push({ kind, side, minute: minute(m), who: who?.info.login, other: other?.info.login, id: m.nextEvent++ });
}

function anchor(a: Actor, m: Match) {
  const s = slotsOf(m.teams[a.side])[a.slot];
  return a.side === 0 ? { x: s.x, y: s.y } : { x: s.x, y: 1 - s.y };
}
function kickoffSpot(m: Match, a: Actor): [number, number] {
  const s = anchor(a, m);
  const taking = a.side === m.kickoffSide && a.slot === takerSlot(m, a.side);
  const u = taking ? 0.492 : Math.min(0.46, s.x * 0.56 + 0.01);
  return [a.side === 0 ? u * m.ground.w : (1 - u) * m.ground.w, taking ? m.ground.h / 2 : s.y * m.ground.h];
}
const takerSlot = (m: Match, side: Side) => {
  const slots = slotsOf(m.teams[side]);
  return slots.reduce((b, s, i) => (s.x - Math.abs(s.y - 0.5) * 0.2 > slots[b].x - Math.abs(slots[b].y - 0.5) * 0.2 ? i : b), 1);
};

function nearest(m: Match, side: Side, x: number, y: number, skip?: (a: Actor) => boolean): Actor {
  let best: Actor | null = null, bd = Infinity;
  for (const a of m.actors) {
    if (a.side !== side || a.keeper || skip?.(a)) continue;
    const d = dist(a.x, a.y, x, y) + a.stun * 6;
    if (d < bd) { bd = d; best = a; }
  }
  return best ?? m.actors[m.goalie[side] + 1];
}
function nearestOpponent(m: Match, a: Actor) {
  let bd = Infinity;
  for (const o of m.actors) if (o.side !== a.side) bd = Math.min(bd, dist(a.x, a.y, o.x, o.y));
  return bd;
}

/** Where the ball will roughly be in t seconds, ignoring touches. */
function ahead(m: Match, t: number) {
  const b = m.ball, f = (1 - Math.exp(-0.75 * t)) / 0.75;
  return { x: clamp(b.x + b.vx * f, 0, m.ground.w), y: clamp(b.y + b.vy * f, 0, m.ground.h) };
}

function release(m: Match, a: Actor, vx: number, vy: number, vz: number) {
  const b = m.ball;
  b.owner = null;
  b.last = a.id;
  b.vx = vx; b.vy = vy; b.vz = vz;
  b.z = Math.max(b.z, 0.1);
  a.cool = 0.38;
  m.protect = 0;
}

function doPass(m: Match, a: Actor, to: Actor, loft = false) {
  const b = m.ball;
  const d0 = dist(a.x, a.y, to.x, to.y);
  const speed0 = clamp(11 + d0 * 0.62, 13, 32);
  const lead = clamp(d0 / speed0, 0.1, 0.9) * 0.75;
  let tx = to.x + to.vx * lead, ty = to.y + to.vy * lead;
  const err = (0.4 + d0 * 0.05) * (1.15 - a.k.pas) * (nearestOpponent(m, a) < 2.5 ? 1.5 : 1);
  tx = clamp(tx + gauss(m.rng) * err, 1, m.ground.w - 1);
  ty = clamp(ty + gauss(m.rng) * err, 1, m.ground.h - 1);
  const d = dist(b.x, b.y, tx, ty) || 1;
  // Solve for a launch speed that still has some pace on arrival.
  const v = loft ? clamp(d * 0.95, 12, 30) : clamp(6 + d * 0.86, 12, 36);
  release(m, a, ((tx - b.x) / d) * v, ((ty - b.y) / d) * v, loft ? clamp(d * 0.24, 5, 9) : 0.4);
  b.target = to.id;
  b.shot = null;
  a.passes++;
  if (m.human && a.side === 0) m.control = to.id;
}

/** Best teammate for a pass towards (dx,dy); with no direction, best overall. */
function pickPass(m: Match, a: Actor, dx: number, dy: number, sharp = 1): { to: Actor; value: number; blocked: boolean } | null {
  let best: { to: Actor; value: number; blocked: boolean } | null = null;
  const aimed = Math.hypot(dx, dy) > 0.2;
  for (const t of m.actors) {
    if (t.side !== a.side || t === a || t.stun > 0.3) continue;
    const ex = t.x - a.x, ey = t.y - a.y, d = Math.hypot(ex, ey);
    if (d < 4 || d > 48) continue;
    if (t.keeper && !aimed) continue;
    let open = Infinity, block = Infinity;
    for (const o of m.actors) {
      if (o.side === a.side) continue;
      open = Math.min(open, dist(o.x, o.y, t.x, t.y));
      if (dist(o.x, o.y, a.x, a.y) < d) block = Math.min(block, lane(o.x, o.y, a.x, a.y, t.x, t.y));
    }
    let value = 0;
    if (aimed) {
      const cos = (ex * dx + ey * dy) / (d * Math.hypot(dx, dy));
      if (cos < 0.45) continue;
      value = cos * 5 - Math.abs(d - 15) * 0.035 + Math.min(open, 6) * 0.12 + Math.min(block, 3) * 0.2;
    } else {
      const gain = ex * dir(a.side);
      value = clamp(gain, -18, 28) * 0.055 + Math.min(open, 9) * 0.16 + Math.min(block, 4) * 0.42 - d * 0.018 + (m.rng() - 0.5) * (1.6 - sharp);
    }
    if (!best || value > best.value) best = { to: t, value, blocked: block < 1.6 };
  }
  return best;
}

function doShoot(m: Match, a: Actor, power: number, aimY: number | null) {
  const b = m.ball;
  const force = m.human && a.side === 0 && m.streak >= m.streakFull;
  const gx = goalX(m, a.side);
  const keeper = m.actors[m.goalie[a.side === 0 ? 1 : 0]];
  const corner = m.ground.goal.half - 0.55;
  // No aim given: go for the side the keeper has left open.
  const want = aimY ?? (keeper.y > m.ground.h / 2 ? -1 : 1) * (0.65 + 0.35 * a.k.sho);
  const d = dist(b.x, b.y, gx, m.ground.h / 2);
  const pressure = nearestOpponent(m, a) < 2.2 ? 1.35 : 1;
  const err = force ? 0 : (0.7 + d * 0.06) * (1.25 - 0.65 * a.k.sho) * pressure * (0.75 + power * 0.5);
  const ty = m.ground.h / 2 + clamp(want, -1, 1) * corner + gauss(m.rng) * err;
  const speed = force ? 43 : 20 + 13 * power * (0.75 + 0.35 * a.k.sho);
  const time = d / speed;
  // Pick a height at the line, then solve for the launch that reaches it.
  const height = force ? 1.3 : clamp(0.25 + power * 1.75 + gauss(m.rng) * (0.25 + 0.7 * (1 - a.k.sho)) * (0.4 + power), 0, 5);
  const dd = dist(b.x, b.y, gx, ty) || 1;
  release(m, a, ((gx - b.x) / dd) * speed, ((ty - b.y) / dd) * speed, height / time + (GRAVITY * time) / 2);
  b.target = null;
  b.shot = { side: a.side, by: a.id, age: 0, force };
  a.shots++;
  if (force) {
    m.streak = 0;
    log(m, "force", 0, a);
  }
}

function gain(m: Match, a: Actor) {
  const b = m.ball;
  const from = b.last === null ? null : m.actors[b.last];
  if (from && from !== a) {
    if (from.side === a.side) {
      if (b.target !== null) {
        from.completed++;
        if (m.human && a.side === 0) {
          const before = m.streak;
          m.streak = Math.min(m.streakFull, m.streak + 1);
          if (before < m.streakFull && m.streak === m.streakFull) log(m, "streak", 0, a);
        }
      }
      b.prev = from.id;
    } else {
      b.prev = null;
      if (m.human && a.side === 1) m.streak = Math.max(0, m.streak - 2);
    }
  }
  b.owner = a.id;
  b.last = a.id;
  b.target = null;
  b.shot = null;
  b.vx = b.vy = b.vz = 0;
  b.z = 0;
  a.think = a.keeper ? 0.9 : 0.12 + m.rng() * 0.2;
  m.protect = Math.max(m.protect, a.keeper ? 1.6 : 0.25);
  m.charge = 0;
  if (m.human && a.side === 0) m.control = a.id;
}

function tackle(m: Match, by: Actor, on: Actor) {
  by.tackles++;
  on.cool = 0.7;
  on.stun = 0.35;
  m.ball.last = on.id;
  gain(m, by);
  m.protect = 0.55;
  log(m, "tackle", by.side, by, on);
}

function setRestart(m: Match, side: Side, kind: "throw" | "corner" | "goalkick", x: number, y: number) {
  const taker = kind === "goalkick" ? m.actors[m.goalie[side]] : nearest(m, side, x, y);
  for (const g of m.goalie) m.actors[g].keeper = true;
  m.phase = "restart";
  m.phaseT = 0;
  m.restart = { side, taker: taker.id, x, y, kind };
  const b = m.ball;
  Object.assign(b, { x, y, z: 0, vx: 0, vy: 0, vz: 0, owner: null, target: null, shot: null, prev: null, last: null });
  if (m.human && side === 0) m.control = taker.id;
  if (kind === "corner") log(m, "corner", side);
}

function score(m: Match, side: Side) {
  m.score[side]++;
  const b = m.ball;
  const hit = b.shot ? m.actors[b.shot.by] : b.last === null ? null : m.actors[b.last];
  const scorer = hit && hit.side === side ? hit : null;
  const helper = scorer && b.prev !== null && b.prev !== scorer.id && m.actors[b.prev].side === side ? m.actors[b.prev] : null;
  if (scorer) scorer.goals++;
  if (helper) helper.assists++;
  log(m, "goal", side, scorer ?? hit, helper);
  m.phase = "goal";
  m.phaseT = 0;
  m.kickoffSide = side === 0 ? 1 : 0;
  b.owner = null;
  b.shot = null;
  b.last = scorer?.id ?? b.last;
}

function toKickoff(m: Match) {
  m.phase = "kickoff";
  m.phaseT = 0;
  for (const g of m.goalie) m.actors[g].keeper = true;
  Object.assign(m.ball, { x: m.ground.w / 2, y: m.ground.h / 2, z: 0, vx: 0, vy: 0, vz: 0, owner: null, last: null, prev: null, target: null, shot: null });
  m.charge = 0;
  if (m.human) m.control = m.actors[takerSlot(m, 0)].id;
}

/** Called by the UI after the half-time talk. */
export function startSecondHalf(m: Match, talk: TalkKey | null) {
  if (m.phase !== "half") return;
  m.talk[0] = talk;
  m.talk[1] = m.score[1] < m.score[0] ? "ship" : m.score[1] > m.score[0] ? "review" : "refactor";
  if (talk === "refactor") {
    for (const a of m.actors) if (a.side === 0) a.energy = 1;
    if (m.human) m.streak = Math.max(m.streak, Math.ceil(m.streakFull / 2));
  }
  m.half = 2;
  m.clock = 0;
  m.kickoffSide = 1;
  toKickoff(m);
}

function steer(a: Actor, tx: number, ty: number, top: number, dt: number, arrive = 1.2) {
  const dx = tx - a.x, dy = ty - a.y, d = Math.hypot(dx, dy);
  const v = d < 0.15 ? 0 : top * Math.min(1, d / arrive);
  push(a, d ? (dx / d) * v : 0, d ? (dy / d) * v : 0, dt);
}
function push(a: Actor, wx: number, wy: number, dt: number) {
  const r = 1 - Math.exp(-dt * (7 + 4 * a.k.dri));
  a.vx += (wx - a.vx) * r;
  a.vy += (wy - a.vy) * r;
  const s = Math.hypot(a.vx, a.vy);
  if (s > 0.6) {
    a.fx = a.vx / s;
    a.fy = a.vy / s;
  }
}
const topSpeed = (m: Match, a: Actor, sprint: boolean) => {
  const press = m.talk[a.side] === "ship" ? 1.03 : 1;
  const handicap = m.human && a.side === 1 ? 0.88 + 0.12 * m.level[1] : 1;
  return (6.1 + 2.7 * a.k.pac) * (sprint ? 1.22 : 1) * (0.86 + 0.14 * a.energy) * (m.ball.owner === a.id ? 0.88 + 0.07 * a.k.dri : 1) * press * handicap;
};

function keeperMove(m: Match, a: Actor, dt: number) {
  const b = m.ball;
  const gx = goalX(m, a.side === 0 ? 1 : 0);
  const out = dir(a.side);
  a.dive *= Math.exp(-dt * 3);
  if (b.owner === a.id) {
    steer(a, clamp(a.x + out * 2, 2, m.ground.w - 2), a.y, 3, dt);
    return;
  }
  const s = b.shot;
  if (s && s.side !== a.side) {
    const react = (s.force ? 0.5 : 0.3) - 0.1 * a.k.gk;
    if (s.age > react) {
      const eta = Math.abs(b.vx) > 1 ? Math.abs((a.x - b.x) / b.vx) : 0;
      const at = b.y + b.vy * eta;
      const want = clamp(at, m.ground.h / 2 - m.ground.goal.half - 0.6, m.ground.h / 2 + m.ground.goal.half + 0.6);
      const sp = 4.1 + 2.7 * a.k.gk;
      const dy = want - a.y;
      a.vy = clamp(dy / Math.max(dt, 0.06), -sp, sp);
      a.vx *= 0.8;
      if (Math.abs(dy) > 0.8) a.dive = clamp(dy / 3, -1, 1);
    }
    return;
  }
  // Sweep up anything loose in the box.
  const loose = b.owner === null && Math.abs(b.x - gx) < m.ground.box.depth * 0.8 && Math.abs(b.y - m.ground.h / 2) < m.ground.box.half * 0.7;
  if (loose && b.z < 2.4) {
    const p = ahead(m, 0.25);
    const mine = dist(a.x, a.y, p.x, p.y);
    if (mine < 5 || mine < dist(p.x, p.y, nearest(m, a.side === 0 ? 1 : 0, p.x, p.y).x, p.y)) {
      steer(a, p.x, p.y, 7 + 2 * a.k.gk, dt, 0.4);
      return;
    }
  }
  const dx = Math.abs(b.x - gx);
  const off = clamp(dx * 0.13, 0.9, 7);
  const ang = (b.y - m.ground.h / 2) / Math.max(6, dx + 4);
  steer(a, gx + out * off, m.ground.h / 2 + clamp(ang * (off + 3.5), -m.ground.goal.half * 0.85, m.ground.goal.half * 0.85), 5.5 + 2 * a.k.gk, dt, 0.6);
}

function offBall(m: Match, a: Actor, presser: Actor, cover: Actor, dt: number) {
  const b = m.ball, d = dir(a.side);
  const owner = b.owner === null ? null : m.actors[b.owner];
  const attacking = owner ? owner.side === a.side : b.last !== null && m.actors[b.last].side === a.side;
  const lvl = m.level[a.side];

  if (b.target === a.id) {
    const p = ahead(m, clamp(dist(a.x, a.y, b.x, b.y) / 26, 0.05, 0.6));
    steer(a, p.x, p.y, topSpeed(m, a, true), dt, 0.3);
    return;
  }
  if (a === presser && !owner) {
    const p = ahead(m, clamp(dist(a.x, a.y, b.x, b.y) / 15, 0.05, 0.9));
    steer(a, p.x, p.y, topSpeed(m, a, true), dt, 0.3);
    return;
  }
  if (owner && owner.side !== a.side && !owner.keeper) {
    if (a === presser) {
      // Aim goal-side of the carrier so they have to go round.
      const lead = 0.15 + 0.25 * lvl;
      steer(a, owner.x + owner.vx * lead - d * 0.7, owner.y + owner.vy * lead, topSpeed(m, a, lvl > 0.3), dt, 0.4);
      return;
    }
    if (a === cover) {
      const own = goalX(m, a.side === 0 ? 1 : 0);
      steer(a, owner.x + (own - owner.x) * 0.22, owner.y + (m.ground.h / 2 - owner.y) * 0.25, topSpeed(m, a, false), dt, 1);
      return;
    }
  }
  const s = a.slot ? anchor(a, m) : { x: 0.52, y: m.ball.y > m.ground.h / 2 === (a.side === 0) ? 0.25 : 0.75 }; // a rushing keeper offers a pass on the empty side
  const bx = a.side === 0 ? b.x / m.ground.w : 1 - b.x / m.ground.w;
  const mood = m.talk[a.side] === "ship" ? 0.05 : m.talk[a.side] === "review" ? -0.05 : 0;
  let u = 0.03 + s.x * 0.66 + (bx - 0.35) * 0.5 + (attacking ? 0.08 : -0.03) + mood;
  let v = 0.5 + (s.y - 0.5) * (attacking ? 0.98 : 0.74) + (b.y / m.ground.h - 0.5) * (attacking ? 0.12 : 0.34);
  if (attacking && s.x > 0.6) {
    // Forwards time little bursts behind the line instead of standing still.
    u += 0.05 + 0.05 * Math.sin(m.clock * 1.3 + a.slot * 2.1);
    v += 0.05 * Math.sin(m.clock * 0.9 + a.slot);
  }
  u = clamp(u, 0.07, s.x < 0.3 ? 0.62 : 0.93);
  v = clamp(v, 0.05, 0.95);
  let tx = (a.side === 0 ? u : 1 - u) * m.ground.w;
  let ty = v * m.ground.h;
  if (!attacking && s.x < 0.6) {
    // Pick up a runner who is near this player's zone and closer to goal.
    let mark: Actor | null = null, md = 9 + 4 * lvl;
    for (const o of m.actors) {
      if (o.side === a.side || o.keeper || o === owner) continue;
      const q = dist(o.x, o.y, tx, ty);
      if (q < md) { md = q; mark = o; }
    }
    if (mark) {
      const k = 0.35 + 0.35 * lvl;
      tx += (mark.x - d * 1.6 - tx) * k;
      ty += (mark.y - ty) * k;
    }
  }
  const far = dist(a.x, a.y, tx, ty);
  steer(a, tx, ty, topSpeed(m, a, far > 11) * (far < 5 ? 0.7 : 1), dt, 2.4);
}

function carrierAI(m: Match, a: Actor, dt: number) {
  const lvl = m.level[a.side];
  const gx = goalX(m, a.side), d = dir(a.side);
  a.think -= dt;
  const toGoal = dist(a.x, a.y, gx, m.ground.h / 2);
  if (a.keeper) {
    if (a.think <= 0) {
      const p = pickPass(m, a, 0, 0, 1);
      if (p) doPass(m, a, p.to, dist(a.x, a.y, p.to.x, p.to.y) > 18 || p.blocked);
      else release(m, a, d * 24, gauss(m.rng) * 6, 9);
    }
    return;
  }
  const press = nearestOpponent(m, a);
  if (a.think <= 0) {
    a.think = 0.42 - 0.22 * lvl + m.rng() * 0.18;
    const wide = Math.abs(a.y - m.ground.h / 2);
    const range = (21 + 9 * a.k.sho) * (0.45 + 0.55 * m.ground.f);
    if (toGoal < range && wide < 16 + (range - toGoal) * 0.3) {
      let blocked = 0;
      for (const o of m.actors) if (o.side !== a.side && !o.keeper && lane(o.x, o.y, a.x, a.y, gx, m.ground.h / 2) < 1.1 && dist(o.x, o.y, a.x, a.y) < toGoal) blocked++;
      const want = (1 - toGoal / (range + 4)) * 1.15 + 0.12 * a.k.sho - blocked * 0.16 + (toGoal < 13 ? 0.55 : 0.14);
      if (m.rng() < want * (0.5 + 0.45 * lvl)) {
        doShoot(m, a, clamp(0.35 + toGoal / 42 + gauss(m.rng) * 0.12, 0.25, 0.95), null);
        return;
      }
    }
    const p = pickPass(m, a, 0, 0, 0.6 + 0.6 * lvl);
    const urge = press < 3 ? 1.1 : press < 5 ? 0.35 : -0.45;
    if (p && p.value + urge > 2.75) {
      doPass(m, a, p.to, p.blocked && dist(a.x, a.y, p.to.x, p.to.y) > 14);
      return;
    }
  }
  // Dribble: towards goal, bending away from anyone in the way.
  let wx = gx - a.x, wy = (m.ground.h / 2 - a.y) * (toGoal < 30 ? 1 : 0.3);
  const n = Math.hypot(wx, wy) || 1;
  wx /= n; wy /= n;
  for (const o of m.actors) {
    if (o.side === a.side) continue;
    const ex = a.x - o.x, ey = a.y - o.y, q = Math.hypot(ex, ey);
    if (q > 7 || q < 0.01) continue;
    const w = ((7 - q) / 7) * (0.7 + 0.8 * a.k.dri);
    wx += (ex / q) * w * 0.5;
    wy += (ey / q) * w + (ey >= 0 ? 0.12 : -0.12) * w;
  }
  if (a.y < 4) wy += 0.8;
  if (a.y > m.ground.h - 4) wy -= 0.8;
  const l = Math.hypot(wx, wy) || 1;
  const top = topSpeed(m, a, press > 4 && lvl > 0.2);
  push(a, (wx / l) * top, (wy / l) * top, dt);
}

function humanMove(m: Match, a: Actor, input: Input, dt: number) {
  const b = m.ball;
  const mag = Math.min(1, Math.hypot(input.x, input.y));
  const owns = b.owner === a.id;
  const sprint = input.sprint && mag > 0.3 && a.energy > 0.05;
  if (sprint) a.energy = Math.max(0, a.energy - dt * (0.17 - 0.07 * a.k.phy));

  if (b.target === a.id && mag < 0.2) {
    const p = ahead(m, 0.2);
    steer(a, p.x, p.y, topSpeed(m, a, true), dt, 0.3);
  } else {
    const top = topSpeed(m, a, sprint);
    push(a, input.x * top, input.y * top, dt);
    // Nudge towards a loose ball in reach, so a near miss is not a miss.
    const q = dist(a.x, a.y, b.x, b.y);
    if (b.owner === null && q < 3.2 && b.z < 1.6 && a.cool <= 0) {
      a.vx += ((b.x - a.x) / (q || 1)) * 14 * dt;
      a.vy += ((b.y - a.y) / (q || 1)) * 14 * dt;
    }
  }

  const passDown = input.pass && !m.held.pass;
  const shootDown = input.shoot && !m.held.shoot;
  const shootUp = !input.shoot && m.held.shoot;
  if (owns) {
    if (a.keeper) {
      if (passDown || shootUp) {
        const p = pickPass(m, a, input.x, input.y) ?? pickPass(m, a, 0, 0);
        if (p) doPass(m, a, p.to, shootUp || p.blocked || dist(a.x, a.y, p.to.x, p.to.y) > 20);
      }
    } else if (passDown) {
      const p = pickPass(m, a, mag > 0.2 ? input.x : a.fx, mag > 0.2 ? input.y : a.fy) ?? pickPass(m, a, 0, 0);
      if (p) doPass(m, a, p.to, p.blocked && dist(a.x, a.y, p.to.x, p.to.y) > 12);
    } else if (input.shoot) {
      m.charge = Math.min(1, m.charge + dt * 1.5);
    } else if (shootUp && m.charge > 0) {
      const aim = Math.abs(input.y) > 0.25 ? input.y : null;
      doShoot(m, a, m.charge, aim);
      m.charge = 0;
    }
  } else {
    m.charge = 0;
    if (passDown && m.switchCool <= 0) {
      const next = nearest(m, 0, b.x - 2, b.y, (o) => o === a);
      m.control = next.id;
      m.switchCool = 0.2;
    } else if (shootDown && a.slide <= 0 && a.stun <= 0 && !a.keeper) {
      const q = dist(a.x, a.y, b.x, b.y) || 1;
      // Slide where you are steering, helped towards the ball if it is close.
      const help = q < 5 ? 0.75 : 0;
      let sx = a.fx * (1 - help) + ((b.x - a.x) / q) * help;
      let sy = a.fy * (1 - help) + ((b.y - a.y) / q) * help;
      const l = Math.hypot(sx, sy) || 1;
      sx /= l; sy /= l;
      a.slide = 0.42;
      a.fx = sx; a.fy = sy;
      a.vx = sx * 13; a.vy = sy * 13;
    }
  }
}

function contests(m: Match, dt: number) {
  const b = m.ball;
  if (b.owner !== null) {
    const o = m.actors[b.owner];
    if (o.keeper || m.protect > 0) return;
    for (const a of m.actors) {
      if (a.side === o.side || a.keeper || a.stun > 0 || a.cool > 0) continue;
      const q = dist(a.x, a.y, b.x, b.y);
      if (a.slide > 0 && q < 1.9) {
        a.slide = 0;
        if (m.rng() < clamp(0.5 + 0.45 * a.k.def - 0.3 * o.k.dri, 0.2, 0.92)) {
          a.stun = 0.18;
          tackle(m, a, o);
        } else a.stun = 0.75;
        return;
      }
      if (q > 1.55) continue;
      const mine = m.human && a.side === 1 ? 0.45 + 0.75 * m.level[1] : 1;
      const theirs = m.human && a.id === m.control ? 1.5 : 1;
      const behind = o.fx * (a.x - o.x) + o.fy * (a.y - o.y) < -0.4 ? 0.5 : 1;
      const rate = 3 * ((0.35 + a.k.def) / (0.55 + 0.9 * o.k.dri + 0.35 * o.k.phy)) * behind * mine * theirs * (m.talk[a.side] === "review" ? 1.2 : 1);
      if (m.rng() < rate * dt) {
        tackle(m, a, o);
        return;
      }
    }
    return;
  }
  const speed = Math.hypot(b.vx, b.vy);
  let best: Actor | null = null, bd = Infinity;
  for (const a of m.actors) {
    if (a.stun > 0 || a.cool > 0) continue;
    const q = dist(a.x, a.y, b.x, b.y);
    const own = goalX(m, a.side === 0 ? 1 : 0);
    const hands = a.keeper && Math.abs(a.x - own) < m.ground.box.depth && Math.abs(a.y - m.ground.h / 2) < m.ground.box.half;
    const reach = hands ? (b.shot ? 0.78 + 0.36 * a.k.gk : 1.8) : a.slide > 0 ? 1.8 : b.target !== null && b.target !== a.id ? 0.62 + 0.4 * a.k.def : REACH;
    if (q > reach || b.z > (hands ? 2.6 : 1.5)) continue;
    if (q < bd) { bd = q; best = a; }
  }
  if (!best) return;
  const a = best;
  const shot = b.shot;
  if (a.keeper && shot && shot.side !== a.side) {
    a.saves++;
    log(m, "save", a.side, a, m.actors[shot.by]);
    const hold = speed < 24 || m.rng() < 0.25 + 0.4 * a.k.gk;
    if (hold && !shot.force) gain(m, a);
    else {
      // Parry it wide.
      const s = b.y > m.ground.h / 2 ? 1 : -1;
      const behind = Math.abs(b.y - m.ground.h / 2) > 1.2 && m.rng() < 0.65; // out for a corner
      b.vx = dir(a.side) * (behind ? -1.6 : 3 + m.rng() * 6);
      b.vy = s * (9 + m.rng() * 7);
      b.vz = 3;
      b.last = a.id;
      b.shot = null;
      a.cool = 0.5;
    }
    return;
  }
  if (shot && shot.side === a.side && !a.keeper) return; // let teammates' shots through
  const limit = b.target === a.id ? 60 : 15 + 14 * a.k.dri;
  if (speed > limit) {
    // Too hot to control: it cannons off them.
    b.vx = b.vx * -0.2 + gauss(m.rng) * 5;
    b.vy = b.vy * 0.3 + gauss(m.rng) * 6;
    b.vz = 2 + m.rng() * 3;
    b.last = a.id;
    b.target = null;
    b.shot = null;
    a.cool = 0.3;
    return;
  }
  gain(m, a);
}

function moveBall(m: Match, dt: number) {
  const b = m.ball;
  if (b.owner !== null) {
    const o = m.actors[b.owner];
    const reach = o.keeper ? 0.7 : 1.05 + 0.18 * Math.sin(o.stride * 2);
    const r = 1 - Math.exp(-dt * 22);
    b.x += (o.x + o.fx * reach - b.x) * r;
    b.y += (o.y + o.fy * reach - b.y) * r;
    b.z = o.keeper ? 0.9 : 0;
    b.spin += Math.hypot(o.vx, o.vy) * dt;
    return;
  }
  const px = b.x;
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  b.z += b.vz * dt;
  b.vz -= GRAVITY * dt;
  if (b.z <= 0) {
    b.z = 0;
    b.vz = b.vz < -2.2 ? -b.vz * 0.48 : 0;
  }
  const drag = Math.exp(-dt * (b.z > 0.15 ? 0.12 : 0.75));
  b.vx *= drag;
  b.vy *= drag;
  b.spin += Math.hypot(b.vx, b.vy) * dt;
  if (b.shot) b.shot.age += dt;

  for (const gx of [0, m.ground.w]) {
    if (!((gx === 0 && b.x < 0 && px >= 0) || (gx > 0 && b.x > gx && px <= gx))) continue;
    const y = Math.abs(b.y - m.ground.h / 2);
    const attacking: Side = gx === 0 ? 1 : 0;
    if (m.phase !== "play") return;
    if (y < m.ground.goal.half - 0.12 && b.z < m.ground.goal.height - 0.1) {
      score(m, attacking);
      return;
    }
    if (b.shot && y < m.ground.goal.half + 0.18 && b.z < m.ground.goal.height + 0.2) {
      log(m, "post", attacking, m.actors[b.shot.by]);
      b.x = gx === 0 ? 0.3 : gx - 0.3;
      b.vx *= -0.55;
      b.vy += gauss(m.rng) * 5;
      b.shot = null;
      return;
    }
    if (b.shot && b.shot.side === attacking) log(m, "miss", attacking, m.actors[b.shot.by]);
    const lastSide = b.last === null ? attacking : m.actors[b.last].side;
    if (lastSide === attacking) setRestart(m, attacking === 0 ? 1 : 0, "goalkick", gx === 0 ? 5.5 * m.ground.f : gx - 5.5 * m.ground.f, m.ground.h / 2);
    else setRestart(m, attacking, "corner", gx === 0 ? 0.6 : gx - 0.6, b.y < m.ground.h / 2 ? 0.6 : m.ground.h - 0.6);
    return;
  }
  if (m.phase === "play" && (b.y < 0 || b.y > m.ground.h)) {
    const lastSide = b.last === null ? 0 : m.actors[b.last].side;
    setRestart(m, lastSide === 0 ? 1 : 0, "throw", clamp(b.x, 2, m.ground.w - 2), b.y < 0 ? 0.3 : m.ground.h - 0.3);
  }
}

function integrate(m: Match, dt: number) {
  for (const a of m.actors) {
    a.x += a.vx * dt;
    a.y += a.vy * dt;
    a.stride += Math.hypot(a.vx, a.vy) * dt * 0.9;
    a.x = clamp(a.x, -1.5, m.ground.w + 1.5);
    a.y = clamp(a.y, -1.5, m.ground.h + 1.5);
    a.stun = Math.max(0, a.stun - dt);
    a.cool = Math.max(0, a.cool - dt);
    if (a.slide > 0) {
      a.slide -= dt;
      a.vx *= Math.exp(-dt * 2);
      a.vy *= Math.exp(-dt * 2);
      if (a.slide <= 0) a.stun = 0.55 - 0.2 * a.k.def;
    }
    a.energy = Math.min(1, a.energy + dt * (0.045 + 0.035 * a.k.phy));
  }
  // Keep bodies apart.
  for (let i = 0; i < m.actors.length; i++)
    for (let j = i + 1; j < m.actors.length; j++) {
      const a = m.actors[i], b = m.actors[j];
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
      const min = a.side === b.side ? 1.7 : 1.15;
      if (d >= min || d < 1e-4) continue;
      const p = ((min - d) / d) * 0.25;
      a.x -= dx * p; a.y -= dy * p;
      b.x += dx * p; b.y += dy * p;
    }
}

function autoSwitch(m: Match) {
  if (!m.human || m.control === null || m.switchCool > 0) return;
  const b = m.ball;
  if (b.owner !== null && m.actors[b.owner].side === 0) {
    m.control = b.owner;
    return;
  }
  if (b.target !== null && m.actors[b.target].side === 0) return;
  const cur = m.actors[m.control];
  const p = b.owner === null ? ahead(m, 0.4) : { x: b.x - 1.5, y: b.y };
  const best = nearest(m, 0, p.x, p.y);
  if (best !== cur && dist(best.x, best.y, p.x, p.y) + 5 < dist(cur.x, cur.y, p.x, p.y)) {
    m.control = best.id;
    m.switchCool = 0.55;
  }
}

/** Small-sided rule: the keeper plays out while their side has the ball. */
function rush(m: Match) {
  const b = m.ball;
  for (const side of [0, 1] as Side[]) {
    if (m.teams[side].players.length > RUSH_MAX) continue;
    const g = m.actors[m.goalie[side]];
    const has = b.owner ?? b.last;
    const attacking = has !== null && m.actors[has].side === side;
    const home = Math.abs(g.x - goalX(m, side === 0 ? 1 : 0)) < m.ground.box.depth && Math.abs(g.y - m.ground.h / 2) < m.ground.box.half;
    // With the ball in hand, or just parried, they are still the keeper.
    const out = has === g.id ? !home : attacking;
    g.keeper = !out;
    if (!out && m.human && m.control === g.id && b.owner !== g.id && b.target !== g.id) {
      m.control = nearest(m, side, b.x, b.y).id;
      m.switchCool = 0.3;
    }
  }
}

/** Advance the match by dt seconds (keep it at 1/60 for stable physics). */
export function step(m: Match, input: Input, dt: number) {
  if (m.phase === "full") return;
  m.phaseT += dt;
  m.switchCool = Math.max(0, m.switchCool - dt);
  const b = m.ball;

  if (m.phase === "half") {
    for (const a of m.actors) push(a, 0, 0, dt);
    integrate(m, dt);
    return;
  }
  if (m.phase === "goal") {
    const scorer = b.last !== null && m.actors[b.last].side !== m.kickoffSide ? m.actors[b.last] : null;
    for (const a of m.actors) {
      if (!scorer || a.side !== scorer.side || a.keeper) push(a, 0, 0, dt);
      else if (a === scorer) steer(a, goalX(m, a.side) - dir(a.side) * 5, a.y > m.ground.h / 2 ? m.ground.h - 5 : 5, 8.5, dt);
      else steer(a, scorer.x - dir(a.side) * 3, scorer.y + ((a.slot % 5) - 2) * 2, 8, dt);
    }
    b.x = clamp(b.x + b.vx * dt * 0.3, -1.8, m.ground.w + 1.8);
    b.vx *= 0.9;
    b.z = Math.max(0, b.z - 4 * dt);
    integrate(m, dt);
    if (m.phaseT > 3) toKickoff(m);
    return;
  }
  if (m.phase === "kickoff") {
    for (const a of m.actors) {
      const [x, y] = kickoffSpot(m, a);
      steer(a, x, y, 22, dt, 3);
      if (dist(a.x, a.y, x, y) < 0.5) {
        a.fx = dir(a.side);
        a.fy = 0;
      }
    }
    integrate(m, dt);
    if (m.phaseT > 1.6) {
      m.phase = "play";
      const t = m.actors[m.goalie[m.kickoffSide] + takerSlot(m, m.kickoffSide)];
      gain(m, t);
      m.protect = 1;
    }
    m.held = { pass: input.pass, shoot: input.shoot };
    return;
  }

  m.clock += dt;
  if (m.clock >= HALF_SECONDS && !b.shot) {
    // Let an attack finish, but not forever.
    const danger = Math.min(b.x, m.ground.w - b.x) < 22 * m.ground.f;
    if (!danger || m.clock > HALF_SECONDS + 4) {
      m.phaseT = 0;
      if (m.half === 1) {
        m.phase = "half";
        log(m, "half", 0);
      } else {
        m.phase = "full";
        log(m, "full", m.score[0] >= m.score[1] ? 0 : 1);
      }
      return;
    }
  }

  if (m.phase === "restart" && m.restart) {
    const r = m.restart;
    const t = m.actors[r.taker];
    for (const a of m.actors) {
      const n = m.teams[a.side].players.length, back = Math.floor((n - 1) * 0.4);
      if (a === t) steer(a, r.x - (r.kind === "goalkick" ? dir(a.side) * 0.8 : 0), r.y, 16, dt, 1);
      else if (r.kind === "corner" && !a.keeper && a.slot > back) {
        // Pack the box for corners.
        const gx = goalX(m, r.side), f = m.ground.f, k = a.slot - back - 1, mid = (n - back - 2) / 2;
        steer(a, gx - dir(r.side) * ((5 + (k % 3) * 4) * f + (a.side === r.side ? 0 : -1.4)), m.ground.h / 2 + (k - mid) * 4 * f + (a.side === r.side ? 0 : 1), 12, dt);
      } else if (a.keeper) keeperMove(m, a, dt);
      else offBall(m, a, t, t, dt);
      const q = dist(a.x, a.y, r.x, r.y);
      if (a.side !== r.side && q < 7 && q > 0.01) {
        a.vx += ((a.x - r.x) / q) * 30 * dt;
        a.vy += ((a.y - r.y) / q) * 30 * dt;
      }
    }
    integrate(m, dt);
    m.held = { pass: input.pass, shoot: input.shoot };
    if (m.phaseT > 0.9 && dist(t.x, t.y, r.x, r.y) < 2.4) {
      m.phase = "play";
      m.restart = null;
      gain(m, t);
      t.fx = r.kind === "goalkick" ? dir(t.side) : 0;
      t.fy = r.kind === "goalkick" ? 0 : r.y < m.ground.h / 2 ? 1 : -1;
      t.think = 0.25;
      m.protect = 1.5;
    }
    return;
  }

  m.protect = Math.max(0, m.protect - dt);
  rush(m);
  autoSwitch(m);
  const chase = b.owner === null ? ahead(m, 0.35) : { x: b.x, y: b.y };
  const roles = ([0, 1] as Side[]).map((s) => {
    const free = (a: Actor) => m.human && s === 0 && a.id === m.control;
    const first = nearest(m, s, chase.x, chase.y, free);
    return { first, second: nearest(m, s, chase.x, chase.y, (a) => free(a) || a === first) };
  });
  for (const a of m.actors) {
    if (a.slide > 0) continue;
    if (a.stun > 0) {
      push(a, 0, 0, dt);
      continue;
    }
    if (m.human && a.id === m.control) humanMove(m, a, input, dt);
    else if (b.owner === a.id) carrierAI(m, a, dt);
    else if (a.keeper) keeperMove(m, a, dt);
    else {
      const { first, second } = roles[a.side];
      // With a person defending, teammates contain rather than win it for them.
      const helper = m.human && a.side === 0 && b.owner !== null;
      offBall(m, a, helper ? m.actors[m.control!] : first, helper ? first : second, dt);
    }
  }
  m.held = { pass: input.pass, shoot: input.shoot };
  integrate(m, dt);
  moveBall(m, dt);
  if (m.phase === "play") contests(m, dt);

  const has = b.owner ?? b.last;
  if (has !== null) {
    const s = m.actors[has].side;
    m.possession[s] += dt;
    m.heatT += dt;
    if (m.heatT > 0.05) {
      m.heatT = 0;
      const cx = clamp(Math.floor((b.x / m.ground.w) * HEAT.cols), 0, HEAT.cols - 1);
      const cy = clamp(Math.floor((b.y / m.ground.h) * HEAT.rows), 0, HEAT.rows - 1);
      m.heat[s][cy * HEAT.cols + cx] += 1;
      for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = cx + ox, ny = cy + oy;
        if (nx >= 0 && ny >= 0 && nx < HEAT.cols && ny < HEAT.rows) m.heat[s][ny * HEAT.cols + nx] += 0.35;
      }
    }
  }
}

/** Play a whole match with the AI on both sides. */
export function simulate(m: Match) {
  for (let i = 0; i < 60 * 400 && m.phase !== "full"; i++) {
    if (m.phase === "half") startSecondHalf(m, null);
    step(m, IDLE, 1 / 60);
  }
  return m;
}

/** A mark out of ten for each player, in the way newspapers do it. */
export function marks(m: Match) {
  return m.actors
    .map((a) => {
      const conceded = m.score[a.side === 0 ? 1 : 0];
      const won = m.score[a.side] - conceded;
      const accuracy = a.passes ? a.completed / a.passes : 0.7;
      const raw =
        6 + a.goals * 1.25 + a.assists * 0.8 + a.tackles * 0.16 + a.saves * 0.4 +
        (accuracy - 0.7) * Math.min(a.passes, 10) * 0.12 + clamp(won, -2, 2) * 0.22 - (a.slot === 0 ? conceded * 0.3 : 0);
      return { actor: a, mark: Math.round(clamp(raw, 3, 10) * 10) / 10 };
    })
    .sort((a, b) => b.mark - a.mark);
}
