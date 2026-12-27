"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { callUp, scoutMany, scoutPlayer } from "@/lib/game/api";
import { draftOptions, ROSTER } from "@/lib/game/clubs";
import { copyText } from "@/lib/game/copy";
import {
  autoFill, bond, chemistry, cleanName, encodeTeam, emptySlots, fit, FORMATION_NAMES, links, MAX_TEAM, MIN_TEAM, ratingAt, readyTeam, same, shape, teamRating, type Role,
} from "@/lib/game/squad";
import { BENCH_MAX, currentSave, drop, place, save, setFormation, setSize, sign, swap, useSave, type Save } from "@/lib/game/store";
import { PATTERNS, type Player } from "@/lib/game/types";
import { posName } from "@/lib/xi/faces";
import CardSwitch from "./CardSwitch";
import MatchCard from "./MatchCard";
import { PlayerTile } from "./PlayerTile";
import Shirt from "./Shirt";

export const ROLE_NAME: Record<Role, string> = {
  GK: "goalkeeper", LB: "left back", CB: "centre back", RB: "right back", CDM: "defensive midfielder", CM: "midfielder",
  CAM: "attacking midfielder", LW: "left winger", RW: "right winger", ST: "striker",
};
const SWATCHES = ["#e4342b", "#ff7a00", "#ffd21f", "#0f7b3f", "#16a3b8", "#1746a2", "#5b2bd9", "#d61f7b", "#6d1a36", "#16181d", "#ffffff"];
const REPOS = ["facebook/react", "vercel/next.js", "rust-lang/rust", "python/cpython", "microsoft/vscode"];

export default function SquadScreen({ captain, from }: { captain: string | null; from: string | null }) {
  const s = useSave();
  if (!s) return <main className="wrap loading">Opening the dressing room&hellip;</main>;
  return <Squad s={s} captain={captain} from={from} />;
}

