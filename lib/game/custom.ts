import { canonicalLogin } from "../identity";
import { autoFill, emptySlots, MAX_TEAM, MIN_TEAM, trim } from "./squad";
import type { Kit, Player, Team } from "./types";

export const homeKit: Kit = { a: "#ffffff", b: "#d7ab52", pattern: "plain" };
export const awayKit: Kit = { a: "#283a9d", b: "#eb5368", pattern: "stripes" };

export function parseLineup(raw: string, side: string) {
  const names = raw
    .trim()
    .split(/[\s,;]+/)
    .filter(Boolean)
    .map(canonicalLogin);
  if (names.length < MIN_TEAM || names.length > MAX_TEAM)
    throw new Error(`Enter 2–11 GitHub usernames for ${side}.`);
  const seen = new Set<string>();
  for (const name of names) {
    if (
      !/^[a-z0-9](?:[a-z0-9-]{0,37}[a-z0-9])?$/.test(name) ||
      name.includes("--")
    )
      throw new Error(`Check the GitHub username “${name}”.`);
    if (seen.has(name)) throw new Error(`@${name} appears twice in ${side}.`);
    seen.add(name);
  }
  return names;
}

// Check the actual starting lineup, including when the visitor switches clubs
// after reviewing a custom match. A smaller opponent must not bench a pick.
export function opponentConflict(
  logins: string[],
  team: Team,
  selection: "best" | "spread",
) {
  if (logins.length > team.players.length) {
    return `${team.name} can field only ${team.players.length} players. Edit your lineup or choose another opponent.`;
  }
  const mine = new Set(logins.map(canonicalLogin));
  const shared = trim(team, logins.length, selection).players.find((player) =>
    mine.has(canonicalLogin(player.login)),
  );
  return shared
    ? `@${shared.login} is also playing for ${team.name}. Pick a different player or opponent.`
    : "";
}

export async function customFixture(
  home: string,
  away: string,
  opponent: Team | null,
  scout: (users: string[]) => Promise<Player[]>,
  name: string,
  selection: "best" | "spread" = "spread",
) {
  const a = parseLineup(home, "your team");
  const b = opponent ? [] : parseLineup(away, "the opposition");
  if (!opponent && a.length !== b.length)
    throw new Error("Both teams need the same number of players.");
  if (opponent) {
    const conflict = opponentConflict(a, opponent, selection);
    if (conflict) throw new Error(conflict);
  }
  const users = [...a, ...b];
  if (new Set(users).size !== users.length)
    throw new Error("A player can only be on one side.");
  const found = await scout(users);
  const players = new Map(found.map((p) => [canonicalLogin(p.login), p]));
  const missing = users.filter((u) => !players.has(u));
  if (missing.length)
    throw new Error(
      "Couldn’t load " +
        missing.map((u) => "@" + u).join(", ") +
        ". Check the usernames or try again.",
    );
  const build = (list: string[], title: string, kit: Team["kit"]): Team => ({
    name: title,
    kit,
    formation: "4-3-3",
    players: autoFill(
      emptySlots(list.length),
      list.map((n) => players.get(n)!),
      "4-3-3",
    ) as Player[],
  });
  return {
    home: build(a, name || "My XI", homeKit),
    away: opponent ?? build(b, "Away XI", awayKit),
  };
}
