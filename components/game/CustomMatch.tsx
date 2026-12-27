import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  LoaderCircle,
  Pencil,
  Plus,
  Search,
  UserRound,
  X,
} from "lucide-react";
import { scoutPlayer } from "@/lib/game/api";
import {
  awayKit,
  customFixture,
  homeKit,
  opponentConflict,
} from "@/lib/game/custom";
import { CLUBS, inRoster } from "@/lib/game/clubs";
import { cleanName, MAX_TEAM, MIN_TEAM, trim } from "@/lib/game/squad";
import type { Player, Team } from "@/lib/game/types";
import { canonicalLogin, isFounder } from "@/lib/identity";
import { type PlayerSuggestion, usePlayerSearch } from "./usePlayerSearch";
import Shirt from "./Shirt";
import "./draft.css";

type Side = "Home" | "Away";
type Pick = { profile: PlayerSuggestion; player?: Player; error?: string };
const selected = (player: Player): Pick => ({ profile: player, player });
const id = (p: Pick) => canonicalLogin(p.profile.login);
const ready = (list: Pick[]) => list.flatMap((p) => p.player ?? []);
const ids = (list: Pick[]) => list.map(id);
const suggestions = [
  "gaearon",
  "karpathy",
  "yyx990803",
  "dhh",
  "mitchellh",
  "sindresorhus",
]
  .map(inRoster)
  .filter((p) => p !== null);

function Face({ profile: p }: { profile: PlayerSuggestion }) {
  const [failed, setFailed] = useState("");
  return (
    <span className="pick-face">
      {p.avatar && failed !== p.avatar ? (
        <img
          src={p.avatar}
          alt=""
          width={44}
          height={44}
          onError={() => setFailed(p.avatar)}
        />
      ) : (
        <UserRound size={22} />
      )}
    </span>
  );
}
function Identity({ profile: p }: { profile: PlayerSuggestion }) {
  return (
    <>
      <Face profile={p} />
      <span className="pick-name">
        <b>{p.name || "@" + p.login}</b>
        <small>
          {p.name ? "@" + p.login : p.avatar ? "GitHub" : "Exact username"}
        </small>
      </span>
    </>
  );
}

function TeamBoard({
  side,
  list,
  club,
  children,
  remove,
}: {
  side: Side;
  list: Pick[];
  club?: Team | null;
  children: React.ReactNode;
  remove: (p: Pick) => void;
}) {
  const avg = ready(list);
  return (
    <section
      className="team-board"
      data-side={side}
      aria-label={side + " lineup"}
    >
      <header>
        <Shirt
          kit={club?.kit ?? (side === "Home" ? homeKit : awayKit)}
          size={52}
        />
        <div>
          <div className="pick-kicker">
            {side}{" "}
            <span>
              {list.length} / {MAX_TEAM}
            </span>
          </div>
          {children}
        </div>
        {!!avg.length && (
          <div className="pick-average">
            {Math.round(avg.reduce((sum, p) => sum + p.ovr, 0) / avg.length)}
            <small>AVG</small>
          </div>
        )}
      </header>
      <ol>
        {list.map((p) => (
          <li key={id(p)}>
            <Identity profile={p.player ?? p.profile} />
            {p.player ? (
              <span className="pick-rating">
                {p.player.ovr}
                <small>{p.player.pos}</small>
              </span>
            ) : p.error ? (
              <small className="pick-missing">Failed</small>
            ) : (
              <LoaderCircle
                className="pick-spin"
                size={18}
                aria-label="Scouting"
              />
            )}
            {!club && (
              <button
                type="button"
                aria-label={"Remove @" + p.profile.login + " from " + side}
                onClick={() => remove(p)}
              >
                <X size={17} />
              </button>
            )}
            {p.error && (
              <span className="pick-failure" role="alert">
                {p.error}
              </span>
            )}
          </li>
        ))}
      </ol>
      {!club && list.length < MIN_TEAM && (
        <div className="pitch-empty">
          <span>
            <Plus size={19} />
          </span>
          {list.length ? "Pick one more player" : "Pick your first player"}
        </div>
      )}
    </section>
  );
}

