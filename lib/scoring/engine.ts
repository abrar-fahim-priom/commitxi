import { countryForLogin } from "../geo";
import { topLanguageLogo } from "../github/languages";
import {
  deriveMetrics,
  deriveSkillMoves,
  deriveStyle,
  deriveWeakFoot,
  deriveWorkRate,
} from "./attributes";
import { FINISH_LABELS, STATS } from "./constants";
import { derivePlaystyles } from "./playstyles";
import type {
  Archetype,
  Card,
  Family,
  Finish,
  Position,
  Signals,
  Stats,
  StatKey,
} from "./types";

// Every signal is placed on a log curve against a reference only a handful of
// accounts on GitHub reach. The references were calibrated on ~95 well-known
// developers: softer ones pinned nearly all of them to 99, which made ratings
// (and so squads) meaningless.
function scale(n: number, reference: number) {
  return Math.min(1, Math.log1p(Math.max(0, n)) / Math.log1p(reference));
}
const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));
const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;

// Where an established developer typically lands on each curve. Shape is judged
// against this, not against zero, so "good at reviews" means better than peers.
const TYPICAL: Stats = { pac: 0.7, sho: 0.68, pas: 0.62, dri: 0.62, def: 0.55, phy: 0.83 };
const SPREAD: Stats = { pac: 0.2, sho: 0.2, pas: 0.2, dri: 0.15, def: 0.22, phy: 0.14 };

// What each position asks for, applied to a developer's shape.
const ROLES: Record<Position, Partial<Stats>> = {
  ST: { sho: 1, pac: 0.35 },
  RW: { pac: 1, dri: 0.45 },
  CAM: { dri: 1, sho: 0.45 },
  CM: { pas: 1, dri: 0.4 },
  CDM: { phy: 1, def: 0.4 },
  LB: { def: 0.75, pac: 0.6 },
  CB: { def: 1, phy: 0.45 },
  GK: { def: 1, pac: -0.7, sho: -0.2 }, // reviews everything, ships little: a gatekeeper
};
const FAMILY: Record<Position, Family> = {
  ST: "Forward",
  RW: "Forward",
  CAM: "Playmaker",
  CM: "Playmaker",
  CDM: "Anchor",
  LB: "Anchor",
  CB: "Anchor",
  GK: "Anchor",
};

export function scoreActivity(s: Signals) {
  const f: Stats = {
    pac: 0.5 * Math.min(1, s.active_days_recent / 330) + 0.5 * scale(s.recent_contributions, 9000),
    sho: 0.8 * scale(s.total_stars_owned, 250000) + 0.2 * scale(s.followers, 120000),
    pas: 0.75 * scale(s.prs_to_others, 2200) + 0.25 * scale(s.followers, 60000),
    dri: 0.65 * Math.min(1, s.languages / 20) ** 0.6 + 0.35 * scale(s.public_repos, 400),
    def: scale(1.5 * s.reviews + s.issues_closed, 3500),
    phy: 0.75 * scale(s.total_contributions_lifetime, 90000) + 0.25 * Math.min(1, s.active_years / 16),
  };
  // Three routes to the top, so stars are never the only one.
  const strength = {
    Builder: 0.5 * f.pac + 0.4 * f.phy + 0.1 * f.dri,
    Creator: 0.75 * f.sho + 0.15 * f.dri + 0.1 * f.phy,
    Collaborator: 0.4 * f.pas + 0.45 * f.def + 0.15 * f.pac,
  };
  const ranked = (Object.keys(strength) as (keyof typeof strength)[]).sort(
    (a, b) => strength[b] - strength[a],
  );
  const path = ranked[0];
  const level = 0.8 * strength[ranked[0]] + 0.2 * strength[ranked[1]];
  const rate = (x: number) => Math.round(48 + 50 * x ** 1.35);
  const overall = rate(level);
  const paths = {
    Builder: rate(strength.Builder),
    Creator: rate(strength.Creator),
    Collaborator: rate(strength.Collaborator),
  };

  const rel = STATS.map((k) => (f[k] - TYPICAL[k]) / SPREAD[k]);
  const m = mean(rel);
  const sd = Math.max(0.45, Math.sqrt(mean(rel.map((v) => (v - m) ** 2))));
  const shape = {} as Stats;
  const stats = {} as Stats;
  STATS.forEach((k, i) => {
    shape[k] = (rel[i] - m) / sd;
    stats[k] = clamp(Math.round(overall - 3 + 8 * shape[k] + 14 * (f[k] - level)), 20, 99);
  });

  const form = s.recent_spike
    ? "Breakout"
    : s.active_days_recent >= 150
      ? "Consistent"
      : s.active_days_recent
        ? "Active"
        : "Off season";
  return { stats, shape, path, overall, form, paths };
}

