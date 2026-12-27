import type { Position } from "../scoring/types";
import { canonicalLogin, isFounder, PERSONAL } from "../identity";
import type { FormationName, Kit, Pattern, Player, Team } from "./types";
import { PATTERNS } from "./types";

export type Role = Position | "RB" | "LW";

/** x: 0 is your own goal line, 1 is theirs. y: 0 is the left touchline looking at their goal. */
export interface Slot {
  role: Role;
  x: number;
  y: number;
}
const slot = (role: Role, x: number, y: number): Slot => ({ role, x, y });

export const FORMATIONS: Record<FormationName, Slot[]> = {
  "4-3-3": [
    slot("GK", 0.04, 0.5),
    slot("LB", 0.27, 0.13), slot("CB", 0.21, 0.37), slot("CB", 0.21, 0.63), slot("RB", 0.27, 0.87),
    slot("CM", 0.5, 0.24), slot("CDM", 0.42, 0.5), slot("CM", 0.5, 0.76),
    slot("LW", 0.77, 0.16), slot("ST", 0.83, 0.5), slot("RW", 0.77, 0.84),
  ],
  "4-4-2": [
    slot("GK", 0.04, 0.5),
    slot("LB", 0.26, 0.13), slot("CB", 0.21, 0.37), slot("CB", 0.21, 0.63), slot("RB", 0.26, 0.87),
    slot("LW", 0.56, 0.13), slot("CDM", 0.45, 0.38), slot("CM", 0.5, 0.63), slot("RW", 0.56, 0.87),
    slot("ST", 0.81, 0.36), slot("ST", 0.81, 0.64),
  ],
  "3-5-2": [
    slot("GK", 0.04, 0.5),
    slot("CB", 0.22, 0.24), slot("CB", 0.19, 0.5), slot("CB", 0.22, 0.76),
    slot("LB", 0.5, 0.1), slot("CDM", 0.4, 0.36), slot("CM", 0.44, 0.64), slot("RB", 0.5, 0.9), slot("CAM", 0.63, 0.5),
    slot("ST", 0.82, 0.35), slot("ST", 0.82, 0.65),
  ],
  "4-2-3-1": [
    slot("GK", 0.04, 0.5),
    slot("LB", 0.26, 0.13), slot("CB", 0.2, 0.37), slot("CB", 0.2, 0.63), slot("RB", 0.26, 0.87),
    slot("CDM", 0.41, 0.35), slot("CM", 0.41, 0.65),
    slot("LW", 0.64, 0.14), slot("CAM", 0.62, 0.5), slot("RW", 0.64, 0.86),
    slot("ST", 0.83, 0.5),
  ],
};
export const MIN_TEAM = 2;
export const MAX_TEAM = 11;
const GK = slot("GK", 0.04, 0.5);
const BACK3 = [slot("LB", 0.27, 0.18), slot("CB", 0.2, 0.5), slot("RB", 0.27, 0.82)];
/** Smaller teams have one sensible shape each, so there is nothing to choose. */
const SMALL: Record<number, Slot[]> = {
  2: [GK, slot("CAM", 0.55, 0.5)],
  3: [GK, slot("CM", 0.42, 0.3), slot("ST", 0.74, 0.66)],
  4: [GK, slot("CB", 0.26, 0.5), slot("LW", 0.62, 0.22), slot("RW", 0.62, 0.78)],
  5: [GK, slot("CB", 0.23, 0.5), slot("LW", 0.52, 0.17), slot("RW", 0.52, 0.83), slot("ST", 0.79, 0.5)],
  6: [GK, slot("CB", 0.22, 0.3), slot("CB", 0.22, 0.7), slot("LW", 0.55, 0.16), slot("RW", 0.55, 0.84), slot("ST", 0.8, 0.5)],
  7: [GK, ...BACK3, slot("CM", 0.48, 0.32), slot("CAM", 0.55, 0.68), slot("ST", 0.81, 0.5)],
  8: [GK, ...BACK3, slot("CM", 0.45, 0.32), slot("CAM", 0.56, 0.68), slot("ST", 0.8, 0.34), slot("ST", 0.8, 0.66)],
  9: [GK, ...BACK3, slot("LW", 0.56, 0.14), slot("CM", 0.46, 0.5), slot("RW", 0.56, 0.86), slot("ST", 0.81, 0.34), slot("ST", 0.81, 0.66)],
  10: [
    GK, slot("LB", 0.27, 0.13), slot("CB", 0.21, 0.37), slot("CB", 0.21, 0.63), slot("RB", 0.27, 0.87),
    slot("CM", 0.51, 0.22), slot("CDM", 0.43, 0.5), slot("CM", 0.51, 0.78), slot("ST", 0.81, 0.34), slot("ST", 0.81, 0.66),
  ],
};
/** The slots for a team of n. Only a full eleven uses the chosen formation. */
export const shape = (n: number, f: FormationName): Slot[] => SMALL[n] ?? FORMATIONS[f];
export const shapeName = (n: number, f: FormationName) => (n === MAX_TEAM ? f : `${n}-a-side`);

