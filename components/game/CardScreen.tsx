"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import StatRadar from "@/components/StatRadar";
import TiltCard from "@/components/TiltCard";
import TrophySprite, { AWARD_SPRITES } from "@/components/TrophySprite";
import { AWARD_META, groupAwards } from "@/lib/awards";
import { COUNTRIES } from "@/lib/countries";
import { copyText } from "@/lib/game/copy";
import { sign, useCardStyle } from "@/lib/game/store";
import { toPlayer } from "@/lib/game/types";
import { languageLogoUrl } from "@/lib/github/languages";
import type { Card, StatKey } from "@/lib/scoring/types";
import { artwork, colorFor, design, families, FIFA, finishes, query, SIGNATURE, sizeOf, type Design } from "@/lib/xi/card";
import { posName } from "@/lib/xi/faces";
import { fifaArt } from "@/lib/xi/fifa";
import CardSwitch from "./CardSwitch";
import { ROLE_NAME } from "./SquadScreen";

const STAT: Record<StatKey, [string, string]> = {
  pac: ["Speed", "Active days and contributions this year"],
  sho: ["Finishing", "Stars on their repos, and followers"],
  pas: ["Passing", "Pull requests this year"],
  dri: ["Dribbling", "Languages and number of public repos"],
  def: ["Defending", "Code reviews and issues"],
  phy: ["Physical", "Lifetime contributions and years active"],
};

async function readImage(source: File | string, side: number) {
  const blob = typeof source === "string" ? await fetch(source).then((r) => r.blob()) : source;
  if (blob.size > 12_000_000 || !/^image\/(jpeg|png|webp|gif)$/.test(blob.type)) throw new Error("Choose a PNG, JPEG or WebP under 12 MB.");
  const pic = await createImageBitmap(blob);
  const size = Math.min(pic.width, pic.height);
  const c = document.createElement("canvas");
  c.width = c.height = side;
  c.getContext("2d")!.drawImage(pic, (pic.width - size) / 2, (pic.height - size) / 2, size, size, 0, 0, side, side);
  pic.close();
  return c.toDataURL(side === 640 ? "image/jpeg" : "image/png", 0.92);
}
const inline = async (url: string) => {
  const b = await fetch(url).then((r) => (r.ok ? r.blob() : Promise.reject(new Error(url))));
  return new Promise<string>((done, fail) => {
    const r = new FileReader();
    r.onload = () => done(String(r.result));
    r.onerror = fail;
    r.readAsDataURL(b);
  });
};
function saveAs(href: string, name: string) {
  const a = document.createElement("a");
  a.download = name;
  a.href = href;
  a.click();
}