function Squad({ s, captain, from }: { s: Save; captain: string | null; from: string | null }) {
  const router = useRouter();
  const [open, setOpen] = useState<number | null>(null);
  const [draft, setDraft] = useState<{ index: number; options: Player[] } | null>(null);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [drag, setDrag] = useState<number | null>(null);
  const handled = useRef(false);

  const size = s.players.length;
  const slots = shape(size, s.formation);
  const style = s.cards;
  const count = s.players.filter(Boolean).length;
  const missing = size - count;
  const team = readyTeam(s);
  const chem = chemistry(s.players, s.formation);

  // Draft the front of the team first: it is the fun part.
  const nextPick = useCallback(() => {
    const now = currentSave();
    const f = shape(now.players.length, now.formation);
    const empty = now.players.map((p, i) => (p ? -1 : i)).filter((i) => i >= 0).sort((a, b) => f[b].x - f[a].x);
    setDraft(empty.length ? { index: empty[0], options: draftOptions(now.players, now.formation, empty[0]) } : null);
  }, []);

  const summon = useCallback(async (source: string) => {
    setError("");
    setBusy(true);
    setStatus(`Looking up ${source}…`);
    try {
      const logins = await callUp(source);
      if (!logins.length) throw new Error(`${source} has no players to call up.`);
      const repo = source.replace(/^https?:\/\/(www\.)?github\.com\//i, "").replace(/^@/, "").split("/").pop()!;
      save((x) => ({ players: emptySlots(x.players.length), bench: x.bench, name: cleanName(repo) || "Call-ups", captain: null }));
      const pool: Player[] = [];
      await scoutMany(logins, (p, n) => {
        pool.push(p);
        setStatus(`${n} of ${logins.length} arrived: ${p.login}`);
        save((x) => ({ players: autoFill(emptySlots(x.players.length), pool, x.formation) }));
      });
      if (!pool.length) throw new Error("GitHub would not let us scout any of them. Try again in a few minutes.");
      const team = currentSave().players;
      const short = team.filter((p) => !p).length;
      const spare = pool.filter((p) => !team.some((q) => q && same(q.login, p.login)));
      save((x) => ({ bench: [...spare, ...x.bench.filter((b) => !pool.some((p) => same(p.login, b.login)))].slice(0, BENCH_MAX) }));
      const missed = logins.length - pool.length;
      const lost = missed ? ` ${missed} of ${logins.length} could not be scouted right now.` : "";
      setStatus((short ? `${team.length - short} called up. Play with them, or draft ${short} more.` : `${source} is ready to play.`) + lost);
    } catch (e) {
      setError((e as Error).message);
      setStatus("");
    } finally {
      setBusy(false);
    }
  }, []);

  // Arriving from the home page with a captain or a repository to call up.
  useEffect(() => {
    if (handled.current || (!captain && !from)) return;
    handled.current = true;
    router.replace("/squad");
    if (from) {
      queueMicrotask(() => void summon(from));
      return;
    }
    queueMicrotask(async () => {
      setBusy(true);
      setStatus(`Scouting ${captain}…`);
      try {
        const p = await scoutPlayer(captain!);
        const before = currentSave();
        if (before.players.some(Boolean)) {
          const where = sign(p);
          setStatus(where === "already" ? `${p.login} is already in your squad.` : `${p.login} signed for you. ${where === "bench" ? "They start on the bench." : ""}`);
        } else {
          const f = shape(before.players.length, before.formation);
          const best = f.map((x, i) => ({ i, r: ratingAt(p, x.role) + x.x })).sort((a, b) => b.r - a.r)[0].i;
          save({ captain: p.login, name: cleanName(p.login + " FC") });
          place(p, best);
          setStatus(`${p.login} wears the armband at ${ROLE_NAME[f[best].role]}.`);
          nextPick();
        }
      } catch (e) {
        setError((e as Error).message);
        setStatus("");
      } finally {
        setBusy(false);
      }
    });
  }, [captain, from, router, summon, nextPick]);

  const challenge = async () => {
    if (!team) return;
    const url = location.origin + "/match?" + encodeTeam(team);
    setStatus((await copyText(url)) ? "Challenge link copied. Whoever opens it plays against this team." : url);
  };

  return (
    <main className="wrap squad">
      <div className="field">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
          <g className="chalk">
            <path d="M1 1H99V99H1ZM1 50H99" />
            <ellipse cx="50" cy="50" rx="14" ry="10" />
            <path d="M24 1V17H76V1M37 1V7H63V1M24 99V83H76V99M37 99V93H63V99" />
          </g>
          {links(s.formation, size).map(([i, j]) => {
            const b = bond(s.players[i], s.players[j]);
            return <line key={i + "-" + j} data-b={b.points} x1={at(slots[i]).x} y1={at(slots[i]).y} x2={at(slots[j]).x} y2={at(slots[j]).y} />;
          })}
        </svg>
        {slots.map((slot, i) => {
          const p = s.players[i];
          const pos = at(slot);
          return (
            <button
              key={i}
              className={"spot" + (p ? " filled" : "")}
              style={{ left: pos.x + "%", top: pos.y + "%" }}
              onClick={() => setOpen(i)}
              draggable={!!p}
              onDragStart={() => setDrag(i)}
              onDragEnd={() => setDrag(null)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => { if (drag !== null && drag !== i) swap(drag, i); setDrag(null); }}
              aria-label={p ? `${p.login}, ${ROLE_NAME[slot.role]}, ${ratingAt(p, slot.role)}` : `Empty: ${ROLE_NAME[slot.role]}`}
            >
              {p ? (
                <>
                  <MatchCard player={p} />
                  <span data-fit={fit(p.pos, slot.role) < 0.85 ? "bad" : fit(p.pos, slot.role) < 1 ? "ok" : "good"}>
                    {posName(slot.role, style)} <b>{ratingAt(p, slot.role)}</b>
                    {s.captain && same(s.captain, p.login) && <i title="Captain">C</i>}
                  </span>
                </>
              ) : (
                <><strong>+</strong><span>{posName(slot.role, style)}</span></>
              )}
            </button>
          );
        })}
      </div>

      <aside className="sheet">
        <div className="club">
          <Shirt kit={s.kit} size={72} />
          <label>
            <span className="sr-only">Team name</span>
            <input value={s.name} maxLength={22} onChange={(e) => save({ name: e.target.value })} onBlur={(e) => save({ name: cleanName(e.target.value) || "My team" })} />
          </label>
        </div>
        <dl className="totals">
          <div><dt>Rating</dt><dd>{teamRating(s.players, s.formation) || "–"}</dd></div>
          <div><dt>Chemistry</dt><dd>{chem}</dd></div>
          <div><dt>Players</dt><dd>{count}/{size}</dd></div>
        </dl>

        <div className="actions">
          {team && (
            <>
              <Link className="btn" href="/cup">Play the cup</Link>
              <Link className="btn alt" href="/match">Friendly</Link>
              <button className="btn alt" onClick={challenge}>Challenge a friend</button>
            </>
          )}
          {missing > 0 && (
            <>
              <button className={"btn" + (team ? " alt" : "")} onClick={nextPick} disabled={busy}>{count ? `Draft ${missing} more` : "Draft a team"}</button>
              <button className="btn alt" disabled={busy} onClick={() => {
                let players = s.players;
                slots.forEach((_, i) => { if (!players[i]) { const o = draftOptions(players, s.formation, i)[0]; players = players.map((p, j) => (j === i ? o : p)); } });
                save({ players });
              }}>Fill it for me</button>
            </>
          )}
        </div>
        {team && missing > 0 && <p className="hint">You can play now, {count} against {count}. The empty places are optional.</p>}
        <p role="status" className="status">{status}</p>
        {error && <p role="alert" className="error">{error}</p>}

        <CardSwitch />

        <fieldset className="sizes">
          <legend>Players per side</legend>
          {Array.from({ length: MAX_TEAM - MIN_TEAM + 1 }, (_, i) => i + MIN_TEAM).map((n) => (
            <label key={n}><input type="radio" name="size" checked={size === n} onChange={() => setSize(n)} />{n}</label>
          ))}
        </fieldset>

        <form
          className="callup"
          onSubmit={(e) => {
            e.preventDefault();
            const v = String(new FormData(e.currentTarget).get("from")).trim();
            if (v) void summon(v);
          }}
        >
          <label htmlFor="from">Call up a repo&rsquo;s top contributors, or the people someone follows</label>
          <div className="inline">
            <input id="from" name="from" placeholder="owner/repo or @user" autoCapitalize="off" autoCorrect="off" spellCheck={false} />
            <button className="btn alt" disabled={busy}>Call up</button>
          </div>
          <div className="chips">
            {REPOS.map((r) => <button type="button" className="chip" key={r} disabled={busy} onClick={() => void summon(r)}>{r}</button>)}
          </div>
        </form>

        {size === MAX_TEAM && <fieldset className="formations">
          <legend>Formation</legend>
          {FORMATION_NAMES.map((f) => (
            <label key={f}><input type="radio" name="formation" checked={s.formation === f} onChange={() => setFormation(f)} />{f}</label>
          ))}
        </fieldset>}

        <details className="kit">
          <summary>Change the kit</summary>
          <div className="patterns">
            {PATTERNS.map((p) => (
              <button key={p} aria-label={p} aria-pressed={s.kit.pattern === p} onClick={() => save({ kit: { ...s.kit, pattern: p } })}>
                <Shirt kit={{ ...s.kit, pattern: p }} size={44} />
              </button>
            ))}
          </div>
          {(["a", "b"] as const).map((k) => (
            <div className="swatches" key={k} role="group" aria-label={k === "a" ? "Main colour" : "Second colour"}>
              {SWATCHES.map((c) => <button key={c} style={{ background: c }} aria-label={c} aria-pressed={s.kit[k] === c} onClick={() => save({ kit: { ...s.kit, [k]: c } })} />)}
              <input type="color" value={s.kit[k]} aria-label="Custom colour" onChange={(e) => save({ kit: { ...s.kit, [k]: e.target.value } })} />
            </div>
          ))}
        </details>

        {s.bench.length > 0 && (
          <section className="bench">
            <h2>Bench</h2>
            <ul>
              {s.bench.map((p) => (
                <li key={p.login}>
                  <img src={p.avatar} alt="" width={32} height={32} />
                  <b>{p.login}</b>
                  <span>{posName(p.pos, style)} {p.ovr}</span>
                  <button onClick={() => save({ bench: s.bench.filter((b) => b !== p) })} aria-label={`Release ${p.login}`}>Release</button>
                </li>
              ))}
            </ul>
            <p>Tap a position on the pitch to bring someone on.</p>
          </section>
        )}
        {count > 0 && (
          <button className="reset" onClick={() => { if (confirm("Release the whole team? The bench stays.")) save({ players: emptySlots(size), captain: null }); }}>
            Release the whole team
          </button>
        )}
      </aside>

      {open !== null && <Picker s={s} index={open} onClose={() => setOpen(null)} onMove={setOpen} />}
      {draft && (
        <Draft
          s={s}
          draft={draft}
          onPick={(p) => { place(p, draft.index); nextPick(); }}
          onClose={() => setDraft(null)}
        />
      )}
    </main>
  );
}
// The squad pitch stands upright: your goal at the bottom.
// Outfield rows are spread out so the cards do not cover the keeper.
const at = (slot: { x: number; y: number }) => ({ x: 9 + slot.y * 82, y: slot.x < 0.1 ? 91 : 71 - ((slot.x - 0.2) / 0.63) * 60 });

function useDialog() {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);
  return ref;
}

