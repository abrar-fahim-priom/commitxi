import raw from "@/data/roster.json";
import { CLUB_LOGINS } from "./clubLogins";
import { autoFill, bond, emptySlots, fit, FORMATION_NAMES, links, MAX_TEAM, same, shape, type Role } from "./squad";
import type { FormationName, Kit, Player, Team } from "./types";

export const ROSTER = raw as Player[];
export const inRoster = (login: string) => ROSTER.find((p) => same(p.login, login)) ?? null;

export interface Club extends Team {
  id: string;
  blurb: string;
  /** 0 is a friendly run-out, 1 is as sharp as the AI gets. */
  level: number;
}

const make = (
  id: string,
  name: string,
  blurb: string,
  kit: Kit,
  formation: FormationName,
  level: number,
  pool: Player[],
): Club => ({
  id,
  name,
  blurb,
  kit,
  formation,
  level,
  players: autoFill(emptySlots(MAX_TEAM), pool, formation) as Player[],
});
const from = (ids: readonly string[]) => ids.map(inRoster).filter(Boolean) as Player[];
const weakest = (ids: readonly string[], n: number) => from(ids).sort((a, b) => a.ovr - b.ovr).slice(0, n);

/** The cup, easiest first. */
export const CLUBS: Club[] = [
  make("gradient", "Gradient Descent", "Machine learning. Slow start, then they converge.", { a: "#7a3ff2", b: "#ffffff", pattern: "sash" }, "3-5-2", 0.08, weakest(CLUB_LOGINS.gradient, 12)),
  make("wanderers", "Indent Wanderers", "Python people. Four spaces wide and very hard to break down.", { a: "#2f6cab", b: "#ffd43b", pattern: "halves" }, "4-4-2", 0.25, weakest(CLUB_LOGINS.wanderers, 12)),
  make("leftpad", "Leftpad Athletic", "Small modules everywhere. Take one out and the whole thing falls over.", { a: "#d7263d", b: "#ffffff", pattern: "hoops" }, "4-3-3", 0.42, weakest(CLUB_LOGINS.leftpad, 12)),
  make("kernel", "Kernel Rovers", "Systems programmers. No garbage collection, no mercy.", { a: "#16181d", b: "#f5b301", pattern: "plain" }, "4-3-3", 0.6, from(CLUB_LOGINS.kernel)),
  make("hydration", "Hydration City", "Framework authors. They re-render the midfield on every touch.", { a: "#5ac8fa", b: "#0b2545", pattern: "stripes" }, "4-2-3-1", 0.8, from(CLUB_LOGINS.hydration)),
  make("main", "Hall of Main", "The highest-rated eleven in the game. Protected branch.", { a: "#ffffff", b: "#d4a017", pattern: "stripes" }, "4-3-3", 1, ROSTER.slice(0, 40)),
];
export const clubById = (id: string | null) => CLUBS.find((c) => c.id === id) ?? null;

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

/** A random opponent for a quick match. */
export function randomClub(rng: Rng = Math.random): Club {
  const f = FORMATION_NAMES[Math.floor(rng() * FORMATION_NAMES.length)];
  let players = emptySlots(MAX_TEAM);
  for (let i = 0; i < MAX_TEAM; i++) {
    players = players.map((p, j) => (j === i ? draftOptions(players, f, i, rng)[0] : p));
  }
  const names = ["Merge Conflict", "Detached HEAD", "Stale Branch", "Works On My Machine", "Friday Deploy", "Lorem Ipswich", "Null Pointers", "Yak Shavers"];
  const kits: Kit[] = [
    { a: "#ff7a00", b: "#1c1c3c", pattern: "stripes" },
    { a: "#ffffff", b: "#c2185b", pattern: "sash" },
    { a: "#1746a2", b: "#ffffff", pattern: "hoops" },
    { a: "#6d1a36", b: "#8fd3ff", pattern: "halves" },
  ];
  return {
    id: "random",
    name: names[Math.floor(rng() * names.length)],
    kit: kits[Math.floor(rng() * kits.length)],
    formation: f,
    level: 0.4,
    blurb: "Developers who met this morning.",
    players: players as Player[],
  };
}
