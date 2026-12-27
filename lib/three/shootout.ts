import gsap from "gsap";
import * as THREE from "three";
import type { Kick, ShootoutResult } from "../game/penalties";
import { artTexture, createCard, type Card3, type CardArt } from "./card";
import { createStadium, NIGHT } from "./stadium";

// The film of a shootout. Everything is decided before it starts, so this only
// acts it out: one GSAP timeline for the whole thing, which is what makes the
// speed control and the skip button simple.

const GOAL = { x: 3.66, y: 2.44, z: -52.5 }, SPOT = new THREE.Vector3(0, 0.17, -41.5);
const TALL = 1.95, BALL = 0.17;

export type SceneEvent =
  | { type: "kick"; i: number }
  | { type: "strike"; i: number }
  | { type: "result"; i: number }
  | { type: "replay" }
  | { type: "winner" }
  | { type: "end" };

export interface DuelScene {
  /** Draw the art of these players and put it on their cards. */
  load(cards: { key: string; art: CardArt; tone: string; foil: number }[]): Promise<void>;
  /** The two cards side by side, before anything happens. */
  faceOff(a: string, b: string): void;
  play(r: ShootoutResult, on: (e: SceneEvent) => void): void;
  skip(): void;
  setSpeed(x: number): void;
  dispose(): void;
}
export const cardKey = (side: 0 | 1, login: string) => side + ":" + login.toLowerCase();

interface Shot { x: number; y: number; z: number; tx: number; ty: number; tz: number; w: number; h: number }
type Where = "behind" | "low" | "net" | "hero" | "face";

const linear = (hex: string) => new THREE.Color().setStyle(hex, THREE.LinearSRGBColorSpace);

