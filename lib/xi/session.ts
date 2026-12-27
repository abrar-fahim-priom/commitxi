import { createClient } from "@supabase/supabase-js";
let pending: Promise<ReturnType<typeof createClient>> | undefined;
export function client() {
  return (pending ??= fetch("/api/xi/config")
    .then((r) => r.json())
    .then(({ url, key }) => {
      if (!url || !key)
        throw Error("Collections are available on the production site.");
      return createClient(url, key, {
        auth: { flowType: "pkce", detectSessionInUrl: false },
      });
    }));
}
export async function signIn() {
  const { error } = await (
    await client()
  ).auth.signInWithOAuth({
    provider: "github",
    options: { redirectTo: location.origin + "/auth/return" },
  });
  if (error) throw error;
}
export async function vault(method = "GET", payload?: object) {
  const {
    data: { session },
  } = await (await client()).auth.getSession();
  if (!session) return null;
  const response = await fetch("/api/xi/vault", {
    method,
    headers: {
      Authorization: "Bearer " + session.access_token,
      "Content-Type": "application/json",
    },
    body: payload ? JSON.stringify(payload) : undefined,
  });
  const data = await response.json();
  if (!response.ok) throw Error(data.error);
  return data;
}
export const draftKey = "commitxi-draft";
