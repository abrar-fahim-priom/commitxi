"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { burstConfetti } from "@/lib/confetti";
import { playerArt, toneOf } from "@/lib/game/cardArt";
import { matchup, playShootout, type Kick, type Outcome, type PenSide, type ShootoutResult } from "@/lib/game/penalties";
import * as sound from "@/lib/game/sound";
import { save, useCardStyle, useSave } from "@/lib/game/store";
import { foilFor } from "@/lib/three/card";
import type { DuelScene, SceneEvent } from "@/lib/three/shootout";
import MatchCard from "../MatchCard";

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const lighter = (hex: string) => {
  const c = rgb(hex);
  if (c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11 > 90) return hex;
  return "#" + c.map((v) => Math.round(v + (255 - v) * 0.45).toString(16).padStart(2, "0")).join("");
};
const apart = (a: string, b: string) => Math.hypot(...rgb(a).map((v, i) => v - rgb(b)[i]));
/** One colour each, never too alike. Alone on a side it is their card's; for a team it is the shirt's. */
export function sideTones(sides: [PenSide, PenSide]): [string, string] {
  const of = (s: PenSide) => (s.takers.length === 1 ? toneOf(s.takers[0]) : lighter(s.kit.a));
  const a = of(sides[0]), b = of(sides[1]);
  if (apart(a, b) > 110) return [a, b];
  return [a, ["#38b6ff", "#ffb02e", "#ff4d8d"].find((x) => apart(a, x) > 150) ?? "#38b6ff"];
}

const CALL: Record<Outcome, string> = { goal: "Goal!", save: "Saved!", miss: "Wide!", post: "Off the post!" };
const callOf = (k: Kick) => (k.outcome === "miss" && k.aim.y > 1 ? "Over the bar!" : k.outcome === "post" && k.aim.y === 1 ? "Off the bar!" : CALL[k.outcome]);
const toldAs = (k: Kick) => ({ goal: `${k.taker.login} scores`, save: `${k.keeper.login} saves from ${k.taker.login}`, miss: `${k.taker.login} misses the target`, post: `${k.taker.login} hits the frame` })[k.outcome];

/**
 * The stadium, the two sides, and an automatic shootout between them. While
 * `seed` is null the cards face off and `children` sits on top. Give it a seed
 * and the shootout plays itself; onEnd is called once, when it is over.
 */
