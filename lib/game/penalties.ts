import type { Player } from "./types";

/** Goal space: x -1..1 between the posts, y 0..1 from the turf to the bar. */
export interface Spot {
  x: number;
  y: number;
}
export type Outcome = "goal" | "save" | "miss";
export const ZONES: Spot[] = [
  { x: -0.72, y: 0.72 }, { x: 0, y: 0.72 }, { x: 0.72, y: 0.72 },
  { x: -0.72, y: 0.22 }, { x: 0, y: 0.22 }, { x: 0.72, y: 0.22 },
];
const unit = (v: number) => Math.max(0, Math.min(1, (v - 40) / 59));

/** Where the aim marker is after t seconds. Better finishers get a calmer one. */
export function wobble(t: number, sho: number): Spot {
  const s = 1.75 - 0.75 * unit(sho);
  return { x: 1.12 * Math.sin(t * s * 1.9), y: 0.5 + 0.62 * Math.sin(t * s * 2.75 + 0.8) };
}

export function strike(aim: Spot, dive: Spot, keeper: Player, rng: () => number): Outcome {
  if (Math.abs(aim.x) > 0.985 || aim.y > 0.985) return "miss";
  const reach = 0.34 + 0.16 * unit(0.6 * keeper.stats.def + 0.4 * keeper.ovr);
  const d = Math.hypot(aim.x - dive.x, (aim.y - dive.y) * 0.62);
  if (d < reach * 0.75) return "save";
  if (d < reach) return rng() < 0.5 ? "save" : "goal";
  return "goal";
}

/** An AI taker: picks a zone, sometimes misses, and gives a tell. */
export function aiShot(taker: Player, rng: () => number): { aim: Spot; tell: -1 | 0 | 1 } {
  const z = ZONES[Math.floor(rng() * ZONES.length)];
  const loose = 0.31 + 0.2 * (1 - unit(taker.stats.sho));
  const aim = { x: z.x + (rng() - 0.5) * 2 * loose, y: Math.max(0.05, z.y + (rng() - 0.5) * 1.6 * loose) };
  // A good dribbler disguises the shot more often.
  const honest = rng() > 0.18 + 0.3 * unit(taker.stats.dri);
  const side = (Math.abs(z.x) < 0.1 ? 0 : Math.sign(z.x)) as -1 | 0 | 1;
  const bluff = ([-1, 0, 1] as const)[Math.floor(rng() * 3)];
  return { aim, tell: honest ? side : bluff };
}
export const aiDive = (rng: () => number) => ZONES[Math.floor(rng() * ZONES.length)];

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
