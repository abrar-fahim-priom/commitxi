"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { CLUBS } from "@/lib/game/clubs";
import { teamRating } from "@/lib/game/squad";
import { useSave } from "@/lib/game/store";
import AttractMatch from "./AttractMatch";
import Shirt from "./Shirt";

const HANDLE = "@?[A-Za-z0-9](?:[A-Za-z0-9]|-){0,38}";
const clean = (v: FormDataEntryValue | null) => String(v ?? "").trim().replace(/^@/, "");
const field = { autoCapitalize: "off", autoCorrect: "off", spellCheck: false, pattern: HANDLE, title: "A GitHub username", required: true } as const;

export default function Home({ style }: { style: string | null }) {
  const router = useRouter();
  const s = useSave();
  const [busy, setBusy] = useState(false);
  const has = !!s?.players.some(Boolean);
  return (
    <main className="home">
      <section className="hero">
        <AttractMatch />
        <div className="hero-panel">
          <h1>Your GitHub friends, on a football pitch.</h1>
          <p>Build a team of developers: two is enough, eleven is the most. Their real GitHub stats decide how they run, pass and shoot. Then you play the match.</p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const u = clean(new FormData(e.currentTarget).get("captain"));
              if (!u) return;
              setBusy(true);
              const card = (e.nativeEvent as SubmitEvent).submitter?.getAttribute("value") === "card";
              router.push(card ? `/${u}${style ? "?style=" + encodeURIComponent(style) : ""}` : `/squad?captain=${u}`);
            }}
          >
            <label htmlFor="captain">Who is your captain?</label>
            <div className="inline">
              <input id="captain" name="captain" placeholder="GitHub username" {...field} />
              <button className="btn" value="team" disabled={busy}>{busy ? "Scouting…" : has ? "Sign them" : "Build my team"}</button>
            </div>
            <div className="hero-links">
              <button className="link" value="card" disabled={busy}>Just show me the card</button>
              <Link href={has ? "/squad" : "/match"}>{has ? `Back to ${s!.name}` : "Play right now with loan players"}</Link>
            </div>
          </form>
        </div>
      </section>

      <section className="band">
        <div>
          <h2>Call up a whole repo</h2>
          <p>Its top contributors become your team. Yes, you can field React against Rust.</p>
        </div>
        <div className="chips">
          {["facebook/react", "rust-lang/rust", "vercel/next.js", "python/cpython", "torvalds/linux", "microsoft/vscode"].map((r) => (
            <Link key={r} className="chip" href={"/squad?from=" + r}>{r}</Link>
          ))}
        </div>
      </section>

      <section className="band">
        <div>
          <h2>Settle it from the spot</h2>
          <p>Two developers, five penalties each. You take them, and you go in goal.</p>
        </div>
        <form
          className="versus"
          onSubmit={(e) => {
            e.preventDefault();
            const d = new FormData(e.currentTarget);
            router.push(`/${clean(d.get("a"))}/vs/${clean(d.get("b"))}`);
          }}
        >
          <input name="a" aria-label="First GitHub username" placeholder="you" {...field} />
          <span>vs</span>
          <input name="b" aria-label="Second GitHub username" placeholder="them" {...field} />
          <button className="btn">Shoot</button>
        </form>
      </section>

      <section className="band clubs">
        <div>
          <h2>Six clubs stand between you and the cup</h2>
          <p>Beat one and you sign a player from their team.</p>
        </div>
        <ol>
          {CLUBS.map((c) => (
            <li key={c.id}>
              <Shirt kit={c.kit} size={76} />
              <b>{c.name}</b>
              <span>{teamRating(c.players, c.formation)}</span>
            </li>
          ))}
        </ol>
        <Link className="btn" href="/cup">Enter the cup</Link>
      </section>
    </main>
  );
}
