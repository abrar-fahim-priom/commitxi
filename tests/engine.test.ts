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
    ["Builder", {active_days_recent:350,recent_contributions:9000,total_contributions_lifetime:80000,active_years:15,total_stars_owned:0,languages:14,public_repos:150,prs_to_others:600,reviews:300}],
    ["Collaborator",{prs_to_others:2000,reviews:2200,followers:20000,active_days_recent:330,recent_contributions:6000,total_stars_owned:0}],
    ["Creator",{total_stars_owned:240000,followers:100000,languages:20,public_repos:300,total_contributions_lifetime:30000}],
  ] as const)("lets a world-class %s reach 90", (path,signal)=>{
    const card=buildCard({...base,...signal});
    expect(card.rating?.path).toBe(path);
    expect(card.overall).toBeGreaterThanOrEqual(90);
    expect(card.overall).toBeLessThanOrEqual(99);
  });
  it("leaves room above a strong everyday developer", ()=>{
    const card=buildCard({...base,active_days_recent:180,recent_contributions:1100,total_contributions_lifetime:5000,active_years:6,total_stars_owned:60,followers:80,prs_to_others:90,reviews:60,issues_closed:20,languages:6,public_repos:40});
    expect(card.overall).toBeGreaterThan(65);
    expect(card.overall).toBeLessThan(82);
  });
});
