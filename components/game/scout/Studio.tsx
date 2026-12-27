"use client";

import { useState, type ReactNode } from "react";
import { COUNTRIES } from "@/lib/countries";
import { readImage } from "@/lib/game/cardArt";
import type { Card } from "@/lib/scoring/types";
import { backgroundFor, studioFamilies, familyLabel, FIFA, finishes, type Design } from "@/lib/xi/card";

import CardSwitch from "../CardSwitch";
import type { CardSceneProps } from "../CardScene";
import { firstName } from "./Chapters";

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
  return (
    <section className="studio" id="studio" aria-labelledby="ch-studio">
      <button className="studio-view" onClick={()=>scene.onTurn?.(!scene.turned)} aria-label="Flip studio card">
        {scene.art && <img loading="lazy" alt={c.name+" preview"} src={scene.turned?scene.art.back:scene.art.front} />}
      </button>
      <div className="studio-desk">
        <header>
          <h2 id="ch-studio">Make it {firstName(c)}&rsquo;s own</h2>
          <p>Every change shows on the card straight away, and in the link you share.</p>
        </header>
        <CardSwitch value={fifa ? "fifa" : "efootball"} onChange={(v) => wear(v === "fifa" ? FIFA : 0)} />
        {!fifa && (
          <div role="group" aria-label="Card design">
            <h3>Design</h3>
            <div className="edition-grid">
              {studioFamilies.map(i => (
                <button key={i} type="button" aria-pressed={d.family === i} onClick={() => wear(i)}>
                  <span aria-hidden="true" style={{backgroundImage:backgroundFor(c,i) ? `url("${backgroundFor(c,i)}")` : undefined}} />
                  {familyLabel(i)}
                </button>
              ))}
            </div>
          </div>
        )}
        <fieldset>
          <legend>Finish</legend>
          {finishes.map((x) => <label key={x}><input type="radio" name="card-finish" checked={d.finish === x} onChange={() => change({ finish: x })} />{x}</label>)}
        </fieldset>
        <div className="fields">
          <label>{fifa ? "Text colour" : "Accent"}<input type="color" value={d.color} onChange={(e) => change({ color: e.target.value })} /></label>
          <label>Shirt number<input value={d.number} inputMode="numeric" onChange={(e) => change({ number: e.target.value.replace(/\D/g, "").slice(0, 2) })} /></label>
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
