import { useId } from "react";
import type { Kit } from "@/lib/game/types";

const BODY = "M22 6 L40 6 Q50 16 60 6 L78 6 L98 24 L86 42 L76 35 L76 94 L24 94 L24 35 L14 42 L2 24 Z";

export default function Shirt({ kit, size = 40, title }: { kit: Kit; size?: number; title?: string }) {
  const id = useId();
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} role={title ? "img" : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
      <clipPath id={id}>
        <path d={BODY} />
      </clipPath>
      <g clipPath={`url(#${id})`}>
        <rect width="100" height="100" fill={kit.a} />
        <g fill={kit.b}>
          {kit.pattern === "stripes" && [28, 46, 64].map((x) => <rect key={x} x={x} width="9" height="100" />)}
          {kit.pattern === "hoops" && [30, 52, 74].map((y) => <rect key={y} y={y} width="100" height="11" />)}
          {kit.pattern === "halves" && <rect x="50" width="50" height="100" />}
          {kit.pattern === "sash" && <path d="M18 0h24l46 80v20H70z" />}
        </g>
      </g>
      <path d={BODY} fill="none" stroke="#0c2a17" strokeWidth="4" strokeLinejoin="round" />
    </svg>
  );
}
