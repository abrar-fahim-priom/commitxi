import { isFounder, PERSONAL } from "./identity";
import type { Metadata } from "next";

/** The parts of a page's metadata that decide how its link looks when shared.
 *  Next does not merge these with the layout's, so each page needs the full set. */
export function sharePreview(o: { title: string; description: string; path: string; image?: string; alt?: string }): Pick<Metadata, "title" | "description" | "openGraph" | "twitter"> {
  const { title, description } = o;
  const images = [{ url: o.image ?? "/opengraph-image", width: 1200, height: 630, alt: o.alt ?? "Commit XI. Your GitHub friends, on a football pitch." }];
  return {
    title,
    description,
    openGraph: { title, description, url: o.path, siteName: "Commit XI", type: "website", images },
    twitter: { card: "summary_large_image", title, description, images },
  };
}

// Static app pages take precedence over handles. Use the existing /u/ alias there.
export const playerPath = (login: string) => {
  if (isFounder(login)) return "/" + PERSONAL;
  return (/^(squad|match|cup)$/i.test(login) ? "/u/" : "/") + login;
};
const CARD_KEYS = ["style", "color", "number", "country", "finish", "motto"];
/** Keep only the parts of a card link that change how the card looks. */
export function cardQuery(q: Record<string, string | string[] | undefined>) {
  const out = new URLSearchParams();
  for (const k of CARD_KEYS) if (typeof q[k] === "string" && q[k]) out.set(k, q[k].slice(0, 60));
  if (q.combined === "1") out.set("combined", q.combined);
  return out.size ? "?" + out : "";
}
