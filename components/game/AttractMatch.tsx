"use client";
import { useEffect, useRef } from "react";
import { CLUBS } from "@/lib/game/clubs";
import { createMatch, IDLE, startSecondHalf, step } from "@/lib/game/engine";
import { draw, follow, loadAssets, makeView } from "@/lib/game/draw";

/** The game playing itself behind the home page. */
export default function AttractMatch() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = ref.current!, box = el.parentElement!;
    const c = el.getContext("2d", { alpha: false })!;
    const fresh = () => {
      const i = Math.floor(Math.random() * 5), j = (i + 1 + Math.floor(Math.random() * 4)) % 5;
      const m = createMatch(CLUBS[i], CLUBS[j], { seed: Math.floor(Math.random() * 1e9), level: [0.7, 0.7] });
      // Skip ahead so visitors land mid-game with a graph already on the grass.
      for (let n = 0; n < 60 * 22; n++) step(m, IDLE, 1 / 60);
      return m;
    };
    let m = fresh();
    const font = getComputedStyle(document.body).fontFamily;
    let assets = loadAssets(m, font);
    let v = makeView(box.clientWidth, box.clientHeight, 1);
    const size = () => {
      const dpr = Math.min(2, devicePixelRatio || 1);
      const old = v;
      v = makeView(box.clientWidth, box.clientHeight, dpr);
      v.cx = old.cx; v.cy = old.cy;
      el.width = v.w * dpr;
      el.height = v.h * dpr;
      draw(c, v, m, assets);
    };
    size();
    const ro = new ResizeObserver(size);
    ro.observe(box);
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let visible = true, raf = 0, last = 0, acc = 0;
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; });
    io.observe(box);
    // With motion off, redraw a few times so faces appear, then stop.
    const settle = still ? [400, 1500, 4000].map((t) => setTimeout(() => draw(c, v, m, assets), t)) : [];
    const loop = (t: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.1, (t - (last || t)) / 1000);
      last = t;
      if (!visible) return;
      acc += dt;
      while (acc >= 1 / 60) {
        step(m, IDLE, 1 / 60);
        acc -= 1 / 60;
      }
      if (m.phase === "half" && m.phaseT > 1.5) startSecondHalf(m, null);
      if (m.phase === "full") {
        m = fresh();
        assets = loadAssets(m, font);
      }
      follow(v, m.ball.x, m.ball.y, dt * 0.6);
      draw(c, v, m, assets);
    };
    if (!still) raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      settle.forEach(clearTimeout);
      ro.disconnect();
      io.disconnect();
    };
  }, []);
  return <canvas ref={ref} aria-hidden />;
}
