import { cardQuery, sharePreview, playerPath } from "@/lib/share-preview";
import { publicEdition } from "@/lib/github/combined";
import { posName } from "@/lib/xi/faces";
import { after } from "next/server";
import type { Metadata } from "next";
import Link from "next/link";

import { type GithubError } from "@/lib/github/client";
import { loadCard } from "@/lib/scout";

import { pickFlag } from "@/lib/flagPriority";
import { recordScout } from "@/lib/analytics";

import CardScreen from "@/components/game/CardScreen";

export const dynamic = "force-dynamic"; // per-user, token-gated, always fresh

export async function generateMetadata({ params, searchParams }: { params: Promise<{ username: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }): Promise<Metadata> {
  const [{ username }, q] = await Promise.all([params, searchParams]);
  const res = await loadCard(username, publicEdition(username, q.combined));
  if ("card" in res) {
    const c = res.card;
    const edition = publicEdition(c.login, q.combined);
    const look = cardQuery({ ...q, combined: edition === "0" ? "0" : undefined });
    // Use an explicit image key so crawlers don't reuse the old personal poster.
    const poster = cardQuery({ ...q, combined: edition });
    const pos = posName(c.position, !q.style || String(q.style).toUpperCase() === "FIFA" ? "fifa" : "efootball");
    return {
      ...sharePreview({
        title: `${c.name}${c.combined?" · Personal + work":""}, ${c.overall} ${pos} · Commit XI`,
        description: c.combined ? "Abrar’s combined GitHub activity across his personal and HubXpert accounts." : `${c.archetype}, scouted from GitHub. Sign ${c.login} to your team or take them on at penalties.`,
        path: playerPath(c.login)+look,
        image: `/${c.login}/preview${poster}${poster ? "&" : "?"}v=4`,
        alt: `${c.name}'s Commit XI player card`,
      }),
      alternates: { canonical: playerPath(c.login)+(edition === "0" ? "?combined=0" : "") },
    };
  }
  // Not a real profile — keep these soft-404s out of the index.
  return { title: `@${username} · Commit XI`, robots: { index: false } };
}

function NotScouted({ username, error }: { username: string; error: GithubError }) {
  const rateLimited = error.type === "ratelimit";
  // "No file found" is reserved for errors that are about the USERNAME
  // (missing or impossible); a GitHub-side failure must not blame the user.
  const noSuchUser = error.type === "notfound" || error.type === "invalid";
  const heading = rateLimited ? "The scouts are gassed" : noSuchUser ? "No file found" : "Scouting interrupted";
  const message = rateLimited
    ? `You lot went viral and stormed the training ground all at once. GitHub just showed us a yellow card for time-wasting. Give the scouts a couple minutes to catch their breath, then send @${username} back on.`
    : error.type === "notfound"
      ? `There's no GitHub user named @${username}.`
      : error.type === "invalid"
        ? `“${username}” isn't a valid GitHub username.`
        : error.message;
  return (
    <main className="wrap notice">
      <h1>{heading}</h1>
      <p>{message}</p>
      <Link className="btn" href="/">{rateLimited ? "Back to the bench" : "Scout someone else"}</Link>
    </main>
  );
}

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ username: string }>;
  searchParams: Promise<{ country?: string;combined?:string }>;
}) {
  const { username } = await params;
  const q=await searchParams;
  const res=await loadCard(username, publicEdition(username, q.combined));
  if ("error" in res) return <NotScouted username={username} error={res.error}/>;
  after(()=>recordScout());
  return <CardScreen key={res.card.login + JSON.stringify(q)} card={{...res.card,country:pickFlag(q.country,res.card.country)??""}} initial={new URLSearchParams(Object.entries(q).filter(([,v])=>typeof v==="string") as string[][]).toString()}/>;
}
