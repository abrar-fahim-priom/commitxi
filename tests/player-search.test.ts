import { expect, it } from "vitest";
import {
  playerSuggestions,
  type PlayerSuggestion,
} from "@/components/game/usePlayerSearch";
import { PERSONAL, WORK } from "@/lib/identity";

const remote = (login: string): PlayerSuggestion => ({
  login,
  name: null,
  avatar: "https://avatars.githubusercontent.com/u/1",
});

it("opens with four pictured players including one combined founder", () => {
  const players = playerSuggestions(" @ ");
  expect(players).toHaveLength(4);
  expect(players[0].login).toBe(PERSONAL);
  expect(players.every((p) => p.name && p.avatar)).toBe(true);
  expect(new Set(players.map((p) => p.login)).size).toBe(4);
});

it("finds player names locally and recognizes pasted GitHub URLs", () => {
  const linus = playerSuggestions("linus torvalds");
  expect(linus[0].login).toBe("torvalds");
  expect(
    playerSuggestions(" https://github.com/Torvalds/?tab=repositories ")[0],
  ).toEqual(linus[0]);
});

it("resolves both handles and partial work searches to a single local face", () => {
  const founder = playerSuggestions(PERSONAL)[0];
  for (const q of [
    WORK,
    "@" + WORK.toUpperCase(),
    PERSONAL,
    "github.com/" + WORK,
  ]) {
    expect(playerSuggestions(q, [remote(WORK), remote(PERSONAL)])).toEqual([
      founder,
    ]);
  }
  expect(playerSuggestions("abrarfahim-")).toEqual([founder]);
  expect(playerSuggestions("abrarfahim")).toContainEqual(founder);
});

it("keeps exact handles selectable before GitHub responds, then fills in the avatar", () => {
  expect(playerSuggestions("@octocat")[0]).toEqual({
    login: "octocat",
    avatar: "",
    name: null,
  });
  const octocat = remote("Octocat");
  expect(
    playerSuggestions("octocat", [
      remote("octocat2"),
      octocat,
      remote("OCTOCAT"),
    ])[0],
  ).toEqual(octocat);
  expect(playerSuggestions("bad--input")).toEqual([]);
  expect(playerSuggestions("a".repeat(40))).toEqual([]);
});

it("ranks exact and prefix matches first, keeps pictured roster details and limits results", () => {
  const results = playerSuggestions("tor", [
    remote("creator"),
    remote("tori"),
    remote("TORVALDS"),
    remote("tor"),
    remote("torch"),
    remote("torr"),
    remote("toro"),
  ]);
  expect(results).toHaveLength(6);
  expect(results[0].login).toBe("tor");
  expect(results[1].name).toBe("Linus Torvalds");
  expect(results.every((p) => p.login.toLowerCase().startsWith("tor"))).toBe(
    true,
  );
  expect(
    results.filter((p) => p.login.toLowerCase() === "torvalds"),
  ).toHaveLength(1);
});

it("ranks pictured matches ahead of unverified fragments", () => {
  expect(playerSuggestions("abrarfah")[0].login).toBe(PERSONAL);
  expect(playerSuggestions("torva")[0].login).toBe("torvalds");
  expect(playerSuggestions("octoca", [remote("octocat")])[0]).toMatchObject({
    login: "octocat",
    avatar: expect.any(String),
  });
});
