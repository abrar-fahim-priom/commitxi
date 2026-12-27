import { mulberry } from "./engine";
import type { Kit, Player } from "./types";

// A shootout is played out in full here, from the stats and a seed, before
// anything moves on screen. The scene then acts out exactly what was decided.

export interface PenSide {
  name: string;
  kit: Kit;
  takers: Player[];
  keeper: Player;
}
/** Goal space: x -1..1 between the posts, y 0..1 from the turf to the bar. */
export interface Spot {
  x: number;
  y: number;
}
export type Outcome = "goal" | "save" | "miss" | "post";
export interface Kick {
  side: 0 | 1;
  taker: Player;
  keeper: Player;
  aim: Spot;
  dive: Spot;
  outcome: Outcome;
  /** How likely the goal was, from 0 to 1. */
  chance: number;
  /** The keeper went the wrong way. */
  fooled: boolean;
}
export interface ShootoutResult {
  kicks: Kick[];
  winner: 0 | 1;
  score: [number, number];
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const unit = (v: number) => clamp((v - 40) / 59, 0, 1);
/** How far from the middle of the dive a keeper still gets a hand to it. */
export const REACH = 0.3;
export const reachGap = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, (a.y - b.y) * 0.62);

/** Finishing counts most, then the disguise, then the power. */
export function chanceOf(taker: Player, keeper: Player) {
  const attack = 0.5 * taker.stats.sho + 0.28 * taker.stats.dri + 0.22 * taker.stats.phy;
  const guard = 0.6 * keeper.stats.def + 0.4 * keeper.ovr;
  return clamp(0.66 + (attack - guard) * 0.009, 0.25, 0.92);
}

/** null while undecided, otherwise the winning side. Best of five, then sudden death. */
export function shootoutWinner(a: Outcome[], b: Outcome[]): 0 | 1 | null {
  const goals = (o: Outcome[]) => o.filter((x) => x === "goal").length;
  const ga = goals(a), gb = goals(b);
  if (a.length <= 5 && b.length <= 5) {
    if (ga > gb + (5 - b.length)) return 0;
    if (gb > ga + (5 - a.length)) return 1;
    return null;
  }
  return a.length === b.length && ga !== gb ? (ga > gb ? 0 : 1) : null;
}

/** Where the ball and the keeper go, given what has to happen. */
function stage(taker: Player, outcome: Outcome, rng: () => number): Pick<Kick, "aim" | "dive" | "fooled"> {
  const way = rng() < 0.5 ? -1 : 1, high = rng() < 0.45;
  const aim = { x: way * (0.58 + rng() * 0.26), y: high ? 0.66 + rng() * 0.18 : 0.1 + rng() * 0.16 };
  const across = { x: -way * (0.5 + rng() * 0.2), y: 0.2 + rng() * 0.4 };
  if (outcome === "save") return { aim: { x: way * (0.42 + rng() * 0.3), y: aim.y }, dive: { x: way * 0.55, y: clamp(aim.y, 0.2, 0.75) }, fooled: false };
  if (outcome === "miss") {
    const over = rng() < 0.5;
    return { aim: over ? { x: way * rng() * 0.7, y: 1.28 + rng() * 0.3 } : { x: way * (1.2 + rng() * 0.2), y: 0.2 + rng() * 0.6 }, dive: over ? across : { x: way * 0.6, y: 0.4 }, fooled: over };
  }
  if (outcome === "post") return { aim: rng() < 0.65 ? { x: way, y: 0.25 + rng() * 0.5 } : { x: way * (0.2 + rng() * 0.5), y: 1 }, dive: across, fooled: true };
  const fooled = rng() < 0.3 + 0.55 * unit(taker.stats.dri);
  if (!fooled) return { aim, dive: { x: aim.x * 0.42, y: high ? 0.12 : 0.72 }, fooled };
  // A real dribbler sometimes just chips it down the middle.
  return rng() < 0.3 * unit(taker.stats.dri) ** 2 ? { aim: { x: way * 0.06, y: 0.55 }, dive: { x: -way * 0.72, y: 0.25 }, fooled } : { aim, dive: across, fooled };
}

const LAST_ROUND = 12; // nobody wants to watch a thirteenth

export function playShootout(sides: [PenSide, PenSide], seed: number): ShootoutResult {
  const rng = mulberry(seed);
  const done: [Outcome[], Outcome[]] = [[], []], kicks: Kick[] = [];
  let winner: 0 | 1 | null = null;
  for (let side: 0 | 1 = 0; winner === null; side = side === 0 ? 1 : 0) {
    const n = done[side].length, me = sides[side];
    const taker = me.takers[n % me.takers.length], keeper = sides[side === 0 ? 1 : 0].keeper;
    const chance = chanceOf(taker, keeper);
    let scored = rng() < chance;
    if (n + 1 >= LAST_ROUND && side === 1) scored = done[0][n] !== "goal";
    const r = rng();
    const outcome: Outcome = scored ? "goal" : r < 0.66 ? "save" : r < 0.83 ? "miss" : "post";
    kicks.push({ side, taker, keeper, outcome, chance, ...stage(taker, outcome, rng) });
    done[side].push(outcome);
    winner = shootoutWinner(done[0], done[1]);
  }
  const goals = (o: Outcome[]) => o.filter((x) => x === "goal").length;
  return { kicks, winner, score: [goals(done[0]), goals(done[1])] };
}

/** The numbers behind a kick, a different pair each round. */
export function matchup(k: Kick, round: number): string {
  const t = k.taker.stats, g = k.keeper;
  return [
    `Finishing ${t.sho} against Defending ${g.stats.def}`,
    `Dribbling ${t.dri} to send the keeper the wrong way`,
    `Physical ${t.phy} behind the shot, Defending ${g.stats.def} in goal`,
  ][round % 3];
}

/** In plain words, what decided it. */
export function verdict(sides: [PenSide, PenSide], r: ShootoutResult): string {
  const w = r.winner, l = w === 0 ? 1 : 0;
  const average = (s: 0 | 1) => {
    const c = r.kicks.filter((k) => k.side === s).map((k) => k.chance);
    return c.reduce((a, b) => a + b, 0) / Math.max(1, c.length);
  };
  const mine = Math.round(average(w) * 100), theirs = Math.round(average(l) * 100);
  const odds = `${sides[w].name} had a ${mine}% chance with each kick, ${sides[l].name} had ${theirs}%.`;
  return mine < theirs - 5 ? `An upset. ${odds}` : mine > theirs + 5 ? `The stats said so: ${odds}` : `Close on paper. ${odds}`;
}