export const FORMATION_NAMES = Object.keys(FORMATIONS) as FormationName[];

// How well a natural position covers each role. Anything unlisted is a stretch.
const NEAR: Record<Position, Partial<Record<Role, number>>> = {
  GK: { GK: 1, CB: 0.88 },
  CB: { CB: 1, LB: 0.93, RB: 0.93, CDM: 0.93, GK: 0.84 },
  LB: { LB: 1, RB: 1, CB: 0.93, LW: 0.88, RW: 0.88, GK: 0.8 },
  CDM: { CDM: 1, CM: 0.95, CB: 0.93, CAM: 0.86, LB: 0.88, RB: 0.88, GK: 0.76 },
  CM: { CM: 1, CDM: 0.94, CAM: 0.95, LW: 0.88, RW: 0.88 },
  CAM: { CAM: 1, CM: 0.95, LW: 0.93, RW: 0.93, ST: 0.9, CDM: 0.85 },
  RW: { RW: 1, LW: 1, ST: 0.93, CAM: 0.93, LB: 0.86, RB: 0.86 },
  ST: { ST: 1, LW: 0.92, RW: 0.92, CAM: 0.9 },
};
export const fit = (pos: Position, role: Role) => NEAR[pos][role] ?? 0.72;
export const ratingAt = (p: Player, role: Role) => Math.round(p.ovr * fit(p.pos, role));

/** Neighbouring slots, as index pairs. Each slot links to its closest few. */
const linkCache = new Map<string, [number, number][]>();
export function links(f: FormationName, n = MAX_TEAM): [number, number][] {
  const id = shapeName(n, f);
  const hit = linkCache.get(id);
  if (hit) return hit;
  const slots = shape(n, f);
  const seen = new Set<string>();
  const out: [number, number][] = [];
  slots.forEach((a, i) => {
    slots
      .map((b, j) => ({ j, d: Math.hypot((a.x - b.x) * 1.1, a.y - b.y) }))
      .filter(({ j }) => j !== i)
      .sort((p, q) => p.d - q.d)
      .slice(0, 3)
      .forEach(({ j, d }) => {
        const key = [Math.min(i, j), Math.max(i, j)].join();
        if ((n > 6 && d > 0.48) || seen.has(key)) return;
        seen.add(key);
        out.push([Math.min(i, j), Math.max(i, j)]);
      });
  });
  linkCache.set(id, out);
  return out;
}

export type Bond = { points: 0 | 1 | 2; why: string };
/** A shared main language is a strong link, a shared country a decent one. */
export function bond(a: Player | null, b: Player | null): Bond {
  if (!a || !b) return { points: 0, why: "" };
  const lang = !!a.lang && a.lang === b.lang;
  const country = !!a.country && a.country === b.country;
  if (lang) return { points: 2, why: `both write ${a.lang}` };
  if (country) return { points: 1, why: "same country" };
  return { points: 0, why: "" };
}

export function chemistry(players: (Player | null)[], f: FormationName): number {
  const all = links(f, players.length);
  const got = all.reduce((t, [i, j]) => t + bond(players[i], players[j]).points, 0);
  // Half the links sharing a language is already a very well-drilled team.
  return Math.min(100, Math.round((100 * got) / all.length));
}

export function teamRating(players: (Player | null)[], f: FormationName): number {
  const slots = shape(players.length, f);
  const v = players.map((p, i) => (p ? ratingAt(p, slots[i].role) : 0)).filter(Boolean);
  return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : 0;
}

export const isComplete = (p: (Player | null)[]): p is Player[] => p.length >= MIN_TEAM && p.every(Boolean);
export const same = (a: string, b: string) => canonicalLogin(a) === canonicalLogin(b);

