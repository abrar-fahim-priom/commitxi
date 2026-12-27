import type { Metadata } from "next";
import MatchScreen from "@/components/game/MatchScreen";
import { decodeTeam } from "@/lib/game/squad";

type Q = Promise<Record<string, string | string[] | undefined>>;
const params = (q: Awaited<Q>) =>
  new URLSearchParams(Object.entries(q).filter((e): e is [string, string] => typeof e[1] === "string"));

export async function generateMetadata({ searchParams }: { searchParams: Q }): Promise<Metadata> {
  const link = decodeTeam(params(await searchParams));
  if (!link) return { title: "Match · Commit XI", alternates: { canonical: "/match" } };
  return {
    title: `${link.name} have challenged you · Commit XI`,
    description: `${link.logins.length} developers led by @${link.logins[link.logins.length - 1]}. Open the link and play against them.`,
    robots: { index: false },
  };
}
export default async function Page({ searchParams }: { searchParams: Q }) {
  const q = params(await searchParams);
  return <MatchScreen vs={q.get("vs")} cup={q.get("cup") === "1"} link={decodeTeam(q)} />;
}
