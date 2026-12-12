# repertoire-trainer

A private, browser-based chess pattern trainer. It loads Lichess-style study PGNs and drills
them, either as guided lessons (Learn mode) or with the notes hidden (Drill mode).

It is a static site with no backend.

> Status: early development. The project scaffold is in place; the trainer is not built yet.

## Requirements

Node.js 24 (see `.nvmrc`).

## Commands

```bash
npm install          # install dependencies
npm run dev          # local dev server
npm run build        # production build (type-checks first)
npm run preview      # serve the production build
npm run typecheck    # tsc --noEmit
npm test             # vitest run
npm run test:watch   # vitest in watch mode
npm run format       # prettier --write .
```

## Studies

The bundled studies live in `src/data/studies/`: Caro-Kann, Slav and Opening Traps.

## Docs

- [Technical plan](docs/technical_plan.md): architecture, trainer rules and milestones.

## Licence

chessground and chessops are GPL-3.0-or-later, so this app is too. Keep the repository private, or
add a GPL-3.0 `LICENSE` file before making it public.
