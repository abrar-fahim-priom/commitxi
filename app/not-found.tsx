import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Page not found · Commit XI",
  robots: { index: false },
};

export default function NotFound() {
  return (
    <main className="wrap notice">
      <h1>Offside. This page does not exist.</h1>
      <p>The link may be old, or there may be a typo in it. Head back to the start, or go straight to your team.</p>
      <div className="actions">
        <Link className="btn" href="/">Go to the home page</Link>
        <Link className="btn alt" href="/squad">Open my team</Link>
      </div>
    </main>
  );
}
