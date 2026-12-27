import { chemistry, same, shapeName, teamRating } from "@/lib/game/squad";
import type { Team } from "@/lib/game/types";
import MatchCard from "./MatchCard";
import Shirt from "./Shirt";

/** One side of the face-off: the star up front, everyone else in a hand of cards below. */
export default function Lineup({ team, side, star }: { team: Team; side: "home" | "away"; star?: string | null }) {
  const ranked = [...team.players].sort((a, b) => b.ovr - a.ovr);
  const lead = ranked.find((p) => star && same(p.login, star)) ?? ranked[0];
  const rest = ranked.filter((p) => p !== lead);
  return (
    <section className="lineup" data-side={side} style={{ "--kit": team.kit.a } as React.CSSProperties}>
      <header>
        <Shirt kit={team.kit} size={52} />
        <h2>{team.name}</h2>
        <dl>
          <div><dt>Rating</dt><dd>{teamRating(team.players, team.formation)}</dd></div>
          <div><dt>Chemistry</dt><dd>{chemistry(team.players, team.formation)}</dd></div>
          <div><dt>Shape</dt><dd>{shapeName(team.players.length, team.formation)}</dd></div>
        </dl>
      </header>
      <div className="lead-card"><MatchCard player={lead} full /></div>
      <ul className="hand-cards" style={{ "--n": rest.length } as React.CSSProperties}>
        {rest.map((p) => <li key={p.login} title={`${p.name}, ${p.ovr}`}><MatchCard player={p} /></li>)}
      </ul>
      <p className="sr-only">{team.players.map((p) => `${p.name} ${p.ovr}`).join(", ")}</p>
    </section>
  );
}
