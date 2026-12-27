"use client";
import { useEffect, useRef, useState } from "react";
import type { Card, StatKey } from "@/lib/scoring/types";
import { STATS } from "@/lib/scoring/constants";
import {
  cabinet,
  clamp,
  drill,
  frame,
  press,
  skills,
  strongest,
  tick,
  type Side,
  type Round,
} from "@/lib/game/training";
import { SkillPlot, Insight } from "./SkillPlot";
import { kick, whistle } from "@/lib/game/sound";
import { sources } from "./Chapters";
import { Trophy, LockKeyhole } from "lucide-react";

const keyFor = (login: string, k: StatKey) => "xi:drill:v1:" + login + ":" + k;
function board(r: Round) {
  const { i, side, open, marker, target, width } = frame(r);
  const aim = r.k === "sho",
    hold = r.k === "phy",
    dash = r.k === "pac";
  const cue = r.done
    ? r.score >= 60
      ? "Great session!"
      : "Full time"
    : !dash && !hold && r.answered === i
      ? r.feedback
      : dash
        ? r.prev === -1
          ? "Right →"
          : "← Left"
        : aim
          ? "Shoot on gold"
          : hold
            ? r.stamina < 0.42
              ? "Recover"
              : r.stamina > 0.74
                ? "Run"
                : "Keep pace"
            : !open
              ? "Wait…"
              : side < 0
                ? "← Left"
                : "Right →";
  return {
    cue,
    score: Math.round(r.score),
    time: Math.ceil(r.length - r.t),
    mark: hold ? r.stamina : aim ? marker : dash ? r.step / 30 : frame(r).p,
    left: hold ? 0.42 : target - width,
    zone: hold ? 0.32 : 2 * width,
    done: r.done,
    feedback: r.t - r.event < 0.5 ? r.feedback : "",
  };
}
function best(c: Card, k: StatKey) {
  try {
    return Number(localStorage.getItem(keyFor(c.login, k))) || 0;
  } catch {
    return 0;
  }
}
export default function Training({
  card: c,
  number,
  country,
  sound,
}: {
  card: Card;
  number: string;
  country: string;
  sound: boolean;
}) {
  const [skill, select] = useState(strongest(c)),
    [cup, inspect] = useState(-1),
    [hud, setHud] = useState<ReturnType<typeof board> | null>(null),
    [record, setRecord] = useState(0),
    [celebration, celebrate] = useState(0);
  const pitch = useRef<HTMLDivElement>(null),
    action = useRef<{ round: Round | null }>({ round: null });
  const settings = useRef({ sound });
  useEffect(() => {
    settings.current = { sound };
  }, [sound]);
  const labels = sources(c),
    awards = cabinet(c),
    award = awards[cup],
    playing = hud && !hud.done;
  const [name, title, how, tip] = skills[skill];
  useEffect(() => {
    const id = requestAnimationFrame(() => setRecord(best(c, skill)));
    return () => cancelAnimationFrame(id);
  }, [c, skill]);
  useEffect(() => {
    if (!playing) return;
    const canvas = pitch.current!;
    const a = action.current;
    let id = 0,
      prev = 0,
      drawAt = 0,
      on = false;
    const animate = (now: number) => {
      if (!on || !a.round || a.round.done) return;
      const r = a.round;
      const dt = prev ? clamp((now - prev) / 1000) : 0;
      prev = now;
      if (!document.hidden) {
        tick(r, dt);
        if (r.done) {
          const value = Math.max(r.score, best(c, r.k));
          try {
            localStorage.setItem(keyFor(c.login, r.k), String(value));
          } catch {}
          setRecord(value);
          if (settings.current.sound) whistle(2);
        }
        if (r.done || now - drawAt >= 30) {
          setHud(board(r));
          drawAt = now;
        }
      }
      id = requestAnimationFrame(animate);
    };
    const io = new IntersectionObserver(([e]) => {
      on = e.isIntersecting;
      cancelAnimationFrame(id);
      prev = 0;
      if (on) id = requestAnimationFrame(animate);
      else if (a.round) a.round.held = false;
    });
    io.observe(canvas);
    const reset = () => {
      prev = 0;
      if (a.round) a.round.held = false;
    };
    document.addEventListener("visibilitychange", reset);
    return () => {
      io.disconnect();
      cancelAnimationFrame(id);
      document.removeEventListener("visibilitychange", reset);
    };
  }, [playing, c]);
  function choose(k: StatKey, i = -1) {
    action.current.round = null;
    celebrate(0);
    select(k);
    inspect(i);
    setHud(null);
  }
  function start(seed: number) {
    choose(skill);
    const r = drill(skill, c.stats[skill], seed);
    action.current.round = r;
    setHud(board(r));
    pitch.current?.focus({ preventScroll: true });
    pitch.current?.scrollIntoView({ block: "nearest" });
    if (sound) whistle();
  }
  function input(s: Side) {
    const r = action.current.round;
    if (!r || r.done) return;
    press(r, s);
    setHud(board(r));
    if (sound && r.k !== "phy") kick();
  }
  function release() {
    const r = action.current.round;
    if (r) r.held = false;
  }
  const single = skill === "phy" || skill === "sho";
  return (
    <section
      className="chapter academy"
      id="skills"
      aria-labelledby="training-title"
    >
      <div className="xi-label">01 &nbsp; / &nbsp; Player DNA</div>
      <h2 id="training-title">What makes this player tick?</h2>
      <div className="skill-tabs">
        {STATS.map((k) => (
          <button
            key={k}
            aria-pressed={k === skill && cup < 0}
            onClick={() => choose(k)}
          >
            <b>{c.stats[k]}</b>
            {skills[k][0]}
            <i style={{ width: c.stats[k] + "%" }} />
          </button>
        ))}
      </div>
      <div className="training-layout">
        <div
          className="field-box"
          ref={pitch}
          tabIndex={0}
          onBlur={release}
          onKeyDown={(e) => {
            if (
              !playing ||
              (e.target !== e.currentTarget && e.key === " ") ||
              !["ArrowLeft", "ArrowRight", " "].includes(e.key)
            )
              return;
            e.preventDefault();
            if (!e.repeat && (single || e.key !== " "))
              input(e.key === "ArrowLeft" ? -1 : 1);
          }}
          onKeyUp={release}
        >
          {award ? (
            <div className="flat-shirt" key={cup}>
              <Trophy size={92} />
              <b>{award.title}</b>
              <span>
                {award.count} / {award.goal}
              </span>
            </div>
          ) : (
            <SkillPlot
              select={choose}
              card={c}
              skill={skill}
              playing={!!playing}
              cue={hud?.cue}
              progress={hud?.mark}
            />
          )}
          {(celebration > 0 || (hud?.done && hud.score >= 60)) && (
            <div className="confetti" key={celebration}>
              {Array.from({ length: 26 }, (_, i) => (
                <i
                  key={i}
                  style={{
                    left: ((i * 31) % 100) + "%",
                    animationDelay: (i % 6) * 0.1 + "s",
                  }}
                />
              ))}
            </div>
          )}
          <div className="field-top">
            <span>
              {award ? "Trophy room" : playing ? "Live drill" : "Skill map"}{" "}
              &nbsp; / &nbsp;{" "}
              {award
                ? award.title
                : [country.toUpperCase(), c.position, c.topLanguage]
                    .filter(Boolean)
                    .join(" · ")}
            </span>
            {hud ? (
              <b>
                {hud.time}s · {hud.score}/100
              </b>
            ) : (
              <b>{award ? "XI" : name}</b>
            )}
          </div>
          {hud ? (
            <div className="gamepad">
              <strong>{hud.cue}</strong>
              {skill === "pac" && hud.feedback && playing && (
                <small>{hud.feedback}</small>
              )}
              {playing && (
                <>
                  <div className="timing">
                    {single && (
                      <i
                        style={{
                          left: hud.left * 100 + "%",
                          width: hud.zone * 100 + "%",
                        }}
                      />
                    )}
                    <b style={{ left: clamp(hud.mark) * 100 + "%" }} />
                  </div>
                  <div>
                    {(single ? ([1] as const) : ([-1, 1] as const)).map((s) => (
                      <button
                        key={s}
                        className="btn"
                        onPointerDown={(e) => {
                          e.preventDefault();
                          e.currentTarget.setPointerCapture(e.pointerId);
                          input(s);
                        }}
                        onPointerCancel={release}
                        onPointerUp={release}
                        onKeyDown={(e) => {
                          if (!e.repeat && [" ", "Enter"].includes(e.key))
                            input(s);
                        }}
                        onKeyUp={release}
                      >
                        {single
                          ? skill === "phy"
                            ? "Hold to run"
                            : "Shoot"
                          : s < 0
                            ? "← Left"
                            : "Right →"}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
          ) : (
            <div className="field-tag">
              {award
                ? award.count >= award.goal
                  ? "Unlocked"
                  : "Locked"
                : "@" + c.login + "  /  #" + number}
            </div>
          )}
        </div>
        <div className="brief">
          {award ? (
            <>
              <div className="xi-label">Cabinet / 0{cup + 1}</div>
              <h3>{award.title}</h3>
              <p>
                {award.label} · {award.count.toLocaleString("en")} /{" "}
                {award.goal}
              </p>
              <p>
                {award.count >= award.goal
                  ? "Earned from GitHub activity."
                  : "Still locked. Reach the target to earn this trophy."}
              </p>
              <button className="btn" onClick={() => choose(skill)}>
                Return to drills
              </button>
            </>
          ) : (
            <>
              <div className="xi-label">
                {name} &nbsp; / &nbsp; {c.stats[skill]} / 99
              </div>
              <h3>{playing ? title : name}</h3>
              <Insight card={c} skill={skill} />
              <p>
                <b>{labels[skill][1]}</b>
                <br />
                {labels[skill][2]}.
              </p>
              {playing && (
                <p>
                  <b>{title}</b> · {how}{" "}
                  {single
                    ? "Use Space or the button."
                    : "Use the arrow keys or tap."}
                </p>
              )}
              <button
                className="btn"
                onClick={(e) => (playing ? choose(skill) : start(e.timeStamp))}
              >
                {playing ? "End drill" : hud ? "Play again" : "Play · " + title}
              </button>
              {(record > 0 || hud) && (
                <span className="fine" role="status">
                  {hud?.done ? "Score " + hud.score + " / 100 · " : ""}Local
                  best {record} / 100
                </span>
              )}
              {hud?.done && (
                <button
                  className="tool"
                  onClick={() => {
                    celebrate((n) => n + 1);
                    action.current.round = null;
                    setHud(null);
                  }}
                >
                  Celebrate ↗
                </button>
              )}
              <details>
                <summary>How to improve {name.toLowerCase()}</summary>
                <p>{tip} Drills don’t affect the GitHub rating.</p>
              </details>
            </>
          )}
        </div>
      </div>
      <div className="cabinet">
        <div className="xi-label">
          Career trophies · {awards.filter((a) => a.count >= a.goal).length} /{" "}
          {awards.length}
        </div>
        <div>
          {awards.map((a, i) => (
            <button
              key={a.title}
              aria-pressed={cup === i}
              onClick={() => {
                choose(skill, i);
                pitch.current?.scrollIntoView({ block: "center" });
              }}
            >
              {a.count >= a.goal ? <Trophy /> : <LockKeyhole />}
              {a.title}
              <small>
                {a.count.toLocaleString("en")} / {a.goal}
              </small>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
