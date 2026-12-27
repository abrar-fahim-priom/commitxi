"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { client, draftKey, vault } from "@/lib/xi/session";
export default function ReturnPage() {
  const started = useRef(false);
  const [message, set] = useState("Completing GitHub sign-in…");
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    (async () => {
      const q = new URLSearchParams(location.search),
        draft = JSON.parse(sessionStorage.getItem(draftKey) || "null");
      const code = q.get("code");
      if (!code) {
        location.replace(draft ? "/" + draft.login + "?resume=1" : "/vault");
        return;
      }
      const { error } = await (
        await client()
      ).auth.exchangeCodeForSession(code);
      if (error) throw error;
      if (draft) {
        set("Saving your private edition…");
        if (!(await vault("POST", draft))) throw Error("Sign in again");
        sessionStorage.removeItem(draftKey);
      }
      location.replace("/vault");
    })().catch((e) => set(e.message));
  }, []);
  return (
    <main className="xi-wrap xi-section">
      <h2>{message}</h2>
      <Link href="/vault">Open Vault →</Link>
    </main>
  );
}
