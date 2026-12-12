import type { DrawShape } from '@lichess-org/chessground/draw';
import type { Key } from '@lichess-org/chessground/types';
import type { ViewShape } from '../core/trainer/view';

export function toDrawShapes(shapes: readonly ViewShape[]): DrawShape[] {
  return shapes.map(({ orig, dest, brush }) => ({
    orig: orig as Key,
    brush,
    ...(dest ? { dest: dest as Key } : {}),
  }));
}
