import { chemistry, ratingAt, shape, shapeName, teamRating } from "@/lib/game/squad";
import type { Team } from "@/lib/game/types";
import { useCardStyle } from "@/lib/game/store";
import { posName } from "@/lib/xi/faces";
import Shirt from "./Shirt";

export default function Lineup({ team, label }: { team: Team; label?: string }) {
  const slots = shape(team.players.length, team.formation);
  const style = useCardStyle();
  return (
    <section className="lineup">
      <header>
        <Shirt kit={team.kit} size={58} />
        <div>
          <h2>{team.name}</h2>
          <p>{label ? label + ", " : ""}{shapeName(team.players.length, team.formation)}</p>
        </div>
        <dl>
          <div><dt>Rating</dt><dd>{teamRating(team.players, team.formation)}</dd></div>
          <div><dt>Chemistry</dt><dd>{chemistry(team.players, team.formation)}</dd></div>
        </dl>
      </header>
      <ol>
        {team.players.map((p, i) => (
          <li key={p.login}>
            <span>{posName(slots[i].role, style)}</span>
            <img src={p.avatar} alt="" width={28} height={28} loading="lazy" />
            <b>{p.login}</b>
            <em>{ratingAt(p, slots[i].role)}</em>
          </li>
        ))}
      </ol>
    </section>
  );
}
