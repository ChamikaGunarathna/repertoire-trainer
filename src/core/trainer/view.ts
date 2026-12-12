import { parseUci } from 'chessops';
import { Chess } from 'chessops/chess';
import { chessgroundDests, chessgroundMove } from 'chessops/compat';
import { parseFen } from 'chessops/fen';
import type { Color, Shape } from '../types';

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

/** Board data for one position. The FEN must be valid, as the loader's FENs are. */
export function positionView(input: PositionInput): BoardView {
  const position = Chess.fromSetup(parseFen(input.fen).unwrap()).unwrap();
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

function toViewShape({ color, from, to }: Shape): ViewShape {
  return from === to ? { orig: from, brush: color } : { orig: from, dest: to, brush: color };
}
