"use client";
import { SITE } from "@/config/site";
import gsap from "gsap";
import Link from "next/link";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { burstConfetti } from "@/lib/confetti";
import { repoOf, teamFromLink, teamFromRepo } from "@/lib/game/api";
import { anyClub, clubById, CLUBS, loanTeam, ROSTER } from "@/lib/game/clubs";
import { copyText } from "@/lib/game/copy";
import { resolveKits } from "@/lib/game/draw";
import { marks, type Match } from "@/lib/game/engine";
import * as sound from "@/lib/game/sound";
import { encodeTeam, readyTeam, teamRating, trim, type TeamLink } from "@/lib/game/squad";
import { currentSave, owns, save, sign, useSave } from "@/lib/game/store";
import type { Player, Team } from "@/lib/game/types";
import { isFounder } from "@/lib/identity";
import { opponentConflict } from "@/lib/game/custom";
import CustomMatch from "./CustomMatch";
import Lineup from "./Lineup";
import MatchCard from "./MatchCard";
import MatchStage, { Controls } from "./MatchStage";
import { PlayerTile } from "./PlayerTile";
import Report from "./Report";
import Shootout, { type PenSide } from "./Shootout";
import Stands from "./Stands";

const SHARP = { Gentle: 0.15, Fair: 0.5, Fierce: 0.95 } as const;
type Sharp = keyof typeof SHARP;
const REPOS = ["facebook/react", "rust-lang/rust", "vercel/next.js", "python/cpython", "torvalds/linux", "microsoft/vscode"];

const takers = (t: Team) => [...t.players.slice(1).sort((a, b) => b.stats.sho - a.stats.sho), t.players[0]]; // the keeper goes last
const pens = (t: Team, kit: Team["kit"]): PenSide => ({ name: t.name, kit, takers: takers(t), keeper: t.players[0] });
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Who is on the other side. `whole` teams play as they are: a repo or a friend may bring fewer than eleven. */
interface Rival { team: Team; whole: boolean; from: string }
const club = (id: string | null): Rival => {
  const c = clubById(id) ?? anyClub();
  return { team: c, whole: false, from: c.id };
};

type FixtureProps={vs:string|null;link:TeamLink|null;custom?:boolean;captain?:string};
export default function MatchScreen({ vs, link, custom, captain }: FixtureProps) {
  const s = useSave();
  if (!s) return <main className="wrap loading">Warming up&hellip;</main>;
  // Keyed so a new opponent starts from a clean slate.
  return <Fixture key={[vs, link?.logins.join(),custom,captain].join("|")} vs={vs} link={link} custom={custom} captain={captain} />;
}

