# Technical plan: Chess Pattern Trainer

Status: draft v1 (2026-12-12). Owner: Chamika. Keep this file up to date; tick boxes as work lands.

---

## 1. Goal

A private web app that drills opening lines and traps stored as Lichess-style study PGNs.

**Must have**
- Load bundled PGN studies (Caro-Kann 23 chapters, Slav 22, Opening Traps 24).
- Add further studies from a PGN file in Settings; the file is stored in `src/data/studies/`.
- The repository is public and GPL-3.0-or-later. Study files are git-ignored and stay on the owner's computer (owner decision, 2026-12-13).
- **Learn mode**: play a chapter with notes shown, like a Lichess interactive lesson.
- **Drill mode**: a random chapter from the chosen pool, notes hidden, chapter name hidden until the end.
- The opponent's moves play automatically. A wrong student move flashes red and is taken back; the student must find the right move.
- Hint ladder: piece to move, then the note, then an arrow showing the move.
- Mistake tracking per chapter; weak chapters come up more often.
- Works in desktop browsers. No mobile support is needed (owner decision, 2026-12-12).

**Later (planned milestones)**
- Load studies straight from Lichess by study link.
- Optional: "opponent varies" (the opponent may pick side lines), spaced repetition with FSRS.

**Not in scope**
- Accounts, a backend, sync between devices (use export/import backup instead).
- Editing studies in the app (edit on Lichess or in the PGN).
- An engine.

---

## 2. Stack

Everything runs in Docker (see §13): a Node 24 development container. No Node is needed on the host.

Use current stable versions. At the time of writing (Dec 2026):

| Purpose | Package | Version seen | Licence |
|---|---|---|---|
| Build / dev server | `vite` | 8.x | MIT |
| Language | `typescript` | 7.x | Apache-2.0 |
| Board | `@lichess-org/chessground` | 10.5.x | GPL-3.0-or-later |
| Chess rules + PGN | `chessops` | 0.15.x | GPL-3.0-or-later |
| Tests | `vitest` | 5.x | MIT |
| Formatting | `prettier` | 3.x | MIT |
| Spaced repetition (optional) | `ts-fsrs` | 6.x | MIT |

If a tool doesn't work with the newest TypeScript major yet, pin the previous major.

Scaffold:

```bash
npm create vite@latest chess-trainer -- --template vanilla-ts
cd chess-trainer
npm i @lichess-org/chessground chessops
npm i -D vitest prettier
```

Useful imports:

```ts
import { Chessground } from '@lichess-org/chessground';
import type { Api } from '@lichess-org/chessground/api';
import type { Config } from '@lichess-org/chessground/config';
import type { Key } from '@lichess-org/chessground/types';
import type { DrawShape } from '@lichess-org/chessground/draw';
import '@lichess-org/chessground/assets/chessground.base.css';

import { parsePgn, startingPosition, parseComment } from 'chessops/pgn';
import type { Game, Node, ChildNode, PgnNodeData } from 'chessops/pgn';
import { parseSan } from 'chessops/san';
import { normalizeMove, type Position } from 'chessops/chess';
import { makeFen } from 'chessops/fen';
import { chessgroundDests, chessgroundMove } from 'chessops/compat';
import { makeUci, parseSquare, makeSquare } from 'chessops';
```

