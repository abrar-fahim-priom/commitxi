import { redirect } from "next/navigation";
import { isFounder, PERSONAL } from "@/lib/identity";
import { after } from "next/server";
import type { Metadata } from "next";
import Link from "next/link";
import Versus from "@/components/game/Versus";
import { type GithubError } from "@/lib/github/client";
import { loadCard } from "@/lib/scout";
import { sharePreview } from "@/lib/share-preview";

import { pickFlag } from "@/lib/flagPriority";
import { recordScout } from "@/lib/analytics";
import { computeDuel } from "@/lib/duel";
import type { Card } from "@/lib/scoring/types";

export const dynamic = "force-dynamic"; // per-user, token-gated, always fresh

// GitHub-derived flag only — duel links carry no ?country= override.
const withFlag = (card: Card): Card => ({
  ...card,
  country: pickFlag(null, card.country) ?? "",
});

interface Params {
  params: Promise<{ username: string; opponent: string }>;
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { username, opponent } = await params;
  if (isFounder(username) && isFounder(opponent)) redirect("/" + PERSONAL);
  const [a, b] = await Promise.all([loadCard(username), loadCard(opponent)]);
  if ("card" in a && "card" in b) {
    const path = `/${a.card.login}/vs/${b.card.login}`;
    return {
      ...sharePreview({
        title: `${a.card.name} vs ${b.card.name} · Commit XI`,
        // No score: the page plays the match.
        description: `@${a.card.login} against @${b.card.login}, five penalties each. Their GitHub stats decide it.`,
        path,
        image: `${path}/opengraph-image`,
        alt: `${a.card.name} and ${b.card.name}, head to head`,
      }),
      alternates: { canonical: path },
    };
  }
  return {
    title: `@${username} vs @${opponent} · Commit XI`,
    robots: { index: false },
  };
}

// A duel with a missing side: the fixture fell through. Kept in the same voice
// as the scout report's NotScouted page.
function MatchPostponed({
  username,
  opponent,
  aError,
  bError,
}: {
  username: string;
  opponent: string;
  aError?: GithubError;
  bError?: GithubError;
}) {
  // Only a missing/invalid login is the player's fault; a network or token
  // failure must never read as "your opponent doesn't exist".
  const isNoShow = (e?: GithubError) =>
    e?.type === "notfound" || e?.type === "invalid";
  const rateLimited =
    aError?.type === "ratelimit" || bError?.type === "ratelimit";
  const noShows = [
    ...(isNoShow(aError) ? [username] : []),
    ...(isNoShow(bError) ? [opponent] : []),
  ];
  const message = rateLimited
    ? "GitHub showed the scouts a yellow card for time-wasting. Give them a couple minutes to catch their breath, then replay the fixture."
    : noShows.length === 2
      ? `Neither @${username} nor @${opponent} made it out of the tunnel — check both usernames.`
      : noShows.length === 1
        ? `@${noShows[0]} didn't show for the fixture — there's no GitHub profile by that name.`
        : "The scouts lost the feed mid-fixture — not your fault. Give it a minute and replay the duel.";
  return (
    <main className="wrap notice">
      <h1>Match postponed</h1>
      <p>{message}</p>
      <Link className="btn" href="/">Back to the bench</Link>
    </main>
  );
}

export default async function Page({ params }: Params) {
  const { username, opponent } = await params;
  if (isFounder(username) && isFounder(opponent)) redirect("/" + PERSONAL);
  const [a, b] = await Promise.all([
    loadCard(username),
    loadCard(opponent),

  ]);

  if (!("card" in a) || !("card" in b)) {
    return (
      <MatchPostponed
        username={username}
        opponent={opponent}
        aError={"error" in a ? a.error : undefined}
        bError={"error" in b ? b.error : undefined}
      />
    );
  }

  after(() => Promise.all([recordScout(), recordScout()])); // a duel is two scouts

  const duel = computeDuel(withFlag(a.card), withFlag(b.card));
  // Keyed so a new pairing starts from its own face-off.
  return <Versus key={`${a.card.login}/${b.card.login}`} duel={duel} />;
}
