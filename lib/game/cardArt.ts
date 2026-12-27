"use client";
import type { CardArt } from "../three/card";
import { languageLogoUrl } from "../github/languages";
import { editionArt, face, H, KINDS, kindOf, W, type Kind } from "../xi/faces";
import { FIFA_H, FIFA_W, fifaArt, fifaFace, fifaInk } from "../xi/fifa";
import { label } from "../xi/draw";
import type { CardStyle } from "./store";
import type { Player } from "./types";

/** An avatar, cropped square, as a data URL an SVG image can carry. */
export async function readImage(source: File | string, side: number) {
  const blob = typeof source === "string" ? await fetch(source).then((r) => r.blob()) : source;
  if (blob.size > 12_000_000 || !/^image\/(jpeg|png|webp|gif)$/.test(blob.type)) throw new Error("Choose a PNG, JPEG or WebP under 12 MB.");
  const pic = await createImageBitmap(blob);
  const size = Math.min(pic.width, pic.height);
  const c = document.createElement("canvas");
  c.width = c.height = side;
  c.getContext("2d")!.drawImage(pic, (pic.width - size) / 2, (pic.height - size) / 2, size, size, 0, 0, side, side);
  pic.close();
  return c.toDataURL(side === 640 && typeof source === "string" ? "image/jpeg" : "image/png", 0.92);
}
const kept = new Map<string, Promise<string>>();
/** One of our own images as a data URL. */
export function inline(url: string) {
  let p = kept.get(url);
  if (!p) {
    p = fetch(url).then((r) => (r.ok ? r.blob() : Promise.reject(new Error(url)))).then(
      (b) => new Promise<string>((done, fail) => {
        const r = new FileReader();
        r.onload = () => done(String(r.result));
        r.onerror = fail;
        r.readAsDataURL(b);
      }),
    );
    p.catch(() => kept.delete(url));
    kept.set(url, p);
  }
  return p;
}
export const svgUrl = (svg: string) => "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
export const toneOf = (p: Pick<Player, "finish" | "ovr">) => KINDS[kindOf({ finish: p.finish, overall: p.ovr })].accent;

/** Both faces of a card, for the 3D scenes. Anything that fails to load is left out. */
export async function playerArt(p: Player, style: CardStyle, edition?: Kind): Promise<CardArt> {
  const fifa = style === "fifa";
  const card = { login: p.login, name: p.name, position: p.pos, overall: p.ovr, finish: p.finish, stats: p.stats };
  const none = () => undefined;
  const kind = edition ?? kindOf(card);
  const [photo, flag, logo, art] = await Promise.all([
    readImage(p.avatar, 640).catch(none),
    /^[a-z-]{2,7}$/.test(p.country) ? inline(`/badges/flags/${p.country}.png`).catch(none) : undefined,
    p.logo ? inline(languageLogoUrl(p.logo)).catch(none) : undefined,
    inline(fifa ? fifaArt(card) : editionArt(kind)).catch(none),
  ]);
  const src = { photo, flag, logo, art };
  const [w, h] = fifa ? [FIFA_W, FIFA_H] : [W, H];
  const wrap = (body: string) => svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${w * 2}" height="${h * 2}" viewBox="0 0 ${w} ${h}">${body}</svg>`);
  const tone = KINDS[kind].accent;
  const front = fifa ? fifaFace(card, { ink: fifaInk(card), full: true, src }, "t") : face(card, { kind, accent: tone, number: "", full: true, src }, "t");
  const crest = `<g transform="translate(270 ${h / 2})"><path d="M0 -150L130 -75V75L0 150L-130 75V-75Z" fill="none" stroke="${fifa ? fifaInk(card) : tone}" stroke-width="12"/></g>${label("XI", 270, h / 2 + 62, 190, fifa ? fifaInk(card) : "#ffffff", 200)}${label("@" + p.login, 270, h / 2 + 235, 44, fifa ? fifaInk(card) : tone, 400)}`;
  const back = art
    ? `<image href="${art}" width="${w}" height="${h}" preserveAspectRatio="none"/>${fifa ? "" : '<rect x="8" y="8" width="524" height="744" rx="16" fill="#070c19" opacity=".79"/>'}${crest}`
    : `<rect width="${w}" height="${h}" rx="7" fill="#0b1020"/>${Array.from({ length: 16 }, (_, i) => `<path d="M-40 ${i * 74}L600 ${i * 74 - 330}" stroke="${tone}" stroke-width="${6 + (i % 4) * 7}" opacity=".13"/>`).join("")}${crest}<rect x="6" y="6" width="${w - 12}" height="${h - 12}" fill="none" stroke="${tone}" stroke-width="12"/>`;
  return { front: wrap(front), back: wrap(back), w, h };
}
