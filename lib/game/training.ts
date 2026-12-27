import type { Card, StatKey } from "../scoring/types";
export const skills: Record<StatKey, [string, string, string, string]> = {
  pac: [
    "Speed",
    "Touchline sprint",
    "Alternate left and right to build speed. Land 30 strides in ten seconds.",
    "Think of a La Liga title run. Consistency matters across the season. Try a small fix today and review a teammate’s change tomorrow.",
  ],
  sho: [
    "Finishing",
    "Top bins",
    "Shoot as the marker crosses the gold zone. Five attempts.",
    "Give your best project a Champions League debut. Add a working demo and a short setup guide so visitors can try it. Stars on your own repos count most.",
  ],
  pas: [
    "Passing",
    "Give and go",
    "Pass to the highlighted teammate before the lane closes.",
    "Play the assist. Pick an open issue in another project and submit a focused pull request with a test.",
  ],
  dri: [
    "Dribbling",
    "Slalom",
    "Cut to the indicated side before each cone. The gates get faster.",
    "Switch flanks. Try building a small tool in a new language and publish it in a public repo.",
  ],
  def: [
    "Defending",
    "Last defender",
    "Wait for the break, then block on the indicated side. Early tackles miss.",
    "Help the team keep a clean sheet. Review an open pull request and flag a missed edge case before it reaches production.",
  ],
  phy: [
    "Physical",
    "Second wind",
    "Hold to run and release to recover. Stay in the gold band.",
    "Think Premier League stamina. Maintain a project across seasons by fixing bugs, updating dependencies and supporting new contributors.",
  ],
};
export const clamp = (n: number) => Math.max(0, Math.min(1, n));
export function metric(c: Card, label: string) {
  if (c.activity) {
    if (label === "Active days") return c.activity.days;
    if (label === "Active years") return c.activity.years;
    if (label === "Repositories") return c.activity.repos;
  }
  return c.report.metrics.find((m) => m.label === label)?.value ?? 0;
}
export const strongest = (c: Card) =>
  (Object.keys(skills) as StatKey[]).sort((a, b) => c.stats[b] - c.stats[a])[0];
