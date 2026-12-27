"use client";
import { useEffect, useRef, useState } from "react";
import TrophySprite, { AWARD_SPRITES } from "@/components/TrophySprite";
import { AWARD_META, groupAwards } from "@/lib/awards";
import type { Card, StatKey, YearBreakdown } from "@/lib/scoring/types";
import { artwork, colorFor, families, type Design } from "@/lib/xi/card";
import { KINDS, kindOf, type Kind } from "@/lib/xi/faces";
import { svgUrl } from "@/lib/game/cardArt";

const n = (v: number) => v.toLocaleString("en");
const many = (v: number, one: string, more = one + "s") => (v ? `${n(v)} ${v === 1 ? one : more}` : `no ${more}`);
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
export const firstName = (c: Card) => c.name.trim().split(/\s+/)[0] || c.login;

/** Each attribute, with the numbers from this person's profile that feed it. */
function sources(c: Card): Record<StatKey, [string, string, string]> {
  // The report leaves zeros out, so a missing count is a zero.
  const of = (label: string) => c.report.metrics.find((m) => m.label === label)?.value ?? 0;
  const has = (label: string) => c.report.metrics.some((m) => m.label === label);
  const years = c.years?.length ?? 0;
  return {
    pac: ["Speed", cap(many(of("Commits"), "commit")) + " this year", "How often they are active, and how much they do on those days"],
    sho: ["Finishing", `${cap(many(of("Stars earned"), "star"))} and ${many(of("Followers"), "follower")}`, "Stars on their own repos count most"],
    pas: ["Passing", `${cap(many(of("Pull requests"), "pull request"))} this year, ${many(of("Followers"), "follower")}`, "Work sent to other people's projects counts most"],
    dri: ["Dribbling", cap(many(of("Languages"), "language")) + (has("Repositories") ? ` across ${many(of("Repositories"), "public repo")}` : ""), "How many languages they use, and how many repos they keep"],
    def: ["Defending", `${cap(many(of("Code reviews"), "code review"))} and ${many(of("Issues"), "issue")} this year`, "Reviews count more than issues"],
    phy: ["Physical", cap(many(of("Contributions"), "contribution")) + (years ? ` over ${many(years, "year")}` : " in total"), "Everything they have ever done, and for how long"],
  };
}

export function Attributes({ card: c }: { card: Card }) {
  const from = sources(c);
  const order = (Object.keys(from) as StatKey[]).sort((a, b) => c.stats[b] - c.stats[a]);
  return (
    <section className="chapter" data-chapter aria-labelledby="ch-play">
      <h2 id="ch-play" data-rise>{firstName(c)}&rsquo;s best is {from[order[0]][0].toLowerCase()}.</h2>
      <ol className="attrs">
        {order.map((k) => (
          <li key={k}>
            <strong data-count={c.stats[k]}>{c.stats[k]}</strong>
            <h3>{from[k][0]}</h3>
            <p><b>{from[k][1]}</b><span>{from[k][2]}</span></p>
            <div className="lights" aria-hidden><i data-grow="x" style={{ width: c.stats[k] + "%" }} /></div>
          </li>
        ))}
      </ol>
    </section>
  );
}

const ROUTE: Record<string, string> = {
  Builder: "Shows up often and has done so for years",
  Creator: "Makes things other people star",
  Collaborator: "Sends pull requests and reviews code",
};
export function Routes({ card: c }: { card: Card }) {
  if (!c.rating) return null;
  const list = Object.entries(c.rating.paths).sort((a, b) => b[1] - a[1]);
  const at = (v: number) => Math.max(0, Math.min(100, ((v - 40) / 59) * 100));
  return (
    <section className="chapter routes" data-chapter aria-labelledby="ch-why">
      <div>
        <h2 id="ch-why" data-rise>Why {c.overall}? {firstName(c)} is a {c.rating.path.toLowerCase()}.</h2>
        <p data-rise>There are three ways to be great here, so stars are never the only one. The best route makes up 80% of the rating and the second best the other 20%.</p>
      </div>
      <ol>
        {list.map(([name, v], i) => (
          <li key={name} data-best={i === 0 || undefined}>
            <h3>{name}</h3>
            <p>{ROUTE[name]}</p>
            <div className="lane"><i data-grow="x" data-delay={i * 0.12} style={{ width: at(v) + "%" }} /><b style={{ left: at(v) + "%" }}>{Math.round(v)}</b></div>
          </li>
        ))}
      </ol>
    </section>
  );
}

