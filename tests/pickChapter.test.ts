import { describe, expect, it } from 'vitest';
import { MAX_STALENESS, MISTAKE_WEIGHT, STALENESS_STEP_DAYS, UNSEEN_WEIGHT } from '../src/config';
import { loadStudy } from '../src/core/pgn/loadStudy';
import { chapterWeight, pickChapter, poolChapters } from '../src/core/scheduler/pickChapter';
import type { ChapterStats, RunResult, Settings, Stats } from '../src/core/types';
import { mulberry32 } from '../src/core/util/rng';

const NOW = 1_800_000_000_000;
const DAY = 24 * 60 * 60 * 1000;

const pgn = ['e4', 'd4', 'c4', 'b3']
  .map((move) => `[ChapterName "${move}"]\n\n1. ${move} *\n`)
  .join('\n');
const study = loadStudy('t', 'T', pgn).study;
const pool = study.chapters;
const keys = pool.map((chapter) => chapter.key);

const ran = (recent: RunResult[], daysAgo = 0): ChapterStats => ({
  runs: recent.length,
  cleanRuns: recent.filter((result) => result === 'clean').length,
  lastRunAt: NOW - daysAgo * DAY,
  recent,
});

function picks(
  chapters: typeof pool,
  lastKeys: readonly string[],
  stats: Stats = {},
  count = 50,
): string[] {
  const rng = mulberry32(7);
  return Array.from(
    { length: count },
    () => pickChapter(chapters, stats, NOW, rng, lastKeys)?.name ?? '',
  );
}

describe('chapterWeight', () => {
  it('favours unseen chapters over ones just run cleanly', () => {
    expect(chapterWeight(undefined, NOW)).toBe(UNSEEN_WEIGHT);
    expect(chapterWeight(ran(['clean']), NOW)).toBe(1);
  });

  it('adds weight for recent mistakes and hints', () => {
    expect(chapterWeight(ran(['mistakes', 'mistakes', 'hints', 'clean']), NOW)).toBe(
      1 + 2 * MISTAKE_WEIGHT + 1,
    );
  });

  it('grows with time since the last run, up to a limit', () => {
    expect(chapterWeight(ran(['clean'], STALENESS_STEP_DAYS), NOW)).toBe(2);
    expect(chapterWeight(ran(['clean'], 365), NOW)).toBe(MAX_STALENESS);
    expect(chapterWeight(ran(['clean'], -1), NOW)).toBe(1);
  });
});

describe('pickChapter', () => {
  it('skips the last two chapters played', () => {
    expect(new Set(picks(pool, keys.slice(0, 2)))).toEqual(new Set(['c4', 'b3']));
  });

  it('skips nothing in a pool of three or fewer', () => {
    expect(new Set(picks(pool.slice(0, 3), keys.slice(0, 2)))).toEqual(new Set(['e4', 'd4', 'c4']));
  });

  it('picks a chapter with mistakes far more often than clean ones', () => {
    const stats = Object.fromEntries(keys.map((key) => [key, ran(['clean'])]));
    stats[keys[0] ?? ''] = ran(['mistakes', 'mistakes', 'mistakes']);
    const share = picks(pool, [], stats, 1000).filter((name) => name === 'e4').length / 1000;
    // Weights are 7, 1, 1, 1.
    expect(share).toBeGreaterThan(0.64);
    expect(share).toBeLessThan(0.76);
  });

  it('is repeatable with the same seed', () => {
    expect(picks(pool, [])).toEqual(picks(pool, []));
  });

  it('returns nothing for an empty pool', () => {
    expect(pickChapter([], {}, NOW, () => 0, [])).toBeUndefined();
  });
});

describe('poolChapters', () => {
  const settings: Settings = {
    mode: 'drill',
    poolStudyIds: ['t'],
    side: 'both',
    opponentVaries: false,
    sound: true,
  };
  const black = loadStudy('b', 'B', '[Orientation "black"]\n\n1. e4 e5 *').study;

  it('keeps the chosen studies and the chosen side', () => {
    expect(poolChapters([study, black], settings)).toHaveLength(4);
    expect(poolChapters([study, black], { ...settings, poolStudyIds: ['t', 'b'] })).toHaveLength(5);
    expect(
      poolChapters([study, black], { ...settings, poolStudyIds: ['t', 'b'], side: 'black' }),
    ).toEqual(black.chapters);
    expect(poolChapters([study, black], { ...settings, side: 'black' })).toEqual([]);
  });
});
