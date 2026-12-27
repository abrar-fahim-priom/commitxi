"use client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { burstConfetti } from "@/lib/confetti";
import { teamFromLink } from "@/lib/game/api";
import { clubById, CLUBS, randomClub, ROSTER } from "@/lib/game/clubs";
import type { Match } from "@/lib/game/engine";
import { resolveKits } from "@/lib/game/draw";
import * as sound from "@/lib/game/sound";
import { encodeTeam, readyTeam, teamRating, trim, type TeamLink } from "@/lib/game/squad";
import { currentSave, owns, save, sign, useSave } from "@/lib/game/store";
import type { Player, Team } from "@/lib/game/types";
import { copyText } from "@/lib/game/copy";
import TrophySprite from "../TrophySprite";
import Lineup from "./Lineup";
import MatchStage, { Controls } from "./MatchStage";
import Report from "./Report";
import Shootout, { type PenSide } from "./Shootout";
import { PlayerTile } from "./PlayerTile";

const SHARP = { Friendly: 0.15, Fair: 0.5, Fierce: 0.95 } as const;
type Sharp = keyof typeof SHARP;

const takers = (t: Team) => [...t.players.slice(1).sort((a, b) => b.stats.sho - a.stats.sho), t.players[0]]; // the keeper goes last
const pens = (t: Team, kit: Team["kit"]): PenSide => ({ name: t.name, kit, takers: takers(t), keeper: t.players[0] });

export default function MatchScreen({ vs, cup, link }: { vs: string | null; cup: boolean; link: TeamLink | null }) {
  const s = useSave();
  if (!s) return <main className="wrap loading">Warming up&hellip;</main>;
  // Keyed so a new opponent starts from a clean slate.
  return <Fixture key={[vs, cup, link?.logins.join()].join("|")} vs={vs} cup={cup} link={link} />;
}

