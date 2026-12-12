import { describe, expect, it } from 'vitest';
import { loadStudyFile } from '../src/core/pgn/studyFiles';
import { createTrainer, nextMoves, reduce } from '../src/core/trainer/trainer';
import type { Chapter, TrainerState } from '../src/core/types';
import { bundledStudies } from '../src/data/studies';

const loaded = bundledStudies.map(loadStudyFile);
// Study files are not in git, so a fresh copy of the repository has none. The checks on the
// owner's studies run wherever those files are.
const CHAPTERS: Readonly<Record<string, number>> = { caro: 23, slav: 22, traps: 24 };
const originals = loaded.filter(({ study }) => study.id in CHAPTERS);
const chapters = loaded.flatMap(({ study }) => study.chapters);

/** Plays the main line, calling `visit` each time it is the student's turn. */
function playThrough(chapter: Chapter, visit: (state: TrainerState) => void): TrainerState {
  let state = reduce(createTrainer(chapter, 'learn', { opponentVaries: false }), { type: 'begin' });
  while (state.phase === 'studentToMove' || state.phase === 'opponentToMove') {
    if (state.phase === 'studentToMove') visit(state);
    const uci = nextMoves(state)[0]?.uci ?? '';
    state = reduce(
      state,
      state.phase === 'studentToMove'
        ? { type: 'studentMove', uci }
        : { type: 'opponentMove', rng: () => 0 },
    );
  }
  return state;
}

describe('bundled studies', () => {
  it.skipIf(originals.length === 0)(
    'load the original studies without errors and with every chapter',
    () => {
      expect(originals.flatMap((result) => result.errors)).toEqual([]);
      for (const { study } of originals) {
        expect(study.chapters.length, study.id).toBe(CHAPTERS[study.id]);
      }
    },
  );

  it('have something to drill in every file, under its own id', () => {
    for (const { study } of loaded) {
      expect(
        study.chapters.some((chapter) => chapter.mainlineLength > 0),
        study.title,
      ).toBe(true);
    }
    expect(new Set(loaded.map(({ study }) => study.id)).size).toBe(loaded.length);
  });

  it('have moves and a unique key in every original chapter', () => {
    const original = originals.flatMap(({ study }) => study.chapters);
    for (const chapter of original) {
      expect(chapter.mainlineLength, chapter.name).toBeGreaterThan(0);
    }
    expect(new Set(original.map((chapter) => chapter.key)).size).toBe(original.length);
  });

  it('can be completed by playing the main line', () => {
    for (const chapter of chapters.filter((item) => item.mainlineLength > 0)) {
      const end = playThrough(chapter, () => {});
      expect([end.phase, end.mistakes], chapter.name).toEqual(['done', 0]);
    }
  });

  it.skipIf(originals.length === 0)('answer every known wrong move with its own comment', () => {
    let checked = 0;
    for (const chapter of chapters) {
      playThrough(chapter, (state) => {
        for (const side of nextMoves(state).slice(1)) {
          const { feedback } = reduce(state, { type: 'studentMove', uci: side.uci });
          expect(feedback?.kind, chapter.name).toBe('knownWrong');
          if (side.comment) expect(feedback?.text).toBe(side.comment);
          checked++;
        }
      });
    }
    expect(checked).toBeGreaterThan(0);
  });
});
