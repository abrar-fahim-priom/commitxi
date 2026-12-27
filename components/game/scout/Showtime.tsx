"use client";
import { useEffect, useState } from "react";
import type { Card } from "@/lib/scoring/types";
import MatchCard from "../MatchCard";
import { toPlayer } from "@/lib/game/types";
import type { Player } from "@/lib/game/types";
import { scoutPlayer } from "@/lib/game/api";
import { STATS, STAT_LABELS } from "@/lib/scoring/constants";
import { strongest } from "@/lib/game/training";
import { cheer, startSound, stopSound, setMuted } from "@/lib/game/sound";
import { Volume2, VolumeX, RotateCcw } from "lucide-react";

export function Reveal({
  card: c,
  country,
  ready,
  sound,
  toggle,
}: {
  card: Card;
  country: string;
  ready: boolean;
  sound: boolean;
  toggle: (v: boolean) => void;
}) {
  const [run, replay] = useState(0),
    [progress, show] = useState(0);
  useEffect(() => {
    if (!ready || run === -1) return;
    const fast =
      !run &&
      (location.hash !== "" ||
        matchMedia("(prefers-reduced-motion: reduce)").matches);
    let id = 0;
    const start = performance.now();
    function animate(now: number) {
      const t = fast ? 1 : Math.min(1, (now - start) / 3100);
      show(t);
      if (t < 1) id = requestAnimationFrame(animate);
    }
    id = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(id);
  }, [run, ready]);
  useEffect(
    () => () => {
      stopSound();
      setMuted(false);
    },
    [],
  );
  const live = progress < 1 && ready;
  const info = [
    country.toUpperCase() || "XI",
    c.position,
    c.topLanguage || c.archetype,
    Math.round(c.overall * Math.min(1, (progress - 0.59) / 0.18)),
  ];
  return (
    <>
      {live && (
        <div className="walkout" key={run} aria-hidden="true">
          <div className="smoke" />
          <div className="flares" />
          <div className="confetti">
            {Array.from({ length: 12 + Math.floor(c.overall / 4) }, (_, i) => (
              <i
                key={i}
                style={{
                  left: ((i * 37) % 101) + "%",
                  animationDelay: 0.4 + (i % 11) * 0.12 + "s",
                }}
              />
            ))}
          </div>
          <strong key={Math.floor(progress * 5)}>
            {info[Math.min(3, Math.floor(progress * 5))]}
          </strong>
        </div>
      )}
      <div className="broadcast">
        {live ? (
          <button
            className="tool"
            onClick={() => {
              replay(-1);
              show(1);
            }}
          >
            Skip reveal
          </button>
        ) : (
          <button
            className="tool"
            disabled={!ready}
            onClick={() => {
              show(0);
              replay((v) => Math.max(0, v) + 1);
              if (sound) cheer(c.overall >= 80);
            }}
          >
            <RotateCcw size={15} /> Replay
          </button>
        )}
        <button
          className="tool"
          aria-pressed={sound}
          onClick={() => {
            if (!sound) {
              startSound();
              setMuted(false);
              cheer(c.overall >= 80);
            } else {
              stopSound();
              setMuted(true);
            }
            toggle(!sound);
          }}
        >
          {sound ? <Volume2 size={16} /> : <VolumeX size={16} />} Sound{" "}
          {sound ? "on" : "off"}
        </button>
      </div>
    </>
  );
}
export function Compare({ card: c }: { card: Card }) {
  const [other, set] = useState<Player | null>(null),
    [note, tell] = useState(""),
    [busy, wait] = useState(false);
  const a = strongest(c);
  return (
    <section className="chapter compare" id="compare">
      <div className="xi-label">02 &nbsp; / &nbsp; Scout report</div>
      <h2>
        {c.name} leads with {STAT_LABELS[a].toLowerCase()}.
      </h2>
      <p>
        {
          {
            pac: "Give this player space on the counter.",
            sho: "Play the final ball into the box.",
            pas: "Build through this player in midfield.",
            dri: "Look for the one-on-one out wide.",
            def: "Put this player between the ball and the goal.",
            phy: "Keep this player on for the final minutes.",
          }[a]
        }{" "}
        {c.rating && "Form · " + c.rating.form}
      </p>
      <form
        className="inline"
        onSubmit={async (e) => {
          e.preventDefault();
          const name = String(new FormData(e.currentTarget).get("opponent"));
          wait(true);
          tell("");
          try {
            const p = await scoutPlayer(name);
            if (p.login.toLowerCase() === c.login.toLowerCase())
              throw Error("Pick a different player.");
            set(p);
          } catch (e) {
            tell((e as Error).message);
          } finally {
            wait(false);
          }
        }}
      >
        <input
          name="opponent"
          placeholder="Another GitHub username"
          aria-label="Compare with GitHub username"
          required
        />
        <button className="btn" disabled={busy}>
          {busy ? "Scouting…" : "Compare"}
        </button>
      </form>
      {note && <p role="alert">{note}</p>}
      {other && (
        <div key={other.login} className="versus-bars">
          <div className="compare-cards">
            <MatchCard player={toPlayer(c)} full />
            <span>VS</span>
            <MatchCard player={other} full />
          </div>
          <div>
            <b>
              @{c.login} · {c.overall}
            </b>
            <span>OVR</span>
            <b>
              {other.ovr} · @{other.login}
            </b>
          </div>
          {STATS.map((k) => (
            <div key={k}>
              <b>
                <i style={{ width: c.stats[k] + "%" }} />
                {c.stats[k]}
              </b>
              <span>{STAT_LABELS[k]}</span>
              <b>
                {other.stats[k]}
                <i style={{ width: other.stats[k] + "%" }} />
              </b>
            </div>
          ))}
          <a className="btn" href={"/" + c.login + "/vs/" + other.login}>
            {c.combined?"Play as @"+c.login+" ↗":"Play penalties ↗"}
          </a>
        </div>
      )}
    </section>
  );
}
