import { useId, useRef, useState } from "react";
import { ChevronLeft, Check, LockKeyhole, ChevronRight, X } from "lucide-react";
import type { Card } from "@/lib/scoring/types";
import { cabinet, type CareerTrophy } from "@/lib/game/training";

function Silverware({ id }: { id: CareerTrophy["id"] }) {
  const uid = useId();
  if (id === "golden_boot" || id === "ballon_dor")
    return (
      <span
        aria-hidden="true"
        className="silverware"
        style={{ backgroundImage: `url(/awards/still/${id}.png)` }}
      />
    );
  const gold = `url(#${uid}-gold)`,
    silver = `url(#${uid}-silver)`;
  const star = "M60 8l12 27 30 3-23 20 6 29-25-15-25 15 6-29-23-20 30-3Z";
  const metal = id === "champions" || id === "century" ? silver : gold;
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 120 126"
      className="silverware"
      fill={metal}
    >
      <defs>
        {(["gold", "silver"] as const).map((key) => (
          <linearGradient id={uid + "-" + key} key={key}>
            {(key === "gold"
              ? [
                  "#7b3d0b",
                  "#f6bc41",
                  "#fffad2",
                  "#dc921c",
                  "#86410c",
                  "#ffd553",
                  "#fff5bb",
                  "#b0620f",
                ]
              : [
                  "#435267",
                  "#bbcdea",
                  "#fff",
                  "#91aaca",
                  "#485073",
                  "#c0d2e8",
                  "#fff",
                  "#697b96",
                ]
            ).map((color, i) => (
              <stop key={i} offset={i / 7} stopColor={color} />
            ))}
          </linearGradient>
        ))}
      </defs>
      <path d="M36 99h48l5 17H31z" fill="#101626" stroke={gold} />
      <path d="M28 116h64v5H28zm12-12h40v8H40z" fill={gold} />
      <path d="M35 100Q56 96 55 72h10q-1 24 20 28z" />
      {id === "champions" && (
        <>
          <path
            d="M37 34C12-22-8 34 38 65M83 34c25-56 45 0-1 31"
            stroke={silver}
            strokeWidth="7"
            fill="none"
          />
          <path d="M27 24Q36 32 32 54Q29 74 60 88Q91 74 88 54Q84 32 93 24Z" />
          <ellipse
            cx="60"
            cy="24"
            rx="33"
            ry="4"
            fill="#53627c"
            stroke={silver}
            strokeWidth="3"
          />
          <path
            d="M34 34Q60 38 86 34M42 70Q60 76 78 70"
            stroke="#fff"
            fill="none"
          />
          <path
            d={star}
            transform="translate(46 40) scale(.23)"
            fill="#455472"
          />
        </>
      )}
      {id === "star" && (
        <>
          <path d={star} />
          <path
            d="M60 8v45L18 38l23 20-6 29 25-34 25 34-6-29 23-20-42 15"
            fill="#fff5af"
            opacity=".6"
          />
        </>
      )}
      {id === "league" && (
        <>
          <path
            d="M33 39H12Q12 67 52 71M87 39h21Q108 67 68 71"
            stroke={gold}
            strokeWidth="7"
            fill="none"
          />
          <path d="M26 30H94L82 68Q60 101 38 68Z" fill={silver} />
          <path d="M26 30 19 6l22 14L45 6l15 13L75 6l4 14L101 6l-7 24ZM25 32h70v6H25z" />
          <path d="M38 45h44L75 62 60 73 45 62z" fill="#202645" />
          <path d={star} transform="translate(46 45) scale(.23)" />
        </>
      )}
      {id === "shield" && (
        <>
          <path d="M60 6Q80 20 104 17L99 58Q92 80 60 95Q28 80 21 58L16 17Q40 20 60 6" />
          <path
            d="M60 15Q80 27 96 25L91 57Q85 74 60 86Q35 74 29 57L24 25Q40 27 60 15"
            fill="#122840"
            stroke="#fff3b2"
            strokeWidth="2"
          />
          <circle cx="60" cy="48" r="20" fill={silver} />
          <path d="M60 32v32M44 48h32" stroke="#183047" strokeWidth="6" />
        </>
      )}
      {id === "globe" && (
        <>
          <circle cx="60" cy="38" r="31" fill={silver} />
          <g stroke="#405e80" fill="none" strokeWidth="1.5">
            <ellipse cx="60" cy="38" rx="15" ry="31" />
            <path d="M29 38h62M35 21q25 9 50 0M35 55q25-9 50 0" />
          </g>
          <path d="M18 35Q36 83 98 46Q64 81 68 98H50Q51 74 18 35M102 28Q94 74 36 86Q62 64 102 28" />
        </>
      )}
      {id === "legend" && (
        <>
          <circle cx="60" cy="47" r="40" />
          <circle
            cx="60"
            cy="47"
            r="33"
            fill="#31192a"
            stroke="#fff1b0"
            strokeWidth="2"
          />
          <path d="M47 25Q60 38 73 25l17 10-9 14-5-4v24H44V45l-5 4-9-14Z" />
          <text
            x="60"
            y="59"
            textAnchor="middle"
            fill="#321a24"
            fontSize="20"
            fontWeight="900"
          >
            XI
          </text>
        </>
      )}
      {id === "century" && (
        <>
          <path d="M15 16Q60 3 105 16L78 83H42Z" />
          <path d="M15 16Q60 32 105 16L97 37Q60 48 23 37Z" fill={gold} />
          <path d="M27 46H93L81 76H39Z" fill="#212742" />
          <text
            x="60"
            y="68"
            textAnchor="middle"
            fontWeight="900"
            fontSize="20"
            fill={gold}
          >
            100
          </text>
        </>
      )}
    </svg>
  );
}

