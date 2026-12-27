import { db, fields } from "@/lib/xi/db";
import { Gallery } from "@/components/xi/Gallery";
import { notFound } from "next/navigation";
export const dynamic = "force-dynamic";
export default async function Page({
  params,
}: {
  params: Promise<{ user: string }>;
}) {
  const { user } = await params;
  if (!/^[a-z0-9-]{1,39}$/i.test(user)) notFound();
  const { data, error } = await db()
    .from("editions")
    .select(fields)
    .eq("visibility", "public")
    .ilike("creator", user)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (
    <main className="xi-wrap xi-section">
      <div className="xi-kicker">Public showcase</div>
      <h2>@{user}</h2>
      {data.length ? <Gallery items={data} /> : <p>No public editions yet.</p>}
    </main>
  );
}
