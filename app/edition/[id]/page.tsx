import Link from "next/link";
import { db, fields } from "@/lib/xi/db";
import { Gallery } from "@/components/xi/Gallery";
import { notFound } from "next/navigation";
export const dynamic = "force-dynamic";
export const metadata = { robots: { index: false } };
export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { data } = await db()
    .from("editions")
    .select(fields)
    .eq("id", id)
    .in("visibility", ["public", "unlisted"])
    .maybeSingle();
  if (!data) notFound();
  return (
    <main className="xi-wrap xi-section">
      <div className="xi-kicker">Saved edition • Tap to flip</div>
      <Gallery items={[data]} />
      <Link className="xi-btn" href="/">
        Make your own ↗
      </Link>
    </main>
  );
}