/** Fill the empty slots from a pool, hardest-to-cover slots first. Already-placed players stay put. */
export function autoFill(
  current: (Player | null)[],
  pool: Player[],
  f: FormationName,
): (Player | null)[] {
  const slots = shape(current.length, f);
  const out = [...current];
  let left = pool.filter((p) => !out.some((q) => q && same(q.login, p.login)));
  left = left.filter((p, i) => left.findIndex((q) => same(q.login, p.login)) === i);
  for (;;) {
    let best: { i: number; p: Player; edge: number } | null = null;
    for (let i = 0; i < out.length; i++) {
      if (out[i] || !left.length) continue;
      const ranked = [...left].sort(
        (a, b) => ratingAt(b, slots[i].role) - ratingAt(a, slots[i].role),
      );
      const top = ratingAt(ranked[0], slots[i].role);
      // Regret: how much this slot loses if somebody else takes its best option.
      const edge = top - (ranked[1] ? ratingAt(ranked[1], slots[i].role) : 0) + top / 100;
      if (!best || edge > best.edge) best = { i, p: ranked[0], edge };
    }
    if (!best) return out;
    const { i, p } = best;
    out[i] = p;
    left = left.filter((q) => q !== p);
  }
}

export const emptySlots = (n: number): (Player | null)[] => Array(n).fill(null);

/**
 * Put the same players where they fit best in a team of n. If there are too
 * many, the captain and then the highest rated stay.
 */
export function reshuffle(players: (Player | null)[], f: FormationName, n = players.length, captain?: string | null): (Player | null)[] {
  const lead = (p: Player) => (captain && same(p.login, captain) ? 1000 : 0) + p.ovr;
  const pool = players.filter((p) => p !== null).sort((a, b) => lead(b) - lead(a)).slice(0, n);
  return autoFill(emptySlots(n), pool, f);
}

/** Whoever has been picked so far, as a team that can kick off. Two is enough. */
export function readyTeam(t: Omit<Team, "players"> & { players: (Player | null)[] }): Team | null {
  const { name, kit, formation } = t;
  const count = t.players.filter(Boolean).length;
  if (count < MIN_TEAM) return null;
  const players = isComplete(t.players) ? t.players : reshuffle(t.players, formation, count);
  return { name, kit, formation, players: players as Player[] };
}

/**
 * Cut a team down to n so both sides field the same number. "best" keeps the
 * top players; "spread" keeps a mix, so a club stays about as strong as it was.
 */
export function trim(t: Team, n: number, how: "best" | "spread"): Team {
  const have = t.players.length;
  if (n >= have) return t;
  const ranked = [...t.players].sort((a, b) => b.ovr - a.ovr);
  const pick = how === "best" ? ranked.slice(0, n) : Array.from({ length: n }, (_, i) => ranked[Math.floor(((i + 0.5) * have) / n)]);
  return { ...t, players: autoFill(emptySlots(n), pick, t.formation) as Player[] };
}

// ---- links ----
const LOGIN = /^(?=.*[a-z\d])[a-z\d-]{1,39}$/i;
const HEX = /^[\da-f]{6}$/i;
export function cleanName(s: string) {
  return s.replace(/[^\p{L}\p{N} .'&-]/gu, "").replace(/\s+/g, " ").trim().slice(0, 22).trim();
}

// Old links may list both accounts. Keep one slot and preserve other players' spelling.
export function teamLogins(logins: string[]): string[] {
  return [...new Set(logins.map((l) => isFounder(l) ? PERSONAL : l))];
}

export function encodeTeam(t: Team): string {
  return new URLSearchParams({
    n: t.name,
    k: [t.kit.a.slice(1), t.kit.b.slice(1), PATTERNS.indexOf(t.kit.pattern)].join("."),
    f: t.formation,
    xi: teamLogins(t.players.map((p) => p.login)).join("."),
  }).toString();
}

export interface TeamLink {
  name: string;
  kit: Kit;
  formation: FormationName;
  logins: string[];
}
/** Only logins travel in a link. Ratings are looked up again, so nobody can hand-edit a 99. */
export function decodeTeam(q: URLSearchParams): TeamLink | null {
  const raw = (q.get("xi") ?? "").split(".");
  const unique = new Set(raw.map((l) => l.toLowerCase()));
  if (raw.length > MAX_TEAM || unique.size !== raw.length || !raw.every((l) => LOGIN.test(l))) return null;
  const logins = teamLogins(raw);
  if (logins.length < MIN_TEAM) return null;
  const f = q.get("f") as FormationName;
  const [a, b, p] = (q.get("k") ?? "").split(".");
  return {
    name: cleanName(q.get("n") ?? "") || "Mystery team",
    kit: {
      a: HEX.test(a ?? "") ? "#" + a : "#ffffff",
      b: HEX.test(b ?? "") ? "#" + b : "#17324d",
      pattern: (PATTERNS[Number(p)] ?? "plain") as Pattern,
    },
    formation: Object.hasOwn(FORMATIONS, f) ? f : "4-3-3",
    logins,
  };
}
