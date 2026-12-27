import * as THREE from "three";

// A floodlit ground at night. The pitch lies on y = 0 in metres, centred on the
// origin, with goals on the z = -52.5 and z = 52.5 lines. Everything is drawn by
// small shaders so it stays one draw call per part.
export const NIGHT = "#070a18";
export const PITCH = { w: 68, l: 105 };

const FOG = /* glsl */ `
uniform vec3 uFog;
float fogAt(float d) { return 1.0 - exp(-pow(d * 0.0085, 1.6)); }`;

const superellipse = (t: number, a: number, b: number): [number, number] => {
  const c = Math.cos(t), s = Math.sin(t), n = 2 / 3.4;
  return [Math.sign(c) * Math.abs(c) ** n * a, Math.sign(s) * Math.abs(s) ** n * b];
};

/** The same outline walked at an even pace, so seats and lettering are not
 *  squeezed into the corners. t runs from 0 to 1. */
function track(a: number, b: number) {
  const N = 720, at = [0], pts = Array.from({ length: N + 1 }, (_, i) => superellipse((i / N) * Math.PI * 2, a, b));
  for (let i = 1; i <= N; i++) at.push(at[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  return (t: number): [number, number] => {
    const want = (t % 1) * at[N];
    let lo = 0, hi = N;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (at[m] <= want) lo = m; else hi = m; }
    const k = (want - at[lo]) / (at[hi] - at[lo] || 1);
    return [pts[lo][0] + (pts[hi][0] - pts[lo][0]) * k, pts[lo][1] + (pts[hi][1] - pts[lo][1]) * k];
  };
}

function crowd(count: number, uniforms: Record<string, THREE.IUniform>) {
  const rows = Array.from({ length: 35 }, (_, r) => track(43 + r * 0.95, 62 + r * 0.95));
  const pos = new Float32Array(count * 3), seed = new Float32Array(count * 2);
  for (let i = 0; i < count; i++) {
    const row = Math.floor(Math.pow(Math.random(), 0.85) * 34);
    const [x, z] = rows[row](Math.random());
    pos[i * 3] = x + (Math.random() - 0.5) * 0.5;
    pos[i * 3 + 1] = 1.7 + row * 0.42 + (row > 16 ? 1.9 : 0) + Math.random() * 0.16;
    pos[i * 3 + 2] = z + (Math.random() - 0.5) * 0.5;
    seed[i * 2] = Math.random();
    seed[i * 2 + 1] = Math.random();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("seed", new THREE.BufferAttribute(seed, 2));
  const m = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute vec2 seed; uniform float uTime, uSize, uCheer; varying vec3 vC; varying float vA; uniform vec3 uTone; ${FOG}
      void main() {
        vec3 p = position;
        p.y += uCheer * abs(sin(uTime * 9.0 + seed.x * 40.0)) * 0.55;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        float phone = step(0.965, seed.x);
        float blink = pow(max(0.0, sin(uTime * (0.35 + seed.y * 1.3) + seed.x * 90.0)), 26.0);
        float camera = step(0.965 - uCheer * 0.2, seed.y) * pow(max(0.0, sin(uTime * 2.3 + seed.x * 300.0)), 60.0);
        vec3 shirt = mix(vec3(0.26, 0.31, 0.56), uTone, step(0.5, seed.y) * 0.8) * (0.28 + 0.62 * fract(seed.x * 7.3));
        vC = shirt + phone * vec3(0.85, 0.92, 1.0) * (0.25 + 0.75 * blink) + camera * vec3(2.4);
        vA = 1.0 - fogAt(-mv.z) * 0.55;
        gl_PointSize = uSize * (1.0 + phone * 0.6 + camera * 2.4) / -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vC; varying float vA;
      void main() { float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(vC, smoothstep(0.5, 0.08, d) * vA); }`,
  });
  const p = new THREE.Points(g, m);
  p.frustumCulled = false;
  return p;
}

function ribbon(a: number, b: number, y: number, h: number, material: THREE.Material, repeat: number) {
  const N = 300, path = track(a, b), pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let i = 0; i <= N; i++) {
    const [x, z] = path(i / N === 1 ? 0 : i / N);
    pos.push(x, y, z, x, y + h, z);
    uv.push((i / N) * repeat, 0, (i / N) * repeat, 1);
    if (i < N) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return new THREE.Mesh(g, material);
}

function boardTexture() {
  const c = document.createElement("canvas");
  c.width = 2048;
  c.height = 64;
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return {
    texture: t,
    write(words: string) {
      const g = c.getContext("2d")!;
      const family = getComputedStyle(document.body).fontFamily;
      g.fillStyle = "#000";
      g.fillRect(0, 0, 2048, 64);
      g.fillStyle = "#fff";
      g.font = `900 46px ${family}`;
      g.textBaseline = "middle";
      const unit = g.measureText(words).width + 110, n = Math.max(1, Math.round(2048 / unit));
      for (let i = 0; i < n; i++) g.fillText(words, (i * 2048) / n + 40, 35, 2048 / n - 60);
      t.needsUpdate = true;
    },
  };
}

function glow() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!, r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, "rgba(255,255,255,1)");
  r.addColorStop(0.12, "rgba(235,242,255,.75)");
  r.addColorStop(0.4, "rgba(170,195,255,.16)");
  r.addColorStop(1, "rgba(120,150,255,0)");
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

export interface Stadium {
  group: THREE.Group;
  /** Call once a frame with the time in seconds. */
  update(t: number): void;
  setTone(hex: string): void;
  /** What the LED boards around the pitch say. */
  setBoards(words: string): void;
  /** 0 calm, 1 everybody jumping with cameras going off. Animate it with GSAP. */
  cheer: { value: number };
  /** Floodlight strength, 1 is normal. */
  lights: { value: number };
  dispose(): void;
}

export function createStadium(o: { tone: string; words?: string; low?: boolean }): Stadium {
  const group = new THREE.Group();
  const shared = {
    uTime: { value: 0 }, uTone: { value: new THREE.Color().setStyle(o.tone, THREE.LinearSRGBColorSpace) },
    uFog: { value: new THREE.Color().setStyle(NIGHT, THREE.LinearSRGBColorSpace) }, uCheer: { value: 0 }, uLights: { value: 1 },
    uSize: { value: o.low ? 400 : 480 },
  };

  const pitch = new THREE.Mesh(
    new THREE.PlaneGeometry(150, 190).rotateX(-Math.PI / 2),
    new THREE.ShaderMaterial({
      uniforms: shared,
      vertexShader: `varying vec2 vP; varying float vD; void main(){ vP = position.xz; vec4 mv = modelViewMatrix * vec4(position,1.0); vD = -mv.z; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: /* glsl */ `
        varying vec2 vP; varying float vD; uniform vec3 uTone; uniform float uTime, uLights; ${FOG}
        float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
        float line(float d, float w) { float a = fwidth(d); return 1.0 - smoothstep(w - a, w + a, abs(d)); }
        float box(vec2 p, vec2 b) { vec2 q = abs(p) - b; return max(q.x, q.y); }
        void main() {
          vec2 p = vP; float in_ = step(abs(p.x), 38.0) * step(abs(p.y), 57.0);
          vec2 cell = p / 0.875; vec2 id = floor(cell); vec2 f = abs(fract(cell) - 0.5);
          float n = hash(id), sq = smoothstep(0.5, 0.46, max(f.x, f.y));
          sq = mix(0.85, sq, smoothstep(26.0, 6.0, vD));
          float band = step(0.5, fract(p.y / 10.5));
          vec3 g = mix(vec3(0.045, 0.27, 0.13), vec3(0.055, 0.33, 0.155), band);
          g *= 0.92 + 0.16 * step(0.72, n) + 0.24 * step(0.93, n);
          g *= 0.8 + 0.2 * sq;
          float l = line(box(p, vec2(34.0, 52.5)), 0.07) + line(p.y, 0.07) * step(abs(p.x), 34.0) + line(length(p) - 9.15, 0.07);
          vec2 e = vec2(p.x, 52.5 - abs(p.y));
          l += line(box(e - vec2(0.0, 8.25), vec2(20.15, 8.25)), 0.07) + line(box(e - vec2(0.0, 2.75), vec2(9.16, 2.75)), 0.07);
          l += (1.0 - smoothstep(0.16, 0.22, length(e - vec2(0.0, 11.0)))) + (1.0 - smoothstep(0.2, 0.28, length(p)));
          vec3 c = mix(g, vec3(0.92, 0.97, 1.0), clamp(l, 0.0, 1.0) * 0.85);
          c *= (0.55 + 0.75 * exp(-dot(p, p) / 2600.0)) * uLights;
          c += uTone * 0.09 * exp(-pow((34.0 + 3.0 - abs(p.x)) * 0.35, 2.0));
          c = mix(vec3(0.02, 0.03, 0.07), c, in_);
          gl_FragColor = vec4(mix(c, uFog, fogAt(vD) * 0.85), 1.0);
        }`,
    }),
  );
  group.add(pitch);

  const shell = new THREE.ShaderMaterial({
    uniforms: shared, side: THREE.DoubleSide,
    vertexShader: `varying vec2 vU; varying float vD; void main(){ vU = uv; vec4 mv = modelViewMatrix * vec4(position,1.0); vD = -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying vec2 vU; uniform vec3 uTone; void main(){ gl_FragColor = vec4(mix(vec3(0.026,0.036,0.09), vec3(0.05,0.07,0.17), vU.y) + uTone * 0.03 * vU.y, 1.0); }`,
  });
  // The back of the stands, then the roof edge with its strip of light.
  group.add(ribbon(78, 97, 0, 21.4, shell, 1));
  const strip = new THREE.ShaderMaterial({
    uniforms: shared, side: THREE.DoubleSide,
    vertexShader: `void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `uniform vec3 uTone; uniform float uLights; void main(){ gl_FragColor = vec4(mix(vec3(0.8,0.88,1.0), uTone, 0.55) * uLights, 1.0); }`,
  });
  group.add(ribbon(75, 94, 21, 0.3, strip, 1), ribbon(58.6, 77.6, 9.6, 0.14, strip, 1));

  const people = crowd(o.low ? 17000 : 40000, shared);
  group.add(people);

  const board = boardTexture();
  board.write(o.words ?? "COMMIT XI");
  const led = new THREE.ShaderMaterial({
    uniforms: { ...shared, uMap: { value: board.texture } }, side: THREE.DoubleSide,
    vertexShader: `varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: /* glsl */ `
      varying vec2 vU; uniform sampler2D uMap; uniform vec3 uTone; uniform float uTime;
      void main() {
        float w = texture2D(uMap, vec2(-vU.x + uTime * 0.012, vU.y)).r;
        if (!gl_FrontFacing) w = texture2D(uMap, vec2(vU.x + uTime * 0.012, vU.y)).r;
        vec3 c = mix(uTone * 0.34, vec3(1.0), w);
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  group.add(ribbon(38.5, 57.5, 0, 1.15, led, 5));

  const flare = glow(), lamps: THREE.Sprite[] = [];
  for (const [x, z] of [[-34, -90], [34, -90], [-34, 90], [34, 90], [-72, 0], [72, 0]] as const) {
    for (let i = -1; i <= 1; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: flare, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.85 }));
      s.position.set(x + (z ? i * 4.5 : 0), 21.5, z + (z ? 0 : i * 4.5));
      s.scale.setScalar(17);
      lamps.push(s);
      group.add(s);
    }
  }

  return {
    group,
    update(t) {
      shared.uTime.value = t;
      for (const s of lamps) (s.material as THREE.SpriteMaterial).opacity = Math.min(1, 0.85 * shared.uLights.value);
    },
    setTone: (hex) => void shared.uTone.value.setStyle(hex, THREE.LinearSRGBColorSpace),
    setBoards: board.write,
    cheer: shared.uCheer,
    lights: shared.uLights,
    dispose() {
      group.traverse((x) => {
        const m = x as THREE.Mesh;
        m.geometry?.dispose();
        (m.material as THREE.Material | undefined)?.dispose?.();
      });
      board.texture.dispose();
      flare.dispose();
    },
  };
}
