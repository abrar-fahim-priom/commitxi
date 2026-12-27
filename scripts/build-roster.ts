// Rebuilds data/roster.json from the public card API of a running deployment:
//   npx tsx scripts/build-roster.ts https://commitxi.vercel.app
// or from a folder of saved <login>.json responses, which costs no GitHub quota.
// A full online run is ~95 uncached scouts, so expect it to use a good part of
// one token's hourly limit.
// Cards scored by an older formula are re-scored here from the raw counts they
// carry, so the roster always matches the current engine.
import { readFileSync, writeFileSync } from "node:fs";
import { isFounder } from "../lib/identity";
import { buildCard } from "../lib/scoring/engine";
import { toPlayer, type Player } from "../lib/game/types";
import { CLUB_LOGINS } from "../lib/game/clubLogins";
import type { Card, Signals, YearBreakdown } from "../lib/scoring/types";

const source = process.argv[2] ?? "https://commitxi.vercel.app";
const OUT = "data/roster.json";
const yearTotal = (y: YearBreakdown) => y.commits + y.prs + y.reviews + y.issues + y.restricted;

function rescore(c: Card): Player {
  const metric = (label: string) => c.report.metrics.find((m) => m.label === label)?.value ?? 0;
  const style = (name: string, fallback: number) => {
    const m = c.report.playstyles.find((p) => p.name === name)?.reason.match(/^([\d.,]+)([km]?)/i);
    if (!m) return fallback;
    return Number(m[1].replace(/,/g, "")) * ({ k: 1e3, m: 1e6 }[m[2].toLowerCase()] ?? 1);
  };
  const years = c.years ?? [];
  const thisYear = years.length ? yearTotal(years[years.length - 1]) : 0;
  const signals: Signals = {
    login: c.login,
    name: c.name,
    avatarUrl: c.avatarUrl,
    location: null,
    followers: metric("Followers"),
    account_age_years: style("Veteran", years.length),
    public_repos: style("Prolific", metric("Repositories") || 20),
    total_stars_owned: metric("Stars earned"),
    max_repo_stars: metric("Top repo reach"),
    languages: metric("Languages"),
    recent_contributions: Math.max(style("Rapid Fire", 0), thisYear),
    active_days_recent: style("Workhorse", metric("Active days") || Math.min(110, thisYear / 4)),
    active_years: years.filter((y) => yearTotal(y) > 20).length,
    total_contributions_lifetime: metric("Contributions"),
    prs_to_others: metric("Pull requests"),
    reviews: metric("Code reviews"),
    issues_closed: metric("Issues"),
    recent_commits: metric("Commits"),
    recent_spike: false,
  };
  const fresh = buildCard(signals);
  return {
    ...toPlayer(c),
    pos: fresh.position,
    ovr: fresh.overall,
    finish: fresh.finish,
    stats: fresh.stats,
  };
}

async function load(login: string): Promise<Card> {
  if (!source.startsWith("http")) return JSON.parse(readFileSync(`${source}/${login}.json`, "utf8"));
  const res = await fetch(`${source}/api/card/${login}`, { signal: AbortSignal.timeout(20_000) });
  if (!res.ok) throw new Error(String(res.status));
  return res.json();
}

async function main() {
  const logins = [...new Set(Object.values(CLUB_LOGINS).flat())];
  const old: Player[] = JSON.parse(readFileSync(OUT, "utf8").toString() || "[]");
  const out: Player[] = [];
  const queue = [...logins];
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      for (let login = queue.shift(); login; login = queue.shift()) {
        try {
          const card = await load(login);
          // Never overwrite the combined fallback with an old single-account export.
          if (isFounder(login) && !card.combined) throw new Error("Expected combined card");
          out.push(card.combined ? toPlayer(card) : rescore(card));
        } catch (e) {
          const kept = old.find((p) => p.login.toLowerCase() === login!.toLowerCase());
          console.warn(login, String(e), kept ? "(kept old entry)" : "(skipped)");
          if (kept) out.push(kept);
        }
      }
    }),
  );
  out.sort((a, b) => b.ovr - a.ovr || a.login.localeCompare(b.login));
  writeFileSync(OUT, "[\n" + out.map((p) => JSON.stringify(p)).join(",\n") + "\n]\n");
  console.log(out.length, "players");
}
main();
