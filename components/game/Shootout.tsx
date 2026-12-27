"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { aiDive, aiShot, shootoutWinner, strike, wobble, ZONES, type Outcome, type Spot } from "@/lib/game/penalties";
import * as sound from "@/lib/game/sound";
import type { Kit, Player } from "@/lib/game/types";
import Shirt from "./Shirt";

export interface PenSide {
  name: string;
  kit: Kit;
  takers: Player[];
  keeper: Player;
}
type Phase = "aim" | "guess" | "fly" | "result" | "over";
const X = (x: number) => 50 + x * 34; // percent of the scene
const Y = (y: number) => 66 - y * 48;
const KEYS = ["KeyQ", "KeyW", "KeyE", "KeyA", "KeyS", "KeyD"];
const SAY: Record<Outcome, [string, string]> = {
  goal: ["Merged!", "They score."],
  save: ["Saved.", "Rejected! You save it."],
  miss: ["Over the bar.", "They miss!"],
};

export default function Shootout({ sides, onEnd }: { sides: [PenSide, PenSide]; onEnd: (score: [number, number]) => void }) {
  const [res, setRes] = useState<[Outcome[], Outcome[]]>([[], []]);
  const [turn, setTurn] = useState<0 | 1>(0);
  const [phase, setPhase] = useState<Phase>("aim");
  const [ball, setBall] = useState<Spot | null>(null);
  const [dive, setDive] = useState<Spot | null>(null);
  const [last, setLast] = useState<Outcome | null>(null);
  const [shot, setShot] = useState<{ aim: Spot; tell: -1 | 0 | 1 } | null>(null);
  const [left, setLeft] = useState(1);
  const root = useRef<HTMLDivElement>(null);
  const marker = useRef<HTMLDivElement>(null);
  const aim = useRef<Spot>({ x: 0, y: 0.5 });
  const lock = useRef(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  const taker = sides[turn].takers[res[turn].length % sides[turn].takers.length];
  const keeper = sides[turn === 0 ? 1 : 0].keeper;

  // On a short screen, bring the whole goal into view.
  useEffect(() => {
    const el = root.current;
    if (el && el.getBoundingClientRect().bottom > window.innerHeight) el.scrollIntoView({ block: "start" });
  }, []);

  useEffect(() => {
    const t = timers.current;
    return () => t.forEach(clearTimeout);
  }, []);

  const resolve = useCallback(
    (at: Spot, to: Spot) => {
      if (lock.current) return;
      lock.current = true;
      const out = strike(at, to, keeper, Math.random);
      setBall(at);
      setDive(to);
      setPhase("fly");
      sound.startSound();
      sound.kick(0.9);
      timers.current.push(
        setTimeout(() => {
          setLast(out);
          setPhase("result");
          if (out === "goal") sound.cheer(turn === 0);
          else sound.thud();
        }, 480),
        setTimeout(() => {
          const next: [Outcome[], Outcome[]] = [[...res[0]], [...res[1]]];
          next[turn].push(out);
          setRes(next);
          setBall(null);
          setDive(null);
          setLast(null);
          lock.current = false;
          if (shootoutWinner(next[0], next[1]) !== null) {
            setPhase("over");
            sound.whistle(2);
            return;
          }
          const t = turn === 0 ? 1 : 0;
          setTurn(t);
          if (t === 1) {
            setShot(aiShot(sides[1].takers[next[1].length % sides[1].takers.length], Math.random));
            setLeft(1);
            setPhase("guess");
          } else setPhase("aim");
        }, 1750),
      );
    },
    [keeper, res, turn, sides],
  );

  // The aim marker drifts until you strike the ball.
  useEffect(() => {
    if (phase !== "aim") return;
    let raf = 0;
    const start = performance.now() - Math.random() * 4000;
    const loop = (t: number) => {
      raf = requestAnimationFrame(loop);
      aim.current = wobble((t - start) / 1000, taker.stats.sho);
      if (marker.current) {
        marker.current.style.left = X(aim.current.x) + "%";
        marker.current.style.top = Y(aim.current.y) + "%";
      }
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [phase, taker]);

  // In goal you have a moment to read the taker before the ball is struck.
  useEffect(() => {
    if (phase !== "guess" || !shot) return;
    let raf = 0;
    const start = performance.now();
    const loop = (t: number) => {
      const k = 1 - (t - start) / 2600;
      setLeft(Math.max(0, k));
      if (k <= 0) resolve(shot.aim, { x: 0, y: 0.2 });
      else raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [phase, shot, resolve]);

  const shoot = useCallback(() => {
    if (phase === "aim") resolve({ ...aim.current }, aiDive(Math.random));
  }, [phase, resolve]);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (phase === "aim" && (e.code === "Space" || e.code === "Enter")) {
        e.preventDefault();
        shoot();
      }
      const z = KEYS.indexOf(e.code);
      if (phase === "guess" && shot && z >= 0) resolve(shot.aim, ZONES[z]);
    };
    window.addEventListener("keydown", down);
    return () => window.removeEventListener("keydown", down);
  }, [phase, shoot, resolve, shot]);

  const goals = (o: Outcome[]) => o.filter((x) => x === "goal").length;
  const score: [number, number] = [goals(res[0]), goals(res[1])];
  const won = phase === "over" && score[0] > score[1];
  const mine = turn === 0;
  return (
    <div className="pens" ref={root}>
      <div className="pens-score">
        {([0, 1] as const).map((s) => (
          <div key={s} data-turn={phase !== "over" && turn === s ? true : undefined}>
            <Shirt kit={sides[s].kit} size={30} />
            <b>{sides[s].name}</b>
            <span className="dots" aria-label={`${score[s]} scored from ${res[s].length}`}>
              {Array.from({ length: Math.max(5, res[0].length, res[1].length) }, (_, i) => <i key={i} data-r={res[s][i]} />)}
            </span>
            <strong>{score[s]}</strong>
          </div>
        ))}
      </div>
      <div className="pens-scene" onPointerDown={shoot} data-phase={phase}>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
          <rect width="100" height="62" fill="#1c6b36" />
          <rect y="62" width="100" height="38" fill="#2f9a4e" />
          <path d="M0 66h100" stroke="#fff" strokeWidth=".7" />
          <path d="M4 99 14 66M96 99 86 66" stroke="#fff" strokeWidth=".7" />
          <g stroke="rgba(255,255,255,.35)" strokeWidth=".18">
            {Array.from({ length: 23 }, (_, i) => <path key={i} d={`M${16 + i * 3.09} 18V66`} />)}
            {Array.from({ length: 12 }, (_, i) => <path key={i} d={`M16 ${18 + i * 4.2}H84`} />)}
          </g>
        </svg>
        <div className="posts" />
        <div className="gloves" style={{ left: (dive ? 50 + dive.x * 25 : 50) + "%", top: (dive ? 66 - dive.y * 16 : 66) + "%", transform: `translate(-50%,-100%) rotate(${dive ? dive.x * 62 : 0}deg)` }}>
          <img src={keeper.avatar} alt="" />
          <Shirt kit={{ a: "#ffd21f", b: "#0c2a17", pattern: "plain" }} size={74} />
        </div>
        {phase === "aim" && <div className="aim" ref={marker} />}
        {phase === "guess" &&
          ZONES.map((z, i) => (
            <button
              key={i}
              className="zone"
              style={{ left: X(z.x) + "%", top: Y(z.y) + "%" }}
              aria-label={`Dive ${z.y > 0.5 ? "high" : "low"} ${z.x < -0.1 ? "left" : z.x > 0.1 ? "right" : "centre"}`}
              onClick={() => shot && resolve(shot.aim, z)}
            >
              <kbd>{KEYS[i].slice(3)}</kbd>
            </button>
          ))}
        <div className="pen-ball" data-fly={ball ? true : undefined} style={ball ? { left: X(ball.x) + "%", top: Y(ball.y) + "%" } : undefined} />
        <div className="taker" data-tell={phase === "guess" ? shot?.tell : undefined}>
          <img src={taker.avatar} alt="" />
          <Shirt kit={sides[turn].kit} size={64} />
        </div>
        {last && <div className="pens-call">{SAY[last][mine ? 0 : 1]}</div>}
        {phase === "over" && (
          <div className="stage-sheet" onPointerDown={(e) => e.stopPropagation()}>
            <h2>{won ? "You win the shootout" : "They win the shootout"}</h2>
            <p>{score[0]}:{score[1]} on penalties</p>
            <button className="btn" autoFocus onClick={() => onEnd(score)}>Continue</button>
          </div>
        )}
      </div>
      <div className="pens-help" aria-live="polite">
        {phase === "aim" && <><b>{taker.login} to shoot.</b> Tap <span className="only-keys">or press Space </span>when the marker is where you want it. Keep it inside the posts.</>}
        {phase === "guess" && <><b>{taker.login} steps up.</b> Pick a spot to dive. Their lean is a hint, but good dribblers bluff.<i className="fuse" style={{ width: left * 100 + "%" }} /></>}
        {(phase === "fly" || phase === "result") && <>&nbsp;</>}
      </div>
    </div>
  );
}
