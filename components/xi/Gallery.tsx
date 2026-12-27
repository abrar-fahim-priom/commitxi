"use client";
import { useEffect, useState } from "react";
import type { Card } from "@/lib/scoring/types";
import { families, type Design } from "@/lib/xi/card";
import { client, signIn, vault, draftKey } from "@/lib/xi/session";
export interface Edition {
  id: string;
  subject: string;
  creator: string;
  visibility: string;
  verified: boolean;
  created_at: string;
  card: Card;
  design: Design;
}
function Tile({ item, manage }: { item: Edition; manage?: boolean }) {
  const [url, set] = useState(""),
    [back, flip] = useState(false),
    [message, tell] = useState(""),
    [mode, change] = useState(item.visibility);
  const image = "/api/xi/image/" + item.id + (back ? "?side=back" : "");
  useEffect(() => {
    if (!manage) return;
    let object = "",
      active = true;
    (async () => {
      const {
        data: { session },
      } = await (await client()).auth.getSession();
      const r = await fetch(image, {
        headers: { Authorization: "Bearer " + session?.access_token },
      });
      if (!r.ok) throw Error("Image unavailable");
      const blob = await r.blob();
      if (active) {
        object = URL.createObjectURL(blob);
        set(object);
      }
    })().catch((e) => tell(e.message));
    return () => {
      active = false;
      if (object) URL.revokeObjectURL(object);
    };
  }, [image, manage]);
  return (
    <article className="xi-tile">
      <button
        className="xi-flip"
        aria-label="Flip edition"
        onClick={() => flip(!back)}
      >
        {(url || !manage) && (
          <img
            alt={item.subject + " " + families[item.design.family]}
            src={manage ? url : image}
          />
        )}
      </button>
      <h3>@{item.subject}</h3>
      <small>
        {families[item.design.family]} · {item.created_at.slice(0, 10)} ·{" "}
        {item.card.overall} OVR
      </small>
      <p>
        {item.verified ? "✓ Verified career" : "Design by @" + item.creator}
      </p>
      {manage && (
        <label>
          Visibility
          <select
            value={mode}
            onChange={async (e) => {
              const visibility = e.target.value;
              try {
                if (!(await vault("PATCH", { id: item.id, visibility })))
                  throw Error("Please sign in again.");
                change(visibility);
                tell(
                  visibility === "private"
                    ? "Only you can see this card."
                    : visibility === "unlisted"
                      ? "Anyone with the link can view it."
                      : "Visible in your Showcase.",
                );
              } catch (e) {
                tell((e as Error).message);
              }
            }}
          >
            {["private", "unlisted", "public"].map((v) => (
              <option key={v} value={v}>
                {v}
              </option>
            ))}
          </select>
        </label>
      )}
      {mode !== "private" && (
        <div className="xi-actions">
          <a href={"/edition/" + item.id}>Edition ↗</a>
          <button
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(
                  location.origin + "/api/xi/image/" + item.id + "?live=1",
                );
                tell("Live image URL copied");
              } catch {
                tell("Clipboard unavailable");
              }
            }}
          >
            Copy live image URL
          </button>
        </div>
      )}
      <small role="status">{message}</small>
    </article>
  );
}
export function Gallery({
  items,
  manage = false,
}: {
  items: Edition[];
  manage?: boolean;
}) {
  return (
    <div className="xi-gallery">
      {items.map((item) => (
        <Tile key={item.id} item={item} manage={manage} />
      ))}
    </div>
  );
}
export default function Vault() {
  const [data, set] = useState<{ login: string; items: Edition[] } | null>(
      null,
    ),
    [message, tell] = useState("Opening Vault…"),
    [career, toggle] = useState(false),
    [guest, login] = useState(false);
  useEffect(() => {
    vault()
      .then((r) => {
        if (r) {
          set(r);
          toggle(Boolean(r.items[0]?.verified));
        } else {
          login(true);
          tell("Sign in to see your saved cards and manage your Showcase.");
        }
      })
      .catch((e) => tell(e.message));
  }, []);
  const items = data?.items.filter((x) => x.verified === career) || [];
  const peak = Math.max(0, ...items.map((x) => x.card.overall));
  return (
    <main className="xi-wrap xi-section">
      <div className="xi-kicker">Private collection</div>
      <h2>My Vault</h2>
      {data ? (
        <>
          <div className="xi-actions">
            <a href={"/showcase/" + data.login}>My Showcase ↗</a>
            <a href={"/" + data.login}>My live card</a>
            <button
              onClick={async () => {
                await (await client()).auth.signOut();
                location.assign("/");
              }}
            >
              Sign out
            </button>
          </div>
          <div className="xi-tabs">
            {["My Collection", "My Career"].map((t, i) => (
              <button
                key={t}
                aria-pressed={Boolean(i) === career}
                onClick={() => toggle(Boolean(i))}
              >
                {t}
              </button>
            ))}
          </div>
          {career && peak > 0 && <p>Highest saved rating · {peak} / 99</p>}
          {items.length === 0 ? (
            <p>
              No editions here yet.{" "}
              <a href={career ? "/" + data.login : "/"}>Make a card →</a>
            </p>
          ) : (
            <Gallery items={items} manage />
          )}
        </>
      ) : (
        <>
          <p>{message}</p>
          {guest && (
            <button
              className="xi-btn"
              onClick={() => {
                sessionStorage.removeItem(draftKey);
                signIn().catch((e) => tell(e.message));
              }}
            >
              Continue with GitHub ↗
            </button>
          )}
        </>
      )}
    </main>
  );
}
