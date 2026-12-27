"use client";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { COUNTRIES } from "@/lib/countries";
import { readImage } from "@/lib/game/cardArt";
import type { Card } from "@/lib/scoring/types";
import { families, FIFA, finishes, SIGNATURE, type Design } from "@/lib/xi/card";
import type { Place } from "../CardScene";
import CardSwitch from "../CardSwitch";
import type { CardSceneProps } from "../CardScene";
import { firstName } from "./Chapters";

const CardScene = dynamic(() => import("../CardScene"), { ssr: false });
const place: Place = (w, h) => ({ x: 0.5, y: 0.5, size: Math.min(0.8, (w * 1.15) / h) });

interface Props {
  card: Card;
  d: Design;
  scene: Omit<CardSceneProps, "place" | "label">;
  change: (p: Partial<Design>) => void;
  wear: (family: number) => void;
  onBack: () => void;
  tools: ReactNode;
}
/** Where the card is dressed. The preview stays in view while the controls scroll. */
export default function Studio({ card: c, d, scene, change, wear, onBack, tools }: Props) {
  const fifa = d.family === FIFA;
  const [error, setError] = useState("");
  // A second 3D view is only worth starting once somebody comes near it.
  const box = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setNear(true); io.disconnect(); } }, { rootMargin: "500px" });
    io.observe(box.current!);
    return () => io.disconnect();
  }, []);
  return (
    <section className="studio" id="studio" aria-labelledby="ch-studio">
      <div className="studio-view" ref={box}>{near && <CardScene {...scene} place={place} label={`Preview of ${c.name}'s card`} />}</div>
      <div className="studio-desk">
        <header>
          <h2 id="ch-studio">Make it {firstName(c)}&rsquo;s own</h2>
          <p>Every change shows on the card straight away, and in the link you share.</p>
        </header>
        <CardSwitch value={fifa ? "fifa" : "efootball"} onChange={(v) => wear(v === "fifa" ? FIFA : 0)} />
        {!fifa && (
          <div role="group" aria-label="Card design">
            <h3>Design</h3>
            <div className="chips">
              {families.slice(0, SIGNATURE + 1).map((f, i) => <button key={f} className="chip" aria-pressed={d.family === i} onClick={() => wear(i)}>{f}</button>)}
            </div>
          </div>
        )}
        <fieldset>
          <legend>Finish</legend>
          {finishes.map((x) => <label key={x}><input type="radio" name="card-finish" checked={d.finish === x} onChange={() => change({ finish: x })} />{x}</label>)}
        </fieldset>
        <div className="fields">
          <label>{fifa ? "Text colour" : "Accent"}<input type="color" value={d.color} onChange={(e) => change({ color: e.target.value })} /></label>
          {!fifa && <label>Shirt number<input value={d.number} inputMode="numeric" onChange={(e) => change({ number: e.target.value.replace(/\D/g, "").slice(0, 2) })} /></label>}
          <label className={fifa ? undefined : "wide"}>Flag
            <select value={d.country} onChange={(e) => change({ country: e.target.value })}>
              <option value="">No flag</option>
              {COUNTRIES.map((x) => <option key={x.code} value={x.code}>{x.name}</option>)}
            </select>
          </label>
          {(["photo", "crest"] as const).map((k) => (
            <label key={k} className="file">{k === "photo" ? "Your own photo" : "Club crest"}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  setError("");
                  try { change({ [k]: await readImage(f, k === "photo" ? 640 : 180) }); } catch (x) { setError((x as Error).message); }
                }}
              />
            </label>
          ))}
          <label className="wide">Motto on the back<input maxLength={34} value={d.motto} onFocus={onBack} onChange={(e) => change({ motto: e.target.value })} /></label>
        </div>
        {error && <p role="alert" className="error">{error}</p>}
        <p className="fine">Photos stay on your device: they are in your download, not in links or embeds.</p>
        {tools}
      </div>
    </section>
  );
}
