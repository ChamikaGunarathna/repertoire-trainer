import { Chessground } from '@lichess-org/chessground';
import type { Config } from '@lichess-org/chessground/config';
import type { Key } from '@lichess-org/chessground/types';
import '@lichess-org/chessground/assets/chessground.base.css';
import '@lichess-org/chessground/assets/chessground.brown.css';
import '@lichess-org/chessground/assets/chessground.cburnett.css';
import '../styles/board.css';
import type { BoardView } from '../core/trainer/view';
import { toDrawShapes } from './shapes';

export interface BoardHandle {
  render(view: BoardView): void;
}

/** The element must already have its size in the page: chessground measures it on creation. */
export function createBoard(element: HTMLElement): BoardHandle {
  const ground = Chessground(element, {
    movable: { free: false, showDests: true, rookCastle: true },
    premovable: { enabled: false },
    highlight: { lastMove: true, check: true },
    drawable: { enabled: true, visible: true },
  });

  return {
    render(view) {
      // An explicit undefined colour is how chessground is told that nobody may move.
      const movable = {
        color: view.movableColor,
        dests: view.dests as Map<Key, Key[]>,
      } as NonNullable<Config['movable']>;

      ground.set({
        fen: view.fen,
        orientation: view.orientation,
        turnColor: view.turnColor,
        check: view.check,
        lastMove: (view.lastMove ?? []) as Key[],
        movable,
        drawable: { autoShapes: toDrawShapes(view.shapes) },
      });
    },
  };
}