function Draft({ s, draft, onPick, onClose }: { s: Save; draft: { index: number; options: Player[] }; onPick: (p: Player) => void; onClose: () => void }) {
  const ref = useDialog();
  const size = s.players.length;
  const role = shape(size, s.formation)[draft.index].role;
  const picked = s.players.filter(Boolean).length;
  const mates = links(s.formation, size).filter((l) => l.includes(draft.index)).map(([a, b]) => s.players[a === draft.index ? b : a]);
  return (
    <dialog ref={ref} className="dialog draft" onClose={onClose}>
      <header>
        <h2>Pick your {ROLE_NAME[role]}</h2>
        <div className="progress" aria-label={`${picked} of ${size} picked`}>{Array.from({ length: size }, (_, i) => <i key={i} data-on={i < picked || undefined} />)}</div>
        <button className="x" onClick={() => ref.current?.close()}>{picked >= MIN_TEAM ? `Stop here, play with ${picked}` : "Stop here"}</button>
      </header>
      <CardSwitch />
      <div className="offers" key={draft.index}>
        {draft.options.map((p) => {
          const link = mates.map((m) => ({ m, b: bond(m, p) })).filter((x) => x.b.points).sort((a, b) => b.b.points - a.b.points)[0];
          return <PlayerTile key={p.login} player={p} note={link ? `Links with ${link.m!.login}` : undefined} onPick={() => onPick(p)} />;
        })}
      </div>
    </dialog>
  );
}

