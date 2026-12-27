"use client";
import { useSyncExternalStore } from "react";
import { canonicalLogin, isFounder, PERSONAL } from "../identity";
import { inRoster } from "./clubs";
import { emptySlots, FORMATIONS, MAX_TEAM, MIN_TEAM, reshuffle, same, shape } from "./squad";
import type { FormationName, Kit, Player } from "./types";

export type CardStyle = "efootball" | "fifa";
export interface Save {
  v: 1;
  captain: string | null;
  name: string;
  kit: Kit;
  formation: FormationName;
  players: (Player | null)[];
  bench: Player[];
  record: { won: number; drawn: number; lost: number };
  muted: boolean;
  cards: CardStyle;
}
const KEY = "commit-xi:save";
export const BENCH_MAX = 20;
export const EMPTY: Save = {
  v: 1,
  captain: null,
  name: "My team",
  kit: { a: "#e4342b", b: "#ffffff", pattern: "sash" },
  formation: "4-3-3",
  players: emptySlots(MAX_TEAM),
  bench: [],
  record: { won: 0, drawn: 0, lost: 0 },
  muted: false,
  cards: "fifa",
};

let state: Save | null = null;
const listeners = new Set<() => void>();

// Replace the old individual cards on load. Starters take precedence over the bench,
// and merging two accounts leaves an open slot rather than moving teammates.
function normalizeSquad(s: Save): Save {
  const seen = new Set<string>();
  const take = (p: Player | null): Player | null => {
    if (!p) return null;
    const key = canonicalLogin(p.login);
    if (seen.has(key)) return null;
    seen.add(key);
    if (key === PERSONAL && (!p.combined || p.login !== PERSONAL)) return inRoster(PERSONAL);
    return p;
  };
  return {
    ...s,
    captain: s.captain && isFounder(s.captain) ? PERSONAL : s.captain,
    players: s.players.map(take),
    bench: s.bench.map(take).filter((p) => p !== null),
  };
}

function read(): Save {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (s?.v === 1 && Array.isArray(s.players) && s.players.length >= MIN_TEAM && s.players.length <= MAX_TEAM && Object.hasOwn(FORMATIONS, s.formation))
      // Only the fields in use: older saves also carry a cup run.
      return normalizeSquad({ ...(Object.fromEntries(Object.entries(EMPTY).map(([k, v]) => [k, s[k] ?? v])) as unknown as Save), cards: s.cards === "efootball" ? "efootball" : "fifa" });
  } catch {
    /* unreadable or blocked storage: start fresh */
  }
  return EMPTY;
}
const get = () => (state ??= read());
export function save(patch: Partial<Save> | ((s: Save) => Partial<Save>)) {
  const s = get();
  const changes = typeof patch === "function" ? patch(s) : patch;
  const next = { ...s, ...changes };
  state = changes.players || changes.bench || changes.captain ? normalizeSquad(next) : next;
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* private mode: the squad lasts until the tab closes */
  }
  listeners.forEach((l) => l());
}
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};
/** null on the server and during hydration, then the stored save. */
export const useSave = () => useSyncExternalStore<Save | null>(subscribe, get, () => null);
/** The chosen card style. The server cannot know it, so it assumes the default. */
export const useCardStyle = () => useSyncExternalStore<CardStyle>(subscribe, () => get().cards, () => EMPTY.cards);
export const currentSave = get;

export const owns = (s: Save, login: string) =>
  s.players.some((p) => p && same(p.login, login)) || s.bench.some((p) => same(p.login, login));

/** Put a player in a slot. Whoever was there goes to the bench. */
export function place(player: Player, index: number) {
  save((s) => {
    const players = s.players.map((p) => (p && same(p.login, player.login) ? null : p));
    const out = players[index];
    players[index] = player;
    const bench = s.bench.filter((p) => !same(p.login, player.login));
    return { players, bench: out ? [out, ...bench].slice(0, BENCH_MAX) : bench };
  });
}
export function swap(i: number, j: number) {
  save((s) => {
    const players = [...s.players];
    [players[i], players[j]] = [players[j], players[i]];
    return { players };
  });
}
export function drop(index: number) {
  save((s) => {
    const out = s.players[index];
    return {
      players: s.players.map((p, i) => (i === index ? null : p)),
      bench: out ? [out, ...s.bench].slice(0, BENCH_MAX) : s.bench,
    };
  });
}
/** Sign someone: straight into an empty slot that suits them, otherwise the bench. */
export function sign(player: Player): "team" | "bench" | "already" {
  const s = get();
  if (owns(s, player.login)) return "already";
  if (s.players.some((p) => !p)) {
    const open = s.players.map((p, i) => (p ? -1 : i)).filter((i) => i >= 0);
    const role = (i: number) => shape(s.players.length, s.formation)[i].role;
    const i = open.find((k) => role(k) === player.pos) ?? open[open.length - 1];
    place(player, i);
    return "team";
  }
  save({ bench: [player, ...s.bench].slice(0, BENCH_MAX) });
  return "bench";
}
export const setFormation = (formation: FormationName) =>
  save((s) => ({ formation, players: reshuffle(s.players, formation) }));
/** Change how many play. Anyone who no longer fits goes to the bench. */
export const setSize = (n: number) =>
  save((s) => {
    const players = reshuffle(s.players, s.formation, n, s.captain);
    const out = s.players.filter((p) => p !== null).filter((p) => !players.includes(p));
    return { players, bench: [...out, ...s.bench].slice(0, BENCH_MAX) };
  });
