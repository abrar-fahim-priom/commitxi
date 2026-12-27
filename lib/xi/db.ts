import "server-only";
import { createClient } from "@supabase/supabase-js";
import { render } from "./render";
import { design, type Design } from "./card";
import { scoutCard } from "../scout";
import type { Card } from "../scoring/types";
import sharp from "sharp";

export function db() {
  return createClient(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_SECRET_KEY!,
    {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
      global: {
        fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }),
      },
    },
  );
}
export async function account(req: Request) {
  const token = req.headers.get("authorization")?.match(/^Bearer (\S+)$/)?.[1];
  if (!token) return null;
  const {
    data: { user },
  } = await db().auth.getUser(token);
  const identity = user?.identities?.find((v) => v.provider === "github");
  if (!user || !identity) return null;
  // Resolve the provider's immutable numeric ID rather than trusting editable user metadata.
  const githubId = String(
    identity.identity_data?.provider_id ??
      identity.identity_data?.sub ??
      identity.id,
  );
  if (!/^\d+$/.test(githubId)) return null;
  const profile = await fetch("https://api.github.com/user/" + githubId, {
    headers: { Authorization: "Bearer " + process.env.GITHUB_TOKEN },
    next: { revalidate: 300 },
  });
  if (!profile.ok) return null;
  const { login, id } = await profile.json();
  return String(id) === githubId && login
    ? { id: user.id, login: String(login), githubId }
    : null;
}
export const fields =
  "id,creator,subject,verified,visibility,created_at,card,design";
export async function edition(id: string, owner?: string) {
  if (!/^[\da-f-]{36}$/i.test(id)) return null;
  const { data } = await db()
    .from("editions")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (!data || (data.visibility === "private" && data.owner_id !== owner))
    return null;
  return data;
}
export async function object(path: string) {
  const { data } = await db().storage.from("editions").download(path);
  return data ? Buffer.from(await data.arrayBuffer()) : null;
}
export async function live(id: string, d: Design, card: Card, back: boolean) {
  const copy = { ...d };
  for (const key of ["photo", "crest"] as const) {
    if (!d[key]) continue;
    const bytes = await object(id + "/" + key);
    if (!bytes) throw Error("Missing artwork");
    copy[key] = "data:image/png;base64," + bytes.toString("base64");
  }
  return render(card, copy, back);
}
export async function save(
  user: { id: string; login: string; githubId: string },
  input: {
    login: string;
    query: string;
    photo?: string;
    crest?: string;
    id: string;
  },
) {
  const client = db();
  if (
    !/^[a-z0-9-]{1,39}$/i.test(input.login) ||
    !/^([a-f0-9]{8}-)([a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(input.id)
  )
    throw Error("Invalid draft");
  const { data: existing } = await client
    .from("editions")
    .select("id")
    .eq("owner_id", user.id)
    .eq("id", input.id)
    .maybeSingle();
  if (existing) return existing.id;
  const card = await scoutCard(input.login);
  const d = design(card, new URLSearchParams(input.query));
  const bucket = client.storage.from("editions"),
    paths: string[] = [];
  async function upload(key: string, data: Buffer) {
    const path = input.id + "/" + key;
    const { error } = await bucket.upload(path, data, {
      contentType: "image/png",
      upsert: false,
    });
    if (error) throw error;
    paths.push(path);
  }
  try {
    for (const k of ["photo", "crest"] as const) {
      const v = input[k];
      if (!v) continue;
      if (!/^data:image\/(png|jpeg|webp);base64,/.test(v) || v.length > 1500000)
        throw Error("Invalid image");
      const raw = Buffer.from(v.split(",")[1], "base64");
      const image = sharp(raw, { limitInputPixels: 4000000 });
      if (
        !["jpeg", "png", "webp"].includes((await image.metadata()).format || "")
      )
        throw Error("Bad format");
      const bytes = await image
        .resize(k === "photo" ? 640 : 180, k === "photo" ? 640 : 180)
        .png()
        .toBuffer();
      await upload(k, bytes);
      d[k] = "data:image/png;base64," + bytes.toString("base64");
    }
    await upload("front", await render(card, d));
    await upload("back", await render(card, d, true));
    const { error } = await client
      .from("editions")
      .insert({
        id: input.id,
        owner_id: user.id,
        creator: user.login,
        subject: card.login,
        verified:
          card.login.toLowerCase() === user.login.toLowerCase() &&
          String(card.githubId) === user.githubId,
        card: { ...card, version: 1 },
        design: {
          ...d,
          photo: d.photo ? "saved" : undefined,
          crest: d.crest ? "saved" : undefined,
        },
      });
    if (error) throw error;
    return input.id;
  } catch (e) {
    if (paths.length) await bucket.remove(paths);
    throw e;
  }
}