export default function CardScreen({ card: c, initial }: { card: Card; initial: string }) {
  const router = useRouter();
  const [own, setD] = useState<Design>(() => design(c, new URLSearchParams(initial)));
  // A link that names a style shows that style. Otherwise the saved choice decides.
  const [picked, setPicked] = useState(() => new URLSearchParams(initial).has("style"));
  const saved = useCardStyle();
  const d: Design = !picked && saved === "fifa" ? { ...own, family: FIFA, color: own.color === colorFor(c, own.family) ? colorFor(c, FIFA) : own.color } : own;
  const style = d.family === FIFA ? "fifa" : "efootball";
  const [back, setBack] = useState(() => new URLSearchParams(initial).get("side") === "back");
  const [photo, setPhoto] = useState("");
  const [flag, setFlag] = useState("");
  const [logo, setLogo] = useState("");
  const [art, setArt] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const awards = groupAwards(c.awards);

  useEffect(() => {
    let on = true;
    readImage(c.avatarUrl, 640).then((v) => on && setPhoto(v)).catch(() => {});
    return () => { on = false; };
  }, [c.avatarUrl]);
  const artUrl = d.family === FIFA ? fifaArt(c) : "";
  useEffect(() => {
    if (!artUrl) return;
    let on = true;
    inline(artUrl).then((v) => on && setArt(v)).catch(() => {});
    return () => { on = false; };
  }, [artUrl]);
  const slug = c.languageLogo?.slug;
  useEffect(() => {
    if (!slug) return;
    let on = true;
    inline(languageLogoUrl(slug)).then((v) => on && setLogo(v)).catch(() => {});
    return () => { on = false; };
  }, [slug]);
  useEffect(() => {
    if (!d.country) return;
    let on = true;
    inline(`/badges/flags/${d.country}.png`).then((v) => on && setFlag(v)).catch(() => {});
    return () => { on = false; };
  }, [d.country]);

  const change = (p: Partial<Design>) => { setPicked(true); setD({ ...d, ...p }); };
  const wear = (family: number) => change({ family, color: colorFor(c, family) });
  const src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(artwork(c, d, photo, d.country ? flag : "", back, logo, art));

  const download = async () => {
    setBusy(true);
    setNote("");
    try {
      const img = new Image();
      img.src = src;
      await img.decode();
      const k = document.createElement("canvas");
      Object.assign(k, sizeOf(d));
      k.getContext("2d")!.drawImage(img, 0, 0);
      saveAs(k.toDataURL(), `${c.login}-${families[d.family]}.png`);
    } catch {
      setNote("The download failed. Try again, or take a screenshot.");
    }
    setBusy(false);
  };
  const share = async (embed: boolean) => {
    const q = "?" + query(d) + (back ? "&side=back" : "");
    const url = `${location.origin}/${c.login}${embed ? ".png" : ""}${q}`;
    const text = embed ? `<img src="${url.replaceAll("&", "&amp;")}" alt="${c.login} on Commit XI" width="270">` : url;
    setNote((await copyText(text)) ? (embed ? "Embed code copied. Paste it into your README." : "Link copied.") : text);
  };

  return (
    <main className="wrap scout">
      <div className="scout-card">
        <div className="on-grass">
          <TiltCard>
            <button className="flip" onClick={() => setBack(!back)} aria-label="Flip the card"><img src={src} alt={`${c.name}, ${c.overall} ${posName(c.position, style)}`} /></button>
          </TiltCard>
        </div>
        <CardSwitch value={style} onChange={(v) => wear(v === "fifa" ? FIFA : 0)} />
        {d.family !== FIFA && <div className="chips designs" role="group" aria-label="Card design">
          {families.slice(0, SIGNATURE + 1).map((f, i) => (
            <button key={f} className="chip" aria-pressed={d.family === i} onClick={() => wear(i)}>{f}</button>
          ))}
        </div>}
        <div className="row">
          <button className="btn alt" onClick={download} disabled={busy}>{busy ? "Rendering…" : "Download"}</button>
          <button className="btn alt" onClick={() => share(false)}>Copy link</button>
          <button className="btn alt" onClick={() => share(true)}>README embed</button>
        </div>
        <p role="status" className="note">{note}</p>
      </div>

      <div className="sheet">
        <header>
          <h1>{c.name}</h1>
          <p><b>{c.archetype}</b>, {ROLE_NAME[c.position]}. {c.archetypeBlurb.charAt(0).toUpperCase() + c.archetypeBlurb.slice(1).replace(" — ", ": ")}.</p>
        </header>
        <div className="actions">
          <button
            className="btn"
            onClick={() => {
              const r = sign(toPlayer(c));
              if (r === "already") setNote("");
              router.push("/squad");
            }}
          >
            Sign to my team
          </button>
          <form
            className="inline"
            onSubmit={(e) => {
              e.preventDefault();
              const u = String(new FormData(e.currentTarget).get("rival")).trim().replace(/^@/, "");
              if (u) router.push(`/${c.login}/vs/${u}`);
            }}
          >
            <input name="rival" placeholder="Rival's username" aria-label="Rival's GitHub username" required pattern="@?[A-Za-z0-9](?:[A-Za-z0-9]|-){0,38}" title="A GitHub username" autoCapitalize="off" autoCorrect="off" spellCheck={false} />
            <button className="btn alt">Penalties</button>
          </form>
        </div>

        <section className="stats">
          <ul>
            {(Object.keys(STAT) as StatKey[]).map((k) => (
              <li key={k}>
                <b>{STAT[k][0]}</b><strong>{c.stats[k]}</strong>
                <span className="bar"><i style={{ width: c.stats[k] + "%" }} /></span>
                <small>{STAT[k][1]}</small>
              </li>
            ))}
          </ul>
          <div className="radar"><StatRadar stats={c.stats} accent="#0f7b3f" /></div>
        </section>

        {!!c.rating && (
          <section>
            <h2>Why {c.overall}</h2>
            <p>There are three ways to be great here, and the best one counts most. {c.name.split(" ")[0]} is a <b>{c.rating.path.toLowerCase()}</b>.</p>
            <dl className="paths">
              {Object.entries(c.rating.paths).map(([k, v]) => <div key={k} data-best={k === c.rating!.path || undefined}><dt>{k}</dt><dd>{Math.round(v)}</dd></div>)}
            </dl>
          </section>
        )}
        {awards.length > 0 && (
          <section>
            <h2>Trophy cabinet</h2>
            <ul className="cabinet">
              {awards.map((g) => (
                <li key={g.key}>
                  <TrophySprite sprite={AWARD_SPRITES[g.key].sprite} size={92} />
                  <b>{AWARD_META[g.key].title}{g.instances.length > 1 ? ` ×${g.instances.length}` : ""}</b>
                  <small>{g.instances.map((x) => x.year ?? x.edition).filter(Boolean).join(", ") || g.instances[0].reason}</small>
                </li>
              ))}
            </ul>
          </section>
        )}
        {c.report.playstyles.length > 0 && (
          <section>
            <h2>Playstyles</h2>
            <ul className="styles">
              {c.report.playstyles.map((p) => <li key={p.name} data-plus={p.plus || undefined}><b>{p.name}{p.plus ? "+" : ""}</b><small>{p.reason.replace(" — elite tier", "")}</small></li>)}
            </ul>
          </section>
        )}
        <details>
          <summary>Customise the card</summary>
          <div className="fields">
            <label>{d.family === FIFA ? "Text colour" : "Accent"}<input type="color" value={d.color} onChange={(e) => change({ color: e.target.value })} /></label>
            <label>Finish<select value={d.finish} onChange={(e) => change({ finish: e.target.value })}>{finishes.map((x) => <option key={x}>{x}</option>)}</select></label>
            {d.family !== FIFA && <label>Shirt number<input value={d.number} inputMode="numeric" onChange={(e) => change({ number: e.target.value.replace(/\D/g, "").slice(0, 2) })} /></label>}
            <label>Flag
              <select value={d.country} onChange={(e) => { setFlag(""); change({ country: e.target.value }); }}>
                <option value="">No flag</option>
                {COUNTRIES.map((x) => <option key={x.code} value={x.code}>{x.name}</option>)}
              </select>
            </label>
            {(["photo", "crest"] as const).map((k) => (
              <label key={k}>{k === "photo" ? "Your own photo" : "Club crest"}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    try { change({ [k]: await readImage(f, k === "photo" ? 640 : 180) }); } catch (x) { setNote((x as Error).message); }
                  }}
                />
              </label>
            ))}
            <label className="full">Motto on the back<input maxLength={34} value={d.motto} onFocus={() => setBack(true)} onChange={(e) => change({ motto: e.target.value })} /></label>
          </div>
          <p>Photos stay on your device: they are in your download, not in links or embeds.</p>
        </details>
      </div>
    </main>
  );
}
