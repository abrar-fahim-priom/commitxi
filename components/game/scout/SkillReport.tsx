import { form } from "@/lib/game/form";
import {
  BookMarked,
  CalendarDays,
  CalendarRange,
  CircleDot,
  CodeXml,
  GitCommitHorizontal,
  GitPullRequest,
  MessageSquareCode,
  Star,
  Users,
  type LucideIcon,
} from "lucide-react";
import type { Card, StatKey } from "@/lib/scoring/types";
import { metric, skills } from "@/lib/game/training";
import { Insight } from "./SkillPlot";

const marks = {
  pac: (
    <path d="M2 9h6M1 13h5M3 17h4M13 4l-4 9 4 3 2-1 3 3h10q3-4-2-5l-5-1-4-6zM11 15l-1 2m5 0-1 2m7-1v2m5-2v2M17 10l3-2m-1 5 3-2" />
  ),
  sho: (
    <>
      <circle cx="18" cy="12" r="10" />
      <path d="M18 7l5 4-2 5h-6l-2-5zM18 7V2m5 9 4-2m-6 7 3 4m-9-4-3 4m1-9L9 9M2 6h4M1 12h4M2 18h4" />
    </>
  ),
  pas: (
    <>
      <circle cx="5" cy="17" r="3" />
      <circle cx="25" cy="17" r="3" />
      <path d="M5 10Q15-3 25 10m-6-1 6 1 1-6M11 17h1m3 0h1m3 0h1" />
    </>
  ),
  dri: (
    <>
      <path d="M2 20l4-11 4 11zm18 0 4-11 4 11zM4 15h4m14 0h4M10 3c18 0-3 10 6 16" />
      <circle cx="16" cy="20" r="2" />
    </>
  ),
  def: (
    <path d="M15 2q5 3 10 3 0 13-10 17Q5 18 5 5q5 0 10-3zM15 7v10m-5-6h10" />
  ),
  phy: <path d="M18 1 6 14h8l-2 9 12-14h-8zM4 8l4-4m14 16 4-4" />,
};

export function SkillMark({ skill }: { skill: StatKey }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 30 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      {marks[skill]}
    </svg>
  );
}

type Figure = [string, number | undefined, LucideIcon];
type Report = { scope: string; figures: Figure[]; note: string };

function report(c: Card, skill: StatKey): Report {
  const value = (key: string) => metric(c, key);
  const followers: Figure = ["Followers", value("Followers"), Users];
  switch (skill) {
    case "pac":
      return {
        scope: "Last 12 months",
        figures: [
          ["Active days", value("Active days"), CalendarDays],
          [
            "Contributions",
            form(c.calendar ?? [])?.total ?? c.activity?.recent,
            GitCommitHorizontal,
          ],
        ],
        note: "Speed combines active days with contributions per active day.",
      };
    case "sho":
      return {
        scope: "Profile totals",
        figures: [["Stars earned", value("Stars earned"), Star], followers],
        note: "Stars on the player’s own repositories carry the most weight.",
      };
    case "pas":
      return {
        scope: "Collaboration",
        figures: [
          ["PRs in 12 months", value("Pull requests"), GitPullRequest],
          followers,
        ],
        note: "Pull requests in the last year carry more weight than followers.",
      };
    case "dri":
      return {
        scope: "Public projects",
        figures: [
          ["Languages", value("Languages"), CodeXml],
          [
            "Public repos",
            c.activity?.repos ?? (value("Repositories") || undefined),
            BookMarked,
          ],
        ],
        note: "Dribbling rewards language variety and the number of public repos.",
      };
    case "def":
      return {
        scope: "Last 12 months",
        figures: [
          ["Code reviews", value("Code reviews"), MessageSquareCode],
          ["Issues", value("Issues"), CircleDot],
        ],
        note: "Code reviews carry more weight than issues.",
      };
    case "phy":
      return {
        scope: "Career totals",
        figures: [
          ["Contributions", value("Contributions"), GitCommitHorizontal],
          ["Years recorded", c.years?.length || undefined, CalendarRange],
        ],
        note: "Physical combines lifetime contributions with years of activity.",
      };
  }
}

export function SkillReport({ card, skill }: { card: Card; skill: StatKey }) {
  const { scope, figures, note } = report(card, skill);
  return (
    <div className="skill-report" key={skill} aria-live="polite">
      <header>
        <div className="skill-crest" aria-hidden="true">
          <SkillMark skill={skill} />
        </div>
        <h3>{skills[skill][0]}</h3>
        <strong>
          {card.stats[skill]}
          <small> / 99</small>
        </strong>
      </header>
      <section>
        <h4>{scope}</h4>
        <dl>
          {figures.map(
            ([label, count, Icon]) =>
              count !== undefined && (
                <div key={label}>
                  <dt>
                    <Icon aria-hidden="true" size={16} />
                    {label}
                  </dt>
                  <dd>{count.toLocaleString("en")}</dd>
                </div>
              ),
          )}
        </dl>
      </section>
      <Insight card={card} skill={skill} />
      <p>{note}</p>
    </div>
  );
}