const STEPS: [Kind, number][] = [["squad", 0], ["graph", 75], ["branch", 83], ["legend", 89], ["fame", 93]];
export function Rarity({ card: c, look, photo, logo, flag }: { card: Card; look: Design; photo: string; logo: string; flag: string }) {
  // On a phone the tiers scroll sideways, so start at the one they have.
  const rail = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const el = rail.current, mine = el?.querySelector<HTMLElement>("[data-state=here]");
    if (el && mine) el.scrollLeft = mine.offsetLeft - (el.clientWidth - mine.clientWidth) / 2;
  }, []);
  const kind = kindOf(c), founder = c.finish === "founder";
  const here = kind === "fame" ? 4 : STEPS.findLastIndex(([, t]) => c.overall >= t);
  // A streak card gives way to the normal tiers at 85.
  const next = STEPS[here + 1];
  const need = next && (kind === "streak" ? Math.max(85, next[1]) : next[1]);
  const gap = need ? need - c.overall : 0;
  const art = (k: Kind) => {
    const family = families.findIndex((f) => f.toLowerCase() === k);
    return svgUrl(artwork(c, { ...look, family, color: colorFor(c, family), finish: "Satin", crest: undefined }, photo, flag, false, logo));
  };
  return (
    <section className="chapter rarity" data-chapter aria-labelledby="ch-rare">
      <header>
        <h2 id="ch-rare" data-rise>
          {founder ? "A founder’s card. There is no higher tier." : next ? <>{KINDS[kind].label}. <em>{gap} more {gap === 1 ? "point" : "points"} to {KINDS[next[0]].label}.</em></> : "Hall of fame. There is no higher tier."}
        </h2>
        <p data-rise>The rating decides how a card looks. This is {firstName(c)}&rsquo;s card at every tier{kind === "streak" ? ", and the current one is a streak card because their recent activity is well above their usual pace" : ""}.</p>
      </header>
      <ol className="tiers" ref={rail} tabIndex={0} aria-label="Card tiers">
        {STEPS.map(([k, t], i) => {
          const mine = i === here, show = mine ? kind : k;
          return (
            <li key={k} data-state={mine ? "here" : i < here ? "past" : "ahead"} style={{ "--t": KINDS[show].accent } as React.CSSProperties} data-rise>
              <img src={art(show)} alt="" width={270} height={380} />
              <b>{KINDS[show].label}</b>
              <span>{mine ? `${c.overall} now` : i ? `${t} and up` : "Below 75"}</span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

const total = (y: YearBreakdown) => y.commits + y.prs + y.reviews + y.issues + y.restricted;
export function Seasons({ card: c }: { card: Card }) {
  const years = c.years ?? [];
  const top = Math.max(1, ...years.map(total));
  const peak = years.findIndex((y) => total(y) === top);
  const [at, setAt] = useState(peak);
  if (years.length < 2) return null;
  const y = years[at], running = y.year === new Date().getFullYear();
  const parts = ([["commits", "commit"], ["prs", "pull request"], ["reviews", "review"], ["issues", "issue"], ["restricted", "private contribution"]] as const).filter(([k]) => y[k]).map(([k, one]) => many(y[k], one));
  return (
    <section className="chapter seasons" data-chapter aria-labelledby="ch-years">
      <header>
        <h2 id="ch-years" data-rise>{years.length} seasons. The best was {years[peak].year}.</h2>
        <p aria-live="polite"><strong>{y.year}{running ? " so far" : ""}: {n(total(y))}</strong><span>{parts.join(", ") || "A quiet year"}</span></p>
      </header>
      <ol style={{ "--n": years.length } as React.CSSProperties}>
        {years.map((x, i) => (
          <li key={x.year}>
            <button onClick={() => setAt(i)} onPointerEnter={(e) => e.pointerType === "mouse" && setAt(i)} onFocus={() => setAt(i)} aria-pressed={i === at} aria-label={`${x.year}, ${n(total(x))} contributions`}>
              <i data-grow="y" data-delay={i * 0.035} style={{ height: Math.max(1.5, (total(x) / top) * 100) + "%" }} />
              <span>{String(x.year).slice(2)}</span>
            </button>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function Honours({ card: c }: { card: Card }) {
  const awards = groupAwards(c.awards), styles = [...c.report.playstyles].sort((a, b) => Number(b.plus) - Number(a.plus));
  return (
    <>
      {styles.length > 0 && (
        <section className="chapter" data-chapter aria-labelledby="ch-style">
          <h2 id="ch-style" data-rise>Known for</h2>
          <ul className="known">
            {styles.map((p) => <li key={p.name} data-plus={p.plus || undefined} data-rise><b>{p.name}</b><span>{p.reason.replace(/ — elite tier\.?$/, "")}</span></li>)}
          </ul>
          {styles.some((p) => p.plus) && <p className="fine">The large ones are elite level.</p>}
        </section>
      )}
      {awards.length > 0 && (
        <section className="chapter trophies" data-chapter aria-labelledby="ch-cups">
          <h2 id="ch-cups" data-rise>{c.awards!.length === 1 ? "One trophy" : `${c.awards!.length} trophies`} in the cabinet</h2>
          <ul>
            {awards.map((g) => (
              <li key={g.key} data-rise>
                <TrophySprite sprite={AWARD_SPRITES[g.key].sprite} size={168} />
                <b>{AWARD_META[g.key].title}{g.instances.length > 1 ? ` ×${g.instances.length}` : ""}</b>
                <span>{g.instances.map((x) => x.year ?? x.edition).filter(Boolean).join(", ") || g.instances[0].reason}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
