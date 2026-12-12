import { describe, expect, it } from 'vitest';
import { chapterKey, recordRun, runResult } from '../src/core/stats/stats';
import type { ChapterStats } from '../src/core/types';
import { fnv1a } from '../src/core/util/hash';

describe('chapter key', () => {
  it('hashes with 32-bit FNV-1a', () => {
    expect(['', 'a', 'foobar'].map(fnv1a)).toEqual(['811c9dc5', 'e40c292c', 'bf9cf968']);
  });

  it('is built from the study, name and main line', () => {
    expect(chapterKey('caro', 'Advance', ['e2e4', 'c7c6'])).toBe(
      `caro:${fnv1a('Advance|e2e4 c7c6')}`,
    );
  });
});

describe('run results', () => {
  it('ranks mistakes above hints above clean', () => {
    expect(runResult({ mistakes: 1, hintsUsed: 2 })).toBe('mistakes');
    expect(runResult({ mistakes: 0, hintsUsed: 2 })).toBe('hints');
    expect(runResult({ mistakes: 0, hintsUsed: 0 })).toBe('clean');
  });

  it('counts runs and keeps the last five results, newest last', () => {
    let stats: ChapterStats | undefined;
    const results = ['mistakes', 'clean', 'clean', 'clean', 'clean', 'hints'] as const;
    results.forEach((result, index) => (stats = recordRun(stats, result, 1000 + index)));
    expect(stats).toEqual({
      runs: 6,
      cleanRuns: 4,
      lastRunAt: 1005,
      recent: ['clean', 'clean', 'clean', 'clean', 'hints'],
    });
  });
});
