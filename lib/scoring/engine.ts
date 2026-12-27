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

// Logarithmic curves reward early progress and limit the effect of volume.
function scale(n: number, reference: number) {
  return Math.min(1, Math.log1p(Math.max(0, n)) / Math.log1p(reference));
}
const points = (fraction: number) =>
  Math.round(30 + 69 * Math.min(1, fraction));

export function scoreActivity(s: Signals) {
  const stats: Stats = {
    pac: points(
      0.55 * scale(s.active_days_recent, 300) +
        0.45 * scale(s.recent_contributions, 2600),
    ),
    sho: points(
      0.8 * scale(s.total_stars_owned, 5000) + 0.2 * scale(s.followers, 2000),
    ),
    pas: points(scale(s.prs_to_others, 300)),
    dri: points(0.7 * scale(s.languages, 15) + 0.3 * scale(s.public_repos, 65)),
    def: points(scale(2 * s.reviews + s.issues_closed, 450)),
    phy: points(
      0.75 * scale(s.total_contributions_lifetime, 18000) +
        0.25 * scale(s.active_years, 10),
    ),
  };
  const { pac, sho, pas, dri, def, phy } = stats;
  const paths = {
    Builder: 0.55 * pac + 0.4 * phy + 0.05 * dri,
    Creator: 0.7 * sho + 0.2 * dri + 0.1 * phy,
    Collaborator: 0.45 * pas + 0.45 * def + 0.1 * pac,
  };
  const path = (Object.keys(paths) as (keyof typeof paths)[]).sort(
    (a, b) => paths[b] - paths[a],
  )[0];
  const overall = Math.round(paths[path]);
  const form = s.recent_spike
    ? "Breakout"
    : s.active_days_recent >= 150
      ? "Consistent"
      : s.active_days_recent
        ? "Active"
        : "Off season";
  return { stats, path, overall, form, paths };
}

function positionFromShape(st: Stats): { position: Position; family: Family } {
  const fam: Record<Family, number> = {
    Forward: st.sho + st.pac,
    Playmaker: st.pas + st.dri,
    Anchor: st.def + st.phy,
  };
  const family = (Object.keys(fam) as Family[]).sort(
    (a, b) => fam[b] - fam[a],
  )[0];
  const position: Position =
    family === "Forward"
      ? st.pac > st.sho
        ? "RW"
        : "ST"
      : family === "Playmaker"
        ? st.pas > st.dri
          ? "CM"
          : "CAM"
        : st.def > st.phy
          ? "CB"
          : "CDM";
  return { position, family };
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
  const { stats, overall, path, paths, form } = scoreActivity(s);
  const { position, family } = positionFromShape(stats);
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