export default function CustomMatch({
  initial,
  captain,
  clubName,
  customAway,
  rival,
  source = "custom",
  locked,
  onReady,
  cancel,
}: {
  initial: Player[];
  captain?: string;
  clubName?: string;
  customAway?: boolean;
  rival: Team;
  source?: string;
  locked: boolean;
  onReady: (home: Team, away: Team) => void;
  cancel: () => void;
}) {
  const repo = source.includes("/");
  const [choice, choose] = useState(
    locked || repo ? "current" : customAway ? "custom" : source,
  );
  const [name, rename] = useState(clubName || "My XI");
  const [query, search] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const [error, tell] = useState("");
  const [notice, say] = useState("");
  const { players, searching, unavailable } = usePlayerSearch(query);
  const [sides, setSides] = useState(() => ({
    Home: initial.map(selected),
    Away: source === "custom" && !locked ? rival.players.map(selected) : [],
  }));
  const home = sides.Home;
  const opponent =
    choice === "current" ? rival : CLUBS.find((c) => c.id === choice);
  const selection = choice === "current" ? "best" : "spread";
  const away = opponent
    ? trim(opponent, Math.max(MIN_TEAM, home.length), selection).players.map(
        selected,
      )
    : sides.Away;
  const taken = new Map([
    ...home.map((p) => [id(p), "Home"] as const),
    ...away.map((p) => [id(p), "Away"] as const),
  ]);
  const options = query.trim()
    ? players
    : [...players, ...suggestions]
        .filter((p) => !taken.has(canonicalLogin(p.login)))
        .slice(0, 4);
  const all = [...home, ...away];
  const conflict =
    opponent && home.length >= MIN_TEAM
      ? opponentConflict(ids(home), opponent, selection)
      : "";
  const issue = all.some((p) => p.error)
    ? "Remove the unavailable player to continue."
    : all.some((p) => !p.player)
      ? "Scouting your picks…"
      : conflict ||
        (home.length < MIN_TEAM || away.length < MIN_TEAM
          ? "Pick at least two players per side."
          : home.length !== away.length
            ? "Match the number of players on each side."
            : taken.size !== all.length
              ? "A player can only play for one side."
              : "");

  // A pending pick has its own identity. Removing it while GitHub responds
  // cannot cause that player to reappear, even if they rejoin the other side.
  function add(side: Side, profile: PlayerSuggestion) {
    if (
      taken.has(canonicalLogin(profile.login)) ||
      sides[side].length >= MAX_TEAM
    )
      return;
    const local = inRoster(profile.login);
    const pick: Pick =
      local && !isFounder(profile.login) ? selected(local) : { profile };
    setSides((s) => ({
      ...s,
      // A pick can move from a hidden custom lineup while playing a preset.
      Away: side === "Home" ? s.Away.filter((p) => id(p) !== id(pick)) : s.Away,
      [side]: [...s[side], pick],
    }));
    tell("");
    say("Added @" + profile.login + " to " + side);
    if (!pick.player) {
      const settle = (result: Pick) =>
        setSides((s) => ({
          ...s,
          [side]: s[side].map((p) => (p === pick ? result : p)),
        }));
      scoutPlayer(profile.login).then(
        (player) => settle(selected(player)),
        (e) => settle({ profile, error: e.message || "Player unavailable." }),
      );
    }
  }
  const started = useRef(false);
  useEffect(() => {
    if (started.current || !captain || initial.length) return;
    started.current = true;
    const login = canonicalLogin(captain);
    // Treat the captain from a shared link like any other selection.
    queueMicrotask(() =>
      add("Home", inRoster(login) ?? { login, name: null, avatar: "" }),
    );
    // Only seed once. Edits, including removing the captain, must stick.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  function remove(side: Side, pick: Pick) {
    setSides((s) => ({ ...s, [side]: s[side].filter((p) => p !== pick) }));
    tell("");
    say("Removed @" + pick.profile.login + " from " + side);
  }
  function pickPlayer(side: Side, p: PlayerSuggestion) {
    add(side, p);
    search("");
  }
  async function review() {
    if (issue) return;
    try {
      const fixture = await customFixture(
        ids(home).join(" "),
        ids(away).join(" "),
        opponent ?? null,
        async () => ready(all),
        cleanName(name),
        selection,
      );
      onReady(fixture.home, fixture.away);
    } catch (e) {
      tell((e as Error).message);
    }
  }
  return (
    <main className="wrap draft-match">
      <div className="draft-heading">
        <div>
          <div className="xi-label">Team battle · Friendly</div>
          <h1>Pick your lineup</h1>
        </div>
        <button type="button" onClick={cancel}>
          <ArrowLeft size={17} /> Back to match
        </button>
      </div>
      <p>
        {opponent
          ? "Search GitHub to build your team."
          : "Search GitHub and add players to either side."}{" "}
        Play 2v2 to 11v11 without changing your saved squad.
      </p>
      <div className="draft-grid">
        <TeamBoard side="Home" list={home} remove={(p) => remove("Home", p)}>
          <label className="club-control">
            <input
              aria-label="Home team name"
              maxLength={22}
              value={name}
              placeholder="My XI"
              onChange={(e) => rename(e.target.value)}
            />
            <Pencil size={15} />
          </label>
        </TeamBoard>
        <section className="transfer-list" aria-label="Scout players">
          <div className="draft-search">
            {searching ? (
              <LoaderCircle className="pick-spin" size={21} />
            ) : (
              <Search size={21} />
            )}
            <input
              ref={input}
              type="text"
              aria-label="Search GitHub players"
              autoCapitalize="off"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              placeholder="Search GitHub username"
              value={query}
              onChange={(e) => search(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape") search("");
                if (
                  e.key === "Enter" &&
                  options[0] &&
                  query.trim() &&
                  !e.nativeEvent.isComposing
                ) {
                  if (!taken.has(canonicalLogin(options[0].login))) {
                    pickPlayer(
                      !opponent && e.shiftKey ? "Away" : "Home",
                      options[0],
                    );
                  }
                }
              }}
            />
            {query && (
              <button
                aria-label="Clear search"
                onClick={() => {
                  search("");
                  input.current?.focus();
                }}
              >
                <X size={18} />
              </button>
            )}
          </div>
          <div className="pick-kicker">
            {query.trim() ? "Search results" : "Quick picks"}
            {query.trim() && (
              <small className="key-tip">
                Enter · Home{!opponent && " / Shift + Enter · Away"}
              </small>
            )}
          </div>
          {unavailable && (
            <p role="status">GitHub search is busy. Try a full username.</p>
          )}
          {!options.length && (
            <p>
              {query
                ? "Try a GitHub username."
                : "Search for another player above."}
            </p>
          )}
          <ul>
            {options.map((p) => {
              const selectedSide = taken.get(canonicalLogin(p.login));
              return (
                <li key={p.login}>
                  <Identity profile={p} />
                  {selectedSide ? (
                    <span className="pick-already">
                      <Check size={16} /> {selectedSide}
                    </span>
                  ) : (
                    (opponent
                      ? (["Home"] as const)
                      : (["Home", "Away"] as const)
                    ).map((side) => (
                      <button
                        type="button"
                        key={side}
                        data-side={side}
                        disabled={sides[side].length >= MAX_TEAM}
                        aria-label={"Add @" + p.login + " to " + side}
                        onClick={() => pickPlayer(side, p)}
                      >
                        <Plus size={14} />
                        {side}
                      </button>
                    ))
                  )}
                </li>
              );
            })}
          </ul>
          <span className="pick-notice" role="status">
            {notice}
          </span>
        </section>
        <TeamBoard
          side="Away"
          list={away}
          club={opponent}
          remove={(p) => remove("Away", p)}
        >
          {locked ? (
            <b>{rival.name}</b>
          ) : (
            <label className="club-control">
              <select
                aria-label="Opponent"
                value={choice}
                onChange={(e) => {
                  choose(e.target.value);
                  tell("");
                }}
              >
                {repo && <option value="current">{source}</option>}
                <option value="custom">Away XI</option>
                {CLUBS.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <ChevronDown size={18} />
            </label>
          )}
        </TeamBoard>
      </div>
      <div className="draft-score">
        <strong aria-label={home.length + " home, " + away.length + " away"}>
          {home.length}
          <i>v</i>
          <span>{away.length}</span>
        </strong>
        <p aria-live="polite">{error || issue || "Both teams are ready."}</p>
        <button className="btn" disabled={!!issue} onClick={review}>
          Review lineups <ArrowRight size={18} />
        </button>
      </div>
    </main>
  );
}