function Picker({ s, index, onClose, onMove }: { s: Save; index: number; onClose: () => void; onMove: (i: number | null) => void }) {
  const ref = useDialog();
  const slots = shape(s.players.length, s.formation);
  const style = s.cards;
  const role = slots[index].role;
  const current = s.players[index];
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const inTeam = (p: Player) => s.players.some((x) => x && same(x.login, p.login));
  const text = q.trim().toLowerCase();
  const list = ROSTER.filter((p) => !inTeam(p) && !s.bench.some((b) => same(b.login, p.login)))
    .filter((p) => !text || p.login.toLowerCase().includes(text) || p.name.toLowerCase().includes(text) || p.lang?.toLowerCase() === text)
    .sort((a, b) => ratingAt(b, role) - ratingAt(a, role))
    .slice(0, 40);
  const choose = (p: Player) => {
    place(p, index);
    ref.current?.close();
  };
  const row = (p: Player) => (
    <li key={p.login}>
      <button onClick={() => choose(p)}>
        <img src={p.avatar} alt="" width={38} height={38} loading="lazy" />
        <span><b>{p.login}</b><small>{posName(p.pos, style)}{p.lang ? `, ${p.lang}` : ""}</small></span>
        <em data-fit={fit(p.pos, role) < 0.85 ? "bad" : "good"}>{ratingAt(p, role)}</em>
      </button>
    </li>
  );
  return (
    <dialog ref={ref} className="dialog picker" onClose={onClose} onClick={(e) => e.target === ref.current && ref.current?.close()}>
      <header>
        <h2>{current ? current.login : `Sign a ${ROLE_NAME[role]}`}</h2>
        <button className="x" onClick={() => ref.current?.close()}>Close</button>
      </header>
      {current && (
        <div className="row">
          <Link className="btn alt" href={"/" + current.login}>Scout report</Link>
          <button className="btn alt" onClick={() => { drop(index); ref.current?.close(); }}>Send to the bench</button>
          <label className="swap">
            Swap with
            <select value="" onChange={(e) => { swap(index, Number(e.target.value)); onMove(null); }}>
              <option value="" disabled>position</option>
              {slots.map((x, i) => i !== index && <option key={i} value={i}>{posName(x.role, style)} {s.players[i]?.login ?? "(empty)"}</option>)}
            </select>
          </label>
        </div>
      )}
      <form
        className="inline"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!q.trim()) return;
          setBusy(true);
          setError("");
          try {
            choose(await scoutPlayer(q));
          } catch (x) {
            setError((x as Error).message);
            setBusy(false);
          }
        }}
      >
        <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Any GitHub username" aria-label="GitHub username" autoCapitalize="off" autoCorrect="off" spellCheck={false} />
        <button className="btn" disabled={busy || !q.trim()}>{busy ? "Scouting…" : "Sign"}</button>
      </form>
      {error && <p role="alert" className="error">{error}</p>}
      <div className="scroll">
        {s.bench.length > 0 && <><h3>Your bench</h3><ul>{s.bench.map(row)}</ul></>}
        <h3>{text ? "Matching players" : `Best available at ${ROLE_NAME[role]}`}</h3>
        <ul>{list.map(row)}</ul>
        {!list.length && <p>Nobody here by that name. Press Sign to scout them on GitHub.</p>}
      </div>
    </dialog>
  );
}
