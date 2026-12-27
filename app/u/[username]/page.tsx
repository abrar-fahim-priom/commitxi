import { after } from "next/server";
import type { Metadata } from "next";
import Link from "next/link";

import { type GithubError } from "@/lib/github/client";
import { loadCard } from "@/lib/scout";

import { pickFlag } from "@/lib/flagPriority";
import { recordScout } from "@/lib/analytics";

import Studio from "@/components/xi/Studio";

export const dynamic = "force-dynamic"; // per-user, token-gated, always fresh

export async function generateMetadata({ params }: { params: Promise<{ username: string }> }): Promise<Metadata> {
  const { username } = await params;
  const res = await loadCard(username);
  if ("card" in res) {
    return {
      title: `${res.card.name} — ${res.card.overall} ${res.card.finishLabel} · Commit XI`,
      description: `${res.card.name} scouted on Commit XI: ${res.card.overall} OVR ${res.card.position}, ${res.card.archetype}.`,
      alternates: { canonical: `/${res.card.login}` },
      twitter: { card: "summary_large_image" },
      // og:image comes from the file-convention opengraph-image.tsx (the landscape
      // unfurl card). The portrait FUT card lives at /<login>.png for README embeds.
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
    ? `You lot went viral and stormed the training ground all at once — GitHub just showed us a yellow card for time-wasting. Give the scouts a couple minutes to catch their breath, then send @${username} back on.`
    : error.type === "notfound"
      ? `There's no GitHub user named @${username}.`
      : error.type === "invalid"
        ? `“${username}” isn't a valid GitHub username.`
        : error.message;
  return (
    <main className="relative z-[2] mx-auto flex min-h-screen max-w-[560px] flex-col items-center justify-center px-6 text-center">
      <div className="font-display text-[12px] font-bold tracking-[.3em] text-brand">SCOUT REPORT</div>
      <h1 className="font-display mt-3 text-[clamp(30px,6vw,48px)] font-black leading-[.95]">{heading}</h1>
      <p className="mt-3 text-[15.5px] leading-[1.5] text-ink-soft">{message}</p>
      <Link
        href="/"
        className="font-display mt-7 inline-flex h-[46px] items-center rounded-xl bg-brand px-6 text-[16px] tracking-[.06em] text-[#04130a] transition hover:bg-brand-hi"
      >
        {rateLimited ? "BACK TO THE BENCH" : "SCOUT SOMEONE ELSE"}
      </Link>
    </main>
  );
}

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ username: string }>;
  searchParams: Promise<{ country?: string }>;
}) {
  const { username } = await params;
  const q=await searchParams;
  const res=await loadCard(username);
  if ("error" in res) return <NotScouted username={username} error={res.error}/>;
  after(()=>recordScout());
  return <Studio card={{...res.card,country:pickFlag(q.country,res.card.country)??""}} initial={new URLSearchParams(Object.entries(q).filter(([,v])=>typeof v==="string") as string[][]).toString()}/>;
}
