import { memo } from "react";

// The far stand: heads and phone lights, the same on every visit.
const HEADS = Array.from({ length: 900 }, (_, i) => {
  const h = (n: number) => Math.abs(Math.sin((i + 1) * n) * 43758.5453) % 1;
  return { x: +(h(12.9898) * 1000).toFixed(1), y: Math.floor(h(78.233) * 14) * 8 + +(h(39.7) * 2.5).toFixed(1) + 4, t: Math.floor(h(3.17) * 14) };
});
/** A crowd with an LED board in front of it. */
function Stands({ words }: { words: string }) {
  return (
    <div className="sq-stands" aria-hidden>
      <svg viewBox="0 0 1000 114" preserveAspectRatio="xMidYMax slice">
        {HEADS.map((h, i) => <circle key={i} cx={h.x} cy={h.y} r={h.t > 12 ? 1.8 : 2.5} data-t={h.t > 12 ? "phone" : h.t > 7 ? "home" : h.t > 5 ? "away" : undefined} />)}
      </svg>
      <p><span>{Array(8).fill(words).join("     ")}</span></p>
    </div>
  );
}
export default memo(Stands);
