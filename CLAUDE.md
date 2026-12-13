# CLAUDE.md

Instructions for Claude Code when working in this repository.

## What this project is

A personal, browser-based chess **pattern trainer**. It loads Lichess-style study PGNs (one line per chapter, comments with notes, arrows, side lines) and drills them:

- **Learn mode**: like a Lichess interactive lesson, with notes shown.
- **Drill mode**: a random chapter is played with notes hidden, like a real game. A wrong move flashes red and is taken back; the user must find the right move. A Hint button reveals help step by step.
- The app tracks mistakes per chapter and picks weak chapters more often.

It's a static site: no backend. It runs in a desktop browser only; don't do mobile work (owner decision, 2026-12-12).

**Never expose the app to the network.** Ports are published on `127.0.0.1` only (owner decision, 2026-12-12).

## Read first

- `docs/technical_plan.md` is the source of truth for architecture, data model, trainer rules and milestones. Read it before starting any task.
- Work **one milestone at a time, in order**. Don't start the next milestone until the current one meets its acceptance criteria.
- Tick the checkboxes in `docs/technical_plan.md` as items are finished, in the same commit as the work.
- If the plan and a request disagree, ask the owner. Don't silently change the plan.

## Commands

Everything runs in Docker. Don't run `npm` or `node` on the host.

```bash
docker compose up --build                           # http://localhost:5173, this computer only
docker compose run --rm dev npm install <package>   # add a dependency
docker compose run --rm dev npm run typecheck       # tsc --noEmit
docker compose run --rm dev npm test                # vitest run
docker compose run --rm dev npm run test:watch      # vitest in watch mode
docker compose run --rm dev npm run build           # production build (type-checks first)
docker compose run --rm dev npm run format          # prettier --write .
```

Before saying a task is done, run `docker compose run --rm dev sh -c 'npm run typecheck && npm test && npm run build'`, and say so if anything fails.

## Repository layout

```
.
├── CLAUDE.md
├── README.md
├── LICENSE                      # GPL-3.0
├── docs/
│   ├── technical_plan.md
│   └── screenshots/             # used by the README; demo content only
├── Dockerfile                   # dev container
├── compose.yaml                 # one service: dev
├── .dockerignore
├── index.html
├── package.json
├── tsconfig.json
├── vite.config.ts
├── vite.studyFiles.ts           # dev-server plugin: writes study files added from Settings
├── public/                      # static files copied as-is (icons, favicon)
│   └── sounds/                  # recorded piece sounds (CC0) and their licence
├── src/
│   ├── main.ts                  # entry point: wires core, board, ui, storage
│   ├── config.ts                # tunable constants (delays, weights, limits)
│   ├── core/                    # PURE logic, no DOM (see rules below)
│   │   ├── types.ts             # Study, Chapter, MoveNode, TrainerState, ...
│   │   ├── pgn/
│   │   │   ├── loadStudy.ts     # PGN text -> Study (validated move tree)
│   │   │   ├── comments.ts      # comment text + shapes helpers
│   │   │   ├── library.ts       # adding and removing Lichess studies in saved data
│   │   │   ├── studyFiles.ts    # loading a file of the studies folder
│   │   │   └── studyFileNames.ts # safe file names; also used by the dev server
│   │   ├── trainer/
│   │   │   ├── trainer.ts       # trainer state machine
│   │   │   ├── hints.ts         # hint ladder
│   │   │   ├── sound.ts         # which sounds a change of state makes
│   │   │   └── view.ts          # boardView(state): fen, dests, shapes as plain data
│   │   ├── scheduler/
│   │   │   └── pickChapter.ts   # weighted random chapter choice
│   │   ├── stats/
│   │   │   └── stats.ts         # recording run results, chapter keys
│   │   └── util/
│   │       ├── rng.ts           # seeded RNG (mulberry32)
│   │       ├── position.ts      # FEN and UCI helpers on top of chessops
│   │       └── hash.ts          # FNV-1a string hash
│   ├── board/                   # chessground adapter only
│   │   ├── board.ts             # create/update the board from TrainerState
│   │   ├── promotion.ts         # promotion picker (Q/R/B/N)
│   │   ├── knightArrows.ts      # redraws knight-jump arrows as an L
│   │   └── shapes.ts            # comment shapes / hints -> chessground shapes
│   ├── ui/                      # DOM rendering + user input
│   │   ├── dom.ts               # tiny h() element helper
│   │   ├── app.ts               # layout, owns timers (opponent delay, takeback delay)
│   │   ├── panel.ts             # notes, feedback, buttons
│   │   ├── keyboard.ts          # shortcuts: H, N, R, Space
│   │   ├── sounds.ts            # plays piece recordings and synthesised signals
│   │   ├── topBar.ts            # mode toggle, chapter list, pool
│   │   ├── settings.ts          # settings form: pool filters, backup/restore
│   │   ├── settingsDialog.ts    # settings dialog and its actions
│   │   ├── session.ts           # saved settings and stats while the app runs
│   │   ├── library.ts           # bundled plus Lichess studies
│   │   ├── addStudyFile.ts      # checks and saves a PGN file chosen in Settings
│   │   └── lichessSettings.ts   # settings section for Lichess studies
│   ├── storage/
│   │   └── store.ts             # the ONLY module that touches localStorage
│   ├── lichess/
│   │   └── api.ts               # the ONLY module that makes network requests (milestone 5)
│   ├── data/
│   │   └── studies/             # .pgn files are git-ignored
│   │       ├── index.ts         # every .pgn file here, plus ids of the originals
│   │       ├── saveStudyFile.ts # asks the dev server to write a new study file
│   │       ├── caro-kann-repertoire.pgn
│   │       ├── slav-repertoire.pgn
│   │       └── opening-traps-guided.pgn
│   └── styles/
│       ├── main.css
│       ├── board.css
│       ├── pieces.css
│       └── pieces/              # piece drawings (SVG)
└── tests/
    ├── fixtures/                # small hand-written PGNs for edge cases
    ├── loadStudy.test.ts
    ├── trainer.test.ts
    ├── pickChapter.test.ts
    ├── stats.test.ts
    ├── view.test.ts
    ├── hints.test.ts
    ├── sound.test.ts
    ├── sounds.test.ts
    ├── store.test.ts
    ├── lichess.test.ts
    ├── library.test.ts
    ├── studyFiles.test.ts
    ├── knightArrows.test.ts
    └── data.test.ts             # every bundled PGN loads and is valid
```