function positionFromShape(shape: Stats): { position: Position; family: Family } {
  const fit = (p: Position) => {
    const w = Object.entries(ROLES[p]) as [StatKey, number][];
    return w.reduce((t, [k, v]) => t + shape[k] * v, 0) / Math.hypot(...w.map(([, v]) => v));
  };
  const position = (Object.keys(ROLES) as Position[]).sort((a, b) => fit(b) - fit(a))[0];
  return { position, family: FAMILY[position] };
}

function archetypeFromShape(st: Stats, finish: Finish): Archetype {
  if (finish === "icon")
    return {
      name: "Galáctico",
      blurb: "hall-of-fame maintainer — high and balanced, earned over years",
    };
  const top = [...STATS].sort((a, b) => st[b] - st[a]);
  const peak = st[top[0]];
  const top2 = top.slice(0, 2);
  const has = (a: StatKey, b: StatKey) => top2.includes(a) && top2.includes(b);
  if (top[0] === "sho" && st.def < peak - 18 && st.pas < peak - 12)
    return {
      name: "Poacher",
      blurb: "one viral repo, clinical — a pure star-magnet finisher",
    };
  if (top[0] === "pas" && top2.includes("def"))
    return {
      name: "Regista",
      blurb:
        "deep playmaker — coordinates from the back with cross-repo PRs and reviews",
    };
  if (top[0] === "def" && top2.includes("pas"))
    return {
      name: "Libero",
      blurb:
        "ball-playing sweeper — a reviewer who also builds, keeping the codebase clean",
    };
  if (top[0] === "dri")
    return {
      name: "Fantasista",
      blurb: "the magician — a polyglot working across many stacks",
    };
  if (has("phy", "sho"))
    return {
      name: "Target Man",
      blurb: "a prolific shipper whose output lands",
    };
  if (has("phy", "pac") || has("pac", "dri"))
    return {
      name: "Mezzala",
      blurb: "the engine — a relentless box-to-box daily-driver",
    };
  if (top[0] === "def")
    return {
      name: "Libero",
      blurb:
        "ball-playing sweeper — a reviewer who also builds, keeping the codebase clean",
    };
  if (top[0] === "sho")
    return {
      name: "Poacher",
      blurb: "one viral repo, clinical — a pure star-magnet finisher",
    };
  return {
    name: "Mezzala",
    blurb: "the engine — a relentless box-to-box daily-driver",
  };
}

export function buildCard(s: Signals): Card {
  const { stats, shape, overall, path, paths, form } = scoreActivity(s);
  const { position, family } = positionFromShape(shape);
  const finish: Finish =
    overall >= 90
      ? "icon"
      : overall >= 85
        ? "toty"
        : s.recent_spike && overall >= 65
          ? "totw"
          : overall >= 75
            ? "gold"
            : overall >= 65
              ? "silver"
              : "bronze";
  const archetype = archetypeFromShape(stats, finish);
  const skill = deriveSkillMoves(s);
  const weak = deriveWeakFoot(stats);
  const work = deriveWorkRate(stats);
  const style = deriveStyle(s);
  // Headline language's own catalog logo (null when it has none) — never a
  // different language's icon, so the logo always matches `topLanguage`.
  const languageLogo = topLanguageLogo(s.rankedLanguages ?? []);
  return {
    githubId: s.githubId,
    calendar: s.calendar,
    activity: {days:s.active_days_recent, years:s.active_years, repos:s.public_repos, recent:s.recent_contributions},
    rankedLanguages: s.rankedLanguages?.slice(0, 8),
    login: s.login,
    name: s.name,
    avatarUrl: s.avatarUrl,
    country: countryForLogin(s.login, s.location) ?? "",
    club: finish === "icon" ? "legends" : "neutral",
    stats,
    position,
    family,
    baseOVR: overall,
    rating: { path, paths, form },
    overall,
    finish,
    finishLabel: FINISH_LABELS[finish],
    archetype: archetype.name,
    archetypeBlurb: archetype.blurb,
    topLanguage: s.topLanguage ?? null,
    languageLogo,
    ...(s.years ? { years: s.years } : null),
    legacy: { L: scale(s.active_years, 10) },
    report: {
      skillMoves: skill.value,
      weakFoot: weak.value,
      workRate: { attack: work.attack, defense: work.defense },
      style: style.value,
      reasons: {
        skillMoves: skill.reason,
        weakFoot: weak.reason,
        workRate: work.reason,
        style: style.reason,
      },
      playstyles: derivePlaystyles(s),
      metrics: deriveMetrics(s),
    },
  };
}
