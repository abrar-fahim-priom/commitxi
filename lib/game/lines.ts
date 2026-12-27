import type { Match, MatchEvent } from "./engine";

const pick = (id: number, all: string[]) => all[id % all.length];

/** One line of commentary per event. Chosen by event id so it never flickers. */
export function line(e: MatchEvent, m: Pick<Match, "teams">): string {
  const w = e.who ?? "Somebody", o = e.other ?? "somebody";
  const team = m.teams[e.side].name;
  switch (e.kind) {
    case "kickoff":
      return "And we are live.";
    case "goal":
      return e.other
        ? pick(e.id, [`Merged! ${w} finishes it, reviewed by ${o}.`, `${w} scores. ${o} gets the co-author credit.`, `Straight into main from ${w}. Lovely ball by ${o}.`])
        : pick(e.id, [`Merged! ${w} scores for ${team}.`, `${w} ships it. No reviewers required.`, `${w} commits to the far corner. Goal.`]);
    case "save":
      return pick(e.id, [`Changes requested. ${w} saves from ${o}.`, `${w} closes that one as "won't fix".`, `Blocked by ${w}, the only required reviewer.`, `${o} opens a shot, ${w} rejects it.`]);
    case "miss":
      return pick(e.id, [`${w} pushes to the wrong remote. Wide.`, `Out of bounds exception from ${w}.`, `${w} misses. Off-by-one, at best.`, `That one is in the car park, ${w}.`]);
    case "post":
      return pick(e.id, [`Off the woodwork! ${w} fails the last check.`, `${w} hits the frame. 99% of tests passing.`]);
    case "tackle":
      return pick(e.id, [`Merge conflict. ${w} takes it off ${o}.`, `${w} reverts ${o}.`, `${w} picks ${o}'s pocket.`, `${o} is deprecated by ${w}.`]);
    case "corner":
      return `Corner to ${team}.`;
    case "streak":
      return "Pass streak complete. Force push is ready.";
    case "force":
      return `FORCE PUSH by ${w}!`;
    case "half":
      return "Half-time. Stand-up in the dressing room.";
    case "full":
      return "Full time. Pipeline finished.";
  }
}

/** A stable seven-character "commit hash" for the match log. */
export function hash(seed: number, id: number) {
  let h = (seed ^ (id * 2654435761)) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0;
  return (h ^ (h >>> 13)).toString(16).replace("-", "").padStart(7, "0").slice(0, 7);
}

/** Conventional-commit wording for the full-time log. */
export function commit(e: MatchEvent, m: Pick<Match, "teams">): string | null {
  const scope = m.teams[e.side].name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "");
  switch (e.kind) {
    case "kickoff": return "chore: initial commit";
    case "goal": return `feat(${scope}): goal by ${e.who ?? "deflection"}${e.other ? `, assisted by ${e.other}` : ""}`;
    case "save": return `fix(${scope}): ${e.who} denies ${e.other}`;
    case "post": return `test(${scope}): ${e.who} hits the woodwork`;
    case "miss": return `wip(${scope}): ${e.who} shoots wide`;
    case "force": return `feat(${scope})!: force push by ${e.who}`;
    case "half": return "docs: half-time talk";
    case "full": return "release: full time";
    default: return null;
  }
}
