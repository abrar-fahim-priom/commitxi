import { describe, expect, it } from "vitest";
import { CLUBS } from "@/lib/game/clubs";
import { createMatch, groundFor, IDLE, marks, PITCH, simulate, startSecondHalf, step, type Match } from "@/lib/game/engine";
import { commit, hash, line } from "@/lib/game/lines";
import { trim } from "@/lib/game/squad";

const DT = 1 / 60;
const make = (n: number, seed: number, away = n) =>
  createMatch(trim(CLUBS[3], n, "best"), trim(CLUBS[4], away, "best"), { seed, level: [0.6, 0.6] });

/** Play to the end, looking at every frame. Returns how many frames broke the rule. */
function play(m: Match, broken: (m: Match) => boolean) {
  let bad = 0;
  for (let i = 0; i < 60 * 400 && m.phase !== "full"; i++) {
    if (m.phase === "half") startSecondHalf(m, null);
    step(m, IDLE, DT);
    if (broken(m)) bad++;
  }
  return bad;
}
const onPitch = (m: Match) => {
  const near = (x: number, y: number, by: number) => x >= -by && x <= m.ground.w + by && y >= -by && y <= m.ground.h + by;
  return m.actors.every((a) => near(a.x, a.y, 3) && Number.isFinite(a.vx + a.vy + a.energy)) && near(m.ball.x, m.ball.y, 6) && Number.isFinite(m.ball.z);
};

/** Straight to the interval, without playing the half. */
function atHalfTime(score: [number, number], human = true) {
  const m = createMatch(trim(CLUBS[3], 3, "best"), trim(CLUBS[4], 3, "best"), { seed: 1, human });
  m.phase = "half";
  m.score = score;
  m.actors.forEach((a) => (a.energy = 0.2));
  return m;
}

describe("a whole match", () => {
  it.each([2, 3, 4, 5, 6, 7, 8, 9, 10, 11])("%i a side reaches full time, on the pitch, with the goals adding up", (n) => {
    const m = make(n, n);
    const keepersOut = (x: Match) => n > 4 && x.goalie.some((g) => !x.actors[g].keeper);
    expect(m.actors).toHaveLength(2 * n);
    expect(play(m, (x) => !onPitch(x) || keepersOut(x))).toBe(0);
    expect(m.phase).toBe("full");
    expect(m.half).toBe(2);

    for (const side of [0, 1] as const) {
      expect(m.events.filter((e) => e.kind === "goal" && e.side === side)).toHaveLength(m.score[side]);
      const credited = m.actors.filter((a) => a.side === side).reduce((t, a) => t + a.goals, 0);
      expect(credited).toBeLessThanOrEqual(m.score[side]);
    }
    expect(m.events.map((e) => e.kind).filter((k) => ["kickoff", "half", "full"].includes(k))).toEqual(["kickoff", "half", "full"]);
    const minutes = m.events.map((e) => e.minute);
    expect(minutes).toEqual([...minutes].sort((a, b) => a - b));
    expect(minutes.at(-1)).toBe(90);

    for (const e of m.events) {
      expect(line(e, m)).not.toMatch(/undefined|Somebody/);
      expect(commit(e, m) ?? "").not.toContain("undefined");
      expect(hash(7, e.id)).toMatch(/^[\da-f]{7}$/);
    }
    for (const { mark } of marks(m)) {
      expect(mark).toBeGreaterThanOrEqual(3);
      expect(mark).toBeLessThanOrEqual(10);
    }
  });

  it("copes with sides of different sizes", () => {
    const m = make(2, 4, 6);
    expect(m.goalie.map((g) => [m.actors[g].side, m.actors[g].slot])).toEqual([[0, 0], [1, 0]]);
    expect(play(m, (x) => !onPitch(x))).toBe(0);
    expect(m.phase).toBe("full");
  });

  it("is identical for the same seed and different for another", () => {
    const state = (m: Match) => ({ score: m.score, events: m.events, ball: m.ball, at: m.actors.map((a) => [a.x, a.y, a.passes]), heat: m.heat });
    const a = state(simulate(make(5, 42)));
    expect(state(simulate(make(5, 42)))).toEqual(a);
    expect(state(simulate(make(5, 43)))).not.toEqual(a);
  });

  it("lets the keeper of a tiny team join the attack", () => {
    let out = 0;
    play(make(2, 1), (m) => {
      if (m.goalie.some((g) => !m.actors[g].keeper)) out++;
      return false;
    });
    expect(out).toBeGreaterThan(0);
  });
});

describe("the ground", () => {
  it("shrinks with the team and is full size for eleven", () => {
    const all = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(groundFor);
    all.slice(1).forEach((g, i) => {
      for (const v of [(x: typeof g) => x.w, (x: typeof g) => x.h, (x: typeof g) => x.goal.half, (x: typeof g) => x.box.depth]) {
        expect(v(g)).toBeGreaterThan(v(all[i]));
      }
    });
    for (const g of all) expect(g.goal.half).toBeLessThan(g.box.half);
    expect(all.at(-1)!.w).toBeCloseTo(PITCH.w);
    expect(all.at(-1)!.h).toBeCloseTo(PITCH.h);
  });

  it("follows the bigger side", () => expect(make(2, 1, 7).ground).toEqual(groundFor(7)));
});

describe("startSecondHalf", () => {
  it("does nothing unless it is half-time", () => {
    const m = make(3, 1);
    startSecondHalf(m, "ship");
    expect(m.half).toBe(1);
    expect(m.talk).toEqual([null, null]);
  });

  it("restarts the clock with the away side kicking off", () => {
    const m = atHalfTime([1, 1]);
    m.clock = 61;
    startSecondHalf(m, "ship");
    expect(m).toMatchObject({ half: 2, clock: 0, phase: "kickoff", kickoffSide: 1, score: [1, 1], talk: ["ship", "refactor"] });
    expect(m.actors.every((a) => a.energy === 0.2)).toBe(true);
    for (let i = 0; i < 120 && m.phase === "kickoff"; i++) step(m, IDLE, DT);
    expect(m.phase).toBe("play");
    expect(m.actors[m.ball.owner!].side).toBe(1);
  });

  it.each([
    [[2, 0], "ship"],
    [[0, 2], "review"],
    [[1, 1], "refactor"],
  ] as const)("has the opponent react to %j with %s", (score, talk) => {
    const m = atHalfTime([...score]);
    startSecondHalf(m, null);
    expect(m.talk).toEqual([null, talk]);
  });

  it("refactor rests the home side and starts a pass streak", () => {
    const m = atHalfTime([0, 1]);
    startSecondHalf(m, "refactor");
    expect(m.actors.map((a) => a.energy)).toEqual([1, 1, 1, 0.2, 0.2, 0.2]);
    expect(m.streak).toBe(Math.ceil(m.streakFull / 2));

    const ahead = atHalfTime([0, 1]);
    ahead.streak = ahead.streakFull;
    startSecondHalf(ahead, "refactor");
    expect(ahead.streak).toBe(ahead.streakFull); // never takes one away
  });
});
