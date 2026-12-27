import type { Card } from "../scoring/types";
import { inRoster } from "./clubs";
import { autoFill } from "./squad";
import type { TeamLink } from "./squad";
import { toPlayer, type Player, type Team } from "./types";

async function live(login: string): Promise<Player> {
  const res = await fetch("/api/card/" + encodeURIComponent(login));
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? "Could not scout that profile.");
  return toPlayer(data as Card);
}

/** Scout one person. Falls back to the built-in roster if GitHub is unavailable. */
export async function scoutPlayer(input: string): Promise<Player> {
  const login = input.trim().replace(/^@/, "").replace(/^https?:\/\/(www\.)?github\.com\//i, "").replace(/\/.*$/, "");
  if (!/^(?=.*[a-z\d])[a-z\d-]{1,39}$/i.test(login)) throw new Error("That is not a GitHub username.");
  try {
    return await live(login);
  } catch (e) {
    const known = inRoster(login);
    if (known) return known;
    throw e;
  }
}

/** Load many at once, three at a time. The roster is used first to save quota. */
export async function scoutMany(logins: string[], onPlayer?: (p: Player, done: number) => void): Promise<Player[]> {
  const out: Player[] = [];
  const queue = [...logins];
  await Promise.all(
    Array.from({ length: 3 }, async () => {
      for (let l = queue.shift(); l; l = queue.shift()) {
        const p = inRoster(l) ?? (await live(l).catch(() => null));
        if (p) {
          out.push(p);
          onPlayer?.(p, out.length);
        }
      }
    }),
  );
  return out;
}

export async function callUp(from: string): Promise<string[]> {
  const res = await fetch("/api/callup?from=" + encodeURIComponent(from));
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? "Could not reach GitHub.");
  return data.logins;
}

/** Turn a challenge link into a team. Anyone who cannot be loaded is replaced. */
export async function teamFromLink(l: TeamLink, spare: Player[]): Promise<Team> {
  const got = await scoutMany(l.logins);
  const slots = l.logins.map((x) => got.find((p) => p.login.toLowerCase() === x.toLowerCase()) ?? null);
  return { name: l.name, kit: l.kit, formation: l.formation, players: autoFill(slots, spare, l.formation) as Player[] };
}
