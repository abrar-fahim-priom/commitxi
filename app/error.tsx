"use client";

import { useEffect } from "react";
import Link from "next/link";

// Route-level error boundary: an unexpected throw in a page lands here, inside
// the normal layout. Retrying fetches the page again, so a failed GitHub request
// gets a second chance.
export default function Error({ error, unstable_retry }: { error: Error & { digest?: string }; unstable_retry: () => void }) {
  useEffect(() => {
    // Surfaces in the server / Vercel logs; the digest ties a user-reported
    // failure to its log line.
    console.error("[gitfut] route error:", error);
  }, [error]);

  return (
    <main className="wrap notice">
      <h1>Play has stopped.</h1>
      <p>Something broke on this page. Try again. If it keeps happening, wait a minute and come back.</p>
      <div className="actions">
        <button className="btn" onClick={() => unstable_retry()}>Try again</button>
        <Link className="btn alt" href="/">Go to the home page</Link>
      </div>
      {error.digest && <p>Error reference: {error.digest}</p>}
    </main>
  );
}
