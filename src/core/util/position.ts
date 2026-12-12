import { kingCastlesTo, makeSquare, parseUci } from 'chessops';
import { Chess, castlingSide, normalizeMove } from 'chessops/chess';
import { parseFen } from 'chessops/fen';
import type { NormalMove } from 'chessops';

/** The FEN must be valid, as the loader's FENs are. */
export function positionFromFen(fen: string): Chess {
  return Chess.fromSetup(parseFen(fen).unwrap()).unwrap();
}

/** Reads a UCI move in either castling form. Returns undefined if it is not legal here. */
export function legalMove(position: Chess, uci: string): NormalMove | undefined {
  const parsed = parseUci(uci);
  if (!parsed || !('from' in parsed)) return undefined;
  const move = normalizeMove(position, parsed) as NormalMove;
  return position.isLegal(move) ? move : undefined;
}

/** The square the moved piece ends up on: for castling, where the king goes. */
export function landingSquare(fenBefore: string, uci: string): string | undefined {
  const position = positionFromFen(fenBefore);
  const move = legalMove(position, uci);
  if (!move) return undefined;
  const side = castlingSide(position, move);
  return makeSquare(side ? kingCastlesTo(position.turn, side) : move.to);
}
