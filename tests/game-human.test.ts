import { describe, expect, it } from "vitest";
import { CLUBS } from "@/lib/game/clubs";
import { createMatch, startSecondHalf, step, type Input } from "@/lib/game/engine";
import { trim } from "@/lib/game/squad";

/** A busy but repeatable pair of thumbs: weaves forward, passes, then holds and lets go of shoot. */
const script = (i: number): Input => ({
  x: Math.cos(i / 90) * 0.5 + 0.5,
  y: Math.sin(i / 40),
  sprint: i % 200 < 120,
  pass: i % 70 < 4,
  shoot: i % 150 > 110,
});

function play(n: number, seed: number) {
  const m = createMatch(trim(CLUBS[3], n, "best"), trim(CLUBS[4], n, "spread"), { seed, human: true, level: [0.62, 0.4] });
  const seen = new Set<number | null>([m.control]);
  let wrong = 0;
  const check = () => {
    seen.add(m.control);
    if (m.control === null || m.actors[m.control]?.side !== 0) wrong++;
    if (m.streak < 0 || m.streak > m.streakFull || m.charge < 0 || m.charge > 1) wrong++;
    if (m.actors.some((a) => !Number.isFinite(a.x + a.y) || a.energy < 0 || a.energy > 1)) wrong++;
  };
  check();
  for (let i = 0; i < 60 * 400 && m.phase !== "full"; i++) {
    if (m.phase === "half") startSecondHalf(m, "refactor");
    step(m, script(i), 1 / 60);
    check();
  }
  return { m, wrong, seen };
}

describe("a match played by a person", () => {
  it.each([2, 4, 5, 11])("%i a side finishes and always controls someone at home", (n) => {
    const { m, wrong, seen } = play(n, n);
    expect(m.phase).toBe("full");
    expect(wrong).toBe(0);
    expect(seen.size).toBeGreaterThan(1); // control moves around
    const home = m.actors.filter((a) => a.side === 0);
    expect(home.some((a) => a.passes > 0)).toBe(true);
    expect(home.some((a) => a.shots > 0)).toBe(true);
  });

  it("replays exactly from the same seed and inputs", () => {
    const a = play(3, 9).m, b = play(3, 9).m;
    expect(b.score).toEqual(a.score);
    expect(b.events).toEqual(a.events);
  });

  it("turns a full pass streak into a force push", () => {
    const m = createMatch(trim(CLUBS[3], 5, "best"), trim(CLUBS[4], 5, "best"), { seed: 1, human: true });
    const still = { x: 0, y: 0, sprint: false, pass: false };
    while (m.phase !== "play") step(m, { ...still, shoot: false }, 1 / 60);
    m.streak = m.streakFull;
    for (let i = 0; i < 6; i++) step(m, { ...still, shoot: true }, 1 / 60);
    step(m, { ...still, shoot: false }, 1 / 60);
    expect(m.ball.shot).toMatchObject({ side: 0, force: true });
    expect(m.streak).toBe(0);
    expect(m.events.at(-1)!.kind).toBe("force");
  });
});
