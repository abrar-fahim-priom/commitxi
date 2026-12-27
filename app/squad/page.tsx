import type { Metadata } from "next";
import SquadScreen from "@/components/game/SquadScreen";
import { sharePreview } from "@/lib/share-preview";

export const metadata: Metadata = {
  ...sharePreview({ title: "Build your team · Commit XI", description: "Pick two to eleven GitHub developers, or call up a whole repo, and take them onto the pitch.", path: "/squad" }),
  alternates: { canonical: "/squad" },
};
type Q = { captain?: string | string[]; from?: string | string[] };
const one = (v?: string | string[]) => (typeof v === "string" && v ? v.slice(0, 160) : null);

export default async function Page({ searchParams }: { searchParams: Promise<Q> }) {
  const q = await searchParams;
  return <SquadScreen captain={one(q.captain)} from={one(q.from)} />;
}
