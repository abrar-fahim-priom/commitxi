"use client";
import PlayerSearch from "./PlayerSearch";
import dynamic from "next/dynamic";
import Link from "next/link";
import { ArrowUpRight, CirclePlay } from "lucide-react";
import { PERSONAL, isFounder } from "@/lib/identity";
import { playerPath } from "@/lib/share-preview";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { scoutPlayer } from "@/lib/game/api";
import { playerArt, toneOf } from "@/lib/game/cardArt";
import { inRoster } from "@/lib/game/clubs";
import { useCardStyle } from "@/lib/game/store";
import type { Player } from "@/lib/game/types";
import { foilFor, type CardArt } from "@/lib/three/card";
import { KINDS, posName, type Kind } from "@/lib/xi/faces";
import type { StatKey } from "@/lib/scoring/types";
import AttractMatch from "./AttractMatch";
import CardSwitch from "./CardSwitch";
import type { Place } from "./CardScene";
import HomeDuel from "./HomeDuel";
import HomeEleven from "./HomeEleven";
import { STAT_NAME } from "./PlayerTile";

const CardScene = dynamic(() => import("./CardScene"), { ssr: false });
const FACES = ["torvalds", PERSONAL, "gaearon", "ThePrimeagen", "karpathy", "sindresorhus", "yyx990803", "mitchellh"].map(inRoster).filter((p) => p !== null);

// The card stands in the middle on a wide screen and at the top on a phone.
const place: Place = (w, h) => (w < 760 ? { x: 0.5, y: 0.485, size: 0.7 } : w < 1100 ? { x: 0.72, y: 0.5, size: Math.min(0.78, (w * 0.5) / h) } : { x: 0.53, y: 0.5, size: 0.83 });

