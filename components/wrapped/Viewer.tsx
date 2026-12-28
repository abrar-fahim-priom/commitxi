"use client";
import { useEffect, useState, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Pause,
  Play,
  RotateCcw,
  Film,
  Images,
  ImageDown,
  Download,
  Link2,
} from "lucide-react";
import { canonicalLogin, isFounder } from "@/lib/identity";
import { playerPath } from "@/lib/share-preview";
import { artwork, paint, type Art } from "@/lib/wrapped/art";
import { season, type Season, chapters, seconds } from "@/lib/wrapped/season";
import { download, type Format } from "@/lib/wrapped/export";
import { copyText } from "@/lib/game/copy";
import type { Card } from "@/lib/scoring/types";
import PlayerSearch from "../game/PlayerSearch";
import "./viewer.css";

const formats = [
  ["video", "Video", Film],
  ["slides", "All slides", Images],
  ["slide", "This slide", Download],
  ["poster", "Poster", ImageDown],
] as const;
function Story({ s, art }: { s: Season; art: Art }) {
  const ref = useRef<HTMLCanvasElement>(null),
    bar = useRef<HTMLDivElement>(null),
    clock = useRef(0);
  const [i, set] = useState(0),
    [paused, pause] = useState(
      () => matchMedia("(prefers-reduced-motion: reduce)").matches,
    ),
    [end, finish] = useState(false);
  const [work, busy] = useState<Format | null>(null),
    [progress, report] = useState(0),
    [note, say] = useState("");
  const job = useRef<AbortController | null>(null),
    touch = useRef(0);
  const last = chapters.length - 1;
  function jump(n: number) {
    if (n < 0 || n > last) return;
    clock.current = 0;
    set(n);
    finish(false);
    if (n === i)
      paint(ref.current!.getContext("2d")!, s, art, n, paused ? 2.5 : 0);
  }
  function toggle() {
    if (end) {
      jump(0);
      pause(false);
    } else pause(!paused);
  }
  useEffect(() => {
    return () => job.current?.abort();
  }, []);
  useEffect(() => {
    const g = ref.current!.getContext("2d", { alpha: false })!;
    let raf = 0,
      prev = performance.now();
    function tick(now: number) {
      if (!paused && !document.hidden)
        clock.current += Math.min(0.1, (now - prev) / 1000);
      prev = now;
      const time = clock.current;
      if (time >= seconds) {
        if (i === last) {
          finish(true);
          pause(true);
          clock.current = seconds - 0.01;
        } else {
          clock.current = 0;
          set(i + 1);
        }
        return;
      }
      paint(
        g,
        s,
        art,
        i,
        paused && (time < 1.45 || time > seconds - 0.24) ? 2.5 : time,
      );
      if (bar.current)
        bar.current.style.transform = "scaleX(" + time / seconds + ")";
      if (!paused) raf = requestAnimationFrame(tick);
    }
    tick(prev);
    return () => cancelAnimationFrame(raf);
  }, [art, i, paused, s, last]);
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (
        e.defaultPrevented ||
        e.metaKey ||
        e.ctrlKey ||
        e.altKey ||
        (e.target as HTMLElement).closest("input,select,button,a")
      )
        return;
      if (e.key === "ArrowLeft") jump(i - 1);
      else if (e.key === "ArrowRight") jump(i + 1);
      else if (e.key === " ") toggle();
      else return;
      e.preventDefault();
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  async function exportStory(f: Format) {
    const control = new AbortController();
    job.current = control;
    pause(true);
    busy(f);
    report(0);
    say("");
    try {
      await download(f, i, s, art, control.signal, report);
      say("Download ready.");
    } catch (e) {
      say(control.signal.aborted ? "Export cancelled." : (e as Error).message);
    } finally {
      busy(null);
    }
  }
  return (
    <div className="season-player">
      <div className="season-view">
        <div className="season-progress">
          {chapters.map((label, j) => (
            <button
              key={label}
              aria-label={"View " + label}
              aria-current={i === j ? "step" : undefined}
              onClick={() => jump(j)}
            >
              <div
                ref={i === j ? bar : null}
                style={{ transform: "scaleX(" + (i > j ? 1 : 0) + ")" }}
              />
            </button>
          ))}
        </div>
        <canvas
          ref={ref}
          width={720}
          height={1280}
          aria-label={s.summaries[i]}
          onTouchStart={(e) => {
            touch.current = e.touches[0].clientX;
          }}
          onTouchEnd={(e) => {
            const dx = e.changedTouches[0].clientX - touch.current;
            if (Math.abs(dx) > 42) {
              e.preventDefault();
              jump(i + (dx < 0 ? 1 : -1));
            }
          }}
          onClick={toggle}
        />
        <div className="season-pad">
          <button
            aria-label="Previous slide"
            disabled={!i}
            onClick={() => jump(i - 1)}
          >
            <ArrowLeft />
          </button>
          <button
            aria-label={end ? "Replay" : paused ? "Play" : "Pause"}
            onClick={toggle}
          >
            {end ? <RotateCcw /> : paused ? <Play /> : <Pause />}
          </button>
          <button
            aria-label="Next slide"
            disabled={i === last}
            onClick={() => jump(i + 1)}
          >
            <ArrowRight />
          </button>
        </div>
      </div>
      <div className="season-panel">
        <span className="season-kicker">COMMIT XI / WRAPPED</span>
        <h1>
          Your season
          <br />
          in code.
        </h1>
        <Link className="season-name" href={playerPath(s.card.login)}>
          @{s.card.login} ↗
        </Link>
        <p>
          {s.range}
          {s.card.combined ? " · Personal + work" : ""}
        </p>
        <div className="season-summary" aria-live="polite">
          <b>{chapters[i]}</b>
          <p>{s.summaries[i]}</p>
        </div>
        <h2>Download your Wrapped</h2>
        <div className="season-exports">
          {formats.map(([f, label, Icon]) => (
            <button key={f} disabled={!!work} onClick={() => exportStory(f)}>
              <Icon size={19} />
              {label}
            </button>
          ))}
        </div>
        <div role="status">
          {work ? (
            <>
              {work === "video"
                ? "Recording · Keep this tab open"
                : "Exporting"}{" "}
              {progress}%{" "}
              <button onClick={() => job.current?.abort()}>Cancel</button>
            </>
          ) : (
            note || "32s vertical video · PNG images · ZIP set"
          )}
        </div>
        <button
          className="season-copy"
          onClick={async () =>
            say(
              (await copyText(location.href))
                ? "Season link copied."
                : "Copy the URL in your address bar.",
            )
          }
        >
          <Link2 size={18} />
          Copy season link
        </button>
      </div>
    </div>
  );
}