export default function DuelStage({ sides, seed, onEnd, onReady, children }: {
  sides: [PenSide, PenSide];
  seed: number | null;
  onEnd: (r: ShootoutResult) => void;
  onReady?: () => void;
  children?: React.ReactNode;
}) {
  const style = useCardStyle(), muted = !!useSave()?.muted;
  const box = useRef<HTMLDivElement>(null), scene = useRef<DuelScene | null>(null);
  const [mode, setMode] = useState<"loading" | "film" | "plain">("loading");
  const [fast, setFast] = useState(false);
  const tones = useMemo(() => sideTones(sides), [sides]);
  const result = useMemo(() => (seed === null ? null : playShootout(sides, seed)), [sides, seed]);
  // How far the show has got: which kick, and how many results are out.
  const [at, setAt] = useState({ i: 0, shown: 0, call: "", over: false });
  const [struck, setStruck] = useState(false);
  const calls = useRef({ onEnd, onReady, result });
  useEffect(() => { calls.current = { onEnd, onReady, result }; });
  useEffect(() => sound.setMuted(muted), [muted]);
  useEffect(() => () => sound.stopSound(), []);

  useEffect(() => {
    let dead = false, mine: DuelScene | null = null;
    const plain = () => { if (!dead) { setMode("plain"); calls.current.onReady?.(); } };
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { queueMicrotask(plain); return () => { dead = true; }; }
    void (async () => {
      try {
        const { createDuelScene, cardKey } = await import("@/lib/three/shootout");
        if (dead || !box.current) return;
        const low = matchMedia("(pointer: coarse)").matches || innerWidth < 720;
        mine = createDuelScene(box.current, { tones, words: `${sides[0].name}  V  ${sides[1].name}`.toUpperCase(), low });
        // A whole team is a lot of cards: when the kicks are already known, draw only who takes part.
        const kicks = calls.current.result?.kicks;
        const people = sides.flatMap((s, i) => [...new Map([...(kicks ? kicks.filter((q) => q.side === i).map((q) => q.taker) : s.takers), s.keeper].map((p) => [p.login, p])).values()].map((p) => ({ p, key: cardKey(i as 0 | 1, p.login), tone: tones[i] })));
        await mine.load(await Promise.all(people.map(async ({ p, key, tone }) => ({ key, tone, foil: foilFor(p.ovr), art: await playerArt(p, style) }))));
        if (dead) return;
        scene.current = mine;
        setMode("film");
        calls.current.onReady?.();
      } catch {
        mine?.dispose();
        mine = null;
        plain();
      }
    })();
    return () => { dead = true; scene.current = null; mine?.dispose(); setMode("loading"); };
  }, [sides, tones, style]);

  useEffect(() => {
    const sc = scene.current;
    if (mode !== "film" || !sc) return;
    if (!result) {
      if (sides[0].takers.length === 1) sc.faceOff("0:" + sides[0].takers[0].login.toLowerCase(), "1:" + sides[1].takers[0].login.toLowerCase());
      return;
    }
    const n = result.kicks.length;
    const hear = (e: SceneEvent) => {
      if (e.type === "kick") {
        setAt({ i: e.i, shown: e.i, call: "", over: false });
        setStruck(false);
        if (e.i === 0) sound.whistle(1);
        sound.crowdLevel(0.12, 0.3);
      } else if (e.type === "strike") {
        setStruck(true);
        sound.kick(0.6 + result.kicks[e.i].taker.stats.phy / 250);
      } else if (e.type === "result") {
        const k = result.kicks[e.i];
        setAt({ i: e.i, shown: e.i + 1, call: callOf(k), over: false });
        if (k.outcome === "goal") sound.cheer(true);
        else { if (k.outcome === "post") sound.clang(); else if (k.outcome === "save") sound.thud(); sound.cheer(false); }
      } else if (e.type === "replay") setAt({ i: n - 1, shown: n, call: "", over: false });
      else if (e.type === "winner") {
        setAt({ i: n - 1, shown: n, call: "", over: true });
        sound.whistle(3);
        sound.cheer(true);
        burstConfetti([tones[result.winner], "#ffffff", "#ffe14a"]);
      } else calls.current.onEnd(result);
    };
    sc.play(result, hear);
  }, [mode, result, sides, tones]);
  useEffect(() => scene.current?.setSpeed(fast ? 2.3 : 1.15), [fast, mode, result]);

  // Without motion or WebGL the kicks are simply read out, one by one.
  useEffect(() => {
    if (mode !== "plain" || !result) return;
    const t = setInterval(() => {
      setAt((x) => (x.shown >= result.kicks.length ? { ...x, over: true } : { i: x.shown, shown: x.shown + 1, call: "", over: false }));
    }, fast ? 550 : 1100);
    queueMicrotask(() => setAt((x) => (x.over ? { i: 0, shown: 0, call: "", over: false } : x)));
    return () => clearInterval(t);
  }, [mode, result, fast]);
  const told = mode === "plain" && at.over ? result : null;
  useEffect(() => { if (told) calls.current.onEnd(told); }, [told]);

  const i = Math.min(at.i, (result?.kicks.length ?? 1) - 1);
  const k = result?.kicks[i];
  const marks = (s: 0 | 1) => result?.kicks.slice(0, at.shown).filter((q) => q.side === s).map((q) => q.outcome) ?? [];
  const both: [Outcome[], Outcome[]] = [marks(0), marks(1)];
  const slots = Math.max(5, both[0].length, both[1].length);
  const goals = (s: 0 | 1) => both[s].filter((x) => x === "goal").length;
  const last = result?.kicks[Math.min(at.shown, result.kicks.length) - 1];
  const waiting = k && at.shown === i && !at.over;
  const replaying = !!result && at.shown === result.kicks.length && !at.call && !at.over && mode === "film";
  const skip = () => {
    if (mode === "film") scene.current?.skip();
    else setAt({ i: result!.kicks.length - 1, shown: result!.kicks.length, call: "", over: true });
  };
  return (
    <div className="duel" data-mode={mode} style={{ "--a": tones[0], "--b": tones[1] } as React.CSSProperties}>
      <div ref={box} className="duel-view" aria-hidden />
      {mode === "plain" && (
        <div className="duel-plain" data-won={!!told || undefined} aria-hidden>
          {told ? <MatchCard player={told.kicks.findLast((q) => q.side === told.winner)!.taker} full /> : <><MatchCard player={sides[0].takers[0]} full /><MatchCard player={sides[1].takers[0]} full /></>}
        </div>
      )}
      {mode === "loading" && <p className="duel-wait">Walking out of the tunnel…</p>}

      {result && k && mode !== "loading" && (
        <>
          <div className="duel-score">
            {([0, 1] as const).map((s) => (
              <div key={s} data-side={s} data-turn={(!at.over && k.side === s) || undefined}>
                <b>{sides[s].name}</b>
                <span className="duel-marks" role="img" aria-label={`${goals(s)} scored from ${both[s].length}`}>
                  {Array.from({ length: slots }, (_, j) => <i key={j} data-r={both[s][j]} />)}
                </span>
                <strong>{goals(s)}</strong>
              </div>
            ))}
          </div>
          {waiting && !struck && mode === "film" && (
            <p className="duel-why" key={i} data-side={k.side}>
              <b>{k.taker.login}</b>
              <span>{matchup(k, Math.floor(i / 2))}</span>
              <em>{Math.round(k.chance * 100)}% to score</em>
            </p>
          )}
          {at.call && mode === "film" && <p className="duel-call" key={"c" + at.shown} data-goal={k.outcome === "goal" || undefined} data-side={k.side} aria-hidden>{at.call}</p>}
          {replaying && <p className="duel-replay">Replay</p>}
          {mode === "plain" && (
            <ol className="duel-text">{result.kicks.slice(0, at.shown).map((q, j) => <li key={j} data-r={q.outcome}><b>{toldAs(q)}</b> {matchup(q, Math.floor(j / 2))}</li>)}</ol>
          )}
          <p className="sr-only" aria-live="polite">{last && `${toldAs(last)}. ${goals(0)} to ${goals(1)}.`}</p>
          {!at.over && (
            <div className="duel-tools">
              <button className="chip" onClick={() => setFast(!fast)} aria-pressed={fast}>2x speed</button>
              <button className="chip" onClick={() => { sound.startSound(); save({ muted: !muted }); }}>{muted ? "Sound on" : "Sound off"}</button>
              <button className="chip" onClick={skip}>Skip to result</button>
            </div>
          )}
        </>
      )}
      {mode !== "loading" && children}
    </div>
  );
}
