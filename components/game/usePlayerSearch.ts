"use client";

import { useEffect, useMemo, useState } from "react";
import { ROSTER } from "@/lib/game/clubs";
import { canonicalLogin, PERSONAL, WORK } from "@/lib/identity";

export type PlayerSuggestion = {
  login: string;
  name: string | null;
  avatar: string;
};

const local = new Map(
  ROSTER.map(({ login, name, avatar }) => [
    login.toLowerCase(),
    { login, name, avatar },
  ]),
);
const featured = [PERSONAL, "torvalds", "sdras", "theprimeagen"];
const valid = (q: string) =>
  /^[a-z0-9](?:[a-z0-9-]{0,37}[a-z0-9])?$/.test(q) && !q.includes("--");

function searchTerm(query: string) {
  return query
    .trim()
    .replace(/^(?:https?:\/\/)?(?:www\.)?github\.com\/([^/?#]+).*$/i, "$1")
    .replace(/^@/, "")
    .toLowerCase();
}

export function playerSuggestions(
  query: string,
  results: PlayerSuggestion[] = [],
) {
  const q = searchTerm(query);
  if (!q) return featured.flatMap((login) => local.get(login) ?? []);

  const exact = canonicalLogin(q);
  const matches = new Map<string, PlayerSuggestion>();
  // Keep a direct lookup as a fallback when GitHub search is unavailable.
  if (valid(q)) matches.set(exact, { login: exact, name: null, avatar: "" });
  for (const [login, player] of local) {
    if (
      login.includes(q) ||
      player.name.toLowerCase().includes(q) ||
      (login === PERSONAL && WORK.includes(q))
    ) {
      const key = canonicalLogin(login);
      matches.set(key, local.get(key) ?? player);
    }
  }
  for (const player of results) {
    const key = canonicalLogin(player.login);
    if (!matches.get(key)?.avatar) matches.set(key, local.get(key) ?? player);
  }
  const rank = (key: string) =>
    !matches.get(key)?.avatar
      ? 3
      : key === exact
        ? 0
        : key.startsWith(q) || (key === PERSONAL && WORK.startsWith(q))
          ? 1
          : 2;
  return [...matches]
    .sort(([a], [b]) => rank(a) - rank(b))
    .slice(0, 6)
    .map(([, player]) => player);
}

type Result = {
  term: string;
  players: PlayerSuggestion[];
  unavailable: boolean;
};

export function usePlayerSearch(query: string) {
  const q = searchTerm(query);
  const term = q.length >= 2 && valid(q) ? q : "";
  const [result, setResult] = useState<Result | null>(null);
  useEffect(() => {
    if (!term) return;
    const controller = new AbortController();
    const { signal } = controller;
    const timer = setTimeout(async () => {
      try {
        const res = await fetch("/api/players?q=" + encodeURIComponent(term), {
          signal,
        });
        if (!res.ok) throw new Error("Search unavailable");
        const { players } = await res.json();
        if (!signal.aborted) setResult({ term, players, unavailable: false });
      } catch {
        if (!signal.aborted)
          setResult({ term, players: [], unavailable: true });
      }
    }, 300);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [term]);

  const current = result?.term === term ? result : null;
  const players = useMemo(
    () => playerSuggestions(query, current?.players),
    [query, current],
  );
  return {
    players,
    searching: !!term && !current,
    unavailable: current?.unavailable ?? false,
  };
}
