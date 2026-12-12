import { makeUci, roleToChar } from 'chessops';
import type { Action, Chapter, Mode, MoveNode, PromotionRole, TrainerState } from '../types';
import { legalMove, positionFromFen } from '../util/position';

const CORRECT_TEXT = 'Correct!';
const WRONG_TEXT = 'Not the move here. Try again.';

export function createTrainer(
  chapter: Chapter,
  mode: Mode,
  options: { readonly opponentVaries: boolean },
): TrainerState {
  return {
    chapter,
    mode,
    path: [],
    fen: chapter.startFen,
    phase: 'intro',
    feedback: null,
    hintLevel: 0,
    mistakes: 0,
    hintsUsed: 0,
    opponentVaries: options.opponentVaries,
  };
}

/** Returns the same object when the action does not fit the current phase. */
export function reduce(state: TrainerState, action: Action): TrainerState {
  switch (action.type) {
    case 'begin':
      return state.phase === 'intro' ? begin(state) : state;
    case 'studentMove':
      return state.phase === 'studentToMove' ? studentMove(state, action.uci) : state;
    case 'opponentMove':
      return state.phase === 'opponentToMove' ? opponentMove(state, action.rng) : state;
    case 'takeback':
      return state.phase === 'wrong' ? { ...state, phase: 'studentToMove' } : state;
    case 'hint':
      return state.phase === 'studentToMove' ? hint(state) : state;
    case 'restart':
      return createTrainer(state.chapter, state.mode, state);
  }
}

/** The moves the PGN knows from here; the first is the main line. */
export function nextMoves(state: TrainerState): readonly MoveNode[] {
  return state.path.at(-1)?.children ?? state.chapter.root;
}

/** The note for the current position: the last move's comment, or the chapter intro. */
export function positionNote(state: TrainerState): string {
  const node = state.path.at(-1);
  return node ? node.comment : state.chapter.intro;
}

/** The ply the current line ends on, which a varied opponent can move away from the main line's. */
export function lineEndPly(state: TrainerState): number {
  let node = state.path.at(-1) ?? state.chapter.root[0];
  while (node?.children[0]) node = node.children[0];
  return node?.ply ?? 0;
}

export function boardUci(orig: string, dest: string, promotion?: PromotionRole): string {
  return `${orig}${dest}${promotion ? roleToChar(promotion) : ''}`;
}

function begin(state: TrainerState): TrainerState {
  const first = state.chapter.root[0];
  if (!first) return { ...state, phase: 'done' };
  const studentStarts = first.mover === state.chapter.orientation;
  return { ...state, phase: studentStarts ? 'studentToMove' : 'opponentToMove' };
}

function studentMove(state: TrainerState, uci: string): TrainerState {
  const move = legalMove(positionFromFen(state.fen), uci);
  if (!move) return state;
  const played = makeUci(move);
  const [expected, ...others] = nextMoves(state);

  if (expected?.uci === played) {
    return {
      ...state,
      path: [...state.path, expected],
      fen: expected.fenAfter,
      phase: expected.children.length ? 'opponentToMove' : 'done',
      hintLevel: 0,
      feedback: { kind: 'correct', text: CORRECT_TEXT, uci: played },
    };
  }

  const known = others.find((node) => node.uci === played);
  return {
    ...state,
    phase: 'wrong',
    mistakes: state.mistakes + 1,
    feedback: {
      kind: known ? 'knownWrong' : 'wrong',
      text: known?.comment || WRONG_TEXT,
      uci: played,
    },
  };
}

function opponentMove(state: TrainerState, rng: () => number): TrainerState {
  const options = nextMoves(state);
  const node = options[state.opponentVaries ? Math.floor(rng() * options.length) : 0];
  if (!node) return state;
  return {
    ...state,
    path: [...state.path, node],
    fen: node.fenAfter,
    phase: node.children.length ? 'studentToMove' : 'done',
    hintLevel: 0,
    feedback: null,
  };
}

function hint(state: TrainerState): TrainerState {
  if (state.hintLevel === 3) return state;
  const hintLevel = (state.hintLevel + 1) as 1 | 2 | 3;
  return { ...state, hintLevel, hintsUsed: state.hintsUsed + 1 };
}
