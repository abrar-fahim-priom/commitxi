import { toneOf } from "@/lib/game/cardArt";
import { useCardStyle } from "@/lib/game/store";
import type { Player } from "@/lib/game/types";
import { posName } from "@/lib/xi/faces";
import type { StatKey } from "@/lib/scoring/types";
import MatchCard from "./MatchCard";

export const STAT_NAME: Record<StatKey, string> = {
  pac: "Speed", sho: "Finishing", pas: "Passing", dri: "Dribbling", def: "Defending", phy: "Physical",
};
/** What to know before you pick someone: their three best numbers. */
const best = (p: Player) => (Object.keys(STAT_NAME) as StatKey[]).sort((a, b) => p.stats[b] - p.stats[a]).slice(0, 3);

export function PlayerTile({
  player,
  onPick,
  note,
  disabled,
  chosen,
}: {
  player: Player;
  onPick: () => void;
  note?: string;
  disabled?: boolean;
  chosen?: boolean;
}) {
  const style = useCardStyle();
  return (
    <button className="tile" style={{ "--tone": toneOf(player) } as React.CSSProperties} onClick={onPick} disabled={disabled} data-chosen={chosen || undefined} aria-label={`${player.login}, ${player.ovr} ${posName(player.pos, style)}${note ? ", " + note : ""}`}>
      {/* Two sides, so a draft can deal it face down. */}
      <div className="turn">
        <MatchCard player={player} full />
        <span className="card-back" aria-hidden><b>XI</b></span>
      </div>
      {/* A FIFA card already carries all six numbers. */}
      {style === "efootball" && <dl>{best(player).map((k) => <div key={k}><dt>{STAT_NAME[k]}</dt><dd>{player.stats[k]}</dd></div>)}</dl>}
      {note && <em>{note}</em>}
    </button>
  );
}
