import { account, db, fields, save } from "@/lib/xi/db";
const error = (message: string, status = 400) =>
  Response.json({ error: message }, { status });
export async function GET(req: Request) {
  const user = await account(req);
  if (!user) return error("Sign in with GitHub to open your Vault.", 401);
  const { data, error: err } = await db()
    .from("editions")
    .select(fields)
    .eq("owner_id", user.id)
    .order("created_at", { ascending: false });
  return err
    ? error("Unable to open Vault.", 503)
    : Response.json(
        { login: user.login, items: data },
        { headers: { "Cache-Control": "private, no-store" } },
      );
}
export async function POST(req: Request) {
  const user = await account(req);
  if (!user) return error("Please sign in again.", 401);
  try {
    return Response.json({ id: await save(user, await req.json()) });
  } catch {
    return error(
      "Could not save this edition. Check the profile and artwork, then retry.",
      503,
    );
  }
}
export async function PATCH(req: Request) {
  const user = await account(req);
  if (!user) return error("Sign in again.", 401);
  const { id, visibility } = await req.json();
  if (!["private", "unlisted", "public"].includes(visibility))
    return error("Invalid visibility.");
  const { data } = await db()
    .from("editions")
    .update({ visibility })
    .eq("id", id)
    .eq("owner_id", user.id)
    .select("id")
    .maybeSingle();
  return data ? Response.json(data) : error("Edition not found.", 404);
}
