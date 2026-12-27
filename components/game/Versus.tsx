"use client";
import { canonicalLogin } from "@/lib/identity";
import { SITE } from "@/config/site";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { Duel } from "@/lib/duel";
import { copyText } from "@/lib/game/copy";
import { verdict, type PenSide, type ShootoutResult } from "@/lib/game/penalties";
import { startSound } from "@/lib/game/sound";
import { toPlayer, type Kit } from "@/lib/game/types";
import CardSwitch from "./CardSwitch";
import DuelStage from "./duel/DuelStage";
import { STAT_NAME } from "./PlayerTile";

const PLAIN: Kit = { a: "#ffffff", b: "#ffffff", pattern: "plain" };
const WAIT = 5;

/** One against one. Their stats take the penalties; you watch. */
export default function Versus({ duel: d }: { duel: Duel }) {
  const router = useRouter();
  const [sides] = useState<[PenSide, PenSide]>(() => [d.challenger, d.opponent].map((c) => {
    const p = toPlayer(c);
    return { name: p.login, kit: PLAIN, takers: [p], keeper: p };
  }) as [PenSide, PenSide]);
  const [seed, setSeed] = useState<number | null>(null);
  const [over, setOver] = useState<ShootoutResult | null>(null);
  // Counts down once the stadium is ready, unless the visitor asks it to wait.
  const [left, setLeft] = useState<number | null>(null);
  const [note, setNote] = useState("");
  const [a, b] = sides;

  const go = (byHand: boolean) => {
    if (byHand || navigator.userActivation?.hasBeenActive) startSound();
    setLeft(null);
    setOver(null);
    setNote("");
    setSeed(Math.floor(Math.random() * 1e9));
  };
  useEffect(() => {
    if (left === null || seed !== null) return;
    const t = setTimeout(() => (left <= 1 ? go(false) : setLeft(left - 1)), 1000);
    return () => clearTimeout(t);
  }, [left, seed]);
  const ready = () => {
    if (seed === null && !matchMedia("(prefers-reduced-motion: reduce)").matches) setLeft((x) => x ?? WAIT);
  };

  return (
    <main className="versus-page">
      <h1 className="sr-only">{a.name} against {b.name}</h1>
      <DuelStage sides={sides} seed={seed} onEnd={setOver} onReady={ready}>
        {seed === null && (
          <div className="duel-intro">
            {sides.map((s, i) => (
              <p key={i} className="duel-name" data-side={i} style={{ "--n": Math.max(6, s.name.length) } as React.CSSProperties}>
                <Link href={"/" + s.name}>{s.name}</Link>
              </p>
            ))}
            <table className="duel-stats">
              <thead className="sr-only"><tr><th>{a.name}</th><th>Stat</th><th>{b.name}</th></tr></thead>
              <tbody>
                {d.rows.map((r) => (
                  <tr key={r.key}>
                    <td data-win={r.winner === "challenger" || undefined}>{r.challenger}</td>
                    <th scope="row">{STAT_NAME[r.key]}</th>
                    <td data-win={r.winner === "opponent" || undefined}>{r.opponent}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="duel-start">
              <button className="btn big" onClick={() => go(true)}>Kick off</button>
              {left !== null ? (
                <p>Starts by itself in {left}. <button className="link" onClick={() => setLeft(null)}>Wait</button></p>
              ) : (
                <p>Their stats take five penalties each, with some luck.</p>
              )}
            </div>
            <div className="duel-switch"><CardSwitch /></div>
          </div>
        )}
        {over && (
          <div className="duel-result">
            <h2 style={{ "--n": Math.max(8, sides[over.winner].name.length) } as React.CSSProperties}><span>{sides[over.winner].name}</span> wins {Math.max(...over.score)}:{Math.min(...over.score)}</h2>
            <p>{verdict(sides, over)} The stats set the odds and luck does the rest, so a replay can end differently.</p>
            <div className="row">
              <button className="btn big" onClick={() => go(true)}>Play again</button>
              <button className="btn alt" onClick={async () => {
                const url = SITE + location.pathname + location.search + location.hash;
                setNote((await copyText(url)) ? "Link copied." : url);
              }}>Copy link</button>
              <Link className="btn alt" href={`/${b.name}/vs/${a.name}`}>Swap sides</Link>
            </div>
            <form
              className="inline"
              onSubmit={(e) => {
                e.preventDefault();
                const u = canonicalLogin(String(new FormData(e.currentTarget).get("rival")));
                if (u === canonicalLogin(a.name)) {
                  setNote("Same player. Choose a different opponent.");
                  return;
                }
                if (u) router.push(`/${a.name}/vs/${u}`);
              }}
            >
              <input name="rival" placeholder={`New rival for ${a.name}`} aria-label="New rival's GitHub username" required pattern="@?[A-Za-z0-9](?:[A-Za-z0-9]|-){0,38}" title="A GitHub username" autoCapitalize="off" autoCorrect="off" spellCheck={false} />
              <button className="btn alt">Challenge</button>
            </form>
            <div className="duel-again"><button className="link" onClick={() => { setOver(null); setSeed(null); setLeft(null); }}>Back to the face-off and card styles</button></div>
            <p role="status">{note}</p>
          </div>
        )}
      </DuelStage>
    </main>
  );
}
