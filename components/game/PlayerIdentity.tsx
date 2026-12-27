import { UserRound } from "lucide-react";
import { useState } from "react";
import type { PlayerSuggestion } from "./usePlayerSearch";
import "./player-search.css";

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
export function Identity({ profile: p }: { profile: PlayerSuggestion }) {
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
