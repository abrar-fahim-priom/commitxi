import type { RawPayload } from "./client";
import type { YearBreakdown } from "../scoring/types";

export const PERSONAL = "abrar-fahim-priom";
export const WORK = "abrarfahim-hubxpert";
// Only public profile pages and their images default to the combined edition.
// Matches and squad lookups still use the individual GitHub accounts.
export function publicEdition(login: string, value?: unknown) {
  if (login.trim().toLowerCase().replace(/^@/, "") !== PERSONAL) return undefined;
  return value === "0" ? "0" : "1";
}

export function wantsCombined(login: string, value: unknown) {
  return login.toLowerCase().replace(/^@/, "") === PERSONAL && value === "1";
}

// Combine GitHub counts before scoring. Accounts may be active on the same
// date and work on the same repositories. A follower is a follow per account.
export function combineProfiles(
  personal: RawPayload,
  work: RawPayload,
): RawPayload {
  if (personal.databaseId !== 130240077 || work.databaseId !== 254402759)
    throw {
      type: "invalid",
      message: "The linked accounts could not be verified.",
    };
  const calendar = new Map<string, number>();
  const seasons = new Map<number, YearBreakdown>();
  const languages = new Map<string, string | null>();
  for (const p of [personal, work]) {
    if (!p.calendar?.length)
      throw {
        type: "network",
        message: "The combined activity calendar is temporarily unavailable.",
      };
    for (const [day, value] of new Map(p.calendar))
      calendar.set(day, (calendar.get(day) ?? 0) + value);
    for (const y of p.years) {
      const row = seasons.get(y.year) ?? {
        year: y.year,
        commits: 0,
        prs: 0,
        reviews: 0,
        issues: 0,
        restricted: 0,
      };
      for (const key of [
        "commits",
        "prs",
        "reviews",
        "issues",
        "restricted",
      ] as const)
        row[key] += y[key];
      seasons.set(y.year, row);
    }
    p.languageRepos.forEach(({ language }, i) =>
      languages.set(
        p.languageNames?.[i]?.toLowerCase() || p.login + "/" + i,
        language,
      ),
    );
  }
  const days = [...calendar.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-365);
  return {
    ...personal,
    createdAt:
      personal.createdAt < work.createdAt ? personal.createdAt : work.createdAt,
    followers: personal.followers + work.followers,
    publicRepos: personal.publicRepos + work.publicRepos,
    repos: [...personal.repos, ...work.repos],
    languageNames: [...languages.keys()],
    languageRepos: [...languages.values()].map((language) => ({ language })),
    recentCommits: personal.recentCommits + work.recentCommits,
    recentPRs: personal.recentPRs + work.recentPRs,
    recentReviews: personal.recentReviews + work.recentReviews,
    recentIssues: personal.recentIssues + work.recentIssues,
    recentRestricted: personal.recentRestricted + work.recentRestricted,
    recentActiveDays: days.filter(([, n]) => n > 0).length,
    calendar: days,
    lifetimeContributions:
      personal.lifetimeContributions + work.lifetimeContributions,
    years: [...seasons.values()].sort((a, b) => a.year - b.year),
  };
}
