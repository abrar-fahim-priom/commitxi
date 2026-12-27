import { describe, expect, it } from "vitest";
import { buildCard } from "@/lib/scoring/engine";
import type { Signals } from "@/lib/scoring/types";

// A modest, non-founder profile — exercises the normal scoring path.
const base: Signals = {
  login: "octocat",
  name: "The Octocat",
  avatarUrl: "https://avatars.githubusercontent.com/u/583231?v=4",
  location: "San Francisco",
  followers: 50,
  account_age_years: 3,
  public_repos: 20,
  total_stars_owned: 100,
  max_repo_stars: 40,
  languages: 5,
  rankedLanguages: ["TypeScript", "Go"],
  topLanguage: "TypeScript",
  recent_contributions: 300,
  active_days_recent: 100,
  active_years: 3,
  total_contributions_lifetime: 1500,
  prs_to_others: 5,
  reviews: 3,
  issues_closed: 4,
  recent_commits: 280,
  recent_spike: false,
};

const withLogin = (login: string): Signals => ({ ...base, login });

describe("Commit XI ratings", () => {
  it.each(["younesfdj", "MAWSIS", "torvalds"])("scores %s by activity alone", login => {
    const card = buildCard(withLogin(login));
    expect(card.overall).toBe(buildCard(base).overall);
    expect(card.finish).toBe(buildCard(base).finish);
    expect(card.founder).toBeUndefined();
  });
  it.each([
    ["Builder", {active_days_recent:310,recent_contributions:3000,total_contributions_lifetime:22000,active_years:10,total_stars_owned:0}],
    ["Collaborator",{prs_to_others:330,reviews:250,total_stars_owned:0}],
    ["Creator",{total_stars_owned:8000,followers:3000,languages:15}],
  ] as const)("rewards %s", (path,signal)=>{
    const card=buildCard({...base,...signal});
    expect(card.rating?.path).toBe(path);
    expect(card.overall).toBeGreaterThanOrEqual(90);
    expect(card.overall).toBeLessThanOrEqual(99);
  });
});
