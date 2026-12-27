"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toneOf } from "@/lib/game/cardArt";
import { inRoster } from "@/lib/game/clubs";
import { same } from "@/lib/game/squad";
import type { Player } from "@/lib/game/types";
import MatchCard from "./MatchCard";
import PlayerSearch from "./PlayerSearch";

const PAIRS = [
  ["torvalds", "ThePrimeagen"],
  ["gaearon", "Rich-Harris"],
  ["dhh", "t3dotgg"],
  ["karpathy", "geohot"],
];
const pair = (logins: string[]) => logins.map((login) => inRoster(login)!);

export default function HomeDuel({
  who,
  mine,
}: {
  who: Player;
  mine: boolean;
}) {
  const router = useRouter();
  const [players, setPlayers] = useState(() => pair(PAIRS[0]));
  const [busy, wait] = useState(false);
  const [seen, setSeen] = useState<Player | null>(null);
  if (mine && seen !== who) {
    setSeen(who);
    setPlayers([
      who,
      same(players[1].login, who.login)
        ? inRoster(same(who.login, "torvalds") ? "gaearon" : "torvalds")!
        : players[1],
    ]);
  }
  const side = (i: 0 | 1) => {
    const p = players[i];
    return (
      <div
        className="corner"
        style={{ "--tone": toneOf(p) } as React.CSSProperties}
      >
        <div className="corner-card" key={p.login}>
          <MatchCard player={p} full />
        </div>
        <PlayerSearch
          label={i ? "Their GitHub username" : "Your GitHub username"}
          action="Pick"
          selected={p}
          blocked={(login) =>
            players.some((x) => same(login, x.login)) ? "In duel" : undefined
          }
          onPick={(player) =>
            setPlayers((prev) => prev.map((v, j) => (i === j ? player : v)))
          }
          disabled={busy}
          onBusy={wait}
        />
      </div>
    );
  };
  return (
    <section className="duel-home" id="duel">
      <div className="duel-pair">
        {side(0)}
        <div className="duel-mid">
          <h2>One against one.</h2>
          <p>
            Tap a name to change players. Five penalties each, decided by your
            stats and a bit of nerve.
          </p>
          <button
            className="btn big"
            disabled={busy || same(players[0].login, players[1].login)}
            onClick={() =>
              router.push(`/${players[0].login}/vs/${players[1].login}`)
            }
          >
            Kick off
          </button>
          <div className="chips">
            {PAIRS.map((p) => (
              <button
                type="button"
                key={p[0]}
                className="chip"
                disabled={busy}
                aria-pressed={p.every((x, i) => same(x, players[i].login))}
                onClick={() => setPlayers(pair(p))}
              >
                {p.join(" v ")}
              </button>
            ))}
          </div>
        </div>
        {side(1)}
      </div>
    </section>
  );
}
