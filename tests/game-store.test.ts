import { beforeEach, describe, expect, it, vi } from "vitest";
import { ROSTER } from "@/lib/game/clubs";
import { emptySlots } from "@/lib/game/squad";

const disk = new Map<string, string>();
vi.stubGlobal("localStorage", { getItem: (k: string) => disk.get(k) ?? null, setItem: (k: string, v: string) => void disk.set(k, v) });
const KEY = "commit-xi:save";
/** The store keeps its state in the module, so load a fresh one each time. */
async function open() {
  vi.resetModules();
  return import("@/lib/game/store");
}
beforeEach(() => disk.clear());

describe("changing the team size", () => {
  it("benches whoever no longer fits, keeps the captain and loses nobody", async () => {
    const s = await open();
    const eleven = ROSTER.slice(0, 11);
    const captain = eleven[10].login;
    s.save({ players: eleven, captain });
    s.setSize(2);
    const { players, bench } = s.currentSave();
    expect(players).toHaveLength(2);
    expect(players.some((p) => p?.login === captain)).toBe(true);
    expect([...players, ...bench].map((p) => p!.login).sort()).toEqual(eleven.map((p) => p.login).sort());
    expect(JSON.parse(disk.get(KEY)!).players).toHaveLength(2);
  });

  it("opens empty slots when growing", async () => {
    const s = await open();
    s.save({ players: ROSTER.slice(0, 2) });
    s.setSize(5);
    expect(s.currentSave().players).toHaveLength(5);
    expect(s.currentSave().players.filter(Boolean)).toHaveLength(2);
  });
});

describe("the save", () => {
  it("remembers the card style, and treats older or odd saves as eFootball", async () => {
    let s = await open();
    expect(s.currentSave().cards).toBe("efootball");
    s.save({ cards: "fifa" });
    s = await open();
    expect(s.currentSave().cards).toBe("fifa");
    for (const cards of [undefined, "pes"]) {
      disk.set(KEY, JSON.stringify({ ...s.EMPTY, cards }));
      expect((await open()).currentSave().cards).toBe("efootball");
    }
  });

  it("still opens a save from when there was a cup", async () => {
    const { EMPTY } = await open();
    disk.set(KEY, JSON.stringify({ ...EMPTY, name: "Old boys", players: ROSTER.slice(0, 3), cups: 2, cup: { round: 3, results: [], signed: ["tj"] } }));
    const now = (await open()).currentSave();
    expect(now.name).toBe("Old boys");
    expect(now.players).toHaveLength(3);
    expect(now).not.toHaveProperty("cup");
    expect(now).not.toHaveProperty("cups");
  });

  it("signs into a gap first, then the bench, and never twice", async () => {
    const s = await open();
    s.save({ players: emptySlots(2) });
    expect(ROSTER.slice(0, 3).map(s.sign)).toEqual(["team", "team", "bench"]);
    expect(s.sign({ ...ROSTER[2], login: ROSTER[2].login.toUpperCase() })).toBe("already");
  });

  it("restores a small team, and starts fresh from a broken one", async () => {
    const good = { ...(await open()).EMPTY, name: "Pair", players: ROSTER.slice(0, 2) };
    disk.set(KEY, JSON.stringify(good));
    expect((await open()).currentSave().name).toBe("Pair");
    for (const bad of ["{", "null", JSON.stringify({ ...good, players: [null] }), JSON.stringify({ ...good, formation: "1-1-8" })]) {
      disk.set(KEY, bad);
      const s = await open();
      expect(s.currentSave()).toEqual(s.EMPTY);
    }
  });
});
