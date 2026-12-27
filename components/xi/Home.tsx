"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowUpRight,
  ArrowRight,
  ArrowLeft,
  AtSign,
  LoaderCircle,
} from "lucide-react";
import { families } from "@/lib/xi/card";
import { SAMPLE_LOGINS } from "@/lib/github/samples";

export function Search({
  against = "",
  style = "",
}: {
  against?: string;
  style?: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="xi-search"
      onSubmit={(e) => {
        e.preventDefault();
        const u = String(new FormData(e.currentTarget).get("username"))
          .trim()
          .replace(/^@/, "");
        if (!u) return;
        setBusy(true);
        router.push(
          against
            ? "/" + against + "/vs/" + u
            : "/" + u + (style ? "?style=" + style : ""),
        );
      }}
    >
      <AtSign size={21} />
      <input
        aria-label="GitHub username"
        type="text"
        autoCapitalize="off"
        autoCorrect="off"
        spellCheck={false}
        placeholder={against ? "Opponent username" : "GitHub username"}
        name="username"
        pattern="@?[A-Za-z0-9](?:[A-Za-z0-9]|-){0,38}"
        title="Enter a GitHub handle"
        required
      />
      <button className="xi-btn" disabled={busy}>
        {busy ? (
          <LoaderCircle className="animate-spin" />
        ) : (
          <>
            {against ? "Play duel" : "Make my card"} <ArrowUpRight size={19} />
          </>
        )}
      </button>
    </form>
  );
}
export default function Home({ initial }: { initial: number }) {
  const [f, set] = useState(initial);
  const change = (n: number) => set((n + 5) % 5);
  return (
    <main className="xi-wrap">
      <section className="xi-hero">
        <div className="xi-copy">
          <div className="xi-kicker">
            <span className="xi-dot" /> Developer trading cards
          </div>
          <h1>
            Every
            <br />
            commit
            <br />
            <em>counts.</em>
          </h1>
          <p>
            Turn your GitHub activity into a football card. Pick your edition,
            make it yours and challenge a friend.
          </p>
          <Search style={families[f]} />
          <div className="xi-samples">
            Try a profile{" "}
            {SAMPLE_LOGINS.filter((x) => x.length < 16)
              .slice(0, 3)
              .map((x) => (
                <a href={"/" + x} key={x}>
                  @{x}
                </a>
              ))}
          </div>
        </div>
        <div className="xi-display">
          <div className="xi-orbit" />
          <span className="xi-series">C / XI &nbsp; — &nbsp; SERIES 01</span>
          <div className="xi-fan">
            {[4, 1, 0].map((i, j) => (
              <img
                key={j + "-" + f}
                className={"fan" + j}
                alt={j === 2 ? families[f] + " sample player card" : ""}
                src={"/editions/" + families[(f + i) % 5] + ".png"}
              />
            ))}
          </div>
          <div className="xi-controls">
            <button aria-label="Previous edition" onClick={() => change(f - 1)}>
              <ArrowLeft />
            </button>
            <span aria-live="polite">
              0{f + 1} / 05 &nbsp; <b>{families[f]}</b>
            </span>
            <button aria-label="Next edition" onClick={() => change(f + 1)}>
              <ArrowRight />
            </button>
          </div>
        </div>
      </section>
      <section className="xi-editions" id="editions">
        <div className="xi-kicker">01 / The collection</div>
        <h2>Five ways to play.</h2>
        <div className="xi-grid">
          {families.map((family, i) => (
            <button
              key={family}
              aria-pressed={i === f}
              onClick={() => {
                set(i);
                window.scrollTo({ top: 0 });
              }}
            >
              <img alt="" loading="lazy" src={"/editions/" + family + ".png"} />
              <span>
                0{i + 1} / {family}
              </span>
            </button>
          ))}
        </div>
        <p className="xi-muted">
          Illustrative player • Your card uses your own GitHub stats.
        </p>
      </section>
      <section id="rules" className="xi-editions">
        <div className="xi-kicker">02 / The rules</div>
        <h2>Play to your strengths.</h2>
        <div className="xi-columns">
          {[
            [
              "Builder",
              "Active days, contribution volume and sustained experience.",
            ],
            ["Creator", "Project stars, followers and the range of your work."],
            ["Collaborator", "Pull requests, reviews and issue activity."],
          ].map(([t, p]) => (
            <article key={t}>
              <h3>{t}</h3>
              <p>{p}</p>
            </article>
          ))}
        </div>
        <p className="xi-muted">
          Your strongest path sets your rating out of 99. This is a game based
          on visible activity. Private work may be missing.
        </p>
      </section>
    </main>
  );
}
