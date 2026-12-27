import type { Card, Finish, Position, Stats } from "../scoring/types";

/** The slice of a Card the game needs. Small enough to bake, store and pass around. */
export interface Player {
  login: string;
  combined?: true;
  name: string;
  avatar: string;
  country: string;
  lang: string | null;
  logo: string | null;
  pos: Position;
  ovr: number;
  finish: Finish;
  stats: Stats;
}

export const toPlayer = (c: Card): Player => ({
  login: c.login,
  ...(c.combined ? { combined: true } : {}),
  name: c.name,
  avatar: c.avatarUrl,
  country: c.country,
  lang: c.topLanguage ?? null,
  logo: c.languageLogo?.slug ?? null,
  pos: c.position,
  ovr: c.overall,
  finish: c.finish,
  stats: c.stats,
});

export type Pattern = "plain" | "stripes" | "hoops" | "halves" | "sash";
export const PATTERNS: Pattern[] = ["plain", "stripes", "hoops", "halves", "sash"];
export interface Kit {
  a: string;
  b: string;
  pattern: Pattern;
}

export type FormationName = "4-3-3" | "4-4-2" | "3-5-2" | "4-2-3-1";

export interface Team {
  name: string;
  kit: Kit;
  formation: FormationName;
  players: Player[]; // two to eleven, in slot order, keeper first
}
