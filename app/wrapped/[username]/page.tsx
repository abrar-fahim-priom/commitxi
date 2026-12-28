import Viewer from "@/components/wrapped/Viewer";
import { canonicalLogin } from "@/lib/identity";
import { notFound, redirect } from "next/navigation";
import { sharePreview } from "@/lib/share-preview";
type Props = {
  params: Promise<{ username: string }>;
  searchParams: Promise<{ year?: string }>;
};
export async function generateMetadata({ params }: Props) {
  const name = canonicalLogin((await params).username);
  const path = "/wrapped/" + encodeURIComponent(name);
  return {
    ...sharePreview({
      title: "@" + name + " · Commit XI Wrapped",
      description: "Relive a GitHub season in eight football stories.",
      path,
    }),
    alternates: { canonical: path },
  };
}
export default async function Page({ params, searchParams }: Props) {
  const { username } = await params,
    login = canonicalLogin(username),
    { year } = await searchParams;
  if (
    !/^(?=.*[a-z0-9])[a-z0-9-]{1,39}$/.test(login) ||
    (year !== undefined &&
      (!/^\d{4}$/.test(year) ||
        Number(year) < 2008 ||
        Number(year) > new Date().getUTCFullYear()))
  )
    notFound();
  if (login !== username)
    redirect("/wrapped/" + login + (year ? "?year=" + year : ""));
  return (
    <Viewer
      key={login + "-" + year}
      login={login}
      year={year ? Number(year) : undefined}
    />
  );
}
