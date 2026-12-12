import { describe, expect, it } from 'vitest';
import { knightPath } from '../src/board/knightArrows';

type Point = readonly [number, number];

// A straight arrow as the board library draws it: from a square's centre, stopping short.
const arrow = (dx: number, dy: number, gap = 10 / 64): [Point, Point] => {
  const keep = 1 - gap / Math.hypot(dx, dy);
  return [
    [0.5, 0.5],
    [0.5 + dx * keep, 0.5 + dy * keep],
  ];
};

const rounded = (points: readonly Point[] | undefined) =>
  points?.map(([x, y]) => [Number(x.toFixed(4)), Number(y.toFixed(4))]);

describe('knightPath', () => {
  const gap = 10 / 64;

  it.each([
    [1, 2],
    [-1, 2],
    [1, -2],
    [-1, -2],
  ])('goes two squares up or down first for %i, %i', (dx, dy) => {
    expect(rounded(knightPath(...arrow(dx, dy)))).toEqual(
      rounded([
        [0.5, 0.5 + dy],
        [0.5 + dx - Math.sign(dx) * gap, 0.5 + dy],
      ]),
    );
  });

  it.each([
    [2, 1],
    [-2, 1],
    [2, -1],
    [-2, -1],
  ])('goes two squares sideways first for %i, %i', (dx, dy) => {
    expect(rounded(knightPath(...arrow(dx, dy)))).toEqual(
      rounded([
        [0.5 + dx, 0.5],
        [0.5 + dx, 0.5 + dy - Math.sign(dy) * gap],
      ]),
    );
  });

  it('handles the shorter arrows drawn when several meet on a square', () => {
    expect(knightPath(...arrow(1, 2, 20 / 64))).toBeDefined();
  });

  it.each([
    [0, 2],
    [2, 2],
    [1, 1],
    [1, 3],
    [2, 4],
    [3, 2],
  ])('leaves other arrows straight: %i, %i', (dx, dy) => {
    expect(knightPath(...arrow(dx, dy))).toBeUndefined();
  });
});
