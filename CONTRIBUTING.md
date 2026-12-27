# Contributing to Commit XI

Thanks for wanting to help. Bug fixes, better match play, fairer ratings, new clubs and clearer docs are all welcome.

## Getting started

Commit XI is a [Next.js](https://nextjs.org) (App Router) app in TypeScript. You need **Node 20.9 or newer** and **npm**.

```bash
git clone https://github.com/abrar-fahim-priom/gitfut.git
cd gitfut
npm ci
npm run dev          # http://localhost:3000
```

It runs without any secrets. The built-in developers in `data/roster.json` are enough to build a team, play matches and enter the cup.

### Settings (optional)

Copy `.env.example` to `.env.local` if you want to look up other GitHub users:

- `GITHUB_TOKEN`: a fine-grained, **read-only** token with public repository access. It never needs write access.
- `REDIS_URL`: caches looked-up developers. Leave it unset if you do not run Redis.

Never commit `.env.local` or a real token.

## Before you open a pull request

CI runs these three, so run them first:

```bash
npm run lint
npm run build        # also checks types
npm test
```

- **Tests** live in `tests/` and use vitest. Please add or update tests when you change scoring, the match engine, penalties, team rules or any other plain logic.
- **Types** are strict. The build fails on type errors.

## Things to keep in mind

- **Teams are 2 to 11 players**, and both sides always field the same number. Try match changes with a team of 2 as well as a team of 11.
- **The match engine is deterministic.** The same seed and inputs must always give the same match. Keep drawing and browser code out of `lib/game/engine.ts`.
- **Old links must keep working.** [PLAN.md](./PLAN.md) lists the ones other sites use.
- **Text is plain and friendly.** Short sentences, sentence case, no hype.

## Conventions

- **Commits**: [Conventional Commits](https://www.conventionalcommits.org), for example `feat(match): ...`, `fix(scoring): ...`, `docs: ...`.
- **Branches**: branch off `master` and open your pull request against `master`.
- **Style**: match the surrounding code. Comments explain the *why*, not the *what*.
- Keep pull requests focused. For anything visual, add a before and after screenshot.

## Ideas and bugs

Open an [issue](https://github.com/abrar-fahim-priom/gitfut/issues). There are templates. Good places to start are match balance, touch controls, accessibility, ratings and new clubs.

Found a security issue? Please **don't** open a public issue. See [SECURITY.md](./SECURITY.md).

## Licensing

By contributing, you agree that your contributions are licensed under the project's [LICENSE](./LICENSE).
