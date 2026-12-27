"use client";
import { useMemo } from "react";
import { HEAT, marks, type Match } from "@/lib/game/engine";
import { commit, hash } from "@/lib/game/lines";

const lv = (n: number) => (n <= 0.3 ? 0 : n < 2 ? 1 : n < 5 ? 2 : n < 11 ? 3 : 4);

export default function Report({ m, seed }: { m: Match; seed: number }) {
  const rated = useMemo(() => marks(m), [m]);
  const mvp = rated[0];
  const sum = (side: 0 | 1, k: "shots" | "passes" | "completed" | "tackles" | "saves") =>
    m.actors.filter((a) => a.side === side).reduce((t, a) => t + a[k], 0);
  const poss = Math.round((100 * m.possession[0]) / (m.possession[0] + m.possession[1] || 1));
  const pct = (s: 0 | 1) => Math.round((100 * sum(s, "completed")) / Math.max(1, sum(s, "passes"))) + "%";
  const rows: [string, string | number, string | number][] = [
    ["Possession", poss + "%", 100 - poss + "%"],
    ["Shots", sum(0, "shots"), sum(1, "shots")],
    ["Pass accuracy", pct(0), pct(1)],
    ["Tackles won", sum(0, "tackles"), sum(1, "tackles")],
    ["Saves", sum(0, "saves"), sum(1, "saves")],
  ];
  const log = m.events.map((e) => ({ e, text: commit(e, m) })).filter((x) => x.text).reverse();
  return (
    <div className="report">
      <section className="graph">
        <h3>Your contributions, {m.teams[0].name}</h3>
        <svg viewBox={`0 0 ${HEAT.cols * 10} ${HEAT.rows * 10}`} role="img" aria-label="Where your team touched the ball. Your goal is on the left.">
          {Array.from(m.heat[0], (n, i) => (
            <rect key={i} className={"g" + lv(n)} x={(i % HEAT.cols) * 10 + 1} y={Math.floor(i / HEAT.cols) * 10 + 1} width="8" height="8" rx="2" />
          ))}
        </svg>
        <p>One column per week of the year. You attack to the right.</p>
      </section>
      <section>
        <h3>Player of the match</h3>
        <div className="mvp">
          <img src={mvp.actor.info.avatar} alt="" width={64} height={64} />
          <div>
            <b>{mvp.actor.info.name}</b>
            <span>
              {m.teams[mvp.actor.side].name}
              {mvp.actor.goals ? `, ${mvp.actor.goals} ${mvp.actor.goals > 1 ? "goals" : "goal"}` : ""}
              {mvp.actor.assists ? `, ${mvp.actor.assists} ${mvp.actor.assists > 1 ? "assists" : "assist"}` : ""}
              {mvp.actor.saves ? `, ${mvp.actor.saves} ${mvp.actor.saves > 1 ? "saves" : "save"}` : ""}
            </span>
          </div>
          <strong>{mvp.mark.toFixed(1)}</strong>
        </div>
        <table>
          <thead><tr><th scope="col">{m.teams[0].name}</th><td /><th scope="col">{m.teams[1].name}</th></tr></thead>
          <tbody>
            {rows.map(([k, a, b]) => <tr key={k}><td>{a}</td><th scope="row">{k}</th><td>{b}</td></tr>)}
          </tbody>
        </table>
      </section>
      <section className="gitlog">
        <h3>git log --oneline</h3>
        <ol>
          {log.map(({ e, text }) => (
            <li key={e.id} data-goal={e.kind === "goal" || undefined}>
              <code>{hash(seed, e.id)}</code>
              <span>{e.minute}&prime;</span>
              <p>{text}</p>
            </li>
          ))}
        </ol>
      </section>
      <section>
        <h3>Marks out of ten</h3>
        <ol className="marks">
          {rated.filter((r) => r.actor.side === 0).map((r) => (
            <li key={r.actor.id}><img src={r.actor.info.avatar} alt="" width={26} height={26} loading="lazy" /><span>{r.actor.info.login}</span><b>{r.mark.toFixed(1)}</b></li>
          ))}
        </ol>
      </section>
    </div>
  );
}