function buildNet() {
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  const patch = (nu: number, nv: number, f: (u: number, v: number) => [number, number, number], su: number, sv: number) => {
    const base = pos.length / 3;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { pos.push(...f(i / nu, j / nv)); uv.push((i / nu) * su, (j / nv) * sv); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = base + j * (nu + 1) + i, b = a + nu + 1;
      idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
  };
  const depth = (v: number) => GOAL.z - 2 + v * 0.9, W = GOAL.x, H = GOAL.y;
  patch(52, 20, (u, v) => [(u * 2 - 1) * W, v * H, depth(v)], W * 2, H * 1.05);
  patch(52, 8, (u, v) => [(u * 2 - 1) * W, H, GOAL.z - 1.1 * (1 - v)], W * 2, 1.1);
  for (const s of [-1, 1]) patch(12, 16, (u, v) => [s * W, v * H, GOAL.z + (depth(v) - GOAL.z) * u], 2, H);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  const u = { uHit: { value: new THREE.Vector3() }, uPush: { value: 0 }, uTone: { value: new THREE.Color("#fff") }, uGlow: { value: 0 } };
  const m = new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      uniform vec3 uHit; uniform float uPush; varying vec2 vU; varying float vN;
      void main() {
        vU = uv; vec3 p = position; float d = distance(p, uHit);
        float n = exp(-d * d * 0.55); vN = exp(-d * d * 0.35);
        p += vec3(sign(uHit.x) * 0.12, 0.1, -1.0) * uPush * n;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vU; varying float vN; uniform vec3 uTone; uniform float uGlow;
      void main() {
        vec2 g = abs(fract(vU / 0.17) - 0.5), w = fwidth(vU / 0.17);
        vec2 l = smoothstep(vec2(0.445) - w * 1.2, vec2(0.48), g);
        float a = max(l.x, l.y);
        a = mix(a, 0.3, smoothstep(0.35, 0.8, max(w.x, w.y)));
        vec3 c = mix(vec3(0.86, 0.91, 1.0), uTone * 1.5 + 0.25, uGlow * vN);
        gl_FragColor = vec4(c, a * (0.5 + 0.5 * uGlow * vN));
      }`,
  });
  const mesh = new THREE.Mesh(g, m);
  mesh.frustumCulled = false;
  return { mesh, u };
}

function buildFrame() {
  const g = new THREE.Group();
  const m = new THREE.ShaderMaterial({
    vertexShader: `varying vec3 vN; void main(){ vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `varying vec3 vN; void main(){ gl_FragColor = vec4(vec3(0.62,0.68,0.82) + 0.38 * max(0.0, dot(normalize(vN), normalize(vec3(0.3,0.7,0.8)))), 1.0); }`,
  });
  const r = 0.07, post = new THREE.CylinderGeometry(r, r, GOAL.y + r, 14), bar = new THREE.CylinderGeometry(r, r, GOAL.x * 2 + r * 4, 14).rotateZ(Math.PI / 2);
  for (const s of [-1, 1]) {
    const p = new THREE.Mesh(post, m);
    p.position.set(s * (GOAL.x + r), (GOAL.y + r) / 2, GOAL.z);
    g.add(p);
  }
  const b = new THREE.Mesh(bar, m);
  b.position.set(0, GOAL.y + r, GOAL.z);
  g.add(b);
  return g;
}

function buildBall() {
  const f = (1 + Math.sqrt(5)) / 2, v: string[] = [];
  for (const [a, b] of [[1, f], [1, -f], [-1, f], [-1, -f]]) v.push(`vec3(0.,${a.toFixed(1)},${b.toFixed(4)})`, `vec3(${a.toFixed(1)},${b.toFixed(4)},0.)`, `vec3(${b.toFixed(4)},0.,${a.toFixed(1)})`);
  return new THREE.Mesh(
    new THREE.SphereGeometry(BALL, 40, 28),
    new THREE.ShaderMaterial({
      vertexShader: `varying vec3 vL, vN; void main(){ vL = normalize(position); vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: /* glsl */ `
        varying vec3 vL, vN;
        void main() {
          float a = 0.0, b = 0.0; vec3 n = normalize(vL);
          ${v.map((x) => `{ float d = dot(n, normalize(${x})); if (d > a) { b = a; a = d; } else if (d > b) b = d; }`).join("\n")}
          float patchy = smoothstep(0.93, 0.945, a), seam = (1.0 - smoothstep(0.0, 0.03, a - b)) * 0.45;
          vec3 c = mix(vec3(0.97), vec3(0.06, 0.07, 0.15), max(patchy, seam));
          float l = 0.5 + 0.5 * dot(normalize(vN), normalize(vec3(0.25, 0.9, 0.35)));
          gl_FragColor = vec4(c * (0.42 + 0.68 * l), 1.0);
        }`,
    }),
  );
}

function shadowTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!, r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, "rgba(0,0,0,.8)");
  r.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

/** Where the ball is: k runs from the spot to the goal line, m from there on. */
function ballAt(q: Kick, k: number, m: number, out: THREE.Vector3) {
  const ex = q.aim.x * GOAL.x * (q.outcome === "post" && Math.abs(q.aim.x) === 1 ? 1 : 0.97), ey = BALL + q.aim.y * (GOAL.y - BALL);
  const side = Math.sign(q.aim.x) || 1;
  if (m <= 0) {
    const arc = Math.sin(Math.PI * k);
    return out.set(ex * k - side * arc * 0.55, SPOT.y + (ey - SPOT.y) * k + arc * 0.42, SPOT.z + (GOAL.z - SPOT.z) * k);
  }
  const fall = (from: number, t: number) => {
    // Free fall, then two smaller bounces.
    let y = from - BALL, v = 0, left = t;
    const g = 9.8;
    for (let i = 0; i < 3; i++) {
      const hit = (v + Math.sqrt(v * v + 2 * g * y)) / g;
      if (left <= hit) return BALL + Math.max(0, y + v * left - 0.5 * g * left * left);
      left -= hit;
      v = Math.sqrt(2 * g * y + v * v) * 0.48;
      y = 0;
    }
    return BALL;
  };
  const t = m * 1.3;
  if (q.outcome === "goal") {
    const deep = 1 - Math.exp(-t * 9), back = Math.max(0, t - 0.28) * 0.8;
    return out.set(ex * (1 + 0.04 * deep), fall(ey, Math.max(0, t - 0.12)), GOAL.z - 1.75 * deep + Math.min(0.6, back));
  }
  if (q.outcome === "save") return out.set(ex + side * t * 3.4, fall(ey + 0.25, t), GOAL.z + 0.45 + t * 4.2);
  if (q.outcome === "post") return out.set(ex - side * t * 2.1, fall(ey, t), GOAL.z + t * 7);
  return out.set(ex * (1 + t * 0.55), ey + t * (q.aim.y > 1 ? 2.4 : 0.5), GOAL.z - t * 13);
}

export function createDuelScene(el: HTMLElement, o: { tones: [string, string]; words: string; low: boolean }): DuelScene {
  const gl = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  gl.setPixelRatio(Math.min(devicePixelRatio || 1, o.low ? 1.75 : 2));
  gl.outputColorSpace = THREE.LinearSRGBColorSpace;
  gl.setClearColor(linear(NIGHT));
  el.append(gl.domElement);
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, 0.1, 400);
  const stadium = createStadium({ tone: o.tones[0], words: o.words, low: o.low });
  const net = buildNet(), frame = buildFrame(), ball = buildBall(), dark = shadowTexture();
  scene.add(stadium.group, net.mesh, frame, ball);
  const shade = (s: number) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: dark, transparent: true, depthWrite: false }));
    m.scale.setScalar(s);
    m.position.y = 0.012;
    scene.add(m);
    return m;
  };
  const ballShade = shade(0.8), shades = [shade(2), shade(2)];

  // The ball's tail: where it has just been, fading.
  const TAIL = 46, tail = new Float32Array(TAIL * 3), age = new Float32Array(TAIL).map((_, i) => i / TAIL);
  const tailGeo = new THREE.BufferGeometry();
  tailGeo.setAttribute("position", new THREE.BufferAttribute(tail, 3));
  tailGeo.setAttribute("age", new THREE.BufferAttribute(age, 1));
  const tailU = { uTone: { value: linear(o.tones[0]) }, uOn: { value: 0 }, uPx: { value: 1 } };
  const comet = new THREE.Points(tailGeo, new THREE.ShaderMaterial({
    uniforms: tailU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute float age; varying float vA; uniform float uPx; void main(){ vA = 1.0 - age; vec4 mv = modelViewMatrix * vec4(position,1.0); gl_PointSize = uPx * 0.42 * (0.25 + 0.75 * vA) / -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying float vA; uniform vec3 uTone; uniform float uOn; void main(){ float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(mix(uTone, vec3(1.0), vA * 0.5), smoothstep(0.5, 0.0, d) * vA * vA * 0.42 * uOn); }`,
  }));
  comet.frustumCulled = false;
  scene.add(comet);

  // Turf, sparks: one burst at a time is enough.
  const BITS = 90, bits = new Float32Array(BITS * 3), dir = new Float32Array(BITS * 3);
  const bitU = { uTone: { value: linear("#ffffff") }, uT: { value: 1 }, uPx: { value: 1 } };
  const bitGeo = new THREE.BufferGeometry();
  bitGeo.setAttribute("position", new THREE.BufferAttribute(bits, 3));
  bitGeo.setAttribute("dir", new THREE.BufferAttribute(dir, 3));
  const burst = new THREE.Points(bitGeo, new THREE.ShaderMaterial({
    uniforms: bitU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec3 dir; uniform float uT, uPx; varying float vA; void main(){ vA = 1.0 - uT; vec3 p = position + dir * (1.0 - exp(-uT * 3.0)) + vec3(0.0, -uT * uT * 1.6, 0.0); vec4 mv = modelViewMatrix * vec4(p,1.0); gl_PointSize = uPx * 0.07 / -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying float vA; uniform vec3 uTone; void main(){ float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(uTone, smoothstep(0.5, 0.1, d) * vA); }`,
  }));
  burst.frustumCulled = false;
  scene.add(burst);
  const spray = (at: THREE.Vector3, tone: string, reach: number) => {
    for (let i = 0; i < BITS; i++) {
      bits.set([at.x, at.y, at.z], i * 3);
      const a = Math.random() * 6.283, r = Math.random() * reach;
      dir.set([Math.cos(a) * r, Math.random() * reach * 0.9, Math.sin(a) * r * 0.7], i * 3);
    }
    bitGeo.attributes.position.needsUpdate = bitGeo.attributes.dir.needsUpdate = true;
    bitU.uTone.value.copy(linear(tone));
    gsap.fromTo(bitU.uT, { value: 0 }, { value: 1, duration: 0.9, ease: "none" });
  };

  // Each developer is one card, whether taking or keeping.
  const rigs = new Map<string, { rig: THREE.Group; card: Card3 }>();
  const rigOf = (key: string) => {
    let r = rigs.get(key);
    if (!r) {
      r = { rig: new THREE.Group(), card: createCard(TALL) };
      r.rig.rotation.order = "YXZ";
      r.rig.visible = false;
      r.rig.add(r.card.group);
      scene.add(r.rig);
      rigs.set(key, r);
    }
    return r;
  };

  const st = { k: 0, m: 0, tail: 0, idle: 0, shake: 0 };
  let kick: Kick | null = null, where: Where = "face", face: [string, string] | null = null;
  const shot: Shot = { x: 0, y: 1.7, z: -33, tx: 0, ty: 1.6, tz: -41, w: 0, h: 5.2 };
  const tall = () => cam.aspect < 0.9;

  const shots: Record<Where, () => Shot> = {
    face: () => ({ x: 0, y: 1.7, z: -33, tx: 0, ty: 1.7, tz: -41, w: 0, h: 5.2 }),
    behind: () => tall() ? { x: 0.8, y: 2.7, z: -29, tx: 0, ty: 0.7, tz: -51, w: 8.8, h: 6 } : { x: 1.5, y: 2.5, z: -29.6, tx: 0, ty: 0.85, tz: -51, w: 10.6, h: 6.5 },
    low: () => tall() ? { x: 3.6, y: 0.6, z: -42.5, tx: 0, ty: 1.1, tz: GOAL.z, w: 6.6, h: 5 } : { x: 6.2, y: 0.5, z: -45.2, tx: 0.2, ty: 1.3, tz: GOAL.z, w: 9.6, h: 4.6 },
    // In portrait, stand where the ball is going so it comes straight at you.
    net: () => tall() ? { x: (kick?.aim.x ?? 0) * 2.3, y: 1.5, z: -57, tx: (kick?.aim.x ?? 0) * 1.3, ty: 1.1, tz: -46, w: 6.4, h: 5 } : ({ x: (kick?.aim.x ?? 0) * -1.5, y: 1.5, z: -56.9, tx: (kick?.aim.x ?? 0) * 0.8, ty: 1.0, tz: -46, w: 12.5, h: 5 }),
    hero: () => tall() ? { x: 0, y: 1.5, z: -33, tx: 0, ty: 1.05, tz: -41, w: 0, h: 5.4 } : { x: 0, y: 1.5, z: -33, tx: -1.9, ty: 1.75, tz: -41, w: 0, h: 4.1 },
  };
  const aimCam = () => {
    const j = st.shake ? (Math.random() - 0.5) * st.shake : 0, l = st.shake ? (Math.random() - 0.5) * st.shake : 0;
    cam.position.set(shot.x + j, shot.y + l, shot.z);
    const d = Math.hypot(shot.x - shot.tx, shot.y - shot.ty, shot.z - shot.tz);
    const need = Math.max(shot.h, shot.w / cam.aspect);
    cam.fov = Math.min(82, (2 * Math.atan(need / 2 / d) * 180) / Math.PI);
    cam.lookAt(shot.tx, shot.ty, shot.tz);
    cam.updateProjectionMatrix();
    tailU.uPx.value = bitU.uPx.value = gl.domElement.height / (2 * Math.tan((cam.fov * Math.PI) / 360));
  };
  const layFace = () => {
    if (!face) return;
    const s = shots.face(), high = s.h, wide = high * cam.aspect, narrow = tall();
    const size = narrow ? 0.29 : Math.min(0.56, (0.27 * wide) / 0.71 / high), y = narrow ? 0.235 : 0.4, x = narrow ? 0.255 : 0.2;
    face.forEach((key, i) => {
      const { rig } = rigOf(key), sign = i ? 1 : -1;
      rig.visible = true;
      rig.scale.setScalar((size * high) / TALL);
      rig.position.set(sign * (0.5 - x) * wide, s.ty + (0.5 - y) * high, -41);
      rig.rotation.set(0, -sign * (narrow ? 0.24 : 0.4), 0);
    });
  };
  const size = () => {
    const w = el.clientWidth || 1, h = el.clientHeight || 1;
    gl.setSize(w, h);
    cam.aspect = w / h;
    // Where the page header covers the top of the scene, everything sits a little lower.
    const head = parseFloat(getComputedStyle(el).getPropertyValue("--top")) || 0;
    cam.setViewOffset(w, h, 0, -head * 0.75, w, h);
    Object.assign(shot, shots[where]());
    if (where === "face") layFace();
  };
  size();
  const ro = new ResizeObserver(size);
  ro.observe(el);

  const here = new THREE.Vector3(), before = new THREE.Vector3();
  let raf = 0, on = true, last = 0, time = 0;
  const io = new IntersectionObserver(([e]) => { on = e.isIntersecting; });
  io.observe(el);
  const loop = (ms: number) => {
    raf = requestAnimationFrame(loop);
    const dt = Math.min(0.05, ms / 1000 - last);
    last = ms / 1000;
    if (!on) return;
    time += dt;
    ball.visible = ballShade.visible = !!kick;
    if (kick) {
      before.copy(here);
      ballAt(kick, st.k, st.m, here);
      ball.position.copy(here);
      const step = before.distanceTo(here);
      if (step < 3) { ball.rotation.x -= step * 2.4; ball.rotation.y += step * 1.1 * Math.sign(kick.aim.x || 1); }
      ballShade.position.set(here.x, 0.012, here.z);
      (ballShade.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - here.y / 3);
      if (st.tail && step < 4) {
        // Fill the gap since the last frame so a fast ball leaves a solid tail.
        const n = Math.min(12, 1 + Math.floor(step / 0.09));
        tail.copyWithin(n * 3, 0, (TAIL - n) * 3);
        for (let i = 0; i < n; i++) {
          const f = 1 - i / n;
          tail.set([before.x + (here.x - before.x) * f, before.y + (here.y - before.y) * f, before.z + (here.z - before.z) * f], i * 3);
        }
      } else for (let i = 0; i < TAIL; i++) tail.set([here.x, here.y, here.z], i * 3);
      tailGeo.attributes.position.needsUpdate = true;
    }
    tailU.uOn.value = st.tail;
    let n = 0;
    for (const { rig, card } of rigs.values()) {
      if (!rig.visible) continue;
      card.update(time);
      card.group.rotation.y = st.idle * Math.sin(time * 0.8 + n * 1.7) * 0.2;
      card.group.position.y = st.idle * Math.sin(time * 1.2 + n) * 0.03;
      const s = shades[n++];
      if (s) { s.visible = true; s.position.set(rig.position.x, 0.014 + n * 0.002, rig.position.z); s.scale.set(1.9 * rig.scale.x, 1, 1.1); (s.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - Math.max(0, rig.position.y - 0.9) / 2.4); }
    }
    for (; n < shades.length; n++) shades[n].visible = false;
    aimCam();
    stadium.update(time);
    gl.render(scene, cam);
  };
  raf = requestAnimationFrame(loop);

  let film: gsap.core.Timeline | null = null, speed = 1, finish: (() => void) | null = null, dead = false;
  const cut = (tl: gsap.core.Timeline, to: Where, at: string | number) => {
    tl.call(() => { where = to; Object.assign(shot, shots[to]()); }, undefined, at);
  };
  const tone = (hex: string) => {
    stadium.setTone(hex);
    for (const u of [net.u.uTone, tailU.uTone]) u.value.copy(linear(hex));
  };
  const hideAll = () => rigs.forEach((r) => { r.rig.visible = false; });

  return {
    async load(list) {
      await Promise.all(list.map(async (c) => {
        const wide = list.length > 2 ? 560 : o.low ? 760 : 1000;
        const [f, b] = await Promise.all([artTexture(c.art.front, c.art.w, c.art.h, wide), artTexture(c.art.back, c.art.w, c.art.h, Math.min(wide, 640))]);
        if (dead) { f.dispose(); b.dispose(); return; }
        rigOf(c.key).card.setArt(f, b, { tone: c.tone, foil: c.foil, aspect: c.art.w / c.art.h });
      }));
    },
    faceOff(a, b) {
      film?.kill();
      film = null;
      kick = null;
      hideAll();
      face = [a, b];
      where = "face";
      Object.assign(shot, shots.face());
      layFace();
      tone(o.tones[0]);
      stadium.setBoards(o.words);
      st.idle = 1;
      const [x, y] = [rigOf(a), rigOf(b)];
      const go = gsap.timeline();
      [x, y].forEach((r, i) => {
        const sign = i ? 1 : -1;
        go.from(r.rig.position, { x: sign * 9, duration: 0.9, ease: "power4.out" }, i * 0.12)
          .from(r.rig.rotation, { y: sign * 5, duration: 1.15, ease: "power3.out" }, i * 0.12)
          .fromTo(r.card.flash, { value: 0.7 }, { value: 0, duration: 0.6 }, 0.35 + i * 0.12)
          .fromTo(r.card.sweep, { value: -0.4 }, { value: 1.7, duration: 1 }, 0.9 + i * 0.15);
      });
      go.fromTo(stadium.lights, { value: 0.2 }, { value: 1, duration: 0.8 }, 0.1).fromTo(stadium.cheer, { value: 0.9 }, { value: 0, duration: 2 }, 0.4);
      film = go;
    },
    play(r, emit) {
      film?.kill();
      face = null;
      st.idle = 0;
      // The face-off may have been cut short: put everything it was moving back.
      stadium.lights.value = 1;
      stadium.cheer.value = 0;
      rigs.forEach((x) => { x.card.flash.value = 0; x.card.sweep.value = -1; });
      gsap.set(st, { k: 0, m: 0, tail: 0, shake: 0 });
      const tl = gsap.timeline({ paused: true });
      const angles: Where[] = ["behind", "low", "net", "behind", "net", "low"];
      r.kicks.forEach((q, i) => {
        const last_ = i === r.kicks.length - 1, k = `k${i}`;
        const taker = rigOf(cardKey(q.side, q.taker.login)), keeper = rigOf(cardKey(q.side ? 0 : 1, q.keeper.login));
        const T = taker.rig, G = keeper.rig, way = Math.sign(q.dive.x) || 1, from = q.aim.x > 0 ? -1 : 1;
        const angle: Where = last_ ? "behind" : angles[i % angles.length];
        const flight = last_ ? 0.95 : 0.5 - 0.1 * Math.min(1, Math.max(0, (q.taker.stats.phy - 40) / 59));
        const saved = q.outcome === "save", dx = q.dive.x * GOAL.x * (saved ? 0.92 : 0.86), dy = Math.max(0.72, q.dive.y * GOAL.y * 0.92);
        const reset = () => {
          kick = q;
          hideAll();
          T.visible = G.visible = true;
          T.scale.setScalar(1);
          G.scale.setScalar(1);
          net.u.uPush.value = net.u.uGlow.value = 0;
        };
        tl.addLabel(k, i ? "+=0.05" : 0);
        tl.call(() => { reset(); tone(o.tones[q.side]); stadium.setBoards(q.taker.login.toUpperCase()); emit({ type: "kick", i }); }, undefined, k);
        cut(tl, "behind", k);
        tl.set(st, { k: 0, m: 0, tail: 0 }, k)
          .set(T.position, { x: -1, y: 0.98, z: -40.2 }, k).set(T.rotation, { x: 0, y: 0.35, z: 0 }, k)
          .set(G.position, { x: 0, y: 0.99, z: GOAL.z + 0.32 }, k).set(G.rotation, { x: 0, y: 0, z: 0 }, k)
          .from(T.position, { x: -4.4, duration: 0.45, ease: "power3.out", immediateRender: false }, k)
          .fromTo(taker.card.sweep, { value: -0.4 }, { value: 1.7, duration: 0.7, immediateRender: false }, k + "+=0.15")
          // a slow push in while the numbers are read
          .to(shot, { z: "-=0.9", duration: 1.75, ease: "none" }, k + "+=0.02")
          // turn to the goal, back off, run
          .to(T.rotation, { y: Math.PI + from * 0.22, duration: 0.42, ease: "back.inOut(1.4)" }, k + "+=0.8")
          .to(T.position, { x: -1.1, z: -39.1, duration: 0.42, ease: "power2.out" }, k + "+=0.8")
          .to(G.position, { x: 0.35, duration: 0.2, yoyo: true, repeat: 3, ease: "sine.inOut" }, k + "+=0.45")
          .to(G.scale, { y: 0.93, x: 1.05, duration: 0.24, ease: "power2.in" }, k + "+=1.42")
          .to(T.position, { x: -0.42, z: -41.05, duration: 0.52, ease: "power1.in" }, k + "+=1.24")
          .to(T.position, { y: 1.12, duration: 0.13, yoyo: true, repeat: 3, ease: "sine.out" }, k + "+=1.24")
          .to(T.rotation, { x: 0.3, z: 0.12, duration: 0.4, ease: "power2.out" }, k + "+=1.24");
        const hit = k + "h";
        tl.addLabel(hit, k + "+=1.76");
        // the strike: the whole card whips through the ball
        tl.to(T.rotation, { x: -0.62, z: -0.1, duration: 0.13, ease: "power4.in" }, hit + "-=0.1")
          .to(T.rotation, { x: 0, z: 0, duration: 0.5, ease: "elastic.out(1,.6)" }, hit + "+=0.1")
          .to(T.position, { x: -2.9, z: -41.6, duration: 0.55, ease: "power2.out" }, hit + "+=0.06")
          .call(() => { spray(SPOT, "#7fe39a", 1.1); emit({ type: "strike", i }); }, undefined, hit)
          .fromTo(st, { shake: 0.09 }, { shake: 0, duration: 0.25, immediateRender: false }, hit)
          .set(st, { tail: 1 }, hit);
        if (angle !== "behind") cut(tl, angle, hit + "+=0.03");
        else tl.to(shot, { z: "-=2.4", h: "-=1.1", duration: flight * 1.4, ease: "power2.out" }, hit);
        const act = (at: string, dur: number) => {
          tl.fromTo(st, { k: 0 }, { k: 1, duration: dur, ease: "power1.out", immediateRender: false }, at)
            .to(G.position, { x: dx, y: dy, duration: dur * 0.86, ease: "power2.out" }, at + "+=" + dur * 0.16)
            .to(G.rotation, { z: -way * (q.dive.y > 0.55 ? 1.05 : 1.4), x: -0.12, duration: dur * 0.86, ease: "power2.out" }, at + "+=" + dur * 0.16)
            .to(G.scale, { y: 1.13, x: 0.94, duration: dur * 0.7, ease: "power2.out" }, at + "+=" + dur * 0.16)
            .fromTo(st, { m: 0.0001 }, { m: 1, duration: 1.3 * (dur / 0.5) ** 0.6, ease: "none", immediateRender: false }, at + "+=" + dur)
            .to(G.position, { y: 0.72, duration: 0.3, ease: "power2.in" }, at + "+=" + (dur + 0.22))
            .to(G.rotation, { z: -way * 1.5, duration: 0.3 }, at + "+=" + (dur + 0.22))
            .to(G.scale, { y: 1, x: 1, duration: 0.3 }, at + "+=" + (dur + 0.1));
          if (q.outcome === "goal")
            tl.call(() => ballAt(q, 1, 0, net.u.uHit.value).setZ(GOAL.z - 1.6), undefined, at)
              .fromTo(net.u.uPush, { value: 0 }, { value: 0.95, duration: 0.12, ease: "power2.out", immediateRender: false }, at + "+=" + (dur + 0.06))
              .to(net.u.uPush, { value: 0, duration: 1.1, ease: "elastic.out(1,.28)" }, at + "+=" + (dur + 0.18))
              .fromTo(net.u.uGlow, { value: 1 }, { value: 0, duration: 1.1, immediateRender: false }, at + "+=" + (dur + 0.06));
          if (saved) tl.fromTo(keeper.card.flash, { value: 0.75 }, { value: 0, duration: 0.45, immediateRender: false }, at + "+=" + dur);
        };
        act(hit, flight);
        const done = k + "r";
        tl.addLabel(done, `${hit}+=${flight + 0.04}`);
        tl.call(() => {
          const lucky = q.outcome === "goal" ? q.side : q.side ? 0 : 1;
          tone(o.tones[lucky]);
          stadium.setBoards(q.outcome === "goal" ? `GOAL  ${q.taker.login.toUpperCase()}` : saved ? `SAVED  ${q.keeper.login.toUpperCase()}` : "NO GOAL");
          spray(ballAt(q, 1, 0, new THREE.Vector3()), q.outcome === "post" ? "#ffffff" : o.tones[lucky], q.outcome === "miss" ? 0.01 : 2.2);
          emit({ type: "result", i });
        }, undefined, done)
          .fromTo(stadium.cheer, { value: 1 }, { value: 0, duration: 1.5, ease: "power1.in", immediateRender: false }, done)
          .fromTo(stadium.lights, { value: q.outcome === "goal" ? 1.7 : 0.6 }, { value: 1, duration: 0.7, immediateRender: false }, done)
          .fromTo(st, { shake: q.outcome === "miss" ? 0 : 0.1 }, { shake: 0, duration: 0.4, immediateRender: false }, done)
          .to({}, { duration: 0.95 }, done);
        if (last_) {
          const again = "again";
          tl.addLabel(again, done + "+=1.15");
          tl.call(() => emit({ type: "replay" }), undefined, again);
          cut(tl, "net", again);
          tl.set(st, { k: 0, m: 0, tail: 0 }, again).set(st, { tail: 1 }, again + "+=0.05")
            .set(G.position, { x: 0, y: 0.99, z: GOAL.z + 0.32 }, again).set(G.rotation, { x: 0, y: 0, z: 0 }, again)
            .set(T.position, { x: -0.5, y: 1, z: -42 }, again);
          act(again, 1.5);
          tl.to({}, { duration: 0.75 }, again + "+=1.6");
        }
      });
      tl.addLabel("end");
      const w = r.kicks.find((q) => q.side === r.winner)!, W = rigOf(cardKey(r.winner, w.taker.login));
      tl.call(() => {
        kick = null;
        hideAll();
        W.rig.visible = true;
        W.rig.rotation.set(0, 0, 0);
        st.idle = 1;
        tone(o.tones[r.winner]);
        stadium.setBoards(`${w.taker.login.toUpperCase()} WINS`);
        emit({ type: "winner" });
      }, undefined, "end");
      cut(tl, "hero", "end");
      tl.set(st, { shake: 0, tail: 0 }, "end")
        .fromTo(W.rig.position, { x: 0, y: -1.8, z: -41 }, { y: () => (tall() ? 1.82 : 1.8), duration: 1.5, ease: "power3.out", immediateRender: false }, "end")
        .fromTo(W.rig.rotation, { y: -Math.PI * 5 }, { y: 0.12, duration: 2, ease: "power3.out", immediateRender: false }, "end")
        .fromTo(W.rig.scale, { x: 1.1, y: 1.1, z: 1.1 }, { x: () => (tall() ? 1.12 : 1.5), y: () => (tall() ? 1.12 : 1.5), z: 1.5, duration: 1.7, ease: "power2.out", immediateRender: false }, "end")
        .fromTo(W.card.flash, { value: 0.9 }, { value: 0, duration: 1.1, immediateRender: false }, "end+=0.25")
        .fromTo(stadium.cheer, { value: 1 }, { value: 0.35, duration: 3, immediateRender: false }, "end")
        .fromTo(stadium.lights, { value: 0.3 }, { value: 1.15, duration: 0.9, immediateRender: false }, "end")
        .fromTo(W.card.sweep, { value: -0.4 }, { value: 1.7, duration: 1.2, immediateRender: false }, "end+=1.5")
        .call(() => emit({ type: "end" }), undefined, "end+=1.9");
      film = tl;
      finish = () => { tl.pause(); tl.seek("end-=0.001", true); tl.play(); };
      tl.timeScale(speed).play(0);
    },
    skip: () => finish?.(),
    setSpeed(x) {
      speed = x;
      if (film) film.timeScale(x);
    },
    dispose() {
      dead = true;
      film?.kill();
      gsap.killTweensOf([bitU.uT, st, shot]);
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      rigs.forEach((r) => r.card.dispose());
      stadium.dispose();
      scene.traverse((x) => {
        const m = x as THREE.Mesh;
        m.geometry?.dispose();
        (m.material as THREE.Material | undefined)?.dispose?.();
      });
      dark.dispose();
      gl.dispose();
      gl.domElement.remove();
    },
  };
}