const fmt = (n: number) => n.toLocaleString("en");
export function CareerCabinet({
  card,
  onInspect,
}: {
  card: Card;
  onInspect: () => void;
}) {
  const awards = [...cabinet(card)].sort(
    (a, b) => Number(b.count >= b.goal) - Number(a.count >= a.goal),
  );
  const rack = useRef<HTMLDivElement>(null);
  function move(direction: number) {
    const el = rack.current;
    if (el)
      el.scrollBy({
        left: direction * el.clientWidth * 0.8,
        behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "instant"
          : "smooth",
      });
  }
  const dialog = useRef<HTMLDialogElement>(null);
  const [selected, setSelected] = useState(0);
  const trophy = awards[selected];
  const won = trophy.count >= trophy.goal;
  return (
    <section className="cabinet" aria-labelledby="cabinet-title">
      <header>
        <h3 id="cabinet-title">Career trophies</h3>
        <span>
          {awards.filter((a) => a.count >= a.goal).length} / {awards.length}{" "}
          earned
        </span>
        <div className="shelf-controls">
          <button aria-label="Previous trophies" onClick={() => move(-1)}>
            <ChevronLeft />
          </button>
          <button aria-label="Next trophies" onClick={() => move(1)}>
            <ChevronRight />
          </button>
        </div>
      </header>
      <div ref={rack} className="display-case">
        {awards.map((a, i) => {
          const earned = a.count >= a.goal;
          const Status = earned ? Check : LockKeyhole;
          return (
            <button
              key={a.id}
              className={earned ? "won" : ""}
              aria-haspopup="dialog"
              onClick={() => {
                onInspect();
                setSelected(i);
                dialog.current?.showModal();
              }}
            >
              <span className="exhibit">
                <Silverware id={a.id} />
              </span>
              <span className="plaque">
                <strong>{a.title}</strong>
                <small>
                  <Status size={13} aria-hidden="true" />
                  {earned
                    ? "Earned"
                    : a.goal === 1
                      ? "Locked"
                      : fmt(a.count) + " / " + a.goal}
                </small>
              </span>
            </button>
          );
        })}
      </div>
      <dialog
        className="dialog closeup"
        ref={dialog}
        aria-labelledby="trophy-title"
        onClick={(e) => {
          if (e.target === dialog.current) dialog.current.close();
        }}
      >
        <article key={selected}>
          <header>
            <span className="xi-label">
              {won ? "Trophy earned" : "Still locked"}
            </span>
            <button
              aria-label="Close trophy"
              onClick={() => dialog.current?.close()}
            >
              <X />
            </button>
          </header>
          <div className="podium">
            <Silverware id={trophy.id} />
            {won && (
              <div className="confetti" aria-hidden="true">
                {Array.from({ length: 22 }, (_, i) => (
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
          </div>
          <h3 id="trophy-title">{trophy.title}</h3>
          <strong>
            {trophy.label} ·{" "}
            {trophy.id === "golden_boot"
              ? won
                ? "Held"
                : "Not held"
              : fmt(trophy.count)}
            {trophy.goal > 1 ? " / " + trophy.goal : ""}
          </strong>
          {trophy.goal > 1 && (
            <progress
              aria-label={trophy.label}
              value={Math.min(trophy.count, trophy.goal)}
              max={trophy.goal}
            />
          )}
          <p>{trophy.detail}</p>
          <button
            className="btn"
            onClick={() => setSelected((selected + 1) % awards.length)}
          >
            Next trophy <ChevronRight size={18} />
          </button>
        </article>
      </dialog>
    </section>
  );
}