PGN files are bundled with Vite's raw import: `import.meta.glob('./*.pgn', { query: '?raw', ... })` in `src/data/studies/index.ts` takes every file of the folder (the types come from `vite/client`).

---

## 3. Architecture

```
            ┌──────────────── src/data/studies/*.pgn (raw text)
            │                 lichess/api.ts (milestone 5, fetch PGN)
            ▼
   core/pgn/loadStudy.ts  ──►  Study { chapters: Chapter[] }  (validated, read-only tree)
            │
            ▼
   core/scheduler/pickChapter.ts ◄── stats (from storage/store.ts)
            │ chapter
            ▼
   core/trainer/trainer.ts   pure state machine:  state + action -> new state
            │ TrainerState
            ▼
   ui/app.ts ── renders ──► board/board.ts (chessground)   ui/panel.ts (notes, buttons)
            ▲                         │ user move (from, to, promotion)
            └──────── actions ◄───────┘   + Hint / Retry / Next buttons
```

- The core is synchronous and pure. The UI owns time: after a correct student move it waits `OPPONENT_DELAY_MS` and then dispatches `opponentMove`; after a wrong move it waits `TAKEBACK_DELAY_MS` and then dispatches `takeback`.
- One app state object lives in `ui/app.ts`: `{ settings, stats, studies, trainer: TrainerState | null }`. Every change goes through a `dispatch(action)` function that computes the new state and re-renders. There is no other mutable state.

---

## 4. Data model (`core/types.ts`)

```ts
export type Color = 'white' | 'black';

export interface Shape {             // from [%cal]/[%csl] in comments
  readonly color: 'green' | 'red' | 'yellow' | 'blue';
  readonly from: string;             // square name, e.g. 'e2'
  readonly to: string;               // same as from for a highlighted square
}

export interface MoveNode {
  readonly id: string;               // path id, e.g. "0.0.1" (child indexes from the root)
  readonly ply: number;              // 1 = White's first move
  readonly san: string;
  readonly uci: string;              // chessops-normalised UCI (castling = king takes rook square)
  readonly mover: Color;
  readonly fenAfter: string;
  readonly comment: string;          // text with shape tags removed; '' if none
  readonly shapes: readonly Shape[];
  readonly nags: readonly number[];
  readonly children: readonly MoveNode[];  // children[0] is the main line
}

export interface Chapter {
  readonly key: string;              // stable id for stats, see §8
  readonly studyId: string;
  readonly index: number;            // position in the study, 0-based
  readonly name: string;
  readonly orientation: Color;       // student side
  readonly startFen: string;
  readonly intro: string;            // root comment text ('' if none)
  readonly introShapes: readonly Shape[];
  readonly root: readonly MoveNode[];      // moves from the start position; root[0] is the main line
  readonly mainlineLength: number;
}

export interface Study {
  readonly id: string;               // 'caro', 'slav', 'traps', or 'lichess:<studyId>'
  readonly title: string;
  readonly chapters: readonly Chapter[];
}
```

---

## 5. PGN loading (`core/pgn/loadStudy.ts`)

`loadStudy(id: string, title: string, pgnText: string): { study: Study; errors: LoadError[] }`

1. `parsePgn(pgnText)` gives one `Game` per chapter.
2. Per game:
   - **name** = `ChapterName` header, else `Event`, else `Chapter N`.
   - **orientation** = `Orientation` header (`white`/`black`), default `white` (`black` for a file named `*.black.pgn`).
   - **start position** = `startingPosition(game.headers)`. If it's an error, record a `LoadError` and skip the chapter.
   - **intro** = `game.comments` joined with a space, then `parseComment()` to split text and shapes.
3. Walk the tree depth-first, carrying a cloned `Position`:
   - `parseSan(pos, data.san)`. If it returns `undefined`, record `LoadError { chapter, path, san }` and drop that branch.
   - `uci = makeUci(move)` (chessops normalises castling to king-takes-rook, e.g. `e1h1`).
   - `pos.play(move)`; `fenAfter = makeFen(pos.toSetup())`.
   - Comments: join `data.comments` (and `data.startingComments`, prepended) and run `parseComment()`. Collapse whitespace in the text. A comment with only shapes gives `comment: ''`.
4. `key` per chapter: see §8.
5. Ignore other headers (`ChapterMode`, `ChapterURL`, `StudyName`...).

The loader never throws for bad content. It returns the chapters it could build plus the errors, and the UI shows the errors.

---

## 6. Trainer rules (`core/trainer/trainer.ts`)

These follow Lichess interactive-lesson behaviour, which the studies were written for:
- The opponent always plays `children[0]` (unless "opponent varies" is on).
- A student move equal to `children[0]` is correct.
- A student move equal to another child is a **known wrong move**: show that child's comment and take the move back.
- Any other legal move is wrong: show a default message and take the move back.
- The **prompt** for the student's turn is the comment on the last move played, or the chapter intro if no move has been played yet.
- The chapter ends when the current node has no children. The comment on the last node is the chapter's summary.

### State

```ts
export type Mode = 'learn' | 'drill';
export type Phase = 'intro' | 'studentToMove' | 'opponentToMove' | 'wrong' | 'done';

export interface Feedback {
  readonly kind: 'correct' | 'knownWrong' | 'wrong';
  readonly text: string;             // comment of the known wrong move, or a default message
  readonly uci: string;              // the move that was played
}

export interface TrainerState {
  readonly chapter: Chapter;
  readonly mode: Mode;
  readonly path: readonly MoveNode[];  // moves played so far on the chosen line
  readonly fen: string;                // current position (after path, or the start)
  readonly phase: Phase;
  readonly feedback: Feedback | null;
  readonly hintLevel: 0 | 1 | 2 | 3;
  readonly mistakes: number;
  readonly hintsUsed: number;          // highest hint level reached at any move, summed
  readonly opponentVaries: boolean;
}
```

### Actions

```ts
export type Action =
  | { type: 'begin' }                          // leave the intro
  | { type: 'studentMove'; uci: string }       // already legal; trainer normalises and compares
  | { type: 'opponentMove'; rng: () => number }
  | { type: 'takeback' }                       // after a wrong move, return to studentToMove
  | { type: 'hint' }
  | { type: 'restart' };

export function createTrainer(chapter: Chapter, mode: Mode, opts: { opponentVaries: boolean }): TrainerState;
export function reduce(state: TrainerState, action: Action): TrainerState;
```

### Transitions

- `createTrainer` puts the state in `intro`.
  - Learn mode shows the chapter name and intro.
  - Drill mode hides both until `done`.
- `begin`: if the side to move at the start is the student's, go to `studentToMove`; otherwise `opponentToMove`.
- `opponentMove`: pick `children[0]`, or with `opponentVaries` pick a random child with `rng`. Push it on `path`, update `fen`, reset `hintLevel` to 0, then:
  - if the new node has no children, go to `done`;
  - otherwise go to `studentToMove`.
- `studentMove(uci)`: compare it with the UCIs of the current node's children.
  - Matches `children[0]`: push it, `feedback = correct`, reset `hintLevel`. Go to `done` if it has no children, else `opponentToMove`.
  - Matches another child: `knownWrong` with that child's comment (or the default text if empty), `mistakes += 1`, phase `wrong`. Don't change `fen`.
  - No match: `wrong` with the default text "Not the move here. Try again.", `mistakes += 1`, phase `wrong`.
- `takeback`: `wrong` goes back to `studentToMove` (feedback stays visible until the next move).
- `hint` (only in `studentToMove`): `hintLevel = min(3, hintLevel + 1)`. Count it in `hintsUsed` the first time each level is reached at this move.
- `restart`: `createTrainer` again with the same chapter and mode.
- Any action that doesn't fit the current phase returns the state unchanged.

Helper for the board: `viewFen(state)` returns the position after the wrong move while the phase is `wrong` (so the piece stays on the wrong square until the takeback), and `state.fen` otherwise.

**Pauses after a student move (UI rule, not core):** in Learn mode, if the student's correct move has a comment, show it with a "Continue" button and dispatch `opponentMove` only when it's pressed (Lichess does the same). In Drill mode, or when there's no comment, dispatch `opponentMove` after `OPPONENT_DELAY_MS`.

### Matching moves from the board

The board gives `(orig, dest, promotion?)`. Convert to a chessops move with `parseSquare`, then `normalizeMove(pos, move)`. This matters for castling: chessground may send the king's two-square move (`e1g1`) or king-to-rook (`e1h1`), and `normalizeMove` turns both into the form `makeUci` used in the loader. Then compare `makeUci(move)` with `child.uci`.

### Hint ladder (`core/trainer/hints.ts`)

`hintView(state): { highlightFrom?: string; showPrompt: boolean; arrow?: { from: string; to: string } }`

| Level | Drill mode | Learn mode (prompt already shown) |
|---|---|---|
| 0 | nothing | prompt visible |
| 1 | highlight the from-square of `children[0]` | highlight the from-square |
| 2 | show the prompt text | arrow for the move |
| 3 | arrow for the move | arrow (same) |

For castling arrows, point at the square the king lands on (`landingSquare` in `core/util/position.ts`); `chessgroundMove()` returns the rook's square.

### What the panel shows

| Phase | Learn mode | Drill mode |
|---|---|---|
| intro | chapter name, intro text, "Start" | "Find the moves - you play White/Black", "Start" |
| studentToMove | prompt, Hint button | Hint button (prompt only at hint level 2+) |
| opponentToMove | comment on the student's move (if any) + "Continue" | nothing new |
| wrong | red feedback text | red feedback text |
| done | summary comment, mistakes, hints, Next, Retry | chapter name, summary comment, result, Next, Retry |

Comment shapes from the PGN are drawn in Learn mode. In Drill mode they're drawn only at hint level 2+ or when `done`, because they often give the answer away.

---

## 7. Board adapter (`board/board.ts`)

`createBoard(el: HTMLElement, onMove: (orig, dest, promotion?) => void): BoardHandle`, then `board.render(view: BoardView)`.

`BoardView` is plain data built in the core by `boardView(state)` (`core/trainer/view.ts`), which uses chessops for the legal-move map (`chessgroundDests`) and check. The board module only maps it onto chessground.

```ts
interface BoardView {
  fen: string;
  orientation: Color;
  turnColor: Color;
  movableColor: Color | undefined;           // the student's side only in studentToMove, else undefined
  dests: Map<string, string[]>;             // chessgroundDests(pos); squares as names, e.g. 'e2'
  lastMove?: [string, string];
  check: boolean;                           // pos.isCheck()
  shapes: ViewShape[];                      // comment shapes + hint shapes + red/green flash
}

interface ViewShape { orig: string; dest?: string; brush: 'green' | 'red' | 'yellow' | 'blue' }
// core uses plain strings; board.ts casts them to chessground's Key / DrawShape types
```

- Use `cg.set({...})` on every render. Chessground animates the change of position by itself.
- Settings: `movable: { free: false, showDests: true, rookCastle: true }`, `premovable: { enabled: false }`, `highlight: { lastMove: true, check: true }`, `drawable: { enabled: true, visible: true }`. Shapes from the trainer go in `drawable.autoShapes`.
- Brush names match comment colours: `green`, `red`, `yellow`, `blue`. A highlighted square is a shape with `orig` only.
- **Wrong move**: while the phase is `wrong`, render `viewFen(state)` (the piece stays on the wrong square), with a red circle on that square and a light shake on the board container (CSS class). After `TAKEBACK_DELAY_MS` (600 ms) the UI dispatches `takeback` and the piece goes back.
- **Promotion** (`board/promotion.ts`): when a pawn reaches the last rank, show a small Q/N/R/B picker over the board before calling `onMove`. Don't auto-queen: the Lasker Trap chapter needs ...fxg1=N+, and ...fxg1=Q is a known wrong move with its own note.
- **Size**: the board container needs an explicit size. Use a square box with `aspect-ratio: 1`; at 900px and wider its side is the smaller of the window's height and its width less the panel (`styles/main.css`). Call `cg.redrawAll()` on window resize or orientation change if the board doesn't follow.
- **Colours**: squares and highlights are chess.com's green theme, with each coordinate in the other square colour (`styles/board.css`); the library's brown theme is not used (owner decision, 2026-12-12).
- **Pieces**: the library's cburnett set with thinner grey outlines, copied to `styles/pieces/` (owner decision, 2026-12-12).

---

## 8. Stats and scheduling

### Chapter key (`core/stats/stats.ts`)

`key = `${studyId}:${fnv1a(name + '|' + mainline UCIs joined by ' ')}``

The key survives reordering chapters and resets on its own if the line changes.

### Stats record

```ts
interface ChapterStats {
  runs: number;
  cleanRuns: number;
  lastRunAt: number;                        // ms since epoch
  recent: Array<'clean' | 'hints' | 'mistakes'>;   // newest last, at most 5
}
```

A run's result:
- `mistakes` if there was any wrong move;
- otherwise `hints` if any hint was used;
- otherwise `clean`.

A run is recorded when it reaches `done`. Leaving a chapter early doesn't record anything.

### Picking the next chapter (`core/scheduler/pickChapter.ts`)

`pickChapter(pool: Chapter[], stats, now: number, rng, lastKeys: string[]): Chapter`

Weight per chapter:

```
unseen        = stats missing           -> 4
weakness      = 1 + 2 * (number of 'mistakes' in recent) + 1 * (number of 'hints' in recent)
staleness     = min(3, 1 + daysSince(lastRunAt) / 3)
weight        = unseen ? 4 : weakness * staleness
```

- Exclude the last 2 chapters played (`lastKeys`) if the pool has more than 3 chapters.
- Weighted random with the injected `rng`.
- Keep the constants in `config.ts`.

Optional later: replace the weights with FSRS (`ts-fsrs`), mapping clean = Good, hints = Hard, mistakes = Again.

---

## 9. Persistence (`storage/store.ts`)

One `localStorage` key: `chess-trainer:v1`.

```ts
interface StoreV1 {
  version: 1;
  settings: {
    mode: Mode;
    poolStudyIds: string[];                  // which studies are in the drill pool
    side: 'white' | 'black' | 'both';        // filter chapters by student side
    opponentVaries: boolean;
  };
  stats: Record<string, ChapterStats>;
  lichess: { studies: Array<{ id: string; title: string; pgn: string; fetchedAt: number }>; token?: string };
}
```

- `load()` returns defaults if the data is missing, broken or a different version. If a future version needs migrating, add `migrate(from)`.
- Wrap all access in try/catch; on failure keep an in-memory copy and show a small "progress won't be saved" notice.
- Settings screen: **Export backup** (download JSON) and **Import backup** (file picker). Browser storage can be cleared, so this is the safety net.

---

## 10. UI (`ui/`)

Desktop browsers. One page, no routing.

```
┌───────────────────────────────┐
│ [Learn|Drill]   Pool ▾   ⚙    │  top bar
├───────────────────────────────┤
│                               │
│            board              │  square, fills the height
│                               │
├───────────────────────────────┤
│ Chapter name (Learn / done)   │
│ Note bubble                   │  prompt, feedback or summary
│ [Hint] [Retry] [Next]         │
│ Move 6 of 9 · 1 mistake       │
└───────────────────────────────┘
```

- At 900px and wider, the board fills the window's height and is centred, with the panel on its right.
- Arrows along a knight's jump are drawn as an L (`board/knightArrows.ts`), including arrows drawn with the mouse.
- In Learn mode, add a chapter list (pick any chapter in order). In Drill mode, Next picks a weighted random chapter.
- Keyboard: `H` hint, `N` next, `R` retry, `Space` start.
- `ui/dom.ts`: a tiny `h(tag, attrs, ...children)` helper. Re-render the panel fully on each state change (it's small). Only the board uses an incremental `set()`.
- Show PGN load errors in a dismissable banner with chapter name and move.
- Sounds: `core/trainer/sound.ts` picks them from a change of state (move, capture, castle, check, wrong, done); `ui/sounds.ts` plays them. Pieces are recordings of wood in `public/sounds/` (Kenney "Impact Sounds", CC0); wrong, check ping and done are synthesised with Web Audio. On by default, with a switch in Settings.
- Text uses the system font; respect dark mode with `prefers-color-scheme`.

---

## 11. Loading studies from Lichess (milestone 5, `lichess/api.ts`)

- Endpoint: `GET https://lichess.org/api/study/{studyId}.pgn?comments=true&variations=true&clocks=false&orientation=true`. `orientation` is off by default; without it every chapter loads with White as the student.
- Accept a full study URL or an 8-character ID; pull the ID out with a regex.
- Cross-site requests: Lichess sends `Access-Control-Allow-Origin: *` on `/api/` paths, so the browser can call it directly.
- Public studies need no login. The Lichess API docs say Unlisted studies need a token too (not yet confirmed with a real one). Unlisted and private studies use a personal token with the `study:read` scope, sent as `Authorization: Bearer <token>`. The user types the token into Settings; it's stored only in localStorage.
- The endpoint is rate-limited: one request at a time; on HTTP 429, wait and tell the user. Cache the PGN text in storage and offer a "Refresh" button per study.
- Lichess exports add headers like `ChapterMode` and `ChapterURL`, and may add `[%clk]`/`[%eval]` in comments. `parseComment()` already strips those, so the loader works unchanged.
- Watch the storage size: localStorage is about 5 MB. Show a warning past 3 MB.

---

## 11b. Adding a study from a file

- Settings has a file picker and a "you play" choice for chapters without an `[Orientation]` tag.
- The page checks the file (at least one chapter with moves; it asks before adding a file with unreadable moves), then sends it to the dev server over Vite's own websocket. That socket needs Vite's token, so other websites cannot use it.
- `vite.studyFiles.ts` writes it into `src/data/studies/`, content unchanged. The name is reduced to `a-z`, `0-9` and `-`; an existing study is never replaced.
- Black is recorded in the file name (`name.black.pgn`).
- Vite picks the new file up and the app shows it without a reload. Removing a study means deleting its file.
- This needs the dev server, which is the only way the app runs (§13).

---

## 12. Testing

**Unit tests (Vitest, node environment)**

- `loadStudy.test.ts`, with fixtures for:
  - a chapter where White is the student and one where Black is;
  - a `[FEN]` start;
  - castling on both sides, en passant, promotion and under-promotion;
  - side lines on both sides, nested side lines, NAGs;
  - shape-only comments;
  - a missing `ChapterName` (falls back to `Event`) and a missing `Orientation` (defaults to white);
  - an illegal move (returns an error, keeps the other chapters).
- `trainer.test.ts`:
  - correct move, then opponent move;
  - known wrong move shows the side line's comment, and the position doesn't change;
  - unknown wrong move;
  - takeback;
  - hint levels in both modes;
  - `done` at the end of the line, including a line that ends on an opponent move;
  - castling entered as `e1g1` and as `e1h1` both match;
  - `opponentVaries` with a seeded RNG.
- `pickChapter.test.ts`: unseen chapters come first, the last 2 aren't repeated, weights follow `config.ts`, results are deterministic with a seed.
- `stats.test.ts`: run result classification, `recent` capped at 5, key stability.
- `data.test.ts`: the three original studies, where their files are present, load with 0 errors. Chapter counts: Caro-Kann 23, Slav 22, Opening Traps 24. Every original chapter has at least one move. Added files need only one chapter with moves.
- `studyFiles.test.ts`: safe file names, default side, and writing a study file without ever replacing one.

**Manual QA per milestone**: desktop Chrome.
- Drag and click-to-move both work.
- Board flipped correctly for Black chapters.
- Promotion picker works.
- Wrong move flashes and snaps back.
- No layout jump when notes change.

---

## 13. Running

- Docker is the only supported way to run the app (owner decision, 2026-12-12).
- There is only a development environment: `compose.yaml` has one service, `dev` (Vite on port 5173).
- The port is published on `127.0.0.1` only. The app is never deployed or exposed to the network (owner decision, 2026-12-12).

---

## 14. Milestones

Each milestone ends with `docker compose run --rm dev sh -c 'npm run typecheck && npm test && npm run build'` passing and the manual QA items checked.

### M0: Scaffold
- [x] Vite vanilla-ts project; strict `tsconfig` (see CLAUDE.md); Prettier config; npm scripts from CLAUDE.md.
- [x] Vitest set up (node environment); one passing sample test.
- [x] Folder layout from CLAUDE.md with empty modules; README with commands.
- [x] `Dockerfile` and `compose.yaml` (dev server).
- **Done when:** `docker compose up` shows a placeholder page and all checks pass.

### M1: Load PGNs and show the board
- [x] `core/types.ts`, `core/pgn/comments.ts`, `core/pgn/loadStudy.ts` per §4–5.
- [x] Test fixtures and `loadStudy.test.ts`.
- [x] Bundle the three PGNs; `src/data/studies/index.ts`; `data.test.ts` passes (23/22/24 chapters, 0 errors).
- [x] `board/board.ts` renders a chapter's start position with the right orientation, plus a temporary "step through main line" button.
- **Done when:** any chapter of any study can be stepped through on the board, arrows from comments appear, and all tests pass.

### M2: Trainer and random chapter
- [x] `core/trainer/trainer.ts` per §6, with `trainer.test.ts`.
- [x] Board move input → `studentMove`; opponent reply after `OPPONENT_DELAY_MS`; wrong-move flash and takeback after `TAKEBACK_DELAY_MS`.
- [x] Promotion picker.
- [x] Basic `pickChapter` (uniform random for now) across all chapters; Next and Retry buttons; end-of-chapter screen.
- **Done when:** every chapter in all three studies can be completed by playing the correct moves, and wrong moves (including the known wrong moves in Fishing Pole, Lasker and Mortimer) show the right feedback.

### M3: Learn/Drill modes and hints
- [x] Mode toggle; panel rules from the table in §6.
- [x] Hint ladder (`hints.ts`) with tests; chapter name hidden in Drill until `done`.
- [x] Learn-mode chapter list.
- [x] Keyboard shortcuts.
- **Done when:** a Drill run shows no notes or name until hints or the end, and each hint level shows the right thing on the board.

### M4: Stats, weighted picking, settings
- [x] `stats.ts` and weighted `pickChapter` per §8, with tests.
- [x] `storage/store.ts` per §9; settings screen (pool studies, side filter, opponent varies, reset stats, export/import).
- [x] Layouts per §10.
- **Done when:** progress survives a reload, chapters with recent mistakes visibly come up more often, and a backup can be exported and imported.

### M5: Load studies from Lichess
- [x] `lichess/api.ts` per §11; add, refresh and remove studies in Settings; optional token field.
- [x] Error handling (bad ID, private without token, 429, offline).
- **Done when:** pasting the link of one of the owner's Unlisted studies adds it to the pool and it plays like a bundled study.

### Added after M5: studies from a file
- [x] "Add PGN file" in Settings per §11b (owner request, 2026-12-12).

### Added after M5: sounds
- [x] Sounds for moves, wrong moves and finished chapters, per §10 (owner request, 2026-12-13).

### M6: Extras (optional)
The home-screen app, offline use and hosting were dropped (owner decision, 2026-12-12).
- [ ] Optional: FSRS scheduling behind a setting.

---

## 15. Known pitfalls

1. **Castling**: always run `normalizeMove` before comparing (see §6).
2. **Promotion**: never auto-queen (see §7).
3. **Notes give answers away**: in Drill mode, hide prompts and comment arrows until hint level 2 or `done`.
4. **Line ends on the opponent's move**: play it, then go to `done`.
5. **First move by the student** (White chapters): the intro is the first prompt.
6. **Shape-only comments**: treat them as having no text, so no empty bubble.
7. **Chessground sizing**: the container must have a real size before `Chessground()` is called.
8. **Browser storage**: localStorage can throw in private mode and can be cleared; keep the in-memory fallback and the backup feature.
9. **Licence**: GPL-3.0-or-later because of chessground and chessops.
10. **Lichess rate limits**: one request at a time, cache results, handle 429.
