import * as THREE from "three";

// A player card you can turn over. The faces are the same SVG art used
// everywhere else, drawn to a texture; the shader adds the foil. Its thickness is
// a stack of cut-outs of the art, so any outline works, the FIFA shield included.
export interface CardArt {
  /** SVG data URLs with every image inlined. */
  front: string;
  back: string;
  w: number;
  h: number;
}
/** How much foil a card carries, by rating. */
export const foilFor = (ovr: number) => (ovr >= 89 ? 1 : ovr >= 83 ? 0.78 : ovr >= 75 ? 0.55 : 0.38);

export async function artTexture(src: string, w: number, h: number, width = 1080) {
  const img = new Image();
  img.src = src;
  await img.decode();
  const c = document.createElement("canvas");
  c.width = width;
  c.height = Math.round((width * h) / w);
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 8;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

const VERT = /* glsl */ `
varying vec2 vU; varying vec3 vV;
void main() {
  vU = uv;
  vec4 w = modelMatrix * vec4(position, 1.0);
  vec3 v = normalize(cameraPosition - w.xyz);
  mat3 m = mat3(normalize(modelMatrix[0].xyz), normalize(modelMatrix[1].xyz), normalize(modelMatrix[2].xyz));
  vV = v * m; // the view direction in the card's own axes
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const FACE = /* glsl */ `
varying vec2 vU; varying vec3 vV;
uniform sampler2D uMap; uniform float uFoil, uSweep, uFlash, uTime, uSide; uniform vec3 uTone;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main() {
  vec4 t = texture2D(uMap, vU);
  if (t.a < 0.5) discard;
  vec3 v = normalize(vV); v.x *= uSide; v.z = abs(v.z);
  float lum = dot(t.rgb, vec3(0.3, 0.59, 0.11));
  // Leave the face alone: foil lives towards the edges and on the bright art.
  float quiet = smoothstep(0.16, 0.5, length((vU - vec2(0.54, 0.58)) * vec2(1.0, 0.86)));
  float ph = vU.x * 1.5 + vU.y * 1.1 + v.x * 2.6 - v.y * 1.9;
  vec3 rainbow = 0.5 + 0.5 * cos(6.2831 * (ph + vec3(0.0, 0.33, 0.67)));
  float etch = 0.6 + 0.4 * sin((vU.x - vU.y * 1.35) * 230.0);
  float angle = smoothstep(0.02, 0.55, length(v.xy));
  vec3 c = t.rgb + rainbow * etch * quiet * uFoil * (0.07 + 0.3 * angle) * (0.35 + lum);
  vec2 grid = vU * vec2(150.0, 210.0), cell = floor(grid); float h = hash(cell);
  float dot_ = smoothstep(0.42, 0.1, length(fract(grid) - 0.5));
  float spark = step(0.975, h) * dot_ * pow(max(0.0, sin(h * 700.0 + v.x * 34.0 + v.y * 27.0 + uTime * 0.5)), 22.0);
  c += spark * quiet * uFoil * 0.55;
  float along = vU.x * 0.82 + vU.y * 0.5;
  float d = along - 0.66 - v.x * 1.5 + v.y * 0.7;
  c += (exp(-d * d * 60.0) * 0.17 + exp(-pow(d + 0.17, 2.0) * 900.0) * 0.13) * (0.5 + uFoil * 0.5);
  float s = along - uSweep;
  c += exp(-s * s * 90.0) * mix(vec3(1.0), uTone, 0.25) * 0.75;
  c += pow(1.0 - v.z, 3.0) * uTone * 0.5;
  c = mix(c, vec3(1.0), uFlash);
  gl_FragColor = vec4(c, 1.0);
}`;
const EDGE = /* glsl */ `
varying vec2 vU; varying vec3 vV; uniform sampler2D uMap; uniform vec3 uTone;
void main() {
  if (texture2D(uMap, vU).a < 0.5) discard;
  float k = 0.5 + 0.5 * sin(vU.y * 9.0 + vV.x * 5.0);
  gl_FragColor = vec4(mix(uTone * 0.6, vec3(1.0), 0.25 + 0.5 * k), 1.0);
}`;

export interface Card3 {
  /** Centred on its own origin, facing +z, `height` tall. Move, turn and scale this. */
  group: THREE.Group;
  /** Animate with GSAP: a streak of light crosses the card from -0.4 to 1.7. */
  sweep: { value: number };
  /** 0 to 1: the card burns white. */
  flash: { value: number };
  setArt(front: THREE.Texture, back: THREE.Texture, o: { tone: string; foil: number; aspect: number }): void;
  update(t: number): void;
  dispose(): void;
}

/** An empty card. It stays hidden until setArt. */
export function createCard(height = 3.2): Card3 {
  const group = new THREE.Group();
  const depth = height * 0.018, layers = 9;
  const u = {
    uMap: { value: null as THREE.Texture | null }, uFoil: { value: 0.5 }, uSweep: { value: -1 }, uFlash: { value: 0 },
    uTime: { value: 0 }, uTone: { value: new THREE.Color("#fff") }, uSide: { value: 1 },
  };
  const back = { ...u, uMap: { value: null as THREE.Texture | null }, uSide: { value: -1 } };
  const plane = new THREE.PlaneGeometry(1, 1);
  const front = new THREE.Mesh(plane, new THREE.ShaderMaterial({ uniforms: u, vertexShader: VERT, fragmentShader: FACE }));
  front.position.z = depth / 2;
  const rear = new THREE.Mesh(plane, new THREE.ShaderMaterial({ uniforms: back, vertexShader: VERT, fragmentShader: FACE }));
  rear.position.z = -depth / 2;
  rear.rotation.y = Math.PI;
  const rim = new THREE.ShaderMaterial({ uniforms: u, vertexShader: VERT, fragmentShader: EDGE, side: THREE.DoubleSide });
  const body = new THREE.Group();
  body.add(front, rear);
  for (let i = 1; i < layers; i++) {
    const m = new THREE.Mesh(plane, rim);
    m.position.z = -depth / 2 + (depth * i) / layers;
    body.add(m);
  }
  body.visible = false;
  group.add(body);
  return {
    group,
    sweep: u.uSweep,
    flash: u.uFlash,
    setArt(f, b, o) {
      if (u.uMap.value !== f) u.uMap.value?.dispose();
      if (back.uMap.value !== b) back.uMap.value?.dispose();
      u.uMap.value = f;
      back.uMap.value = b;
      u.uFoil.value = o.foil;
      u.uTone.value.setStyle(o.tone, THREE.LinearSRGBColorSpace);
      body.scale.set(height * o.aspect, height, 1);
      body.visible = true;
    },
    update: (t) => void (u.uTime.value = t),
    dispose() {
      plane.dispose();
      [front.material, rear.material, rim].forEach((m) => m.dispose());
      u.uMap.value?.dispose();
      back.uMap.value?.dispose();
    },
  };
}
