"use client";
import Link from "next/link";
import { useState } from "react";
import type { Duel } from "@/lib/duel";
import { copyText } from "@/lib/game/copy";
import { resolveKits } from "@/lib/game/draw";
import { toPlayer, type Kit } from "@/lib/game/types";
import CardSwitch from "./CardSwitch";
import MatchCard from "./MatchCard";
import Shootout, { type PenSide } from "./Shootout";

const RED: Kit = { a: "#e4342b", b: "#ffffff", pattern: "sash" };
const BLUE: Kit = { a: "#1746a2", b: "#ffffff", pattern: "stripes" };

/** One against one: each takes their own penalties and keeps their own goal. */
export default function Versus({ duel: d }: { duel: Duel }) {
  const [game, setGame] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [score, setScore] = useState<[number, number] | null>(null);
  const [note, setNote] = useState("");
  const a = toPlayer(d.challenger), b = toPlayer(d.opponent);
  const [ka, kb] = resolveKits(RED, BLUE);
  const [sides] = useState<[PenSide, PenSide]>(() => [
    { name: a.login, kit: ka, takers: [a], keeper: a },
    { name: b.login, kit: kb, takers: [b], keeper: b },
  ]);
  if (playing)
    return (
      <main className="wrap">
        <h1 className="page-title">You are {a.login}</h1>
        <Shootout key={game} sides={sides} onEnd={(s) => { setScore(s); setPlaying(false); }} />
      </main>
    );
  const won = score && score[0] > score[1];
  return (
    <main className="wrap versus-page">
      <h1 className="page-title">{score ? `${won ? a.login : b.login} wins ${Math.max(...score)}:${Math.min(...score)}` : `${a.login} against ${b.login}`}</h1>
      <div className="face-off">
        <Link href={"/" + a.login}><MatchCard player={a} full /></Link>
        <table>
          <thead className="sr-only"><tr><th>{a.login}</th><th>Stat</th><th>{b.login}</th></tr></thead>
          <tbody>
            {d.rows.map((r) => (
              <tr key={r.key}>
                <td data-win={r.winner === "challenger" || undefined}>{r.challenger}</td>
                <th scope="row">{r.label}</th>
                <td data-win={r.winner === "opponent" || undefined}>{r.opponent}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <Link href={"/" + b.login}><MatchCard player={b} full /></Link>
      </div>
      <CardSwitch />
      <div className="row center">
        <button className="btn big" onClick={() => { setGame(game + 1); setPlaying(true); }}>{score ? "Shoot again" : "Take the penalties"}</button>
        <Link className="btn alt" href={`/${b.login}/vs/${a.login}`}>Play as {b.login}</Link>
        <button className="btn alt" onClick={async () => setNote((await copyText(location.href)) ? "Link copied." : location.href)}>Copy link</button>
      </div>
      <p role="status" className="center">{note || "You shoot for the player on the left. Shooting steadies your aim, dribbling hides their intentions, defending saves goals."}</p>
    </main>
  );
}
