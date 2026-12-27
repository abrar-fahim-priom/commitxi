# Commit XI

A browser football game where the players are GitHub users. [Play it here](https://commitxi.vercel.app/).

Pick 2 to 11 developers. Their public GitHub stats become speed, finishing, passing, dribbling, defending and physical. Then you play the match yourself, or put it on auto-play and watch. There is no sign-up. Your team is saved in your browser.

## What you can do

- **Build a team.** Start with a captain, then draft from well-known developers, call up a repository's top contributors, or add people one by one. Two players is enough and eleven is the most.
- **Play a match.** Use a keyboard or a touch screen. Both sides always field the same number, so a team of three plays against three. Smaller teams get a smaller pitch.
- **Or just watch.** Auto-play runs the whole match for you, at normal or double speed. You can take over at any moment.
- **Pick real opponents.** Play against the contributors of any GitHub repository, a group of well-known developers, or a friend's team. Beat them and you sign one of their players. A draw can go to penalties.
- **Settle it from the spot.** Put two developers head to head at `/<username>/vs/<username>`. The penalties play themselves, and their stats decide them.
- **Send a challenge.** Your whole team fits in a link. Anyone who opens it can play against you.
- **[Build custom teams](https://commitxi.vercel.app/match?custom=1).** Search GitHub, add players to Home or Away and review the lineups before kickoff. Play 2v2 through 11v11 or choose a club as your opponent. Your saved squad stays intact.
- **See a player card.** Every GitHub user has one at `/<username>`, with an image at `/<username>.png`. The rating decides the design, from Squad up to Hall of fame, and each one is drawn from something on GitHub: a contribution graph, branches, a streak, a year of commits. FIFA is the default. Switch to eFootball or add `?style=Matchday` to a card link.
- **Explore a profile.** Select a skill on the radar to see its GitHub inputs, play six optional drills, compare players, and export a vertical highlight. Personal bests stay in your browser. Live profiles also show daily and weekly activity when GitHub returns a contribution calendar.

The pitch is a contribution graph with 53 columns, one for each week of the year. Squares change as the teams touch the ball, so every match leaves its own graph.

### Sharing cards

Use `https://commitxi.vercel.app/torvalds` or `https://commitxi.vercel.app/?username=torvalds`. Both open the same player and include a personalized preview for social platforms. The image alone is available at `/torvalds/preview`.

Both `/abrar-fahim-priom` and `/abrarfahim-hubxpert` resolve to the same combined player in search, matches, the card API, PNGs and share previews. Legacy `?combined` switches no longer change the stats. Daily counts are summed by date, active dates count once, and language rankings count each shared repository once. Followers are summed per account.

### Controls

| Key | With the ball | Without the ball |
|---|---|---|
| Arrow keys or WASD | Move | Move |
| Space | Pass | Switch player |
| K or X | Hold and release to shoot | Slide tackle |
| Shift | Sprint | Sprint |

On a touch screen, drag on the left to move and use the buttons on the right.

## Run it on your computer

You need Node 20.9 or newer.

```bash
npm ci
cp .env.example .env.local
npm run dev
```

Then open http://localhost:3000.

It works without any settings. The built-in developers are stored in the repository. To look up anyone else, add a GitHub token.

## Settings

All of these are optional. Put them in `.env.local`, or in your host's environment settings.

| Variable | What it does |
|---|---|
| `GITHUB_TOKEN` | Looks up any GitHub user. Read-only access to public data is enough. It stays on the server. |
| `GITHUB_TOKENS` | Several tokens from different accounts, separated by commas. Useful for a busy site. |
| `NEXT_PUBLIC_SITE_URL` | The public address of the site, without a path. Vercel fills this in by itself. |
| `REDIS_URL` | Caches looked-up developers in Redis. |

## Put it online

**Vercel:** import the repository with the Next.js preset, add `GITHUB_TOKEN`, and deploy.

**Docker:** the Dockerfile builds a standalone server on port 3000. The site address is fixed when the image is built, so add `ENV NEXT_PUBLIC_SITE_URL=...` above the build step in the Dockerfile to set your own.

## Where things are

| Folder | What is in it |
|---|---|
| `app/` | Pages, API routes and styles. `game.css` holds the look of the game. |
| `components/game/` | The game's screens: home, card, team, match and penalties. |
| `lib/game/` | The rules: match engine, penalties, opponents, team shapes, challenge links and saving. |
| `lib/scoring/` | Turns GitHub activity into ratings and positions. |
| `lib/github/` | Talks to the GitHub API. |
| `lib/xi/`, `lib/og/` | Draw player cards and share images. |
| `data/roster.json` | The built-in developers. Rebuild it with `npx tsx scripts/build-roster.ts`. |
| `tests/` | Unit tests. |

[PLAN.md](./PLAN.md) explains why the game works the way it does.

## Check your changes

```bash
npm run lint
npm test
npm run build
```

See [CONTRIBUTING.md](./CONTRIBUTING.md) if you want to help.

## Credit and licence

Commit XI is by [Abrar Fahim Priom](https://www.abrarpriom.com/). It is derived from [GitFut](https://github.com/Younesfdj/gitfut) by Younesfdj.

MIT licence. See [LICENSE](./LICENSE) for the original MIT notice.

Commit XI is not affiliated with GitHub.