function Fixture({ vs, link, custom, captain }: FixtureProps) {
  const s = useSave()!;
  const repo = !link && vs?.includes("/") ? repoOf(vs) : null;
  const [loan] = useState(() => loanTeam());
  const [rival, setRival] = useState<Rival | null>(() => (link || repo ? null : club(vs)));
  const [stage, setStage] = useState<"before" | "play" | "report" | "pens">("before");
  const [full, setFull] = useState<Match | null>(null);
  const [penScore, setPenScore] = useState<[number, number] | null>(null);
  const [seed, setSeed] = useState(() => Math.floor(Math.random() * 1e9));
  const [sharp, setSharp] = useState<Sharp>("Fair");
  const [prize, setPrize] = useState<Player[] | null>(null);
  const [signed, setSigned] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [watch, setWatch] = useState(false);
  const [scouting, setScouting] = useState("");
  const [arrived, setArrived] = useState<{ players: Player[]; of: number }>({ players: [], of: link?.logins.length ?? 0 });
  const [error, setError] = useState("");
  const asked = useRef(0);

  const play = useCallback(async (source: string) => {
    const mine = ++asked.current;
    setError("");
    setArrived({ players: [], of: 0 });
    setScouting(`Looking up who builds ${repoOf(source)}…`);
    try {
      const team = await teamFromRepo(source, (p, of) => {
        if (mine !== asked.current) return;
        setArrived((a) => ({ players: [...a.players, p], of }));
        setScouting("They are on their way.");
      });
      if (mine === asked.current) setRival({ team, whole: true, from: repoOf(source).toLowerCase() });
    } catch (e) {
      if (mine !== asked.current) return;
      setError(`${(e as Error).message} You can still play one of the groups below.`);
      setRival((r) => r ?? club(null));
    } finally {
      if (mine === asked.current) setScouting("");
    }
  }, []);

  useEffect(() => {
    if (!link && !repo) return;
    let on = true;
    if (link) teamFromLink(link, ROSTER.slice(20), (p) => on && setArrived((a) => ({ ...a, players: [...a.players, p] }))).then((team) => on && setRival({ team, whole: true, from: "link" }));
    else queueMicrotask(() => void play(repo!));
    return () => { on = false; };
  }, [link, repo, play]);

  const [editing,setEditing]=useState(!!custom);
  const [picked,setPicked]=useState<Team|null>(null);
  const savedTeam = useMemo(() => readyTeam(s), [s]);
  const mine = picked ?? savedTeam;
  // Freeze the home side at kick-off so signing a player later cannot restart the match.
  const [frozen, setFrozen] = useState<Team | null>(null);
  // Both sides field the same number: yours, unless the opponents brought fewer.
  const home = useMemo<Team>(() => {
    if (frozen) return frozen;
    const most = rival?.whole ? rival.team.players.length : 11;
    return mine ? trim(mine, most, "best") : trim(loan, most, "spread");
  }, [frozen, mine, loan, rival]);
  const size = home.players.length;
  const away = useMemo(() => rival && trim(rival.team, size, rival.whole ? "best" : "spread"), [rival, size]);
  const kits = away ? resolveKits(home.kit, away.kit) : null;

  const settle = useCallback(
    (score: [number, number], p: [number, number] | null) => {
      const won = score[0] > score[1] || (!!p && p[0] > p[1]);
      const drawn = score[0] === score[1] && !p;
      save((x) => ({
        record: { won: x.record.won + (won ? 1 : 0), drawn: x.record.drawn + (drawn ? 1 : 0), lost: x.record.lost + (!won && !drawn ? 1 : 0) },
      }));
      if (!won || !away) return;
      burstConfetti([home.kit.a, home.kit.b, "#ffe14a"]);
      const free = away.players.filter((q) => !owns(currentSave(), q.login));
      const best = [...free].sort((a, b) => b.ovr - a.ovr)[0];
      const rest = free.filter((q) => q !== best).sort(() => Math.random() - 0.5).slice(0, 2);
      setPrize(best ? [best, ...rest] : []);
    },
    [away, home.kit],
  );
  const onFull = useCallback((m: Match) => {
    setFull(m);
    settle([...m.score], null);
    setStage("report");
  }, [settle]);

  useEffect(() => { window.scrollTo(0, 0); }, [stage, editing]);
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
    setNote("");
    setSeed(Math.floor(Math.random() * 1e9));
    setStage("before");
  };

  if (!away) return <main className="wrap loading"><h1 className="page-title">{link ? link.name : repo}</h1><p role="status">{scouting || `Scouting ${link?.name ?? repo}…`}</p><Arrivals {...arrived} /></main>;

  if (editing && rival) return <CustomMatch
    initial={picked?.players ?? (captain ? [] : savedTeam?.players ?? [])}
    captain={picked ? undefined : captain}
    clubName={picked?.name} customAway={rival.from==="custom" || (!!custom && !vs && !picked)}
    source={rival.from} rival={rival.team} locked={!!link} cancel={()=>setEditing(false)}
    onReady={(team, opponent)=>{
      setPicked(team);
      const preset=CLUBS.find(c=>c===opponent);
      if (opponent !== rival.team) setRival({team:opponent,whole:!preset,from:preset?.id??"custom"});
      setError("");setEditing(false);
    }}
  />;

  if (stage === "play")
    return <MatchStage home={home} away={away} level={SHARP[sharp]} seed={seed} watch={watch} onFull={onFull} />;

  if (stage === "pens" && kits)
    return (
      <main className="wrap">
        <h1 className="page-title">Penalties</h1>
        <Shootout
          sides={[pens(home, kits[0]), pens(away, kits[1])]}
          onEnd={(p) => {
            setPenScore(p);
            // The draw was already counted, so take it back before counting this.
            save((x) => ({ record: { ...x.record, drawn: Math.max(0, x.record.drawn - 1) } }));
            settle([...full!.score], p);
            setStage("report");
          }}
        />
      </main>
    );

  if (stage === "report" && full)
    return (
      <Result m={full} home={home} away={away} penScore={penScore}>
        {full.score[0] === full.score[1] && !penScore && <button className="btn" onClick={() => setStage("pens")}>Settle it on penalties</button>}
        <button className={"btn" + (full.score[0] === full.score[1] && !penScore ? " alt" : "")} onClick={again}>Play again</button>
        <Link className="btn alt" href="/squad">Change the team</Link>
        <button
          className="btn alt"
          onClick={async () => setNote((await copyText(SITE + "/match?" + encodeTeam(home))) ? "Challenge link copied. Whoever opens it plays against your team." : "Could not copy the link.")}
        >
          Challenge a friend
        </button>
        <p role="status" className="full-row">{note}</p>
        {prize && prize.length > 0 && (
          <section className="prize">
            <h2>{signed ? `${signed} joins you` : `Take one of ${away.name}`}</h2>
            <p>{signed ? <>They have joined your squad. <Link href="/squad">See your team</Link></> : "You won, so one of them switches sides."}</p>
            <div className="offers">
              {prize.map((p) => (
                <PlayerTile key={p.login} player={p} disabled={!!signed} chosen={signed === p.login} onPick={() => { sign(p); setSigned(p.login); }} />
              ))}
            </div>
          </section>
        )}
        <Report m={full} seed={seed} />
      </Result>
    );

  const conflict = picked && rival
    ? opponentConflict(picked.players.map(p => p.login), rival.team, rival.whole ? "best" : "spread")
    : home.players.some(p => isFounder(p.login)) && away.players.some(p => isFounder(p.login))
      ? "Both GitHub accounts belong to the same player. Change a lineup before kickoff."
      : "";
  return (
    <main className="match-page">
      <FaceOff home={home} away={away} captain={mine && !picked ? s.captain : null} busy={!!scouting}>
        <button className="btn big" onClick={() => kickOff(false)} disabled={!!scouting || !!conflict}>Kick off</button>
        <button className="btn alt" onClick={() => kickOff(true)} disabled={!!scouting || !!conflict}>Auto-play</button>
        <button className="btn alt lineup-entry" disabled={!!scouting} onClick={()=>setEditing(true)}>{picked?"Edit lineups":"Pick GitHub players"}</button>
        <fieldset>
          <legend className="sr-only">How sharp are they?</legend>
          {(Object.keys(SHARP) as Sharp[]).map((k) => (
            <label key={k}><input type="radio" name="sharp" checked={sharp === k} onChange={() => setSharp(k)} />{k}</label>
          ))}
        </fieldset>
        {conflict ? <p role="alert" className="odds">{conflict}</p> : <p className="odds">{size} against {size}. {odds(home, away)}</p>}
        {repo && error && <p className="odds">GitHub would not send {repoOf(repo)}, so {away.name} are here instead.</p>}
      </FaceOff>

      <div className="wrap below">
        {picked && <p className="tip">Custom match · <button className="link" onClick={()=>{setPicked(null);if(!link)setRival(club(vs));}}>Return to {savedTeam?"my saved squad":"the Loan XI"}</button></p>}
        {!mine && <p className="tip">You are borrowing the Loan XI. <Link href="/squad">Build your own team</Link>: two people are enough.</p>}
        {link ? (
          <section className="opponents"><h2>{link.name} challenged you</h2><p>This is a friend&rsquo;s team. Beat them and you can take one of their players. <Link href="/match">Play somebody else</Link></p></section>
        ) : (
          <section className="opponents">
            <div>
              <h2>Play the people behind a repo</h2>
              <p>Its top contributors turn out against you, with their real stats.</p>
              <form
                className="inline"
                onSubmit={(e) => {
                  e.preventDefault();
                  const v = String(new FormData(e.currentTarget).get("repo")).trim();
                  if (v) void play(v);
                }}
              >
                <input name="repo" placeholder="owner/repo" aria-label="GitHub repository" required autoCapitalize="off" autoCorrect="off" spellCheck={false} />
                <button className="btn alt" disabled={!!scouting}>Bring them on</button>
              </form>
              <div className="chips">
                {REPOS.map((r) => <button key={r} className="chip" aria-pressed={rival?.from === r} disabled={!!scouting} onClick={() => void play(r)}>{r}</button>)}
              </div>
              <p role="status" className="status">{scouting}</p>
              {scouting && <Arrivals {...arrived} />}
              {error && <p role="alert" className="error">{error}</p>}
            </div>
            <div>
              <h2>Or a team of familiar names</h2>
              <ul className="groups">
                {CLUBS.map((c) => (
                  <li key={c.id}>
                    <button aria-pressed={rival?.from === c.id} disabled={!!scouting} onClick={() => { setError(""); setRival(club(c.id)); }}>
                      <span className="faces" aria-hidden>{[...c.players].sort((a, b) => b.ovr - a.ovr).slice(0, 4).map((p) => <img key={p.login} src={p.avatar} alt="" width={34} height={34} loading="lazy" />)}</span>
                      <b>{c.name}</b>
                      <em>{teamRating(c.players, c.formation)}</em>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        )}
        <details className="how"><summary>How to play</summary><Controls /></details>
      </div>
    </main>
  );
}

/** The other team walking in: a card for everyone who is here, a gap for everyone who is not. */
function Arrivals({ players, of }: { players: Player[]; of: number }) {
  return (
    <ol className="arrivals" aria-label="Players who have arrived">
      {Array.from({ length: of || 11 }, (_, i) => {
        const p = players[i];
        return <li key={i} data-here={p ? true : undefined} aria-hidden={p ? undefined : true}>{p && <><MatchCard player={p} /><span className="sr-only">{p.name}, {p.ovr}</span></>}</li>;
      })}
    </ol>
  );
}

function FaceOff({ home, away, captain, busy, children }: { home: Team; away: Team; captain: string | null; busy: boolean; children: React.ReactNode }) {
  const root = useRef<HTMLElement>(null);
  const key = away.name + away.players.map((p) => p.login).join();
  const first = useRef(true);
  useLayoutEffect(() => {
    if (calm()) return;
    const all = first.current;
    first.current = false;
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ defaults: { ease: "power3.out" } });
      if (all) tl.from('[data-side="home"] .lead-card', { x: -260, rotate: -14, opacity: 0, duration: 0.8 }, 0)
        .from('[data-side="home"] .hand-cards li', { y: 90, opacity: 0, duration: 0.5, stagger: 0.035 }, 0.25)
        .from(".clash > b", { scale: 3, opacity: 0, duration: 0.45, ease: "back.out(1.6)" }, 0.35);
      tl.from('[data-side="away"] .lead-card', { x: 260, rotate: 14, opacity: 0, duration: 0.8 }, all ? 0.12 : 0)
        .from('[data-side="away"] .hand-cards li', { y: 90, opacity: 0, duration: 0.5, stagger: 0.035 }, all ? 0.35 : 0.15);
    }, root);
    return () => ctx.revert();
  }, [key]);
  return (
    <section className="clash-stage" ref={root} aria-busy={busy} style={{ "--home": home.kit.a, "--away": away.kit.a } as React.CSSProperties}>
      <h1 className="sr-only">{home.name} against {away.name}</h1>
      <div className="night" aria-hidden><Stands words={`${home.name}  v  ${away.name}`} /><div className="lawn" /></div>
      <Lineup team={home} side="home" star={captain} />
      <div className="clash">
        <b aria-hidden>VS</b>
        {children}
      </div>
      <Lineup key={key} team={away} side="away" />
    </section>
  );
}

