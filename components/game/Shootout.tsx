"use client";
import { useState } from "react";
import { verdict, type PenSide, type ShootoutResult } from "@/lib/game/penalties";
import DuelStage from "./duel/DuelStage";

export type { PenSide } from "@/lib/game/penalties";

/** A drawn match, settled from the spot. It plays itself, from the players' stats. */
export default function Shootout({ sides: given, onEnd }: { sides: [PenSide, PenSide]; onEnd: (score: [number, number]) => void }) {
  // Held still, so a parent that re-renders does not restart the film.
  const [sides] = useState(given);
  const [seed] = useState(() => Math.floor(Math.random() * 1e9));
  const [over, setOver] = useState<ShootoutResult | null>(null);
  return (
    <DuelStage sides={sides} seed={seed} onEnd={setOver}>
      {over && (
        <div className="duel-result">
          <h2 style={{ "--n": Math.max(8, sides[over.winner].name.length) } as React.CSSProperties}><span>{sides[over.winner].name}</span> win {Math.max(...over.score)}:{Math.min(...over.score)}</h2>
          <p>{verdict(sides, over)}</p>
          <button className="btn big" autoFocus onClick={() => onEnd(over.score)}>Continue</button>
        </div>
      )}
    </DuelStage>
  );
}
