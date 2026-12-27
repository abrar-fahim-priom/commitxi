import type { Duel } from "@/lib/duel";
import { Search } from "./Home";
export default function Match({ duel: d }: { duel: Duel }) {
  return (
    <main className="xi-wrap xi-section xi-match">
      <div className="xi-kicker">Matchday / Full time</div>
      <div className="xi-score">
        {[d.challenger, d.opponent].map((c, i) => (
          <a key={i} href={"/" + c.login}>
            <img
              alt=""
              src={"/" + c.login + ".png?style=" + (i ? "Epic" : "Voltage")}
            />
            @{c.login}
          </a>
        ))}
        <h2>
          {d.score.challenger} – {d.score.opponent}
        </h2>
      </div>
      <h3>
        {d.training
          ? "Training match"
          : d.winner
            ? d[d.winner].name +
              " wins" +
              (d.onPenalties ? " on penalties" : "")
            : "Draw"}
      </h3>
      {d.rows.map((row) => (
        <div key={row.key} className="xi-row">
          <b className={row.winner === "challenger" ? "winner" : ""}>
            {row.challenger}
          </b>
          {row.label}
          <b className={row.winner === "opponent" ? "winner" : ""}>
            {row.opponent}
          </b>
        </div>
      ))}
      <Search against={d.challenger.login} />
    </main>
  );
}