function Result({ m, home, away, penScore, children }: { m: Match; home: Team; away: Team; penScore: [number, number] | null; children: React.ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const [a, b] = m.score;
  const won = a > b || (!!penScore && penScore[0] > penScore[1]);
  const drawn = a === b && !penScore;
  const [mvp] = useState(() => marks(m)[0]);
  useLayoutEffect(() => {
    if (calm()) return;
    const ctx = gsap.context(() => {
      gsap.timeline({ defaults: { ease: "power3.out" } })
        .from("h1", { scale: 1.8, opacity: 0, duration: 0.5, ease: "back.out(1.4)" })
        .from(".big-score > *", { y: 40, opacity: 0, duration: 0.45, stagger: 0.08 }, 0.2)
        .from(".hero-card", { rotateY: 200, y: 120, opacity: 0, duration: 1.1, transformPerspective: 900 }, 0.35);
    }, root);
    return () => ctx.revert();
  }, []);
  return (
    <main className="wrap">
      <div className="result" ref={root} style={{ "--home": (won || drawn ? home : away).kit.a } as React.CSSProperties}>
        <div>
          <h1>{won ? "You win" : drawn ? "A draw" : "You lose"}</h1>
          <p className="big-score"><span>{home.name}</span><b>{a}:{b}</b><span>{away.name}</span></p>
          {penScore && <p className="pen-line">{penScore[0]}:{penScore[1]} on penalties</p>}
        </div>
        <figure className="hero-card"><MatchCard player={mvp.actor.info} full /><figcaption>Player of the match, {mvp.mark.toFixed(1)}</figcaption></figure>
      </div>
      <div className="after">{children}</div>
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
