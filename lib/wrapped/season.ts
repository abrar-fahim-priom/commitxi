import type { Card } from "@/lib/scoring/types";
import { cabinet } from "@/lib/game/training";
import { form } from "@/lib/game/form";

export const chapters = [
  "Kickoff",
  "The season",
  "Matchday",
  "Unbeaten run",
  "Peak performance",
  "Player profile",
  "Trophy room",
  "Full time",
];
export const seconds = 4;
export const pretty = (n: number) => n.toLocaleString("en-US");
export const dateLabel = (s: string) =>
  new Date(s + "T00:00:00Z").toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });

export function season(card: Card, raw: [string, number][], year?: number) {
  // GitHub's rolling window may include two partial boundary days. Keep one record per UTC date.
  const counts = new Map<string, number>();
  for (const [date, n] of raw) {
    if (
      !Number.isSafeInteger(n) ||
      n < 0 ||
      !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
      !Number.isFinite(Date.parse(date)) ||
      (year && !date.startsWith(year + "-"))
    )
      continue;
    counts.set(date, Math.max(counts.get(date) ?? 0, n));
  }
  const calendar = [...counts]
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(year ? 0 : -365);
  const stats = form(calendar);
  if (!stats)
    throw Error(
      "No daily activity is available for this player. Try a different season.",
    );
  const range =
    dateLabel(calendar[0][0]) +
    " – " +
    dateLabel(calendar[calendar.length - 1][0]);
  const peak = dateLabel(stats.peak.date);
  const awards = cabinet(card).filter((a) => a.count >= a.goal);
  const matchCount = Math.max(...stats.weekday);
  const tied =
    matchCount > 0 && stats.weekday.filter((n) => n === matchCount).length > 1;
  const contributions = (v: number) =>
    pretty(v) + (v === 1 ? " contribution" : " contributions");
  const activeDays =
    pretty(stats.active) +
    (stats.active === 1 ? " active day" : " active days");
  const title = year ? String(year) : "Last 12 months";
  const summaries = [
    "@" + card.login + " · " + range,
    contributions(stats.total) + " on " + activeDays + ".",
    stats.total
      ? tied
        ? "Top weekdays tied at " + contributions(matchCount) + " each."
        : stats.day + " led the week with " + contributions(matchCount) + "."
      : "No matchday yet.",
    stats.longest === 1
      ? "One active day at a time."
      : stats.longest + " consecutive active days.",
    stats.total
      ? contributions(stats.peak.count) + " on " + peak + "."
      : "No peak day yet.",
    "Current " +
      card.overall +
      " " +
      card.position +
      " · " +
      (card.topLanguage || card.archetype) +
      ".",
    awards.length === 1
      ? "1 career trophy."
      : awards.length + " career trophies.",
    "@" +
      card.login +
      " · " +
      range +
      " · " +
      contributions(stats.total) +
      " · " +
      activeDays +
      " · " +
      stats.longest +
      "-day streak.",
  ];
  return {
    card,
    calendar,
    stats,
    awards,
    range,
    peak,
    matchCount,
    tied,
    activeDays,
    matchLabel: contributions(matchCount) + (tied ? " each" : ""),
    title,
    summaries,
  };
}
export type Season = ReturnType<typeof season>;
