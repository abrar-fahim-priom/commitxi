// Everything is synthesised, so there are no audio files to download.
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let crowd: GainNode | null = null;
let muted = false;

function noise(c: AudioContext, seconds: number) {
  const b = c.createBuffer(1, c.sampleRate * seconds, c.sampleRate);
  const d = b.getChannelData(0);
  let last = 0;
  for (let i = 0; i < d.length; i++) {
    last = last * 0.96 + (Math.random() * 2 - 1) * 0.04;
    d[i] = last * 6;
  }
  return b;
}

/** Must be called from a click or key press; browsers block audio before one. */
export function startSound() {
  if (typeof window === "undefined" || !("AudioContext" in window)) return;
  if (!ctx) {
    ctx = new AudioContext();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
    const src = ctx.createBufferSource();
    src.buffer = noise(ctx, 4);
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = "bandpass";
    f.frequency.value = 620;
    f.Q.value = 0.5;
    crowd = ctx.createGain();
    crowd.gain.value = 0;
    src.connect(f).connect(crowd).connect(master);
    src.start();
  }
  void ctx.resume();
}
export function setMuted(v: boolean) {
  muted = v;
  if (ctx && master) master.gain.setTargetAtTime(v ? 0 : 0.5, ctx.currentTime, 0.05);
}
export function crowdLevel(v: number, slow = 0.6) {
  if (ctx && crowd) crowd.gain.setTargetAtTime(v, ctx.currentTime, slow);
}
export function stopSound() {
  crowdLevel(0, 0.2);
}
function tone(freq: number, to: number, len: number, vol: number, type: OscillatorType, at = 0) {
  if (!ctx || !master) return;
  const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + len);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + len);
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + len);
}
export const kick = (power = 0.5) => tone(170 + power * 60, 45, 0.11, 0.35 + power * 0.4, "sine");
export const thud = () => tone(110, 40, 0.14, 0.5, "triangle");
export const clang = () => { tone(880, 840, 0.5, 0.25, "triangle"); tone(1330, 1300, 0.35, 0.12, "sine"); };
export function whistle(times = 1) {
  for (let i = 0; i < times; i++) {
    const last = i === times - 1;
    tone(2350, 2300, last && times > 1 ? 0.7 : 0.28, 0.1, "square", i * 0.34);
    tone(2480, 2420, last && times > 1 ? 0.7 : 0.28, 0.07, "square", i * 0.34 + 0.01);
  }
}
export function cheer(big = true) {
  crowdLevel(big ? 1.5 : 0.75, 0.08);
  setTimeout(() => crowdLevel(0.22, 1.2), big ? 1900 : 700);
}
