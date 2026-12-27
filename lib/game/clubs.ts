import raw from "@/data/roster.json";
import { CLUB_LOGINS } from "./clubLogins";
import { autoFill, bond, emptySlots, fit, FORMATION_NAMES, links, MAX_TEAM, same, shape, type Role } from "./squad";
import type { FormationName, Kit, Player, Team } from "./types";

export const ROSTER = raw as Player[];
export const inRoster = (login: string) => ROSTER.find((p) => same(p.login, login)) ?? null;

/** A group of well-known developers you can play against, named for what they do. */
export interface Club extends Team {
  id: string;
  /** 0 is a friendly run-out, 1 is as sharp as the AI gets. */
  level: number;
}

const make = (id: string, name: string, kit: Kit, formation: FormationName, level: number, pool: Player[]): Club => ({
  id,
  name,
  kit,
  formation,
  level,
  players: autoFill(emptySlots(MAX_TEAM), pool, formation) as Player[],
});
const from = (ids: readonly string[]) => ids.map(inRoster).filter(Boolean) as Player[];
const weakest = (ids: readonly string[], n: number) => from(ids).sort((a, b) => a.ovr - b.ovr).slice(0, n);

/** Easiest first. */
export const CLUBS: Club[] = [
  make("ai", "AI XI", { a: "#7a3ff2", b: "#ffffff", pattern: "sash" }, "3-5-2", 0.2, weakest(CLUB_LOGINS.gradient, 12)),
  make("python", "Python XI", { a: "#2f6cab", b: "#ffd43b", pattern: "halves" }, "4-4-2", 0.3, weakest(CLUB_LOGINS.wanderers, 12)),
  make("javascript", "JavaScript XI", { a: "#f7df1e", b: "#16181d", pattern: "hoops" }, "4-3-3", 0.42, weakest(CLUB_LOGINS.leftpad, 12)),
  make("systems", "Systems XI", { a: "#d7472f", b: "#16181d", pattern: "plain" }, "4-3-3", 0.6, from(CLUB_LOGINS.kernel)),
  make("frameworks", "Frameworks XI", { a: "#5ac8fa", b: "#0b2545", pattern: "stripes" }, "4-2-3-1", 0.75, from(CLUB_LOGINS.hydration)),
  make("allstars", "All-star XI", { a: "#ffffff", b: "#d4a017", pattern: "stripes" }, "4-3-3", 0.9, ROSTER.slice(0, 40)),
];
export const clubById = (id: string | null) => CLUBS.find((c) => c.id === id) ?? null;
export const anyClub = (rng: () => number = Math.random) => CLUBS[Math.floor(rng() * CLUBS.length)];

type Rng = () => number;
/**
 * Three candidates for a draft pick. Ordinary players come up far more often
 * than stars, and one option usually suits a neighbour already in the team.
 */
export function draftOptions(
  players: (Player | null)[],
  f: FormationName,
  index: number,
  rng: Rng = Math.random,
): Player[] {
  const role: Role = shape(players.length, f)[index].role;
  const free = ROSTER.filter((p) => !players.some((q) => q && same(q.login, p.login)));
  let pool = free.filter((p) => fit(p.pos, role) >= 0.93);
  if (pool.length < 6) pool = free.filter((p) => fit(p.pos, role) >= 0.84);
  const mates = links(f, players.length)
    .filter((l) => l.includes(index))
    .map(([a, b]) => players[a === index ? b : a]);
  const weight = (p: Player) =>
    Math.exp(-Math.max(0, p.ovr - 74) / 9) *
    (mates.some((m) => bond(m, p).points === 2) ? 2.6 : 1);
  const out: Player[] = [];
  while (out.length < 3 && pool.length) {
    let r = rng() * pool.reduce((t, p) => t + weight(p), 0);
    const pick = pool.find((p) => (r -= weight(p)) <= 0) ?? pool[pool.length - 1];
    out.push(pick);
    pool = pool.filter((p) => p !== pick);
  }
  return out;
}

/** Eleven players for somebody who has not picked a team yet. */
export function loanTeam(rng: Rng = Math.random): Team {
  const formation = FORMATION_NAMES[Math.floor(rng() * FORMATION_NAMES.length)];
  let players = emptySlots(MAX_TEAM);
  for (let i = 0; i < MAX_TEAM; i++) {
    const pick = draftOptions(players, formation, i, rng)[0];
    players = players.map((p, j) => (j === i ? pick : p));
  }
  return { name: "Loan XI", kit: { a: "#e4342b", b: "#ffffff", pattern: "sash" }, formation, players: players as Player[] };
}
