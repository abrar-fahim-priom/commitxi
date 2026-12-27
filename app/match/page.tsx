import type { Metadata } from "next";
import MatchScreen from "@/components/game/MatchScreen";
import { decodeTeam } from "@/lib/game/squad";
import { sharePreview } from "@/lib/share-preview";

type Q = Promise<Record<string, string | string[] | undefined>>;
const params = (q: Awaited<Q>) =>
  new URLSearchParams(Object.entries(q).filter((e): e is [string, string] => typeof e[1] === "string"));

export async function generateMetadata({ searchParams }: { searchParams: Q }): Promise<Metadata> {
  const q = params(await searchParams);
  const link = decodeTeam(q);
  if (!link)
    return {
      ...sharePreview({ title: "Play a match · Commit XI", description: "Take your team against the people behind any GitHub repo. Play it yourself, or press auto-play and watch.", path: "/match" }),
      alternates: { canonical: "/match" },
    };
  const path = "/match?" + q;
  return {
    ...sharePreview({
      title: `${link.name} have challenged you · Commit XI`,
      description: `${link.logins.length} developers led by @${link.logins[link.logins.length - 1]}. Open the link and play against them.`,
      path,
    }),
    alternates: { canonical: path },
    robots: { index: false },
  };
}
export default async function Page({ searchParams }: { searchParams: Q }) {
  const q = params(await searchParams);
  return <MatchScreen custom={q.get("custom")==="1"} captain={q.get("captain")??""} vs={q.get("vs")} link={decodeTeam(q)} />;
}