Put new files where this layout says. If something doesn't fit, propose a location before creating a new top-level folder.

## Architecture rules

Dependency direction (an arrow means "may import"):

```
main.ts -> ui, board, storage, lichess, core, data
ui      -> core, board (via its public functions only)
board   -> core (types and view data only), chessground
storage -> core/types
lichess -> core/pgn
core    -> chessops only
```

- **`core/` is pure.** No DOM, no `window`, no chessground, no `localStorage`, no `fetch`, no timers, no `Math.random()` (take an `rng: () => number` argument), no `Date.now()` (take `now: number` as an argument). All chess and training logic lives here and is unit-tested.
- **`board/`** only translates `TrainerState` into chessground config and turns board events into moves. No training decisions.
- **`ui/`** renders state and forwards user actions to the trainer. Delays (opponent reply, takeback after a wrong move) live here, not in `core/`.
- **`storage/`** is the only place that reads or writes `localStorage`. Wrap every access in try/catch (Safari private mode can throw) and fall back to in-memory storage.
- **`lichess/`** is the only place that calls `fetch`.
- The trainer never mutates the parsed move tree.

## Libraries

- Chess rules, SAN, FEN and PGN: **chessops** only (`chessops/pgn`, `chessops/san`, `chessops/chess`, `chessops/fen`, `chessops/compat`). Don't add chess.js or another chess library.
- Board: **@lichess-org/chessground** (plus its base CSS from `@lichess-org/chessground/assets/`; colours and pieces are our own, in `src/styles/`).
- UI: vanilla TypeScript with the small `h()` helper. No UI framework unless the owner agrees.
- Tests: Vitest. Formatting: Prettier.
- **Ask before adding any dependency**, and say why it's needed.

## Data rules

- **Never commit study files.** The repository is public and the `.pgn` files in `src/data/studies/` are git-ignored (owner decision, 2026-12-13). Don't force-add them, quote their notes, or show them in screenshots.
- The PGN files in `src/data/studies/` are the owner's content. **Never change moves, side lines or comments in them**, and don't reformat them.
- If a PGN fails to load, report the chapter name and move path. Don't "fix" the file yourself.
- Every `.pgn` file in `src/data/studies/` is a study. The owner adds files with **Add PGN file** in Settings or copies them in; no code change is needed. `tests/data.test.ts` must still pass.
- The three original studies keep fixed ids and titles in `src/data/studies/index.ts`, because saved progress depends on them. Other files get the id `file:<name>`.
- The app only creates new study files. It never overwrites or deletes one.

## Code style

- TypeScript `strict`, plus `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes` and `noImplicitOverride`.
- No `any`. Avoid `!` non-null assertions; narrow types instead.
- Named exports only. One job per module; aim for files under ~250 lines.
- Pure functions and plain data objects in `core/`; prefer `readonly` types.
- File names in camelCase (`loadStudy.ts`), types in PascalCase, constants in `config.ts`.
- Comments explain *why*, not *what*.
- Prettier with `printWidth: 100` and `singleQuote: true`.

## Testing

- Every change in `core/` comes with tests. Fixing a bug starts with a failing test.
- Tests are deterministic: pass a seeded RNG and a fixed `now`.
- Edge-case PGNs go in `tests/fixtures/` (castling, en passant, under-promotion, FEN start, side lines for both sides, shape-only comments).
- UI code is checked by hand. Use the manual QA list in the plan for each milestone.

## Git and secrets

- Small, focused commits using Conventional Commits (`feat:`, `fix:`, `test:`, `docs:`, `refactor:`, `chore:`).
- Never commit secrets. A Lichess API token, if used, is typed in by the user at runtime and stored only in `localStorage`. Never put it in code or in a committed `.env`.
- Update `README.md` when commands or features change.

## Domain glossary

- **Study**: one PGN file; each game in it is a **chapter**.
- **Student side**: the colour the user plays, from the chapter's `[Orientation]` tag (default white).
- **Opponent move**: a move by the other side. The trainer plays it automatically (the main line unless "opponent varies" is on).
- **Prompt**: the comment on the opponent's last move (or the chapter's opening comment when the student moves first). In Learn mode it's shown; in Drill mode it's the second hint.
- **Known wrong move**: a student-side side line in the PGN. Playing it shows that line's comment as feedback and takes the move back.
- **Run**: one attempt at one chapter, start to finish. It's **clean** if there were no wrong moves and no hints.

## Licence

The repository is public and licensed GPL-3.0-or-later (`LICENSE`), as chessground and chessops
require. Only add dependencies and assets that are compatible with it.
