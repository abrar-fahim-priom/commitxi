"use client";
import Link from "next/link";
import { PERSONAL, WORK, publicEdition } from "@/lib/github/combined";
import {playerPath} from "@/lib/share-preview";
import { SITE } from "@/config/site";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { inline, readImage, svgUrl, toneOf } from "@/lib/game/cardArt";
import { copyText } from "@/lib/game/copy";
import { sign, useCardStyle } from "@/lib/game/store";
import { toPlayer } from "@/lib/game/types";
import { languageLogoUrl } from "@/lib/github/languages";
import type { Card } from "@/lib/scoring/types";
import { foilFor, type CardArt } from "@/lib/three/card";
import { artwork, backgroundFor, colorFor, design, familyLabel, FIFA, query, sizeOf, type Design } from "@/lib/xi/card";
import { posName } from "@/lib/xi/faces";
import type { Place } from "./CardScene";
import { FormGuide } from "./scout/SkillPlot";
import Training from "./scout/Training";
import { Compare, Reveal } from "./scout/Showtime";
import { Honours, Rarity, Routes, Seasons } from "./scout/Chapters";
import Studio from "./scout/Studio";
import { useMotion } from "./scout/useMotion";
import { ROLE_NAME } from "./SquadScreen";

const CardScene = dynamic(() => import("./CardScene"), { ssr: false });

/** Kept in step with --card-h and the columns in scout.css. */
const place: Place = (w, h) => {
  if (w > 860) {
    const size = Math.min(0.8, (w * 0.56) / h);
    return { x: w > 1100 ? 0.71 : 0.73, y: 0.46, size };
  }
  const tall = Math.min(innerHeight * 0.52, w * 1.12);
  return { x: 0.5, y: (tall / 2 + 14) / h, size: tall / h };
};

/** Break a name into at most three lines of similar length. */
function nameLines(name: string) {
  const words = name.trim().split(/\s+/), out: string[] = [];
  const room = Math.max(Math.ceil(name.length / 3), ...words.map((w) => w.length));
  for (const w of words) {
    const last = out[out.length - 1];
    if (last && (last + " " + w).length <= room) out[out.length - 1] = last + " " + w;
    else out.push(w);
  }
  return out;
}
function saveAs(href: string, name: string) {
  const a = document.createElement("a");
  a.download = name;
  a.href = href;
  a.click();
}
type Assets = { key: string; photo: string; flag: string; logo: string; art: string };

