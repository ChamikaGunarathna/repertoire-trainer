import { describe, expect, it } from 'vitest';
import { loadStudy } from '../src/core/pgn/loadStudy';
import { bundledStudies } from '../src/data/studies';

const loaded = bundledStudies.map(({ id, title, pgn }) => loadStudy(id, title, pgn));

describe('bundled studies', () => {
  it('load without errors and with every chapter', () => {
    expect(loaded.flatMap((result) => result.errors)).toEqual([]);
    expect(loaded.map(({ study }) => [study.id, study.chapters.length])).toEqual([
      ['caro', 23],
      ['slav', 22],
      ['traps', 24],
    ]);
  });

  it('have moves, a student side and a unique key in every chapter', () => {
    const chapters = loaded.flatMap(({ study }) => study.chapters);
    for (const chapter of chapters) {
      expect(chapter.mainlineLength, chapter.name).toBeGreaterThan(0);
      expect(['white', 'black']).toContain(chapter.orientation);
    }
    expect(new Set(chapters.map((chapter) => chapter.key)).size).toBe(chapters.length);
  });
});