export default function Home({ style }: { style: string | null }) {
  const router = useRouter();
  const saved = useCardStyle();
  const [override, setOverride] = useState<"fifa" | "efootball" | null>(null);
  const cards = override ?? (style ? style === "FIFA" ? "fifa" : "efootball" : saved);
  const [who, setWho] = useState<Player>(FACES[0]);
  const [mine, setMine] = useState(false);
  const [art, setArt] = useState<{ art: CardArt; tone: string; foil: number } | null>(null);
  const touched = useRef(false);

  useEffect(() => {
    let on = true;
    const key = style?.toLowerCase() as Kind | undefined;
    const edition = !override && key && Object.hasOwn(KINDS,key) ? key : undefined;
    playerArt(who, cards, edition).then((a) => on && setArt({ art: a, tone: edition ? KINDS[edition].accent : toneOf(who), foil: foilFor(who.ovr) }));
    return () => { on = false; };
  }, [who, cards, style, override]);

  // Show the combined snapshot immediately, then refresh it from the same card as search.
  useEffect(() => {
    if (mine || !isFounder(who.login)) return;
    let active = true;
    scoutPlayer(PERSONAL).then((player) => {
      if (active) setWho(player);
    }).catch(() => {}); // Keep the combined roster entry when offline.
    return () => { active = false; };
  }, [mine, who.login]);

  // Deal through the well-known faces once, until the visitor does something.
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let n = 0;
    const t = setInterval(() => {
      if (touched.current || ++n >= FACES.length) return clearInterval(t);
      if (!document.hidden && scrollY < innerHeight / 2) setWho(FACES[n]);
    }, 6000);
    return () => clearInterval(t);
  }, []);
  const pick = (p: Player) => { touched.current = true; setMine(false); setWho(p); };

  const words = useMemo(() => who.name.toUpperCase(), [who]);
  const link = playerPath(who.login) + "?style=" + encodeURIComponent((!override && style) || (cards === "fifa" ? "FIFA" : "Matchday"));
  const openCard = (
    <Link className="btn open-card" prefetch={false} href={link} aria-label={`Open full card for @${who.login}`}>
      <b>{who.ovr} {posName(who.pos, cards)}</b>
      Open full card <ArrowUpRight size={19} aria-hidden="true" />
    </Link>
  );
  const long = Math.max(...who.name.split(/\s+/).map((x) => x.length));
  return (
    <main className="home" style={{ "--tone": toneOf(who) } as React.CSSProperties}>
      <section className="hero">
        <CardScene art={art?.art ?? null} tone={art?.tone ?? toneOf(who)} foil={art?.foil ?? 0.5} words={words} place={place} label={`${who.name}'s player card, rated ${who.ovr}`} />
        <div className="hero-ask">
          <h1>{mine ? `Meet ${who.login}.` : "Your GitHub is a footballer."}</h1>
          <p>{mine ? "That is the card your work earned. Open it to see where every number comes from." : "Type a username. Real stats become a rated player card, and the card can play."}</p>
          <PlayerSearch label="GitHub username" action="Find player" alternate={mine}
            onFocus={()=>{touched.current=true}}
            onPick={player=>{setWho(player);setMine(true)}} />
          <Link prefetch={false} onFocus={()=>{touched.current=true}} className="season-link" href={"/wrapped/"+who.login}><CirclePlay size={22}/> Watch {mine?"your":"season"} Wrapped <span>↗</span></Link>
          {!mine && <div className="small-open">{openCard}<small>@{who.login}</small></div>}
          {mine && (
            <div className="row">
              <Link className="btn" prefetch={false} href={link}>Open full card <ArrowUpRight size={20} aria-hidden="true" /></Link>
              <a className="btn alt" href="#duel">Play 1v1</a>
            </div>
          )}
        </div>

        <div className="hero-who" aria-live="polite">
          <p className="hero-name" style={{ fontSize: `clamp(1.8rem, ${(32 / long).toFixed(2)}vw, 4.6rem)` }}>{who.name}</p>
          <small>@{who.login}{who.combined && " · Founder · Personal + work"}</small>
          <dl>
            {(Object.keys(STAT_NAME) as StatKey[]).map((k) => (
              <div key={k}><dt>{STAT_NAME[k]}</dt><dd>{who.stats[k]}</dd><i style={{ width: who.stats[k] + "%" }} /></div>
            ))}
          </dl>
          {!mine && openCard}
        </div>

        <div className="hero-foot">
          <ul aria-label="Featured developers">
            {FACES.map((p) => (
              <li key={p.login}>
                <button onClick={() => pick(p)} aria-pressed={p.login === who.login} title={p.name+" · @"+p.login} aria-label={`Show ${p.name} @${p.login}`}><img src={p.avatar} alt="" width={44} height={44} /></button>
              </li>
            ))}
          </ul>
          <CardSwitch value={cards} onChange={setOverride} />
        </div>
      </section>

      <section id="wrapped" className="season-banner" aria-labelledby="wrapped-title">
        <div>
          <strong>COMMIT XI &nbsp; / &nbsp; WRAPPED</strong>
          <h2 id="wrapped-title">Your season<br/>in code.</h2>
          <p>Find your matchday, longest streak and biggest performance. Take all eight stories home as a video, slides or a poster.</p>
          <Link prefetch={false} href={"/wrapped/"+who.login} onFocus={()=>{touched.current=true}}><CirclePlay/> Watch @{who.login}’s season</Link>
          <PlayerSearch label="GitHub username" action="View Wrapped" onPick={player=>router.push("/wrapped/"+player.login)} onFocus={()=>{touched.current=true}}/>
        </div>
        <div className="season-illustration" aria-hidden="true"><i/><b>XI</b><span>★ &nbsp; MATCHDAY &nbsp; ★</span></div>
      </section>
      <HomeDuel who={who} mine={mine} />
      <HomeEleven who={who} mine={mine} />

      <section className="live">
        <AttractMatch />
        <div>
          <h2>Team battle</h2>
          <p>Pick GitHub players for both sides. Take control at kickoff or watch the match unfold.</p>
          <div className="row">
            <Link className="btn" href={mine ? "/match?custom=1&captain="+encodeURIComponent(who.login) : "/match?custom=1"}>Build custom teams</Link>
            <button className="btn alt" onClick={() => router.push("/match")}>Quick match</button>
          </div>
        </div>
      </section>
    </main>
  );
}
