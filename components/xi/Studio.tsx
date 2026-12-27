"use client";
import { useEffect, useState, useRef } from "react";
import { Download, RotateCw, Link2, Layers, Code } from "lucide-react";
import {
  artwork,
  design,
  families,
  colors,
  finishes,
  query,
  type Design,
} from "@/lib/xi/card";
import type { Card } from "@/lib/scoring/types";
import { COUNTRIES } from "@/lib/countries";
import { draftKey, signIn, vault } from "@/lib/xi/session";
import { Search } from "./Home";

async function localImage(source: File | string, side: number) {
  const blob =
    typeof source === "string"
      ? await fetch(source).then((r) => r.blob())
      : source;
  if (blob.size > 12000000 || !/^image\/(jpeg|png|webp|gif)$/.test(blob.type))
    throw Error("Choose a PNG, JPEG or WebP under 12 MB.");
  const pic = await createImageBitmap(blob);
  const size = Math.min(pic.width, pic.height);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = side;
  canvas
    .getContext("2d")!
    .drawImage(
      pic,
      (pic.width - size) / 2,
      (pic.height - size) / 2,
      size,
      size,
      0,
      0,
      side,
      side,
    );
  pic.close();
  return canvas.toDataURL(side === 640 ? "image/jpeg" : "image/png", 0.92);
}
function download(src: string, filename: string, story = false) {
  const img = new Image();
  img.onload = () => {
    const c = document.createElement("canvas");
    c.width = story ? 1080 : 810;
    c.height = story ? 1920 : 1200;
    const ctx = c.getContext("2d")!;
    if (story) {
      ctx.fillStyle = "#121310";
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.fillStyle = "#dcfa42";
      ctx.font = "bold 56px Arial";
      ctx.textAlign = "center";
      ctx.fillText("COMMIT XI", 540, 260);
      ctx.fillText("Every commit counts.", 540, 1690);
    }
    ctx.drawImage(img, story ? 135 : 0, story ? 360 : 0);
    const link = document.createElement("a");
    link.download = filename + ".png";
    link.href = c.toDataURL();
    link.click();
  };
  img.src = src;
}
const labels = [
  "Pace",
  "Impact",
  "Collaboration",
  "Versatility",
  "Reliability",
  "Experience",
];
const reasons = [
  "Active days and contributions",
  "Repo stars and followers",
  "Pull requests",
  "Languages and public repos",
  "Reviews and issues",
  "Lifetime activity and active years",
];
export default function Studio({
  card: c,
  initial,
}: {
  card: Card;
  initial: string;
}) {
  const [d, update] = useState(() => design(c, new URLSearchParams(initial)));
  const [back, flip] = useState(
    new URLSearchParams(initial).get("side") === "back",
  );
  const [tab, select] = useState("Design"),
    [photo, setPhoto] = useState(""),
    [flag, setFlag] = useState("");
  const [status, tell] = useState(""),
    [busy, setBusy] = useState(false);
  const id = useRef("");
  useEffect(() => {
    let active = true;
    localImage(c.avatarUrl, 640)
      .then((v) => {
        if (active) setPhoto(v);
      })
      .catch(() => tell("GitHub photo unavailable. You can add your own."));
    queueMicrotask(() => {
      if (!active) return;
      const raw = sessionStorage.getItem(draftKey);
      if (raw) {
        const draft = JSON.parse(raw);
        if (draft.login === c.login) {
          update({
            ...design(c, new URLSearchParams(draft.query)),
            photo: draft.photo,
            crest: draft.crest,
          });
          sessionStorage.removeItem(draftKey);
        }
      }
    });
    return () => {
      active = false;
    };
  }, [c]);
  useEffect(() => {
    let active = true;
    if (d.country)
      fetch("/badges/flags/" + d.country + ".png")
        .then((r) => r.blob())
        .then((blob) => {
          const reader = new FileReader();
          reader.onload = () => {
            if (active) setFlag(String(reader.result));
          };
          reader.readAsDataURL(blob);
        })
        .catch(() => {});
    return () => {
      active = false;
    };
  }, [d.country]);
  function change(p: Partial<Design>) {
    id.current = "";
    update((old) => ({ ...old, ...p }));
    tell("");
  }
  const src =
    "data:image/svg+xml;charset=utf-8," +
    encodeURIComponent(artwork(c, d, photo, d.country ? flag : "", back));
  async function save() {
    setBusy(true);
    try {
      id.current ||= crypto.randomUUID();
      const payload = {
        id: id.current,
        login: c.login,
        query: String(query(d)),
        photo: d.photo,
        crest: d.crest,
      };
      if (!(await vault("POST", payload))) {
        sessionStorage.setItem(draftKey, JSON.stringify(payload));
        await signIn();
        return;
      }
      sessionStorage.removeItem(draftKey);
      location.assign("/vault");
    } catch (e) {
      tell(e instanceof Error ? e.message : "Unable to save");
      setBusy(false);
    }
  }
  async function copy(embed = false) {
    const params = query(d);
    if (back) params.set("side", "back");
    const url =
      location.origin + "/" + c.login + (embed ? ".png" : "") + "?" + params;
    try {
      await navigator.clipboard.writeText(
        embed
          ? '<img src="' +
              url.replaceAll("&", "&amp;") +
              '" alt="' +
              c.login +
              ' on Commit XI" width="270">'
          : url,
      );
      tell(embed ? "Embed copied" : "Live link copied");
    } catch {
      tell(url);
    }
  }
  return (
    <main className="xi-wrap xi-section">
      <div className="xi-studio">
        <section className="xi-preview">
          <div className="xi-kicker">Series 01 / {families[d.family]}</div>
          <button
            className="xi-flip"
            onClick={() => flip(!back)}
            aria-label="Flip player card"
          >
            <img
              key={String(back) + d.family}
              src={src}
              alt={c.name + " • " + c.overall + " " + c.position}
            />
          </button>
          <div className="xi-actions">
            <button onClick={() => flip(!back)}>
              <RotateCw size={15} />
              Flip
            </button>
            <button
              onClick={() => download(src, c.login + "-" + families[d.family])}
            >
              <Download size={15} />
              PNG
            </button>
            <button onClick={() => download(src, c.login + "-story", true)}>
              Story
            </button>
          </div>
        </section>
        <section className="xi-tools">
          <div className="xi-kicker">
            Card studio &nbsp; / &nbsp; @{c.login}
          </div>
          <h2>{c.name}</h2>
          <div className="xi-tabs">
            {["Design", "Report", "Duel"].map((t) => (
              <button
                key={t}
                aria-pressed={t === tab}
                onClick={() => select(t)}
              >
                {t}
              </button>
            ))}
          </div>
          {tab === "Design" ? (
            <>
              <div className="xi-choices">
                {families.map((name, i) => (
                  <button
                    key={name}
                    aria-pressed={d.family === i}
                    onClick={() => change({ family: i, color: colors[i] })}
                  >
                    {name}
                  </button>
                ))}
              </div>
              <div className="xi-fields">
                <label>
                  Accent
                  <input
                    type="color"
                    value={d.color}
                    onChange={(e) => change({ color: e.target.value })}
                  />
                </label>
                <label>
                  Finish
                  <select
                    value={d.finish}
                    onChange={(e) => change({ finish: e.target.value })}
                  >
                    {finishes.map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Squad number
                  <input
                    value={d.number}
                    inputMode="numeric"
                    onChange={(e) =>
                      change({
                        number: e.target.value.replace(/\D/g, "").slice(0, 2),
                      })
                    }
                  />
                </label>
                <label>
                  Flag
                  <select
                    value={d.country}
                    onChange={(e) => {
                      setFlag("");
                      change({ country: e.target.value });
                    }}
                  >
                    <option value="">No flag</option>
                    {COUNTRIES.map((x) => (
                      <option key={x.code} value={x.code}>
                        {x.name}
                      </option>
                    ))}
                  </select>
                </label>
                {(["photo", "crest"] as const).map((k) => (
                  <div key={k}>
                    <label>
                      {k === "photo" ? "Portrait" : "Club crest"}
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (file)
                            try {
                              change({
                                [k]: await localImage(
                                  file,
                                  k === "photo" ? 640 : 180,
                                ),
                              });
                            } catch {
                              tell("Use a PNG, JPEG or WebP under 12 MB.");
                            }
                        }}
                      />
                    </label>
                    {d[k] && (
                      <button onClick={() => change({ [k]: undefined })}>
                        Remove {k}
                      </button>
                    )}
                  </div>
                ))}
              </div>
              <label>
                Reverse side · Personal motto
                <input
                  maxLength={34}
                  value={d.motto}
                  onFocus={() => flip(true)}
                  onChange={(e) => change({ motto: e.target.value })}
                />
              </label>
              <div className="xi-actions">
                <button className="xi-btn" disabled={busy} onClick={save}>
                  <Layers size={16} />
                  {busy ? "Saving…" : "Add to Vault"}
                </button>
                <button onClick={() => copy()}>
                  <Link2 size={16} />
                  Live link
                </button>
                <button onClick={() => copy(true)}>
                  <Code size={16} />
                  Embed
                </button>
              </div>
              <p className="xi-muted">
                {d.photo || d.crest
                  ? "Downloads include your artwork. Live links and embeds use the GitHub portrait until you save and share from your Vault."
                  : "Sign in with GitHub on first save. Your Vault is private by default."}
              </p>
            </>
          ) : tab === "Report" ? (
            <>
              <h3>
                {c.overall} / 99 · {c.rating?.path}
              </h3>
              <p>
                {c.rating?.form} · {c.position} · {c.archetype}
              </p>
              {Object.entries(c.stats).map(([k, n], i) => (
                <div className="xi-row" key={k}>
                  <b>{labels[i]}</b>
                  <small>{reasons[i]}</small>
                  <strong>{n}</strong>
                </div>
              ))}
              <p className="xi-muted">
                Best path wins.{" "}
                {Object.entries(c.rating?.paths || {})
                  .map(([k, v]) => k + " " + Math.round(v))
                  .join(" • ")}
              </p>
              <details>
                <summary>How the rating works</summary>
                <p>
                  Builder combines 55% pace, 40% experience and 5% versatility.
                  Creator combines 70% impact, 20% versatility and 10%
                  experience. Collaborator combines 45% collaboration, 45%
                  reliability and 10% pace. Counts have diminishing returns.
                </p>
                {c.report.metrics.map((m) => (
                  <div className="xi-row" key={m.label}>
                    {m.label}
                    <b>{m.value.toLocaleString()}</b>
                  </div>
                ))}
              </details>
              {!!c.awards?.length && <h3>Honours</h3>}
              {c.awards?.map((a, i) => (
                <p key={i}>
                  {a.key.replaceAll("_", " ").toUpperCase()} {a.year} ·{" "}
                  {a.reason}
                </p>
              ))}
              {!!c.years?.length && (
                <>
                  <h3>Career</h3>
                  {c.years
                    .slice()
                    .reverse()
                    .map((y) => (
                      <div className="xi-row" key={y.year}>
                        <b>{y.year}</b>
                        <small>
                          {y.commits} commits · {y.prs} PRs · {y.reviews}{" "}
                          reviews
                        </small>
                      </div>
                    ))}
                </>
              )}
            </>
          ) : (
            <>
              <h3>Pick a rival</h3>
              <p>
                Six attributes. One point per win. Overall rating breaks ties.
              </p>
              <Search against={c.login} />
            </>
          )}
          <p role="status">{status}</p>
        </section>
      </div>
    </main>
  );
}
