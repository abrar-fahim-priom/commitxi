"use client";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { Check, LoaderCircle, Search, X } from "lucide-react";
import { scoutPlayer } from "@/lib/game/api";
import type { Player } from "@/lib/game/types";
import { usePlayerSearch, type PlayerSuggestion } from "./usePlayerSearch";
import { Identity } from "./PlayerIdentity";

type Props = {
  label: string;
  action: string;
  selected?: Player;

  blocked?: (login: string) => string | undefined;
  onFocus?: () => void;
  onBusy?: (pending: boolean) => void;
  disabled?: boolean;
  // The position dialog already shows a full shortlist until typing starts.
  shortlist?: boolean;
  onQuery?: (text: string) => void;
  alternate?: boolean;
} & (
  | { onPick: (p: Player) => void; onCallUp?: never }
  | { onCallUp: (source: string) => void; onPick?: never }
);

export default function PlayerSearch({
  label,
  action,
  selected,
  onPick,
  onCallUp,
  blocked,
  onFocus,
  onBusy,
  disabled,
  shortlist,
  onQuery,
  alternate,
}: Props) {
  const [query, setQuery] = useState("");
  const [focused, focus] = useState(false);
  const [index, highlight] = useState(0);
  const [pending, wait] = useState<PlayerSuggestion | null>(null);
  const [error, report] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const id = useId();
  const follow = !onCallUp || query.trim().startsWith("@");
  const { players, searching, unavailable } = usePlayerSearch(
    follow && !pending ? query : "",
  );
  const open =
    focused &&
    follow &&
    !pending &&
    !disabled &&
    (!shortlist || !!query.trim());
  const active = Math.min(index, players.length - 1);
  const shown = pending ?? (!focused && !query ? selected : undefined);

  // Use the browser top layer so the list can extend past the stadium,
  // the animated hero and a modal position picker without being clipped.
  useLayoutEffect(() => {
    const list = menu.current,
      anchor = box.current;
    if (!open || !list || !anchor || shortlist) return;
    const position = () => {
      const rect = anchor.getBoundingClientRect();
      const viewport = window.visualViewport;
      const top = viewport?.offsetTop ?? 0;
      const bottom = top + (viewport?.height ?? innerHeight);
      const width = Math.min(innerWidth - 24, Math.max(330, rect.width));
      const below = bottom - rect.bottom - 16,
        above = rect.top - top - 16;
      const up = below < 265 && above > below;
      Object.assign(list.style, {
        width: width + "px",
        left: Math.max(12, Math.min(rect.left, innerWidth - width - 12)) + "px",
        top: up ? "auto" : rect.bottom + 7 + "px",
        bottom: up ? innerHeight - rect.top + 7 + "px" : "auto",
        maxHeight: Math.max(92, Math.min(372, up ? above : below)) + "px",
      });
    };
    position();
    list.showPopover?.();
    window.addEventListener("scroll", position, true);
    window.addEventListener("resize", position);
    window.visualViewport?.addEventListener("resize", position);
    return () => {
      list.hidePopover?.();
      window.removeEventListener("scroll", position, true);
      window.removeEventListener("resize", position);
      window.visualViewport?.removeEventListener("resize", position);
    };
  }, [open, shortlist]);
  useEffect(() => {
    if (open && active >= 0)
      menu.current
        ?.querySelector('[aria-selected="true"]')
        ?.scrollIntoView({ block: "nearest" });
  }, [open, active, query]);

  function edit(text: string) {
    setQuery(text);
    onQuery?.(text);
    highlight(0);
    report("");
  }
  async function choose(p?: PlayerSuggestion) {
    if (pending || disabled) return;
    if (!p) {
      input.current?.focus();
      return;
    }
    const reason = blocked?.(p.login);
    if (reason) {
      input.current?.blur();
      report("@" + p.login + " · " + reason);
      return;
    }
    input.current?.blur();
    if (onCallUp) {
      // Selecting a person never replaces the squad. Call up is a separate action.
      edit("@" + p.login);
      return;
    }
    wait(p);
    onBusy?.(true);
    report("");
    try {
      const player = await scoutPlayer(p.login);
      // Closing a position picker cancels a pending signing.
      if (
        !input.current?.isConnected ||
        input.current.closest("dialog:not([open])")
      )
        return;
      edit("");
      onPick(player);
    } catch (e) {
      report((e as Error).message);
    } finally {
      wait(null);
      onBusy?.(false);
    }
  }
  function submit() {
    if (onCallUp && query.trim()) {
      input.current?.blur();
      onCallUp(query.trim());
    } else {
      void choose(query.trim() ? players[active] : undefined);
    }
  }
  return (
    <div className="player-search" ref={box}>
      <div className="ps-line">
        <div className="ps-field">
          {shown && (
            <span className="ps-selected">
              <Identity profile={shown} />
            </span>
          )}
          {pending ? (
            <LoaderCircle size={18} className="ps-loading" />
          ) : !query ? (
            <Search size={18} />
          ) : null}
          <input
            ref={input}
            role="combobox"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            autoCapitalize="off"
            aria-label={label}
            aria-expanded={!!open}
            aria-controls={open ? id : undefined}
            aria-autocomplete="list"
            aria-activedescendant={
              open && active >= 0 ? id + "-" + active : undefined
            }
            disabled={disabled || !!pending}
            placeholder={
              shown ? "" : onCallUp ? "owner/repo or @user" : "Search GitHub"
            }
            value={pending ? "" : query}
            onFocus={() => {
              focus(true);
              onFocus?.();
            }}
            onBlur={() => {
              focus(false);
              if (selected) edit("");
            }}
            onChange={(e) => edit(e.target.value)}
            onKeyDown={(e) => {
              if (e.nativeEvent.isComposing) return;
              if (e.key === "Escape") {
                e.preventDefault();
                e.stopPropagation();
                edit("");
                e.currentTarget.blur();
              }
              if (e.key === "Enter") {
                e.preventDefault();
                if (open) void choose(players[active]);
                else if (onCallUp) submit();
              }
              if (
                (e.key === "ArrowDown" || e.key === "ArrowUp") &&
                players.length
              ) {
                e.preventDefault();
                highlight(
                  (active + (e.key === "ArrowDown" ? 1 : -1) + players.length) %
                    players.length,
                );
              }
            }}
          />
          {!!query && !pending && (
            <button
              type="button"
              className="ps-clear"
              aria-label={"Clear " + label}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                edit("");
                input.current?.focus();
              }}
            >
              <X size={16} />
            </button>
          )}
        </div>
        {!selected && (
          <button
            type="button"
            className={"btn" + (alternate ? " alt" : "")}
            disabled={disabled || !!pending}
            onMouseDown={(e) => e.preventDefault()}
            onClick={submit}
          >
            {pending ? "Scouting…" : action}
          </button>
        )}
      </div>
      {open && (
        <div
          className="ps-menu"
          popover={shortlist ? undefined : "manual"}
          ref={menu}
          onMouseDown={(e) => e.preventDefault()}
        >
          <div className="ps-kicker">
            {query.trim() ? "Search results" : "Quick picks"}
            {searching && <LoaderCircle size={15} className="ps-loading" />}
          </div>
          {unavailable && (
            <div className="ps-note">
              Suggestions unavailable. Try a full username.
            </div>
          )}
          {!players.length && (
            <div className="ps-note">Try a GitHub username.</div>
          )}
          <div role="listbox" id={id} aria-label={label + " suggestions"}>
            {players.map((p, i) => {
              const reason = blocked?.(p.login);
              return (
                <div
                  key={p.login}
                  id={id + "-" + i}
                  role="option"
                  aria-selected={i === active}
                  aria-disabled={!!reason}
                  onClick={() => void choose(p)}
                >
                  <Identity profile={p} />
                  <span className="ps-pick">
                    {reason ? (
                      <>
                        <Check size={14} /> {reason}
                      </>
                    ) : onCallUp ? (
                      "Select"
                    ) : (
                      action
                    )}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
      {error && (
        <div className="error" role="alert">
          {error}
        </div>
      )}
    </div>
  );
}