async function read(path: string, signal: AbortSignal) {
  const res = await fetch(path, { signal });
  const data = await res.json();
  if (!res.ok) throw Error(data.error || "Could not load this season.");
  return data;
}
export default function Viewer({
  login,
  year,
}: {
  login: string;
  year?: number;
}) {
  const router = useRouter();
  const [loaded, show] = useState<{ s: Season; art: Art } | null>(null),
    [error, fail] = useState(""),
    [retry, again] = useState(0);
  const [years, options] = useState<number[]>([]);
  const current = new Date().getUTCFullYear();
  const handle = canonicalLogin(login);
  const path = (who: string, period?: number) =>
    "/wrapped/" +
    encodeURIComponent(canonicalLogin(who)) +
    (period ? "?year=" + period : "");
  useEffect(() => {
    const ctl = new AbortController();
    async function start() {
      const slug = encodeURIComponent(handle);
      const card: Card = await read(
        "/api/card/" + slug + (isFounder(handle) ? "?combined=1" : ""),
        ctl.signal,
      );
      if (isFounder(handle) && !card.combined)
        throw Error("The combined profile is temporarily unavailable.");
      const first = Math.max(
        2008,
        Math.min(current - 1, ...(card.years ?? []).map((v) => v.year)),
      );
      options(
        Array.from({ length: current - first + 1 }, (_, n) => current - n),
      );
      const cal = year
        ? (await read("/api/wrapped/" + slug + "?year=" + year, ctl.signal))
            .calendar
        : card.calendar;
      const s = season(card, cal ?? [], year);
      const art = await artwork(s);
      if (!ctl.signal.aborted) show({ s, art });
    }
    start().catch((e) => {
      if (!ctl.signal.aborted) fail(e.message);
    });
    return () => ctl.abort();
  }, [handle, year, retry, current]);
  const periods = Array.from(
    new Set([current, current - 1, ...years, ...(year ? [year] : [])]),
  ).sort((a, b) => b - a);
  return (
    <main className="season-shell">
      <div className="season-tools">
        <PlayerSearch
          label="GitHub username"
          action="View Wrapped"
          onPick={(p) => router.push(path(p.login, year))}
        />
        <select
          aria-label="Season"
          value={year || ""}
          onChange={(e) => router.push(path(handle, Number(e.target.value)))}
        >
          <option value="">Last 12 months</option>
          {periods.map((y) => (
            <option value={y} key={y}>
              {y}
              {y === current ? " so far" : ""}
            </option>
          ))}
        </select>
      </div>
      {error ? (
        <div className="notice">
          <h1>Season unavailable</h1>
          <p role="alert">{error}</p>
          <button
            className="btn"
            onClick={() => {
              fail("");
              again(retry + 1);
            }}
          >
            Try again
          </button>
          <Link href={playerPath(handle)}>Open full card ↗</Link>
        </div>
      ) : loaded ? (
        <Story {...loaded} />
      ) : (
        <div className="season-wait" role="status">
          Preparing @{handle}’s season…
        </div>
      )}
    </main>
  );
}
