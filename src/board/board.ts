import { Chessground } from '@lichess-org/chessground';
import type { Config } from '@lichess-org/chessground/config';
import type { Key } from '@lichess-org/chessground/types';
import '@lichess-org/chessground/assets/chessground.base.css';
import '@lichess-org/chessground/assets/chessground.brown.css';
import '@lichess-org/chessground/assets/chessground.cburnett.css';
import '../styles/board.css';
import type { BoardView } from '../core/trainer/view';
import type { PromotionRole } from '../core/types';
import { bendKnightArrows } from './knightArrows';
import { showPromotionPicker } from './promotion';
import { toDrawShapes } from './shapes';

export interface BoardHandle {
  render(view: BoardView): void;
  /** True while the promotion picker is open. */
  isPicking(): boolean;
}

export type MoveListener = (orig: string, dest: string, promotion?: PromotionRole) => void;

/** The element must already have its size in the page: chessground measures it on creation. */
export function createBoard(element: HTMLElement, onMove: MoveListener): BoardHandle {
  const groundElement = document.createElement('div');
  groundElement.className = 'ground';
  element.append(groundElement);

  let shown: BoardView | undefined;
  let closePicker: (() => void) | undefined;

  const ground = Chessground(groundElement, {
    movable: {
      free: false,
      showDests: true,
      rookCastle: true,
      events: { after: (orig, dest) => moved(orig, dest) },
    },
    premovable: { enabled: false },
    highlight: { lastMove: true, check: true },
    drawable: { enabled: true, visible: true },
  });
  bendKnightArrows(groundElement);

  const moved = (orig: Key, dest: Key): void => {
    const piece = ground.state.pieces.get(dest);
    const lastRank = dest[1] === '1' || dest[1] === '8';
    if (piece?.role !== 'pawn' || !lastRank) return onMove(orig, dest);
    closePicker = showPromotionPicker(
      element,
      piece.color,
      (role) => onMove(orig, dest, role),
      () => shown && render(shown),
    );
  };

  const render = (view: BoardView): void => {
    shown = view;
    closePicker?.();
    // The page can shift around the board, which would leave the cached position stale.
    ground.state.dom.bounds.clear();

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
  };

  return { render, isPicking: () => element.querySelector('.promotion') !== null };
}
