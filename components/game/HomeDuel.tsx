"use client";
import { canonicalLogin } from "@/lib/identity";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { scoutPlayer } from "@/lib/game/api";
import { toneOf } from "@/lib/game/cardArt";
import { inRoster } from "@/lib/game/clubs";
import type { Player } from "@/lib/game/types";
import MatchCard from "./MatchCard";

const PAIRS = [["torvalds", "ThePrimeagen"], ["gaearon", "Rich-Harris"], ["dhh", "t3dotgg"], ["karpathy", "geohot"]];
const clean = canonicalLogin;

/** Pick two people. The shootout itself is on /a/vs/b. */
export default function HomeDuel({ who, mine }: { who: Player; mine: boolean }) {
  const router = useRouter();
  const [names, setNames] = useState(PAIRS[0]);
  const [seen, setSeen] = useState<Player | null>(null);
  const [got, setGot] = useState<Record<string, Player>>({});
  // Once someone has looked themselves up, they are in the left corner.
  if (mine && seen !== who) {
    setSeen(who);
    setNames([who.login, clean(names[1]) === clean(who.login) ? (clean(who.login) === "torvalds" ? "gaearon" : "torvalds") : names[1]]);
    setGot((g) => ({ ...g, [who.login.toLowerCase()]: who }));
  }
  const find = (n: string) => got[clean(n).toLowerCase()] ?? inRoster(clean(n));
  // Fetch anyone we do not know shortly after the typing stops.
  useEffect(() => {
    const unknown = names.map(clean).filter((n) => n.length > 1 && !got[n.toLowerCase()] && !inRoster(n));
    if (!unknown.length) return;
    let on = true;
    const t = setTimeout(() => unknown.forEach((n) => scoutPlayer(n).then((p) => on && setGot((g) => ({ ...g, [n.toLowerCase()]: p }))).catch(() => {})), 900);
    return () => { on = false; clearTimeout(t); };
  }, [names, got]);
  const [a, b] = names.map(find);
  const duplicate = !!clean(names[0]) && clean(names[0]) === clean(names[1]);
  const side = (i: 0 | 1, p: Player | null) => (
    <div className="corner" style={{ "--tone": p ? toneOf(p) : "#46528f" } as React.CSSProperties}>
      <div className="corner-card" key={p?.login ?? "none"}>{p ? <MatchCard player={p} full /> : <span>?</span>}</div>
      <input
        aria-label={i ? "Their GitHub username" : "Your GitHub username"}
        placeholder={i ? "Their username" : "Your username"}
        value={names[i]}
        onChange={(e) => setNames(i ? [names[0], e.target.value] : [e.target.value, names[1]])}
        required pattern="@?[A-Za-z0-9](?:[A-Za-z0-9]|-){0,38}" title="A GitHub username" autoCapitalize="off" autoCorrect="off" spellCheck={false}
      />
    </div>
  );
  return (
    <section className="duel-home" id="duel">
      <form onSubmit={(e) => { e.preventDefault(); if (!duplicate) router.push(`/${clean(names[0])}/vs/${clean(names[1])}`); }}>
        {side(0, a)}
        <div className="duel-mid">
          <h2>One against one.</h2>
          <p>Five penalties each, decided by your stats and a bit of nerve. You just watch.</p>
          {duplicate && <p role="alert">Same player. Choose a different opponent.</p>}
          <button className="btn big" disabled={duplicate}>Kick off</button>
          <div className="chips">
            {PAIRS.map((p) => <button type="button" key={p[0]} className="chip" aria-pressed={p.every((x, i) => x === names[i])} onClick={() => setNames(p)}>{p.join(" v ")}</button>)}
          </div>
        </div>
        {side(1, duplicate ? null : b)}
      </form>
    </section>
  );
}
