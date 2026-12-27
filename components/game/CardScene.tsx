"use client";
import gsap from "gsap";
import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { artTexture, createCard, type CardArt } from "@/lib/three/card";
import { createStadium, NIGHT } from "@/lib/three/stadium";

/** Where the card stands in the picture: centre as a fraction of the width and
 *  height, and its height as a fraction of the picture's. */
export type Place = (width: number, height: number) => { x: number; y: number; size: number };

export interface CardSceneProps {
  art: CardArt | null;
  tone: string;
  foil: number;
  /** What the LED boards say. */
  words: string;
  place: Place;
  /** Show the back. The card can also be turned by dragging. */
  turned?: boolean;
  onTurn?: (turned: boolean) => void;
  label: string;
  className?: string;
}

// Keep to the clock, so an intro that starts in a background tab is over by the
// time anyone looks.
gsap.ticker.lagSmoothing(0);

const HEIGHT = 3.2, FOV = 32, SPOT = new THREE.Vector3(0, 1.95, -18);

/** One card under the floodlights. Drag it to turn it, click it to flip it.
 *  Fills its parent. Load it with next/dynamic and ssr: false. */
export default function CardScene(props: CardSceneProps) {
  const { art, tone, foil, words, turned = false, label, className } = props;
  const box = useRef<HTMLDivElement>(null);
  const [flat, setFlat] = useState(false);
  const latest = useRef(props);
  const api = useRef<{ show(a: CardArt, tone: string, foil: number): void; words(w: string): void; turn(t: boolean): void } | null>(null);
  useEffect(() => { latest.current = props; });

  useEffect(() => {
    const el = box.current!;
    let gl: THREE.WebGLRenderer;
    try {
      gl = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    } catch {
      queueMicrotask(() => setFlat(true));
      return;
    }
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const low = matchMedia("(pointer: coarse)").matches || innerWidth < 720;
    gl.setPixelRatio(Math.min(devicePixelRatio || 1, low ? 1.75 : 2));
    gl.outputColorSpace = THREE.LinearSRGBColorSpace; // the shaders already work in display colours
    gl.setClearColor(new THREE.Color().setStyle(NIGHT, THREE.LinearSRGBColorSpace));
    el.append(gl.domElement);

    const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(FOV, 1, 0.1, 400);
    const stadium = createStadium({ tone: latest.current.tone, words: latest.current.words, low });
    const card = createCard(HEIGHT);
    // spin: what the animations turn. hand: what the visitor turns.
    const spin = new THREE.Group(), hand = new THREE.Group();
    spin.add(hand);
    hand.add(card.group);
    spin.position.copy(SPOT);
    scene.add(stadium.group, spin);

    // Sparks drifting up through the light.
    const N = low ? 60 : 130, at = new Float32Array(N * 3), pace = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      at.set([(Math.random() - 0.5) * 11, Math.random() * 6, (Math.random() - 0.5) * 7], i * 3);
      pace[i] = 0.12 + Math.random() * 0.4;
    }
    const dust = new THREE.Points(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(at, 3)),
      new THREE.PointsMaterial({ size: 0.022, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false }));
    dust.position.set(SPOT.x, 0, SPOT.z);
    scene.add(dust);

    const lay = () => {
      const w = el.clientWidth || 1, h = el.clientHeight || 1, p = latest.current.place(w, h);
      gl.setSize(w, h);
      cam.aspect = w / h;
      const seen = HEIGHT / p.size, far = seen / (2 * Math.tan((FOV * Math.PI) / 360));
      cam.position.set(SPOT.x, 1.75, SPOT.z + far);
      cam.setViewOffset(w, h, (0.5 - p.x) * w, (0.5 - p.y) * h, w, h);
      cam.lookAt(SPOT);
      cam.updateProjectionMatrix();
    };
    lay();
    const ro = new ResizeObserver(() => { lay(); if (still) paint(); });
    ro.observe(el);

    const face = { back: latest.current.turned ? Math.PI : 0 };
    const want = { x: 0, y: 0 }, vel = { x: 0, y: 0 };
    let turn = face.back, first = true, stamp = 0, down: { x: number; y: number; moved: boolean; id: number } | null = null;
    hand.rotation.y = turn;

    const colour = (hex: string) => {
      stadium.setTone(hex);
      (dust.material as THREE.PointsMaterial).color.setStyle(hex, THREE.LinearSRGBColorSpace);
    };
    colour(latest.current.tone);

    api.current = {
      async show(a, hex, amount) {
        const mine = ++stamp;
        try {
          const [f, b] = await Promise.all([artTexture(a.front, a.w, a.h, low ? 810 : 1080), artTexture(a.back, a.w, a.h, 720)]);
          if (mine !== stamp) { f.dispose(); b.dispose(); return; }
          const put = () => { card.setArt(f, b, { tone: hex, foil: amount, aspect: a.w / a.h }); colour(hex); };
          gsap.killTweensOf([spin.rotation, spin.position, spin.scale, card.sweep, card.flash, stadium.cheer, stadium.lights]);
          if (still) { put(); paint(); return; }
          const tl = gsap.timeline();
          if (first) {
            put();
            stadium.lights.value = 0.15;
            tl.fromTo(spin.position, { y: 7.5 }, { y: SPOT.y, duration: 1.15, ease: "power3.out" }, 0)
              .fromTo(spin.rotation, { y: -Math.PI * 3.5, x: 0.35 }, { y: 0, x: 0, duration: 1.7, ease: "power3.out" }, 0)
              .to(stadium.lights, { value: 1, duration: 0.9, ease: "power2.out" }, 0.55)
              .fromTo(stadium.cheer, { value: 1 }, { value: 0, duration: 2.6, ease: "power1.in" }, 0.6)
              .fromTo(card.flash, { value: 0.8 }, { value: 0, duration: 0.7 }, 0.65);
          } else {
            // The intro may have been cut short, so finish what it was doing too.
            tl.to(spin.position, { y: SPOT.y, duration: 0.5, ease: "power3.out" }, 0)
              .to(stadium.lights, { value: 1, duration: 0.5 }, 0)
              .to(spin.rotation, { x: 0, duration: 0.4 }, 0)
              .to(spin.rotation, { y: Math.PI / 2, duration: 0.2, ease: "power2.in" }, 0)
              .add(() => { put(); spin.rotation.y = -Math.PI / 2; })
              .to(spin.rotation, { y: 0, duration: 0.75, ease: "back.out(1.5)" })
              .fromTo(card.flash, { value: 0.55 }, { value: 0, duration: 0.5 }, 0.2)
              .fromTo(stadium.cheer, { value: 0.7 }, { value: 0, duration: 1.6 }, 0.2);
          }
          tl.fromTo(card.sweep, { value: -0.4 }, { value: 1.7, duration: 1.1, ease: "power1.inOut" }, first ? 1.15 : 0.4);
          first = false;
        } catch {
          setFlat(true);
        }
      },
      words: (w) => { stadium.setBoards(w); if (still) paint(); },
      turn(t) {
        const near = Math.round((turn - (t ? Math.PI : 0)) / (Math.PI * 2)) * Math.PI * 2 + (t ? Math.PI : 0);
        face.back = near;
        if (still) { turn = near; hand.rotation.y = near; paint(); }
      },
    };

    const canvas = gl.domElement;
    const onDown = (e: PointerEvent) => { down = { x: e.clientX, y: e.clientY, moved: false, id: e.pointerId }; };
    const onMove = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect(), p = latest.current.place(r.width, r.height);
      if (down) {
        const dx = e.clientX - down.x;
        if (!down.moved && Math.abs(dx) > 5) { down.moved = true; canvas.setPointerCapture(down.id); }
        if (down.moved) { turn += dx * 0.011; face.back = turn; vel.y = dx * 0.011; down.x = e.clientX; if (still) { hand.rotation.y = turn; paint(); } }
      } else if (e.pointerType === "mouse") {
        want.y = THREE.MathUtils.clamp(((e.clientX - r.left) / r.width - p.x) * 1.3, -0.55, 0.55);
        want.x = THREE.MathUtils.clamp(((e.clientY - r.top) / r.height - p.y) * 0.75, -0.35, 0.35);
      }
    };
    const onUp = (e: PointerEvent) => {
      if (!down) return;
      const r = canvas.getBoundingClientRect(), p = latest.current.place(r.width, r.height);
      const inside = Math.abs((e.clientX - r.left) / r.width - p.x) * r.width < p.size * r.height * 0.36 && Math.abs((e.clientY - r.top) / r.height - p.y) < p.size / 2;
      const turns = down.moved ? Math.round((turn + vel.y * 9) / Math.PI) : inside && e.type === "pointerup" ? Math.round(face.back / Math.PI) + 1 : Math.round(face.back / Math.PI);
      down = null;
      face.back = turns * Math.PI;
      if (still) { turn = face.back; hand.rotation.y = turn; paint(); }
      latest.current.onTurn?.(Math.abs(turns % 2) === 1);
    };
    const onLeave = () => { want.x = want.y = 0; };
    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerup", onUp);
    canvas.addEventListener("pointercancel", onUp);
    canvas.addEventListener("pointerleave", onLeave);

    const paint = () => gl.render(scene, cam);
    let raf = 0, on = true, last = 0;
    const io = new IntersectionObserver(([e]) => { on = e.isIntersecting; });
    io.observe(el);
    const loop = (ms: number) => {
      raf = requestAnimationFrame(loop);
      const t = ms / 1000, dt = Math.min(0.05, t - last);
      last = t;
      if (!on) return;
      if (!down) turn += (face.back - turn) * (1 - Math.exp(-dt * 7));
      const k = 1 - Math.exp(-dt * 6), idle = want.x || want.y ? 0 : 1;
      hand.rotation.x += (want.x + idle * Math.sin(t * 0.7) * 0.05 - hand.rotation.x) * k;
      const lean = want.y + idle * Math.sin(t * 0.55) * 0.24;
      card.group.rotation.y += (lean - card.group.rotation.y) * k;
      hand.rotation.y = turn;
      hand.position.y = Math.sin(t * 1.1) * 0.05;
      for (let i = 0; i < N; i++) {
        at[i * 3 + 1] += pace[i] * dt;
        if (at[i * 3 + 1] > 6) at[i * 3 + 1] = 0;
      }
      dust.geometry.attributes.position.needsUpdate = true;
      stadium.update(t);
      card.update(t);
      paint();
    };
    if (still) paint();
    else raf = requestAnimationFrame(loop);

    return () => {
      stamp++;
      api.current = null;
      cancelAnimationFrame(raf);
      gsap.killTweensOf([spin.rotation, spin.position, card.sweep, card.flash, stadium.cheer, stadium.lights]);
      ro.disconnect();
      io.disconnect();
      stadium.dispose();
      card.dispose();
      dust.geometry.dispose();
      (dust.material as THREE.Material).dispose();
      gl.dispose();
      canvas.remove();
    };
  }, []);

  useEffect(() => { if (art) api.current?.show(art, tone, foil); }, [art, tone, foil]);
  useEffect(() => api.current?.words(words), [words]);
  useEffect(() => api.current?.turn(turned), [turned]);

  return (
    <div ref={box} className={"card-scene" + (className ? " " + className : "")} role="img" aria-label={label}>
      {flat && art && <img src={turned ? art.back : art.front} alt="" />}
    </div>
  );
}
