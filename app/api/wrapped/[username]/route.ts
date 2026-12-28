import { unstable_cache } from "next/cache";
import { canonicalLogin, PERSONAL, WORK } from "@/lib/identity";
import {
  fetchCalendar,
  GITHUB_EPOCH_YEAR,
  validLogin,
  type GithubError,
} from "@/lib/github/client";
import { combineCalendars } from "@/lib/github/combined";

type Calendar = [string, number][];
const inflight = new Map<string, Promise<Calendar>>();

async function load(
  login: string,
  year: number,
  until: number,
): Promise<Calendar> {
  const start = Date.UTC(year, 0, 1);
  const end = Math.min(until, Date.now() + 1);
  if (login !== PERSONAL)
    return (await fetchCalendar(login, start, end)).calendar;
  const [personal, work] = await Promise.all([
    fetchCalendar(PERSONAL, start, end),
    fetchCalendar(WORK, start, end),
  ]);
  return combineCalendars(personal, work);
}

// Today's cache key changes at UTC midnight. Keep a separate namespace for
// completed years so a partial Dec 31 never becomes the final season result.
const current = unstable_cache(load, ["wrapped-live-v1"], { revalidate: 900 });
const past = unstable_cache(load, ["wrapped-past-v1"], { revalidate: 86400 });

function failure(status: number, error: string) {
  return Response.json(
    { error },
    { status, headers: { "Cache-Control": "no-store" } },
  );
}

export async function GET(
  req: Request,
  { params }: { params: Promise<{ username: string }> },
) {
  const login = canonicalLogin((await params).username);
  if (!validLogin(login))
    return failure(400, "That doesn't look like a GitHub username.");
  const years = new URL(req.url).searchParams.getAll("year");
  const year = Number(years[0]);
  const now = new Date();
  const thisYear = now.getUTCFullYear();
  if (
    years.length !== 1 ||
    !/^\d{4}$/.test(years[0]) ||
    year < GITHUB_EPOCH_YEAR ||
    year > thisYear
  )
    return failure(
      400,
      `Choose a year between ${GITHUB_EPOCH_YEAR} and ${thisYear}.`,
    );

  const live = year === thisYear;
  const until = live
    ? Date.UTC(year, now.getUTCMonth(), now.getUTCDate() + 1)
    : Date.UTC(year + 1, 0, 1);
  const key = `${login}:${year}:${until}:${live}`;
  try {
    let pending = inflight.get(key);
    if (!pending) {
      pending = (live ? current : past)(login, year, until).finally(() =>
        inflight.delete(key),
      );
      inflight.set(key, pending);
    }
    const calendar = await pending;
    const ttl = live
      ? Math.max(0, Math.min(900, Math.floor((until - Date.now()) / 1000)))
      : 86400;
    return Response.json(
      { calendar },
      {
        headers: {
          "Cache-Control": `public, max-age=${Math.min(300, ttl)}, s-maxage=${ttl}`,
        },
      },
    );
  } catch (e) {
    const err = e as GithubError;
    if (err.type === "invalid") return failure(400, err.message);
    if (err.type === "notfound") return failure(404, err.message);
    if (err.type === "ratelimit")
      return failure(429, "GitHub is busy. Try again shortly.");
    if (err.type === "config")
      return failure(503, "GitHub activity is unavailable right now.");
    return failure(
      502,
      `Couldn’t load a complete calendar for ${year}. Try again later.`,
    );
  }
}
