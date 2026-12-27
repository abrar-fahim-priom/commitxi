import { useState } from "react";
import { UsersRound, ArrowRight } from "lucide-react";
import { scoutMany } from "@/lib/game/api";
import { customFixture } from "@/lib/game/custom";
import { CLUBS } from "@/lib/game/clubs";
import { cleanName } from "@/lib/game/squad";
import type { Team } from "@/lib/game/types";

export default function CustomMatch({
  initial,
  clubName,
  customAway,
  rival,
  source = "custom",
  locked,
  onReady,
  cancel,
}: {
  initial: string;
  clubName?: string;
  customAway?: boolean;
  rival: Team;
  source?: string;
  locked: boolean;
  onReady: (home: Team, away: Team) => void;
  cancel: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const repo = source.includes("/");
  const [choice, choose] = useState(
    locked || repo ? "current" : customAway ? "custom" : source,
  );
  return (
    <main className="wrap draft-match">
      <div className="xi-label">Team battle · Custom match</div>
      <h1>Pick your lineup</h1>
      <p>
        Enter 2–11 GitHub usernames per side, separated by spaces or commas.
        Your saved squad stays unchanged.
      </p>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          setBusy(true);
          setError("");
          try {
            const opponent =
              choice === "current"
                ? rival
                : (CLUBS.find((c) => c.id === choice) ?? null);
            const fixture = await customFixture(
              String(data.get("home")),
              String(data.get("away") ?? ""),
              opponent,
              scoutMany,
              cleanName(String(data.get("name"))),
              choice === "current" ? "best" : "spread",
            );
            onReady(fixture.home, fixture.away);
          } catch (e) {
            setError((e as Error).message);
            setBusy(false);
          }
        }}
      >
        <fieldset disabled={busy}>
          <div>
            <h2>
              <UsersRound /> Your team
            </h2>
            <label>
              Club name
              <input
                name="name"
                maxLength={22}
                defaultValue={clubName || "My XI"}
              />
            </label>
            <label>
              GitHub usernames
              <textarea
                required
                name="home"
                defaultValue={initial}
                placeholder="abrar-fahim-priom, torvalds"
                maxLength={480}
                autoCapitalize="off"
                spellCheck={false}
              />
            </label>
          </div>
          <div>
            <h2>
              <UsersRound /> Opposition
            </h2>
            {locked ? (
              <strong>{rival.name}</strong>
            ) : (
              <label>
                Opponent
                <select value={choice} onChange={(e) => choose(e.target.value)}>
                  {repo && <option value="current">{source}</option>}
                  <option value="custom">Enter GitHub usernames</option>
                  {CLUBS.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label hidden={choice !== "custom"}>
              Rival GitHub usernames
              <textarea
                disabled={choice !== "custom"}
                required
                name="away"
                defaultValue={
                  source === "custom"
                    ? rival.players.map((p) => p.login).join(", ")
                    : ""
                }
                placeholder="gaearon, ThePrimeagen"
                maxLength={480}
                autoCapitalize="off"
                spellCheck={false}
              />
            </label>
            {choice !== "custom" && (
              <p>
                {locked
                  ? "Your challenge opponent stays the same."
                  : "This club will match your team size."}
              </p>
            )}
          </div>
        </fieldset>
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        <div className="row">
          <button className="btn" disabled={busy}>
            {busy ? "Scouting players…" : "Review lineups"}{" "}
            <ArrowRight size={18} />
          </button>
          <button
            type="button"
            className="btn alt"
            disabled={busy}
            onClick={cancel}
          >
            Back to match
          </button>
        </div>
      </form>
    </main>
  );
}
