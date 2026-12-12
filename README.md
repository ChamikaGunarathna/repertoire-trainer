# repertoire-trainer

A private, browser-based chess pattern trainer. It loads Lichess-style study PGNs and drills
them, either as guided lessons (Learn mode) or with the notes hidden (Drill mode).

It is a static site with no backend.

> Status: early development.

## Using it

- **Learn**: pick a chapter from the lists. Notes are shown. Next goes to the following chapter.
- **Drill**: a random chapter with its name and notes hidden. Chapters you got wrong, or have not
  run for a while, come up more often. Next picks another one.
- **Hint** reveals more each time. In Drill: the piece to move, then the note, then an arrow.
- **Settings** (⚙): choose the drill pool (studies and side), let the opponent play side lines,
  reset progress, and export or import a backup.
- **Add a study from a file** (in Settings): see [Studies](#studies).
- **Lichess studies** (in Settings): paste a study link to add it. Unlisted and private studies
  need a personal token with only the `study:read` permission.
- Keyboard: `Space` start or continue, `H` hint, `R` retry, `N` next.

Progress is kept in the browser, separately for each browser. Use a backup to move it.

## Requirements

Docker with Compose. Node.js is not needed on the host.

## Run

```bash
docker compose up --build    # dev server: http://localhost:5173
docker compose down          # stop
```

The server only accepts connections from this computer. It is made for desktop browsers.

## Development

```bash
docker compose run --rm dev npm run typecheck       # tsc --noEmit
docker compose run --rm dev npm test                # vitest run
docker compose run --rm dev npm run test:watch      # vitest in watch mode
docker compose run --rm dev npm run build           # production build (type-checks first)
docker compose run --rm dev npm run format          # prettier --write .
docker compose run --rm dev npm install <package>   # add a dependency
```

After pulling changes to the dependencies, run `docker compose down -v` and then
`docker compose up --build`.

## Studies

The studies are the `.pgn` files in `src/data/studies/`: Caro-Kann, Slav, Opening Traps and any
you add.

**Add one:** open Settings, choose the side you play, then **Add PGN file**. The file is copied
into `src/data/studies/` unchanged and joins the drill pool. It never replaces an existing file.
Commit it with git to keep it. The side applies only to chapters without an `[Orientation]` tag.

You can also copy a file into the folder by hand. Then tick it in Settings to add it to the drill
pool. Name it `something.black.pgn` if you play Black and it has no `[Orientation]` tags.

**Remove one:** delete its file.

## Docs

- [Technical plan](docs/technical_plan.md): architecture, trainer rules and milestones.

## Licence

chessground and chessops are GPL-3.0-or-later, so this app is too. Keep the repository private, or
add a GPL-3.0 `LICENSE` file before making it public.
