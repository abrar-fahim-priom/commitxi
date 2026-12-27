import type { Card } from "../scoring/types";
import { canonicalLogin, isFounder } from "../identity";
import { inRoster } from "./clubs";
import { autoFill, cleanName, emptySlots, MAX_TEAM, MIN_TEAM, same, teamLogins, type TeamLink } from "./squad";
import { toPlayer, type Kit, type Player, type Team } from "./types";

async function live(login: string): Promise<Player> {
  const res = await fetch("/api/card/" + encodeURIComponent(login) + (isFounder(login) ? "?combined=1" : ""));
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? "Could not scout that profile.");
  // A cached single-account response must never overwrite the combined roster entry.
  if (isFounder(login) && !data.combined) throw new Error("Combined profile unavailable.");
  return toPlayer(data as Card);
}

/** Scout one person. Falls back to the built-in roster if GitHub is unavailable. */
export async function scoutPlayer(input: string): Promise<Player> {
  const login = canonicalLogin(input.trim().replace(/^https?:\/\/(www\.)?github\.com\//i, "").replace(/\/.*$/, ""));
  if (!/^(?=.*[a-z\d])[a-z\d-]{1,39}$/i.test(login)) throw new Error("That is not a GitHub username.");
  try {
    return await live(login);
  } catch (e) {
    const known = inRoster(login);
    if (known) return known;
    throw e;
  }
}

// A new person takes GitHub about four seconds, sometimes ten. Seven at a time
// covers a repo in two rounds and stays well under GitHub's limit on requests at once.
const AT_ONCE = 7;
const GRACE = 1500;

/** Load many people. The roster is used first to save quota. Once `enough` have
 *  arrived, the rest get a moment longer and are then left behind. */
export async function scoutMany(logins: string[], onPlayer?: (p: Player, done: number) => void, enough = Infinity): Promise<Player[]> {
  const out: Player[] = [];
  const queue = [...new Set(logins.map(canonicalLogin))];
  let over = false, full = () => {};
  const timeUp = new Promise<void>((done) => { full = () => setTimeout(done, GRACE); });
  const all = Promise.all(
    Array.from({ length: AT_ONCE }, async () => {
      for (let l = queue.shift(); l && !over; l = queue.shift()) {
        const p = (!isFounder(l) && inRoster(l)) || (await scoutPlayer(l).catch(() => null));
        if (!p || over) continue;
        out.push(p);
        onPlayer?.(p, out.length);
        if (out.length === enough) full();
      }
    }),
  );
  await Promise.race([all, timeUp]);
  over = true;
  return out;
}

export async function callUp(from: string): Promise<string[]> {
  const res = await fetch("/api/callup?from=" + encodeURIComponent(from));
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? "Could not reach GitHub.");
  return teamLogins(data.logins);
}

/** Turn a challenge link into a team. Anyone who cannot be loaded is replaced. */
export async function teamFromLink(l: TeamLink, spare: Player[], onPlayer?: (p: Player) => void): Promise<Team> {
  const logins = teamLogins(l.logins);
  const got = await scoutMany(logins, onPlayer);
  const slots = logins.map((x) => got.find((p) => same(p.login, x)) ?? null);
  return { name: l.name, kit: l.kit, formation: l.formation, players: autoFill(slots, spare, l.formation) as Player[] };
}

const KITS: Kit[] = [
  { a: "#ff7a00", b: "#1c1c3c", pattern: "stripes" }, { a: "#ffffff", b: "#c2185b", pattern: "sash" },
  { a: "#1746a2", b: "#ffffff", pattern: "hoops" }, { a: "#6d1a36", b: "#8fd3ff", pattern: "halves" },
  { a: "#0fa3a3", b: "#ffffff", pattern: "plain" }, { a: "#16181d", b: "#ffe14a", pattern: "sash" },
];
const KNOWN: Record<string, Kit> = {
  "facebook/react": { a: "#5ac8fa", b: "#10203d", pattern: "stripes" }, "rust-lang/rust": { a: "#d7472f", b: "#16181d", pattern: "halves" },
  "python/cpython": { a: "#2f6cab", b: "#ffd43b", pattern: "halves" }, "vercel/next.js": { a: "#16181d", b: "#ffffff", pattern: "sash" },
  "microsoft/vscode": { a: "#1f8ad2", b: "#ffffff", pattern: "plain" }, "torvalds/linux": { a: "#ffd21f", b: "#16181d", pattern: "stripes" },
};
export const repoOf = (s: string) => s.trim().replace(/^https?:\/\/(www\.)?github\.com\//i, "").replace(/(\.git)?\/?$/, "");

/** The people who build a repo, as a team to play against. It may have fewer than eleven. */
export async function teamFromRepo(source: string, onPlayer?: (p: Player, of: number) => void): Promise<Team> {
  const repo = repoOf(source), logins = await callUp(repo);
  const got = await scoutMany(logins, (p) => onPlayer?.(p, logins.length), MAX_TEAM);
  if (got.length < MIN_TEAM) throw new Error(logins.length < MIN_TEAM ? `${repo} has too few contributors for a team.` : `GitHub would not let us scout the people behind ${repo} right now.`);
  const seed = [...repo.toLowerCase()].reduce((t, c) => (t * 31 + c.charCodeAt(0)) >>> 0, 7);
  return {
    name: cleanName(repo.replace(/^@/, "").split("/").pop()!) || "Contributors",
    kit: KNOWN[repo.toLowerCase()] ?? KITS[seed % KITS.length],
    formation: "4-3-3",
    players: autoFill(emptySlots(Math.min(MAX_TEAM, got.length)), got, "4-3-3") as Player[],
  };
}
