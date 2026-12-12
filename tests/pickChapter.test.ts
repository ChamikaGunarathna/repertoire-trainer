import { describe, expect, it } from 'vitest';
import { loadStudy } from '../src/core/pgn/loadStudy';
import { pickChapter } from '../src/core/scheduler/pickChapter';
import { mulberry32 } from '../src/core/util/rng';

const pgn = ['e4', 'd4', 'c4', 'b3']
  .map((move) => `[ChapterName "${move}"]\n\n1. ${move} *\n`)
  .join('\n');
const pool = loadStudy('t', 'T', pgn).study.chapters;
const keys = pool.map((chapter) => chapter.key);

function picks(chapters: typeof pool, lastKeys: readonly string[], seed = 7): string[] {
  const rng = mulberry32(seed);
  return Array.from({ length: 50 }, () => pickChapter(chapters, rng, lastKeys)?.name ?? '');
}

describe('pickChapter', () => {
  it('skips the last two chapters played', () => {
    expect(new Set(picks(pool, keys.slice(0, 2)))).toEqual(new Set(['c4', 'b3']));
  });

  it('skips nothing in a pool of three or fewer', () => {
    expect(new Set(picks(pool.slice(0, 3), keys.slice(0, 2)))).toEqual(new Set(['e4', 'd4', 'c4']));
  });

  it('is repeatable with the same seed', () => {
    expect(picks(pool, [])).toEqual(picks(pool, []));
  });

  it('returns nothing for an empty pool', () => {
    expect(pickChapter([], () => 0, [])).toBeUndefined();
  });
});
