import type { Metadata } from "next";
import SquadScreen from "@/components/game/SquadScreen";

export const metadata: Metadata = { title: "Your team · Commit XI", alternates: { canonical: "/squad" } };
type Q = { captain?: string | string[]; from?: string | string[] };
const one = (v?: string | string[]) => (typeof v === "string" && v ? v.slice(0, 160) : null);

export default async function Page({ searchParams }: { searchParams: Promise<Q> }) {
  const q = await searchParams;
  return <SquadScreen captain={one(q.captain)} from={one(q.from)} />;
}
