import Home from "@/components/xi/Home";
import { families } from "@/lib/xi/card";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ style?: string }>;
}) {
  const style = (await searchParams).style;
  const selected = families.indexOf(style ?? "");
  return <Home key={style} initial={selected < 0 ? 2 : selected} />;
}