export default function CardScreen({ card: c, initial }: { card: Card; initial: string }) {
  const router = useRouter();
  const [own, setD] = useState<Design>(() => design(c, new URLSearchParams(initial)));
  // A link that names a style shows that style. Otherwise the saved choice decides.
  const [picked, setPicked] = useState(() => new URLSearchParams(initial).has("style"));
  const saved = useCardStyle();
  const d = useMemo<Design>(
    () => (!picked && saved === "efootball" ? { ...own, family: 0, color: own.color === colorFor(c, own.family) ? colorFor(c, 0) : own.color } : own),
    [c, own, picked, saved],
  );
  const style = d.family === FIFA ? "fifa" : "efootball";
  const [back, setBack] = useState(() => new URLSearchParams(initial).get("side") === "back");
  const [got, setGot] = useState<Assets | null>(null);
  // The light travels with the art, so a change turns the card once, not twice.
  const [shown, setShown] = useState<{ art: CardArt | null; tone: string; foil: number } | null>(null);
  const [sound,toggle]=useState(false);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const tone = d.family === FIFA ? toneOf({ finish: c.finish, ovr: c.overall }) : d.color;
  const foil = Math.min(1.35, foilFor(c.overall) + (d.finish === "Chrome" ? 0.4 : d.finish === "Foil" ? 0.25 : 0));
  const root = useRef<HTMLElement>(null);
  const photo = useRef<Promise<string> | null>(null);
  useMotion(root);

  // Every picture on the card has to be inlined before it can become a texture.
  const slug = c.languageLogo?.slug, shield = backgroundFor(c, d.family);
  const key = [slug, d.country, shield].join("|");
  useEffect(() => {
    let on = true;
    const none = () => "";
    photo.current ??= readImage(c.avatarUrl, 640).catch(none);
    Promise.all([
      photo.current,
      d.country ? inline(`/badges/flags/${d.country}.png`).catch(none) : "",
      slug ? inline(languageLogoUrl(slug)).catch(none) : "",
      shield ? inline(shield).catch(none) : "",
    ]).then(([p, flag, logo, a]) => on && setGot({ key, photo: p, flag, logo, art: a }));
    return () => { on = false; };
  }, [c.avatarUrl, d.country, slug, shield, key]);

  const draw = (g: Assets, side: boolean) => svgUrl(artwork(c, d, g.photo, g.flag, side, g.logo, g.art));
  // Wait for a pause in typing or dragging a colour before making new textures.
  const started = useRef(false);
  useEffect(() => {
    if (!got || got.key !== key) return;
    const t = setTimeout(() => {
      started.current = true;
      const { width: w, height: h } = sizeOf(d);
      const side = (b: boolean) => svgUrl(artwork(c, d, got.photo, got.flag, b, got.logo, got.art));
      setShown({ art: { front: side(false), back: side(true), w, h }, tone, foil });
    }, started.current ? 220 : 0);
    return () => clearTimeout(t);
  }, [c, d, got, key, tone, foil]);

  const change = (p: Partial<Design>) => { setPicked(true); setD({ ...d, ...p }); };
  const wear = (family: number) => change({ family, color: colorFor(c, family) });
  const scene = { ...(shown ?? { art: null, tone, foil }), words: (c.name.trim() || c.login).toUpperCase(), turned: back, onTurn: setBack };

  const download = async () => {
    if (!got || got.key !== key) return;
    setBusy(true);
    setNote("");
    try {
      const img = new Image();
      img.src = draw(got, back);
      await img.decode();
      const k = document.createElement("canvas");
      Object.assign(k, sizeOf(d));
      k.getContext("2d")!.drawImage(img, 0, 0);
      saveAs(k.toDataURL(), `${c.login}-${familyLabel(d.family)}.png`);
    } catch {
      setNote("The download failed. Try again, or take a screenshot.");
    }
    setBusy(false);
  };
  const share = async (embed: boolean) => {
    const q = "?" + query(d) + (publicEdition(c.login) && !c.combined ? "&combined=0" : "") + (back ? "&side=back" : "");
    const url = SITE + (embed ? "/"+c.login+".png" : playerPath(c.login)) + q;
    const text = embed ? `<img src="${url.replaceAll("&", "&amp;")}" alt="${c.login} on Commit XI" width="270">` : url;
    setNote((await copyText(text)) ? (embed ? "Embed code copied. Paste it into your README." : "Link copied. It opens this exact card.") : text);
  };
  const tools = (
    <div className="tools">
      <button className="tool" onClick={() => setBack(!back)}>Flip</button>
      <button className="tool" onClick={() => share(false)}>Copy link</button>
      <button className="tool" onClick={download} disabled={busy || got?.key !== key}>{busy ? "Rendering…" : "Download"}</button>
      <button className="tool" onClick={() => share(true)}>README embed</button>
      <button className="tool" disabled={got?.key !== key || busy} onClick={async()=>{
        if(!got)return;
        setBusy(true);setNote("Rendering a five-second clip…");
        try{const {highlight}=await import("@/lib/game/highlight");setNote(await highlight(c,draw(got,false),tone))}catch{setNote("Highlight unavailable. Try the PNG download.")}finally{setBusy(false)}
      }}>Save highlight</button>
      <p role="status">{note}</p>
    </div>
  );

  const lines = nameLines(c.name || c.login), longest = Math.max(...lines.map((l) => l.length));
  const madridista = [PERSONAL, WORK].includes(c.login.toLowerCase());
  return (
    <main className="scout" ref={root} style={{ "--tone": tone } as React.CSSProperties}>
      <section className="own">
        <CardScene {...scene} place={place} label={`${c.name}, ${c.overall} ${posName(c.position, style)}. Drag to turn the card, or use the Flip button.`} />
        <Reveal card={c} country={d.country} ready={!!shown} sound={sound} toggle={toggle}/>
        <div className="own-info">
          <div className="xi-label">{c.combined?"Combined edition · Personal + work":"@"+c.login+(c.login===PERSONAL?" · Founder edition":"")}{madridista && " · Madridista"}</div>
          <h1 className="hero-name" style={{ "--len": longest, "--rows": lines.length } as React.CSSProperties}>
            {lines.map((l, i) => <span key={i} style={{ animationDelay: `${0.1 + i * 0.09}s` }}>{l}{i < lines.length - 1 ? " " : ""}</span>)}
          </h1>
          <div className="own-rank hero-in">
            <strong>{c.overall}</strong>
            <p><b>{ROLE_NAME[c.position].replace(/^./, ch => ch.toUpperCase())} · {c.archetype}</b>{c.archetypeBlurb}.</p>
          </div>
          <div className="own-do hero-in">
            <a className="btn big" href="#skills">Explore stats ↓</a>
            {c.combined ? <div className="account-pair">
              {c.combined.map(p=><a key={p.login} href={playerPath(p.login)+(publicEdition(p.login) ? "?combined=0" : "")}>@{p.login}<b>{p.contributions.toLocaleString("en")} contributions ↗</b></a>)}
              <small>One rating across both accounts. Shared active dates count once. Open either profile to play.</small>
            </div> : <><button className="btn alt" onClick={() => { sign(toPlayer(c)); router.push("/squad"); }}>Sign to my team</button>
            <form
              className="inline"
              onSubmit={(e) => {
                e.preventDefault();
                const u = String(new FormData(e.currentTarget).get("rival")).trim().replace(/^@/, "");
                if (u) router.push(`/${c.login}/vs/${u}`);
              }}
            >
              <input name="rival" placeholder="A rival's username" aria-label="Rival's GitHub username" required pattern="@?[A-Za-z0-9](?:[A-Za-z0-9]|-){0,38}" title="A GitHub username" autoCapitalize="off" autoCorrect="off" spellCheck={false} />
              <button className="btn alt">Play 1v1</button>
            </form></>}
          </div>
        </div>
        {tools}
      </section>
      <Training card={c} number={d.number||"11"} country={d.country} sound={sound}/>
      <FormGuide card={c}/>
      <Compare card={c}/>
      <Routes card={c} />
      <Rarity card={c} look={d} photo={got?.photo ?? ""} logo={got?.logo ?? ""} flag={got?.flag ?? ""} />
      <Seasons card={c} />
      <Honours card={c} />
      <Studio card={c} d={d} scene={scene} change={change} wear={wear} onBack={() => setBack(true)} tools={tools} />
      <div className="closing"><a className="btn alt" href="#skills">Back to stats ↑</a><a className="btn alt" href="#compare">Compare players</a>{c.combined?<Link className="btn" href="/">Find a player</Link>:<button className="btn" onClick={()=>{sign(toPlayer(c));router.push("/squad")}}>Sign to my team ↗</button>}</div>
    </main>
  );
}