export const cabinet = (c: Card) => {
  const high = (c.years || []).reduce((a, y) => Math.max(a, y.commits), 0);
  const honours = (key: "ballon_dor" | "golden_boot") =>
    c.awards?.filter((a) => a.key === key) ?? [];
  const balls = honours("ballon_dor");
  const boots = honours("golden_boot");
  return [
    {
      id: "golden_boot",
      title: "Golden Boot",
      label: "Current form",
      count: boots.length,
      goal: 1,
      detail:
        boots[0]?.reason ??
        "Reach 80 overall and 80 Finishing as a striker, right winger or attacking midfielder.",
    },
    {
      id: "ballon_dor",
      title: "Ballon d’Or",
      label: "Standout seasons",
      count: balls.length,
      goal: 1,
      detail: balls.length
        ? balls
            .map((a) => [a.year, a.reason].filter(Boolean).join(" · "))
            .join(" ")
        : "Reach 80 overall with at least two recorded seasons and a standout year against the player’s career baseline.",
    },
    {
      id: "champions",
      title: "Champions League",
      label: "Pull requests",
      count: metric(c, "Pull requests"),
      goal: 25,
      detail: "Set up the team with 25 pull requests in the last 12 months.",
    },
    {
      id: "star",
      title: "Rising Star",
      label: "Stars earned",
      count: metric(c, "Stars earned"),
      goal: 100,
      detail: "Win the crowd with 100 stars across repositories.",
    },
    {
      id: "league",
      title: "League Title",
      label: "Active days",
      count: metric(c, "Active days"),
      goal: 150,
      detail:
        "Keep the title chase alive with 150 active days in the last 12 months.",
    },
    {
      id: "shield",
      title: "Clean Sheet",
      label: "Code reviews",
      count: metric(c, "Code reviews"),
      goal: 25,
      detail: "Hold the back line with 25 code reviews in the last 12 months.",
    },
    {
      id: "globe",
      title: "Nations Cup",
      label: "Languages",
      count: metric(c, "Languages"),
      goal: 5,
      detail:
        "Take the game across borders by using five programming languages.",
    },
    {
      id: "legend",
      title: "Club Legend",
      label: "Active years",
      count: metric(c, "Active years"),
      goal: 5,
      detail: "Earn a place in club history with five active years.",
    },
    {
      id: "century",
      title: "Centurion",
      label: "Best season · commits",
      count: high,
      goal: 100,
      detail: "Hit triple figures with 100 commits in one calendar year.",
    },
  ] as const;
};
export type CareerTrophy = ReturnType<typeof cabinet>[number];
export type Side = -1 | 1;
export function drill(k: StatKey, rating: number, seed = 1) {
  const count = k === "sho" ? 5 : k === "dri" ? 10 : 8;
  const length = k === "pac" ? 10 : k === "phy" ? 15 : k === "sho" ? 12 : 12.8;
  const rounds = Array.from({ length: count }, (_, i) => {
    const left = k === "dri" ? i % 2 === 0 : Math.sin(seed * 73 + i * 91) > 0;
    return {
      side: (left ? -1 : 1) as Side,
      delay: 0.24 + 0.29 * Math.abs(Math.sin(seed + i * 77)),
      target: 0.5 + 0.29 * Math.sin(seed + 9 * i),
    };
  });
  return {
    k,
    rating,
    count,
    length,
    rounds,
    t: 0,
    score: 0,
    stamina: 0.66,
    held: false,
    step: 0,
    prev: 0,
    answered: -1,
    hit: false,
    event: -5,
    dir: 0,
    done: false,
    feedback: "",
  };
}
export type Round = ReturnType<typeof drill>;
export function frame(r: Round) {
  const pos =
    r.k === "dri"
      ? r.count * ((0.7 * r.t) / r.length + 0.3 * (r.t / r.length) ** 2)
      : (r.t / r.length) * r.count;
  const i = Math.min(r.count - 1, Math.floor(pos)),
    p = pos - i,
    round = r.rounds[i];
  const open = r.k !== "def" || p >= round.delay;
  const marker = 0.5 - 0.5 * Math.cos(2 * Math.PI * p);
  const width = 0.065 + r.rating * 0.00065;
  return { ...round, i, p, open, marker, width };
}
export function press(r: Round, side: Side) {
  if (r.done) return;
  const { i, open, marker, target, width, side: expected } = frame(r);
  if (r.k === "phy") {
    r.held = true;
    return;
  }
  if (r.k === "pac") {
    if (side === r.prev) return;
    r.prev = side;
    r.step++;
    r.score = Math.min(100, Math.round((r.step / 30) * 100));
    r.hit = true;
    r.feedback = r.step + " strides";
  } else {
    if (r.answered === i) return;
    r.answered = i;
    r.hit =
      r.k === "sho"
        ? Math.abs(marker - target) <= width
        : open && side === expected;
    if (r.hit) r.step++;
    r.score = Math.round((r.step / r.count) * 100);
    r.feedback = r.hit
      ? {
          sho: "Goal!",
          pas: "Connected",
          dri: "Clean turn",
          def: "Intercepted",
        }[r.k]
      : !open
        ? "Too early"
        : "Miss";
  }
  r.dir = side;
  r.event = r.t;
}
export function tick(r: Round, dt: number) {
  if (r.done) return;
  const was = frame(r).i;
  const delta = Math.min(dt, r.length - r.t);
  r.t += delta;
  if (r.k === "phy") {
    r.stamina = clamp(
      r.stamina + delta * (r.held ? -0.42 + r.rating * 0.001 : 0.26),
    );
    if (r.stamina >= 0.42 && r.stamina <= 0.74)
      r.score = Math.min(100, r.score + (delta / r.length) * 100);
  }
  if (
    frame(r).i !== was &&
    r.answered !== was &&
    r.k !== "phy" &&
    r.k !== "pac"
  ) {
    r.feedback = "Out of time";
    r.event = r.t;
    r.hit = false;
  }
  r.done = r.t >= r.length;
  if (r.done) r.score = Math.round(r.score);
}
