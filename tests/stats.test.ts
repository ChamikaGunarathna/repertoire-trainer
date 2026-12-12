import { describe, expect, it } from 'vitest';
import { chapterKey } from '../src/core/stats/stats';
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
