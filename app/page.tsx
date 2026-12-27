import Home from "@/components/game/Home";
import { families, familyIndex } from "@/lib/xi/card";

export default async function Page({ searchParams }: { searchParams: Promise<{ style?: string }> }) {
  // Older links arrive with ?style=<design>; carry it through to the card page.
  const { style } = await searchParams;
  return <Home style={families[familyIndex(style)] ?? null} />;
}
