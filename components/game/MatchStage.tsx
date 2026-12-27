"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { createMatch, minute, startSecondHalf, step, type Input, type Match, type TalkKey } from "@/lib/game/engine";
import { draw, follow, loadAssets, makeView, resolveKits } from "@/lib/game/draw";
import { line } from "@/lib/game/lines";
import * as sound from "@/lib/game/sound";
import { save, useSave } from "@/lib/game/store";
import type { Team } from "@/lib/game/types";
import Shirt from "./Shirt";

const TALKS: { key: TalkKey; title: string; text: string }[] = [
  { key: "ship", title: "Ship it", text: "Everyone pushes up and runs harder. Leaves gaps behind." },
  { key: "review", title: "Code review", text: "Sit deeper, tackle harder. Nothing gets merged." },
  { key: "refactor", title: "Refactor", text: "Full stamina, and the pass streak starts half full." },
];
const MOVE: Record<string, [number, number]> = {
  ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
  KeyW: [0, -1], KeyS: [0, 1], KeyA: [-1, 0], KeyD: [1, 0],
};
const PASS = ["Space", "KeyJ", "KeyZ"];
const SHOOT = ["KeyK", "KeyX", "Enter"];

interface Hud {
  score: [number, number];
  minute: number;
  streak: number;
  streakFull: number;
  phase: Match["phase"];
  text: string;
  owns: boolean;
  energy: number;
  scorer: string | null;
}

