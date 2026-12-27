"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { CLUBS } from "@/lib/game/clubs";
import { autoFill, bond, chemistry, cleanName, emptySlots, links, ratingAt, same, shape, teamRating } from "@/lib/game/squad";
import { save, sign, useSave } from "@/lib/game/store";
import type { Player } from "@/lib/game/types";
import MatchCard from "./MatchCard";

const SIZES = [2, 5, 8, 11];
// A pitch seen from behind your own goal: further up is smaller and narrower.
const spot = (s: { x: number; y: number }) => {
  const top = s.x < 0.1 ? 88 : 66 - 54 * Math.pow(Math.min(1, Math.max(0, (s.x - 0.2) / 0.63)), 0.92);
  const d = 1 - top / 100;
  return { left: 50 + (s.y - 0.5) * 104 * (1 - 0.3 * d), top, k: 1.06 - 0.36 * d };
};

/** Eleven cards make a team. Whoever is on the big card captains it. */
export default function HomeEleven({ who, mine }: { who: Player; mine: boolean }) {
  const router = useRouter();
  const s = useSave();
  const [club, setClub] = useState((CLUBS.find((c) => c.name.startsWith("Frameworks")) ?? CLUBS[0]).id);
  const [size, setSize] = useState(11);
  const ground = useRef<HTMLDivElement>(null);
  const from = CLUBS.find((c) => c.id === club) ?? CLUBS[0];
  const formation = from.formation;
  const slots = shape(size, formation);
  const open = emptySlots(size);
  if (mine) open[slots.map((x, i) => ({ i, r: ratingAt(who, x.role) + x.x })).sort((a, b) => b.r - a.r)[0].i] = who;
  const players = autoFill(open, from.players.filter((p) => !same(p.login, who.login)), formation) as Player[];
  const has = !!s?.players.some(Boolean);

  // The cards are always there. Coming into view, or changing the team, drops
  // them in from above.
  const [near, setNear] = useState(false);
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setNear(true); io.disconnect(); } }, { threshold: 0.12 });
    io.observe(ground.current!);
    return () => io.disconnect();
  }, []);

  const take = () => {
    if (has) {
      if (mine) sign(who);
    } else {
      save({ name: cleanName(mine ? `${who.login} XI` : from.name), kit: from.kit, formation, captain: mine ? who.login : null, players: [...players] });
    }
    router.push("/squad");
  };
  return (
    <section className="eleven">
      <header>
        <h2>Eleven cards. One Commit&nbsp;XI.</h2>
        <p>{mine ? `${who.login} is in. ` : ""}Pick who lines up, from a pair to a full eleven. People who share a language play better together.</p>
        <div className="chips" role="group" aria-label="Who lines up">
          <Link className="btn alt" href={"/match?custom=1&vs="+club+(mine?"&captain="+encodeURIComponent(who.login):"")}>Enter GitHub usernames</Link>
          {CLUBS.map((c) => <button key={c.id} className="chip" aria-pressed={c.id === club} onClick={() => setClub(c.id)}>{c.name}</button>)}
        </div>
        <div className="eleven-row">
          <fieldset>
            <legend className="sr-only">Players per side</legend>
            {SIZES.map((n) => <label key={n}><input type="radio" name="home-size" checked={size === n} onChange={() => setSize(n)} />{n}</label>)}
          </fieldset>
          <dl>
            <div><dt>Rating</dt><dd>{teamRating(players, formation)}</dd></div>
            <div><dt>Chemistry</dt><dd>{chemistry(players, formation)}</dd></div>
          </dl>
        </div>
        <button className="btn big" onClick={take}>{has ? (mine ? "Sign them to my team" : "Go to my team") : "Make this my team"}</button>
      </header>
      <div className="ground" ref={ground}>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
          <path className="turf" d="M15 4H85L108 100H-8Z" />
          {Array.from({ length: 6 }, (_, i) => {
            const y = (v: number) => 4 + 96 * Math.pow(v, 1.5), x = (v: number) => 23 * ((y(v) - 4) / 96);
            const a = (i * 2) / 12, b = (i * 2 + 1) / 12;
            return <path key={i} className="mown" d={`M${15 - x(a)} ${y(a)}H${85 + x(a)}L${85 + x(b)} ${y(b)}H${15 - x(b)}Z`} />;
          })}
          <path d="M16.5 6H83.5L104 98H-4Z M8 40H92 M36 6L34 14H66L64 6 M20 98L25 76H75L80 98" />
          <ellipse cx="50" cy="40" rx="13" ry="8" />
          {links(formation, size).map(([i, j]) => {
            const p = spot(slots[i]), q = spot(slots[j]), n = bond(players[i], players[j]).points;
            return n ? <path key={i + "-" + j} className="bond" data-n={n} d={`M${p.left} ${p.top}L${q.left} ${q.top}`} /> : null;
          })}
        </svg>
        {slots.map((slot, i) => {
          const p = players[i], at = spot(slot);
          return p && (
            <Link key={club + size + p.login} href={"/" + p.login} className="eleven-card" data-in={near || undefined} aria-label={`${p.name}, ${p.ovr}`}
              style={{ left: at.left + "%", top: at.top + "%", "--k": at.k, "--n": size - i, zIndex: Math.round(at.top) } as React.CSSProperties}>
              <MatchCard player={p} />
            </Link>
          );
        })}
      </div>
    </section>
  );
}
