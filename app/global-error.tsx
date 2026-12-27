"use client";

import { useEffect } from "react";

// Last-resort boundary: a throw in the root layout itself escapes app/error.tsx,
// so this replaces the entire document (it must render its own <html>/<body>).
// It cannot rely on the layout's fonts or on game.css, so the pitch colours are
// repeated here as inline styles.
export default function GlobalError({
  error,
  unstable_retry,
}: {
  error: Error & { digest?: string };
  unstable_retry: () => void;
}) {
  useEffect(() => {
    console.error("[gitfut] global error:", error);
  }, [error]);

  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "grid",
          alignContent: "center",
          boxSizing: "border-box",
          padding: 24,
          background: "#1f7a3d repeating-linear-gradient(90deg, #1f7a3d 0 88px, #1d7339 88px 176px)",
          color: "#0c2a17",
          fontFamily: "Archivo, system-ui, -apple-system, 'Segoe UI', sans-serif",
        }}
      >
        <title>Something went wrong · Commit XI</title>
        <main style={{ width: "100%", maxWidth: 560, margin: "0 auto", padding: 32, boxSizing: "border-box", background: "#fbfdfa", borderRadius: 6 }}>
          <h1 style={{ margin: 0, fontSize: 38, fontWeight: 800, fontStretch: "125%", lineHeight: 1.04, letterSpacing: "-0.025em" }}>
            Match abandoned.
          </h1>
          <p style={{ margin: "14px 0 24px", fontSize: 17, lineHeight: 1.5 }}>
            Something went wrong and the page could not load. Your team is still saved in this browser.
          </p>
          <button
            onClick={() => unstable_retry()}
            style={{
              minHeight: 46,
              padding: "0 20px",
              border: 0,
              borderRadius: 6,
              background: "#ffd21f",
              color: "#0c2a17",
              font: "inherit",
              fontSize: 16,
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            Try again
          </button>
          {error.digest && <p style={{ margin: "22px 0 0", fontSize: 14, color: "#46604f" }}>Error reference: {error.digest}</p>}
        </main>
      </body>
    </html>
  );
}
