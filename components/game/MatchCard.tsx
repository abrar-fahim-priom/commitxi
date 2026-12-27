"use client";
import { memo } from "react";
import { useCardStyle } from "@/lib/game/store";
import type { Player } from "@/lib/game/types";
import { languageLogoUrl } from "@/lib/github/languages";
import { face, H, KINDS, kindOf, W } from "@/lib/xi/faces";
import { FIFA_H, FIFA_W, fifaArt, fifaFace, fifaInk } from "@/lib/xi/fifa";

/** A player's card as inline SVG, in the style the user chose. `full` adds the small details. */
function MatchCard({ player: p, full = false }: { player: Player; full?: boolean }) {
  const fifa = useCardStyle() === "fifa";
  const card = { login: p.login, name: p.name, position: p.pos, overall: p.ovr, finish: p.finish, stats: p.stats };
  const id = `k${full ? 1 : 0}${p.login.toLowerCase()}-`;
  const src = {
    photo: p.avatar,
    flag: /^[a-z-]{2,7}$/.test(p.country) ? `/badges/flags/${p.country}.png` : undefined,
    logo: p.logo ? languageLogoUrl(p.logo) : undefined,
  };
  const kind = kindOf(card);
  // Both draw all text as paths and only accept whitelisted image addresses,
  // so nothing from a GitHub profile reaches the markup as raw text.
  const html = fifa
    ? fifaFace(card, { ink: fifaInk(card), full, src: { ...src, art: fifaArt(card) } }, id)
    : face(card, { kind, accent: KINDS[kind].accent, number: "", full, src }, id);
  const [w, h] = fifa ? [FIFA_W, FIFA_H] : [W, H];
  return <svg className="match-card" viewBox={`0 0 ${w} ${h}`} style={{ aspectRatio: `${w} / ${h}` }} aria-hidden dangerouslySetInnerHTML={{ __html: html }} />;
}
export default memo(MatchCard);