function Fixture({ vs, cup, link }: { vs: string | null; cup: boolean; link: TeamLink | null }) {
  const s = useSave()!;
  // A cup tie is always the round you are on, whatever the address says.
  const cupClub = cup ? (CLUBS[currentSave().cup.round] ?? null) : null;
  const [loan] = useState(() => randomClub());
  const [rival, setAway] = useState<Team | null>(() => (link ? null : (cupClub ?? clubById(vs) ?? randomClub())));
  const [stage, setStage] = useState<"before" | "play" | "report" | "pens">("before");
  const [full, setFull] = useState<Match | null>(null);
  const [penScore, setPenScore] = useState<[number, number] | null>(null);
  const [seed, setSeed] = useState(() => Math.floor(Math.random() * 1e9));
  const [sharp, setSharp] = useState<Sharp>("Fair");
  const [prize, setPrize] = useState<Player[] | null>(null);
  const [signed, setSigned] = useState<string | null>(null);
  const [champion, setChampion] = useState(false);
  const [note, setNote] = useState("");
  const [watch, setWatch] = useState(false);

  useEffect(() => {
    if (!link) return;
    let on = true;
    teamFromLink(link, ROSTER.slice(20)).then((t) => on && setAway(t));
    return () => { on = false; };
  }, [link]);

  const mine = useMemo(() => readyTeam(s), [s]);
  // Freeze the home side at kick-off so signing a player later cannot restart the match.
  const [frozen, setFrozen] = useState<Team | null>(null);
  // Both sides field the same number: yours, unless a challenger brought fewer.
  const home = useMemo<Team>(() => {
    if (frozen) return frozen;
    const most = link && rival ? rival.players.length : 11;
    return mine ? trim(mine, most, "best") : trim({ ...loan, name: "Loan team" }, most, "spread");
  }, [frozen, mine, loan, link, rival]);
  const size = home.players.length;
  const away = useMemo(() => rival && trim(rival, size, link ? "best" : "spread"), [rival, size, link]);
  const level = cupClub ? cupClub.level : SHARP[sharp];
  const kits = away ? resolveKits(home.kit, away.kit) : null;

  const settle = useCallback(
    (score: [number, number], p: [number, number] | null) => {
      const won = score[0] > score[1] || (!!p && p[0] > p[1]);
      const drawn = score[0] === score[1] && !p;
      save((x) => ({
        record: { won: x.record.won + (won ? 1 : 0), drawn: x.record.drawn + (drawn ? 1 : 0), lost: x.record.lost + (!won && !drawn ? 1 : 0) },
      }));
      if (!cupClub || !won) return;
      const last = cupClub.id === CLUBS[CLUBS.length - 1].id;
      save((x) => ({
        cup: { ...x.cup, round: x.cup.round + 1, results: [...x.cup.results, { club: cupClub.id, score, ...(p ? { pens: p } : null) }] },
        cups: x.cups + (last ? 1 : 0),
      }));
      setChampion(last);
      burstConfetti([home.kit.a, home.kit.b, "#ffd21f"]);
      const free = cupClub.players.filter((q) => !owns(currentSave(), q.login));
      const best = [...free].sort((a, b) => b.ovr - a.ovr)[0];
      const rest = free.filter((q) => q !== best).sort(() => Math.random() - 0.5).slice(0, 2);
      setPrize(best ? [best, ...rest] : []);
    },
    [cupClub, home.kit],
  );

  const onFull = useCallback(
    (m: Match) => {
      setFull(m);
      if (cupClub && m.score[0] === m.score[1]) setStage("pens");
      else {
        settle([...m.score], null);
        setStage("report");
      }
    },
    [cupClub, settle],
  );

  const kickOff = (auto: boolean) => {
    sound.startSound();
    setWatch(auto);
    setFrozen(home);
    setStage("play");
  };
  const again = () => {
    setFull(null);
    setPenScore(null);
    setFrozen(null);
    setPrize(null);
    setSigned(null);
    setSeed(Math.floor(Math.random() * 1e9));
    setStage("before");
    if (!link && !cupClub && !clubById(vs)) setAway(randomClub());
  };

  if (cup && !cupClub && stage === "before")
    return (
      <main className="wrap notice">
        <h1>You already won it.</h1>
        <p>Start another run from the cup page.</p>
        <Link className="btn" href="/cup">Go to the cup</Link>
      </main>
    );
  if (!away) return <main className="wrap loading">Scouting {link?.name}&hellip;</main>;

  if (stage === "play")
    return <MatchStage home={home} away={away} level={level} seed={seed} watch={watch} onFull={onFull} />;

  if (stage === "pens" && kits)
    return (
      <main className="wrap">
        <h1 className="page-title">Penalties</h1>
        <Shootout
          sides={[pens(home, kits[0]), pens(away, kits[1])]}
          onEnd={(p) => {
            setPenScore(p);
            if (cupClub) settle([...full!.score], p);
            setStage("report");
          }}
        />
      </main>
    );

  if (stage === "report" && full) {
    const [a, b] = full.score;
    const won = a > b || (!!penScore && penScore[0] > penScore[1]);
    const drawn = a === b && !penScore;
    return (
      <main className="wrap">
        <div className="result">
          {champion && <TrophySprite sprite="world_cup" size={150} />}
          <h1>{champion ? "You won the cup." : won ? "You win." : drawn ? "A draw." : "You lose."}</h1>
          <p className="big-score">
            <span>{home.name}</span><b>{a}:{b}</b><span>{away.name}</span>
          </p>
          {penScore && <p>{penScore[0]}:{penScore[1]} on penalties</p>}
          <div className="row">
            {cupClub && won ? (
              <Link className="btn" href="/cup">{champion ? "See the trophy" : "Next round"}</Link>
            ) : (
              <button className="btn" onClick={again}>{cupClub ? "Replay the tie" : "Play again"}</button>
            )}
            {drawn && !cupClub && <button className="btn alt" onClick={() => setStage("pens")}>Settle it on penalties</button>}
            <Link className="btn alt" href="/squad">Change the team</Link>
            <button
              className="btn alt"
              onClick={async () => setNote((await copyText(location.origin + "/match?" + encodeTeam(home))) ? "Challenge link copied. Whoever opens it plays against your team." : "Could not copy the link.")}
            >
              Challenge a friend
            </button>
          </div>
          <p role="status">{note}</p>
        </div>
        {prize && prize.length > 0 && (
          <section className="prize">
            <h2>{signed ? `${signed} joins you.` : `Sign one player from ${away.name}`}</h2>
            <div className="offers">
              {prize.map((p) => (
                <PlayerTile
                  key={p.login}
                  player={p}
                  disabled={!!signed}
                  chosen={signed === p.login}
                  onPick={() => {
                    sign(p);
                    setSigned(p.login);
                    save((x) => ({ cup: { ...x.cup, signed: [...x.cup.signed, p.login] } }));
                  }}
                />
              ))}
            </div>
            {signed && <p>They are on your bench. <Link href="/squad">Put them in the team</Link></p>}
          </section>
        )}
        <Report m={full} seed={seed} />
      </main>
    );
  }

  return (
    <main className="wrap">
      <h1 className="page-title">
        {link ? `${away.name} have challenged you` : cupClub ? `Cup, round ${s.cup.round + 1} of ${CLUBS.length}` : "Friendly"}
      </h1>
      {!mine && (
        <p className="tip">
          You have no team yet, so here are some players on loan. <Link href="/squad">Build your own</Link> any time. Two people are enough.
        </p>
      )}
      <div className="fixture">
        <Lineup team={home} label="You" />
        <div className="kick">
          {!cupClub && (
            <fieldset>
              <legend>Opponent</legend>
              {(Object.keys(SHARP) as Sharp[]).map((k) => (
                <label key={k}><input type="radio" name="sharp" checked={sharp === k} onChange={() => setSharp(k)} />{k}</label>
              ))}
            </fieldset>
          )}
          <div className="start">
            <button className="btn big" onClick={() => kickOff(false)}>Kick off</button>
            <button className="btn alt" onClick={() => kickOff(true)}>Auto-play: just watch</button>
          </div>
          <p className="odds">{size} against {size}. {odds(home, away)}</p>
          <Controls />
        </div>
        <Lineup team={away} label={cupClub?.blurb ? undefined : "Them"} />
      </div>
      {!cupClub && !link && (
        <section className="others">
          <h2>Or play someone else</h2>
          <div className="row">
            {CLUBS.map((c) => (
              <Link key={c.id} className="chip" href={"/match?vs=" + c.id}>{c.name} <b>{teamRating(c.players, c.formation)}</b></Link>
            ))}
            <button className="chip" onClick={() => setAway(randomClub())}>Random team</button>
          </div>
        </section>
      )}
    </main>
  );
}

function odds(a: Team, b: Team) {
  const d = teamRating(a.players, a.formation) - teamRating(b.players, b.formation);
  if (d >= 6) return "On paper you should walk this.";
  if (d >= 2) return "You are slight favourites.";
  if (d > -2) return "Nothing between the teams.";
  if (d > -6) return "They are slight favourites.";
  return "On paper you have no chance. Good thing it is grass.";
}
