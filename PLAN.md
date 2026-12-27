# Commit XI: the plan

Build a football team out of 2 to 11 GitHub users, then actually play with it.

## Why the first version did not work

- **No game.** The name promises a football team. The app only made cards. A "duel" was a finished table.
- **Broken ratings.** Checked against 95 well-known developers, almost all scored 97 to 99 and played striker. No squad could be better than another.
- **An account wall for a toy.** Sign-in, Vault, Showcase and Supabase existed to store pictures of cards.
- **Generic look.** Near-black, one lime accent, tiny spaced-out labels.
- **GitFut's best parts were unplugged.** Tilt, radar, trophies, playstyles and the ball were left in the repo with no page using them.

## The loop

1. **Pick a captain.** Enter a GitHub username.
2. **Build a team of 2 to 11.** Draft from real developers, call up a repo's contributors, or sign people one by one.
3. **Play.** A real-time match, from 2 against 2 up to 11 against 11. Both sides always field the same number, and the pitch shrinks to suit smaller teams. GitHub stats become speed, shooting, passing and tackling.
4. **Beat somebody real.** Play the people behind a repo, a group of well-known developers, or a friend. Win and you sign one of their players.
5. **Send a challenge.** The whole team fits in a link. A friend opens it and plays against it.

No accounts. The squad lives in the browser.

## Team size

- A team is 2 to 11 players. Two is enough to play.
- Both sides always field the same number. The opponent is cut to match your team.
- If a challenge link brings fewer players than you have, your side is cut to match theirs.
- With fewer than 11, formations give way to a simple shape for that number.

## The idea that ties it together

The pitch is a contribution graph: 53 columns, one per week. Squares brighten where your team touches the ball, so every match leaves its own graph. Completed passes build a streak. A full streak unlocks a Force Push, one near-unstoppable shot. The match report is a `git log`.

## Scope

| Area | Status |
|---|---|
| Recalibrated ratings and eight positions, including GK | Phase 1 |
| Real developer roster, squad builder for 2 to 11 players, formations, chemistry, kits | Phase 1 |
| Draft, repo call-ups, sign from a profile | Phase 1 |
| Playable match, keyboard and touch, half-time team talk, sound | Phase 1 |
| Any repo's contributors as opponents, signings after a win | Phase 2, replaces the cup and its invented clubs |
| Automatic penalty shootout for head-to-heads and drawn matches | Phase 2 |
| Challenge links | Phase 1 |
| Scout page: tilt card, radar, trophies, playstyles, card designs, export | Phase 1 |
| Remove sign-in, Vault, Showcase, saved editions, Supabase | Phase 1 |
| Season recap, form over time | Later |
| Live two-player matches | Later, needs a realtime server |

## Must keep working

The portfolio embeds these, so they stay:

- `/<username>.png?style=Signature&country=bd&number=10`
- `/<username>?style=Signature&country=bd&number=10`
- `/?style=Signature`
- `/<a>/vs/<b>` and older `/u/<username>` links
