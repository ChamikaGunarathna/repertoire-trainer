import { parseComment } from 'chessops/pgn';
import { makeSquare } from 'chessops';
import type { Shape } from '../types';

export interface CommentContent {
  readonly text: string;
  readonly shapes: readonly Shape[];
}

export function readComments(parts: readonly string[]): CommentContent {
  const { text, shapes } = parseComment(parts.join(' '));
  return {
    text: text.replace(/\s+/g, ' ').trim(),
    shapes: shapes.map(({ color, from, to }) => ({
      color,
      from: makeSquare(from),
      to: makeSquare(to),
    })),
  };
}
