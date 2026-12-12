import { parseUci } from 'chessops';
import { chessgroundDests, chessgroundMove } from 'chessops/compat';
import { makeFen } from 'chessops/fen';
import type { Color, Shape, TrainerState } from '../types';
import { landingSquare, positionFromFen } from '../util/position';
import { nextMoves } from './trainer';

export interface ViewShape {
  readonly orig: string;
  readonly dest?: string;
  readonly brush: Shape['color'];
}

export interface BoardView {
  readonly fen: string;
  readonly orientation: Color;
  readonly turnColor: Color;
  readonly movableColor: Color | undefined;
  readonly dests: ReadonlyMap<string, readonly string[]>;
  readonly lastMove?: readonly [string, string];
  readonly check: boolean;
  readonly shapes: readonly ViewShape[];
}

export interface PositionInput {
  readonly fen: string;
  readonly orientation: Color;
  readonly lastMoveUci?: string | undefined;
  readonly shapes?: readonly Shape[];
  readonly movableColor?: Color | undefined;
}

export function boardView(state: TrainerState): BoardView {
  const { chapter, phase } = state;
  return positionView({
    fen: viewFen(state),
    orientation: chapter.orientation,
    lastMoveUci: phase === 'wrong' ? state.feedback?.uci : state.path.at(-1)?.uci,
    shapes: shapesFor(state),
    movableColor: phase === 'studentToMove' ? chapter.orientation : undefined,
  });
}

/** While a move is wrong the piece stays where it was put, until the takeback. */
export function viewFen(state: TrainerState): string {
  const move = state.phase === 'wrong' && state.feedback ? parseUci(state.feedback.uci) : undefined;
  if (!move) return state.fen;
  const position = positionFromFen(state.fen);
  position.play(move);
  return makeFen(position.toSetup());
}

/** Board data for one position. The FEN must be valid, as the loader's FENs are. */
export function positionView(input: PositionInput): BoardView {
  const position = positionFromFen(input.fen);
  const move = input.lastMoveUci ? parseUci(input.lastMoveUci) : undefined;
  const [from, to] = move ? chessgroundMove(move) : [];

  return {
    fen: input.fen,
    orientation: input.orientation,
    turnColor: position.turn,
    movableColor: input.movableColor,
    dests: chessgroundDests(position),
    ...(from && to ? { lastMove: [from, to] as const } : {}),
    check: position.isCheck(),
    shapes: (input.shapes ?? []).map(toViewShape),
  };
}

function shapesFor(state: TrainerState): Shape[] {
  // Comment arrows often give the answer away, so Drill mode holds them back.
  const notesVisible = state.mode === 'learn' || state.hintLevel >= 2 || state.phase === 'done';
  const node = state.path.at(-1);
  const { feedback } = state;

  if (state.phase === 'wrong' && feedback) {
    const known = nextMoves(state).find((child) => child.uci === feedback.uci);
    const noteShapes = notesVisible ? (known?.shapes ?? []) : [];
    return [...noteShapes, ...flash('red', state.fen, feedback.uci)];
  }

  const noteShapes = notesVisible ? (node ? node.shapes : state.chapter.introShapes) : [];
  if (feedback?.kind !== 'correct') return [...noteShapes];
  const fenBefore = state.path.at(-2)?.fenAfter ?? state.chapter.startFen;
  return [...noteShapes, ...flash('green', fenBefore, feedback.uci)];
}

function flash(color: 'red' | 'green', fenBefore: string, uci: string): Shape[] {
  const square = landingSquare(fenBefore, uci);
  return square ? [{ color, from: square, to: square }] : [];
}

function toViewShape({ color, from, to }: Shape): ViewShape {
  return from === to ? { orig: from, brush: color } : { orig: from, dest: to, brush: color };
}
