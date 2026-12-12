import { describe, expect, it } from 'vitest';
import { loadStudy } from '../src/core/pgn/loadStudy';
import { createTrainer, nextMoves, reduce } from '../src/core/trainer/trainer';
import type { Chapter, TrainerState } from '../src/core/types';
import { bundledStudies } from '../src/data/studies';

const loaded = bundledStudies.map(({ id, title, pgn }) => loadStudy(id, title, pgn));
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
  it('load without errors and with every chapter', () => {
    expect(loaded.flatMap((result) => result.errors)).toEqual([]);
    expect(loaded.map(({ study }) => [study.id, study.chapters.length])).toEqual([
      ['caro', 23],
      ['slav', 22],
      ['traps', 24],
    ]);
  });

  it('have moves, a student side and a unique key in every chapter', () => {
    for (const chapter of chapters) {
      expect(chapter.mainlineLength, chapter.name).toBeGreaterThan(0);
      expect(['white', 'black']).toContain(chapter.orientation);
    }
    expect(new Set(chapters.map((chapter) => chapter.key)).size).toBe(chapters.length);
  });

  it('can be completed by playing the main line', () => {
    for (const chapter of chapters) {
      const end = playThrough(chapter, () => {});
      expect([end.phase, end.mistakes], chapter.name).toEqual(['done', 0]);
    }
  });

  it('answer every known wrong move with its own comment', () => {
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
