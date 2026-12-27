"use client";
import Link from "next/link";
import { CLUBS } from "@/lib/game/clubs";
import { readyTeam, teamRating } from "@/lib/game/squad";
import { save, useSave } from "@/lib/game/store";
import TrophySprite from "../TrophySprite";
import Shirt from "./Shirt";

export default function CupScreen() {
  const s = useSave();
  if (!s) return <main className="wrap loading">Drawing the fixtures&hellip;</main>;
  const done = s.cup.round >= CLUBS.length;
  const team = readyTeam(s);
  const ready = !!team;
  return (
    <main className="wrap cup">
      <header className="cup-head">
        <div>
          <h1 className="page-title">{done ? "Cup winners" : "The cup"}</h1>
          <p>
            {done
              ? `${s.name} beat all six. Start again with the squad you have built.`
              : "Six clubs, one after another. Beat a club and you sign one of its players. Lose and you replay the tie. They field as many players as you do."}
          </p>
          {done ? (
            <button className="btn" onClick={() => save({ cup: { round: 0, results: [], signed: [] } })}>Start a new run</button>
          ) : !ready ? (
            <Link className="btn" href="/squad">Build a team first</Link>
          ) : null}
        </div>
        <TrophySprite sprite="world_cup" size={170} className={s.cups ? "" : "unwon"} />
      </header>
      <ol className="ladder">
        {CLUBS.map((c, i) => {
          const r = s.cup.results[i];
          const state = i < s.cup.round ? "won" : i === s.cup.round ? "next" : "locked";
          return (
            <li key={c.id} data-state={state}>
              <Shirt kit={c.kit} size={64} />
              <div>
                <h2>{c.name}</h2>
                <p>{c.blurb}</p>
              </div>
              <div className="faces" aria-hidden>
                {[...c.players].sort((a, b) => b.ovr - a.ovr).slice(0, 5).map((p) => <img key={p.login} src={p.avatar} alt="" width={38} height={38} loading="lazy" />)}
              </div>
              <b className="num">{teamRating(c.players, c.formation)}</b>
              <div className="act">
                {state === "won" && r ? (
                  <span>{r.score[0]}:{r.score[1]}{r.pens ? ` (${r.pens[0]}:${r.pens[1]} pens)` : ""}<small>signed {s.cup.signed[i] ?? "nobody"}</small></span>
                ) : state === "next" && ready ? (
                  <Link className="btn" href="/match?cup=1">Play</Link>
                ) : (
                  <span>{state === "next" ? "Up next" : `Round ${i + 1}`}</span>
                )}
              </div>
            </li>
          );
        })}
      </ol>
      <p className="record">All matches: {s.record.won} won, {s.record.drawn} drawn, {s.record.lost} lost. Cups: {s.cups}.</p>
    </main>
  );
}
