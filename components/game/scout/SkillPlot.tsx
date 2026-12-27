"use client";
import { useMemo, useState } from "react";
import { Flame, CalendarDays, Zap, ChartNoAxesCombined } from "lucide-react";
import { STATS, STAT_LABELS } from "@/lib/scoring/constants";
import type { Card, StatKey } from "@/lib/scoring/types";
import { form } from "@/lib/game/form";
import { metric } from "@/lib/game/training";
const fmt = (v: number) => v.toLocaleString("en");
const contributions = (n: number) =>
  fmt(n) + (n === 1 ? " contribution" : " contributions");
const point = (i: number, r: number) => [
  Number((260 + r * Math.sin((i * Math.PI) / 3)).toFixed(3)),
  Number((190 - r * Math.cos((i * Math.PI) / 3)).toFixed(3)),
];
const hex = (r: number) => STATS.map((_, i) => point(i, r).join(",")).join(" ");
export function SkillPlot({
  card: c,
  skill,
  playing,
  cue,
  progress = 0,
  select,
}: {
  card: Card;
  skill: StatKey;
  playing: boolean;
  cue?: string;
  progress?: number;
  select?: (k: StatKey) => void;
}) {
  const i = STATS.indexOf(skill),
    data = STATS.map((k, j) => point(j, (132 * c.stats[k]) / 99)),
    p = data[i];
  if (playing) {
    const left = cue?.includes("Left"),
      right = cue?.includes("Right");
    const side = left ? 110 : right ? 410 : 260;
    const x =
      skill === "sho" || skill === "phy"
        ? 80 + 360 * progress
        : skill === "pac"
          ? 260
          : side;
    const y =
      skill === "pac" ? 210 - progress * 160 : skill === "sho" ? 67 : 130;
    return (
      <svg className="chalkboard" viewBox="0 0 520 300" aria-hidden>
        <path
          d="M40 30H480V230H40Z M260 30V230 M40 85H88V175H40 M480 85H432V175H480"
          fill="none"
          stroke="#fff6"
          strokeWidth={2}
        />
        <circle cx="260" cy="130" r="48" fill="none" stroke="#fff6" />
        <g
          key={skill}
          fill="none"
          stroke="#f2f7ff"
          strokeDasharray="6 8"
          strokeWidth="3"
        >
          {skill === "pac" ? (
            <path d="M260 210V50" />
          ) : skill === "sho" ? (
            <path d="M80 75V35H440V75 M260 210L260 67" />
          ) : skill === "dri" ? (
            <path d="M110 210L410 165L110 95L410 45" />
          ) : skill === "def" ? (
            <path d="M110 40V180M410 40V180" />
          ) : skill === "pas" ? (
            <path d="M110 130L260 210L410 130Z" />
          ) : (
            <path d="M80 130H440" />
          )}
        </g>
        {skill === "dri" &&
          [65, 110, 155, 200].map((y) => (
            <path key={y} d={`M250 ${y}h20l-10 -20Z`} fill="#ff8052" />
          ))}
        <g
          style={{
            transform: `translate(${x}px,${y}px)`,
            transition: "transform .11s linear",
          }}
        >
          <circle r="25" fill="#ffe14a44" />
          <circle r="14" fill="#ffe14a" stroke="white" strokeWidth="3" />
          <path d="M-6 -2L0 -7L6 -2L4 5H-4Z" fill="#111831" />
        </g>
      </svg>
    );
  }
  return (
    <svg
      viewBox="0 0 520 390"
      className="radar"
      aria-label="Skill profile"
      role="group"
    >
      {[33, 66, 99, 132].map((r) => (
        <polygon key={r} points={hex(r)} stroke="#a1bdff45" fill="none" />
      ))}
      {STATS.map((k, j) => (
        <line
          key={k}
          x1={260}
          y1={190}
          x2={point(j, 132)[0]}
          y2={point(j, 132)[1]}
          stroke="#bcd2ff42"
        />
      ))}
      <polygon
        className="radar-fill"
        points={data.map((d) => d.join(",")).join(" ")}
        stroke="var(--tint)"
        strokeWidth={3}
        fill="var(--tint)"
        fillOpacity=".24"
      />
      <path
        key={skill}
        d={`M260 190 L${p.join(" ")}`}
        className="radar-line"
        stroke="#ffe14a"
        strokeWidth="3"
        pathLength="1"
      />
      {STATS.map((k, j) => {
        const [x, y] = point(j, 167);
        return (
          <g
            key={k}
            onClick={() => select?.(k)}
            style={{ cursor: "pointer" }}
            fill={k === skill ? "#ffe14a" : "white"}
          >
            <circle cx={data[j][0]} cy={data[j][1]} r={k === skill ? 8 : 5} />
            <text
              x={x}
              y={y - 1}
              fontWeight="600"
              textAnchor="middle"
              fontSize="17"
            >
              {STAT_LABELS[k]}
            </text>
            <text
              x={x}
              y={y + 22}
              fontWeight="900"
              textAnchor="middle"
              fontSize="22"
            >
              {c.stats[k]}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
export function FormGuide({ card: c }: { card: Card }) {
  const data = useMemo(() => form(c.calendar || []), [c.calendar]);
  const [mode, set] = useState(0),
    [at, focus] = useState(-1);
  if (!data || !data.total) return null;
  const weekdays = [1, 2, 3, 4, 5, 6, 0];
  const chart = mode
    ? weekdays.map((i) => ({ value: data.weekday[i], label: data.labels[i] }))
    : data.weeks;
  const max = Math.max(1, ...chart.map((p) => p.value));
  const selected = at < 0 ? chart.findIndex((x) => x.value === max) : at;
  const current = chart[selected] || chart[0];
  const change = data.recent - data.before;
  return (
    <section className="chapter form-guide" id="form">
      <div className="xi-label">Season recap · Last 12 months on GitHub</div>
      <div className="matchday">
        <div>
          <h2>
            <em>{data.day}</em> is matchday.
          </h2>
          <p>
            <b>{contributions(Math.max(...data.weekday))}</b> on {data.day}
            s. That’s @{c.login}’s busiest day of the week.
          </p>
        </div>
        <div>
          <div
            className="match-week"
            role="group"
            aria-label="Contributions by weekday"
          >
            {weekdays.map((i, index) => (
              <button
                key={i}
                aria-label={
                  data.labels[i] + ", " + contributions(data.weekday[i])
                }
                aria-pressed={
                  mode === 1 ? selected === index : data.labels[i] === data.day
                }
                onClick={() => {
                  set(1);
                  focus(index);
                }}
              >
                <i
                  style={{
                    height:
                      Math.max(
                        3,
                        (data.weekday[i] / Math.max(...data.weekday)) * 72,
                      ) + "%",
                  }}
                />
                {data.labels[i].slice(0, 3)}
              </button>
            ))}
          </div>
          <div className="week-readout" aria-live="polite">
            {mode
              ? current.label + " · " + contributions(current.value)
              : "Select a day to see its total"}
          </div>
        </div>
      </div>
      <div className="digits">
        <div>
          <span>
            <Flame />
            Longest streak
          </span>
          <strong>{fmt(data.longest)}</strong>
          <small>{data.longest === 1 ? "day" : "days"} in a row</small>
        </div>
        <div>
          <span>
            <Zap />
            Daily average
          </span>
          <strong>{data.mean.toFixed(1)}</strong>
          <small>Contributions per active day</small>
        </div>
        <div>
          <span>
            <CalendarDays />
            Busiest day
          </span>
          <strong>{fmt(data.peak.count)}</strong>
          <small>
            {data.peak.count === 1 ? "Contribution" : "Contributions"} on{" "}
            {new Date(data.peak.date + "T00:00:00Z").toLocaleDateString(
              "en-GB",
              {
                day: "numeric",
                month: "short",
                year: "numeric",
                timeZone: "UTC",
              },
            )}
          </small>
        </div>
        <div>
          <span>
            <ChartNoAxesCombined />
            Last 28 days
          </span>
          <strong>{fmt(data.recent)}</strong>
          <small>
            {data.recent === 1 ? "Contribution" : "Contributions"}
            {data.complete && (
              <em>
                {change > 0 ? "+" : ""}
                {fmt(change)} vs previous 28 days
              </em>
            )}
          </small>
        </div>
      </div>
      <div className="form-bars">
        <div className="bar-heading">
          <span aria-live="polite">
            {mode ? "" : "Week of "}
            {current.label} · <b>{contributions(current.value)}</b>
          </span>
          <div>
            {["Weekly", "By day"].map((x, i) => (
              <button
                key={x}
                className="chip"
                aria-pressed={i === mode}
                onClick={() => {
                  set(i);
                  focus(-1);
                }}
              >
                {x}
              </button>
            ))}
          </div>
        </div>
        <div className="bars" key={mode}>
          {chart.map((d, i) => (
            <button
              aria-label={d.label + ", " + contributions(d.value)}
              aria-pressed={i === selected}
              onClick={() => focus(i)}
              onFocus={() => focus(i)}
              onPointerEnter={() => focus(i)}
              key={d.label}
            >
              <i
                style={{ height: Math.max(1.5, (d.value / max) * 100) + "%" }}
              />
              {mode === 1 && <span>{d.label.slice(0, 3)}</span>}
            </button>
          ))}
        </div>
        {!mode && (
          <div className="axis">
            <span>{chart[0].label}</span>
            <span>{chart[chart.length - 1].label}</span>
          </div>
        )}
      </div>
    </section>
  );
}
export function Insight({ card: c, skill }: { card: Card; skill: StatKey }) {
  const n = (key: string) => metric(c, key);
  const years = c.years || [],
    total = years.reduce(
      (v, y) => v + y.prs + y.commits + y.reviews + y.issues + y.restricted,
      0,
    );
  const top = Math.max(
    0,
    ...years.map(
      (y) => y.commits + y.prs + y.reviews + y.issues + y.restricted,
    ),
  );
  const result = {
    pac: n("Active days")
      ? (n("Active days") / 52).toFixed(1) + " active days per week on average."
      : "No active days recorded.",
    sho: n("Stars earned")
      ? Math.round((100 * n("Top repo reach")) / n("Stars earned")) +
        "% of stars come from the top repository."
      : "The next milestone is a first star.",
    pas:
      fmt(years.reduce((v, y) => v + y.prs, 0)) +
      " pull requests across recorded seasons.",
    dri:
      c.rankedLanguages?.slice(0, 4).join("  ·  ") ||
      c.topLanguage ||
      "No public language breakdown.",
    def:
      fmt(years.reduce((v, y) => v + y.reviews, 0)) +
      " reviews across recorded seasons.",
    phy: total
      ? Math.round((100 * top) / total) +
        "% of recorded contributions came in the busiest season."
      : "No season data yet.",
  };
  return (
    <p className="insight" key={skill}>
      {result[skill]}
    </p>
  );
}