export default function MatchStage({
  home,
  away,
  level,
  seed,
  watch = false,
  onFull,
}: {
  home: Team;
  away: Team;
  level: number;
  seed: number;
  /** Start with the computer playing both sides. */
  watch?: boolean;
  onFull: (m: Match) => void;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const match = useRef<Match | null>(null);
  const keys = useRef(new Set<string>());
  const stick = useRef({ id: -1, ox: 0, oy: 0, x: 0, y: 0 });
  const touch = useRef({ pass: false, shoot: false });
  const paused = useRef(false);
  const done = useRef(onFull);
  const [isPaused, setPaused] = useState(false);
  const [auto, setAuto] = useState(watch);
  const autoRef = useRef(watch);
  const [fast, setFast] = useState(false);
  const speed = useRef(1);
  const [knob, setKnob] = useState<{ ox: number; oy: number; x: number; y: number } | null>(null);
  const [hud, setHud] = useState<Hud | null>(null);
  const muted = useSave()?.muted ?? false;
  const [kitA, kitB] = resolveKits(home.kit, away.kit);

  useEffect(() => {
    done.current = onFull;
  }, [onFull]);
  useEffect(() => sound.setMuted(muted), [muted]);

  const pause = useCallback((v: boolean) => {
    paused.current = v;
    setPaused(v);
  }, []);

  useEffect(() => {
    const m = createMatch(home, away, { seed, human: !autoRef.current, level: [0.62, level] });
    match.current = m;
    const el = canvas.current!, box = wrap.current!;
    const c = el.getContext("2d", { alpha: false })!;
    const font = getComputedStyle(box).fontFamily;
    const assets = loadAssets(m, font);
    let view = makeView(box.clientWidth, box.clientHeight, 1, m.ground);
    const size = () => {
      const old = view;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      view = makeView(box.clientWidth, box.clientHeight, dpr, m.ground);
      view.cx = old.cx;
      view.cy = old.cy;
      el.width = Math.round(view.w * dpr);
      el.height = Math.round(view.h * dpr);
    };
    size();
    const ro = new ResizeObserver(size);
    ro.observe(box);

    const down = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && e.target.closest("input,select,textarea")) return;
      if (e.code === "Escape" || e.code === "KeyP") {
        if (!e.repeat) pause(!paused.current);
        return;
      }
      // Leave Enter and Space alone when a dialog button has focus.
      if (paused.current || m.phase === "half" || m.phase === "full") return;
      if (MOVE[e.code] || PASS.includes(e.code) || SHOOT.includes(e.code)) {
        e.preventDefault();
        if (document.activeElement instanceof HTMLButtonElement) document.activeElement.blur();
      }
      sound.startSound();
      keys.current.add(e.code);
    };
    const up = (e: KeyboardEvent) => keys.current.delete(e.code);
    const away_ = () => {
      keys.current.clear();
      if (m.human && m.phase !== "half" && m.phase !== "full") pause(true);
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", away_);

    const read = (): Input => {
      let sx = 0, sy = 0;
      const k = keys.current;
      for (const code of k) {
        const d = MOVE[code];
        if (d) { sx += d[0]; sy += d[1]; }
      }
      let sprint = k.has("ShiftLeft") || k.has("ShiftRight");
      let pass = PASS.some((x) => k.has(x)) || touch.current.pass;
      let shoot = SHOOT.some((x) => k.has(x)) || touch.current.shoot;
      const s = stick.current;
      if (s.id >= 0) {
        sx = s.x; sy = s.y;
        if (Math.hypot(sx, sy) > 0.92) sprint = true;
      }
      const pad = navigator.getGamepads?.().find((p) => p?.connected);
      if (pad) {
        const [px, py] = pad.axes;
        if (Math.hypot(px, py) > 0.2) { sx = px; sy = py; }
        pass ||= !!pad.buttons[0]?.pressed;
        shoot ||= !!(pad.buttons[1]?.pressed || pad.buttons[2]?.pressed);
        sprint ||= !!(pad.buttons[7]?.pressed || pad.buttons[5]?.pressed);
      }
      const l = Math.hypot(sx, sy);
      if (l > 1) { sx /= l; sy /= l; }
      // Screen to pitch: in portrait, up the screen is towards their goal.
      return view.tall ? { x: -sy, y: sx, sprint, pass, shoot } : { x: sx, y: sy, sprint, pass, shoot };
    };

    let raf = 0, last = 0, acc = 0, hudT = 0, seen = 0, owner: number | null = null, ended = false, text = "";
    const frame = (t: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.1, (t - (last || t)) / 1000);
      last = t;
      if (!paused.current) {
        acc += dt * (m.human ? 1 : speed.current);
        // Nobody is at the controls, so the team talk gives itself.
        if (!m.human && m.phase === "half" && m.phaseT > 2.5) startSecondHalf(m, m.score[0] < m.score[1] ? "ship" : m.score[0] > m.score[1] ? "review" : "refactor");
        const input = read();
        while (acc >= 1 / 60) {
          step(m, input, 1 / 60);
          acc -= 1 / 60;
          if (owner !== null && m.ball.owner === null && m.phase === "play") sound.kick(Math.min(1, Math.hypot(m.ball.vx, m.ball.vy) / 34));
          owner = m.ball.owner;
        }
        for (const e of m.events) {
          if (e.id <= seen) continue;
          seen = e.id;
          text = line(e, m);
          if (e.kind === "goal") sound.cheer(e.side === 0);
          if (e.kind === "save" || e.kind === "miss") sound.cheer(false);
          if (e.kind === "post") sound.clang();
          if (e.kind === "tackle") sound.thud();
          if (e.kind === "kickoff" || e.kind === "half") sound.whistle(e.kind === "half" ? 2 : 1);
          if (e.kind === "full") sound.whistle(3);
        }
      }
      follow(view, m.ball.x + (m.ball.owner !== null ? m.actors[m.ball.owner].fx * 5 : m.ball.vx * 0.2), m.ball.y, dt);
      draw(c, view, m, assets);
      if (t - hudT > 90) {
        hudT = t;
        const goal = m.phase === "goal" ? m.events.findLast((e) => e.kind === "goal") : null;
        setHud({
          score: [...m.score],
          minute: minute(m),
          streak: m.streak,
          streakFull: m.streakFull,
          phase: m.phase,
          text,
          owns: m.ball.owner !== null && m.actors[m.ball.owner].side === 0,
          energy: m.control === null ? 1 : m.actors[m.control].energy,
          scorer: goal ? (goal.who ?? "Deflection") : null,
        });
      }
      if (m.phase === "full" && !ended && m.phaseT < 5) {
        ended = true;
        setTimeout(() => done.current(m), 900);
      }
    };
    raf = requestAnimationFrame(frame);
    sound.crowdLevel(0.22);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", away_);
      sound.stopSound();
    };
  }, [home, away, level, seed, pause]);

  const toggleAuto = () => {
    const m = match.current;
    if (!m) return;
    m.human = auto;
    const own = m.ball.owner === null ? null : m.actors[m.ball.owner];
    m.control = auto ? (own?.side === 0 ? own.id : m.teams[0].players.length - 1) : null;
    autoRef.current = !auto;
    setAuto(!auto);
  };

  // Touch: the left part of the pitch is a floating joystick.
  const padDown = (e: React.PointerEvent) => {
    if (e.pointerType === "mouse" || stick.current.id >= 0) return;
    sound.startSound();
    const r = e.currentTarget.getBoundingClientRect();
    e.currentTarget.setPointerCapture(e.pointerId);
    const ox = e.clientX - r.left, oy = e.clientY - r.top;
    stick.current = { id: e.pointerId, ox, oy, x: 0, y: 0 };
    setKnob({ ox, oy, x: 0, y: 0 });
  };
  const padMove = (e: React.PointerEvent) => {
    const s = stick.current;
    if (e.pointerId !== s.id) return;
    const r = e.currentTarget.getBoundingClientRect();
    let x = (e.clientX - r.left - s.ox) / 52, y = (e.clientY - r.top - s.oy) / 52;
    const l = Math.hypot(x, y);
    if (l > 1) { x /= l; y /= l; }
    s.x = x; s.y = y;
    setKnob({ ox: s.ox, oy: s.oy, x, y });
  };
  const padUp = (e: React.PointerEvent) => {
    if (e.pointerId !== stick.current.id) return;
    stick.current = { id: -1, ox: 0, oy: 0, x: 0, y: 0 };
    setKnob(null);
  };
  const button = (key: "pass" | "shoot") => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.currentTarget.setPointerCapture(e.pointerId);
      sound.startSound();
      touch.current[key] = true;
    },
    onPointerUp: () => { touch.current[key] = false; },
    onPointerCancel: () => { touch.current[key] = false; },
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  });

  const full = hud?.streakFull ?? 10;
  const ready = (hud?.streak ?? 0) >= full;
  return (
    <div className="stage" ref={wrap}>
      <canvas ref={canvas} aria-label={`${home.name} against ${away.name}, live match`} />
      <div className="stage-pad" onPointerDown={padDown} onPointerMove={padMove} onPointerUp={padUp} onPointerCancel={padUp} />
      {knob && (
        <div className="stick" style={{ left: knob.ox, top: knob.oy }}>
          <i style={{ transform: `translate(${knob.x * 40}px, ${knob.y * 40}px)` }} />
        </div>
      )}

      <div className="scorebug">
        <span className="side"><Shirt kit={kitA} size={26} /><b>{home.name}</b></span>
        <strong>{hud?.score[0] ?? 0}<i>:</i>{hud?.score[1] ?? 0}</strong>
        <span className="side"><b>{away.name}</b><Shirt kit={kitB} size={26} /></span>
        <time>{hud?.minute ?? 1}&prime;</time>
      </div>

      <div className="stage-tools">
        <button onClick={() => pause(!isPaused)}>{isPaused ? "Resume" : "Pause"}</button>
        <button onClick={toggleAuto} aria-pressed={auto}>{auto ? "Take over" : "Auto-play"}</button>
        {auto && <button onClick={() => { speed.current = fast ? 1 : 2; setFast(!fast); }} aria-pressed={fast}>{fast ? "Normal speed" : "2x speed"}</button>}
        <button onClick={() => { sound.startSound(); save({ muted: !muted }); }} aria-pressed={!muted}>{muted ? "Sound off" : "Sound on"}</button>
      </div>

      {hud?.phase === "goal" && hud.scorer && (
        <div className="merged" key={hud.score.join()}>
          <b>Merged!</b>
          <span>{hud.scorer} {hud.minute}&prime;</span>
        </div>
      )}

      <div className={"stage-foot" + (auto ? " watching" : "")}>
        {!auto && (
          <div className={"streak" + (ready ? " ready" : "")}>
            <span>{ready ? "Force push ready: shoot!" : "Pass streak"}</span>
            <div aria-hidden>{Array.from({ length: full }, (_, i) => <i key={i} data-on={i < (hud?.streak ?? 0) ? 1 + Math.floor((i * 4) / full) : 0} />)}</div>
          </div>
        )}
        <p className="ticker">{hud?.text}</p>
        {!auto && (
          <div className="legs"><span>Legs</span><div><i style={{ width: `${(hud?.energy ?? 1) * 100}%` }} /></div></div>
        )}
      </div>

      {!auto && (
        <div className="touch">
          <button {...button("shoot")} className="b-shoot" data-ready={ready || undefined}>{hud?.owns ? "Shoot" : "Tackle"}</button>
          <button {...button("pass")} className="b-pass">{hud?.owns ? "Pass" : "Switch"}</button>
        </div>
      )}

      {isPaused && hud?.phase !== "half" && hud?.phase !== "full" && (
        <div className="stage-sheet" role="dialog" aria-label="Paused">
          <h2>Paused</h2>
          <Controls />
          <button className="btn" autoFocus onClick={() => pause(false)}>Resume match</button>
        </div>
      )}
      {hud?.phase === "half" && (
        <div className="stage-sheet" role="dialog" aria-label="Half-time">
          <h2>Half-time, {hud.score[0]}:{hud.score[1]}</h2>
          <p>What do you tell them?</p>
          <div className="talks">
            {TALKS.map((t) => (
              <button key={t.key} onClick={() => startSecondHalf(match.current!, t.key)}>
                <b>{t.title}</b>
                <span>{t.text}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function Controls() {
  return (
    <dl className="controls">
      <div><dt><kbd>&uarr;</kbd><kbd>&larr;</kbd><kbd>&darr;</kbd><kbd>&rarr;</kbd> or <kbd>WASD</kbd></dt><dd>Move</dd></div>
      <div><dt><kbd>Space</kbd></dt><dd>Pass. Without the ball: switch player</dd></div>
      <div><dt><kbd>K</kbd> or <kbd>X</kbd></dt><dd>Hold and release to shoot. Without the ball: slide tackle</dd></div>
      <div><dt><kbd>Shift</kbd></dt><dd>Sprint</dd></div>
      <div className="only-touch"><dt><b>Drag anywhere</b></dt><dd>Move. Push to the edge of the ring to sprint</dd></div>
      <div className="only-touch"><dt><b>Pass</b></dt><dd>Pass. Without the ball: switch player</dd></div>
      <div className="only-touch"><dt><b>Shoot</b></dt><dd>Hold and release to shoot. Without the ball: slide tackle</dd></div>
    </dl>
  );
}
