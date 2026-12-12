import { describe, expect, it } from 'vitest';
import { loadStudy } from '../src/core/pgn/loadStudy';
import { hintView } from '../src/core/trainer/hints';
import { createTrainer, reduce } from '../src/core/trainer/trainer';
import type { Mode, TrainerState } from '../src/core/types';
import pgn from './fixtures/trainer.pgn?raw';

const [white, ends, castling] = loadStudy('t', 'T', pgn).study.chapters;

function start(mode: Mode, chapter = white): TrainerState {
  if (!chapter) throw new Error('missing fixture chapter');
  return reduce(createTrainer(chapter, mode, { opponentVaries: false }), { type: 'begin' });
}

function levels(state: TrainerState) {
  return Array.from({ length: 4 }, () => {
    const view = hintView(state);
    state = reduce(state, { type: 'hint' });
    return view;
  });
}

const arrow = { from: 'e2', to: 'e4' };

describe('hintView', () => {
  it('reveals square, then note, then arrow in Drill mode', () => {
    expect(levels(start('drill'))).toEqual([
      { showPrompt: false },
      { showPrompt: false, highlightFrom: 'e2' },
      { showPrompt: true, highlightFrom: 'e2' },
      { showPrompt: true, highlightFrom: 'e2', arrow },
    ]);
  });

  it('reveals square, then arrow in Learn mode, where the note already shows', () => {
    expect(levels(start('learn'))).toEqual([
      { showPrompt: true },
      { showPrompt: true, highlightFrom: 'e2' },
      { showPrompt: true, highlightFrom: 'e2', arrow },
      { showPrompt: true, highlightFrom: 'e2', arrow },
    ]);
  });

  it('points a castling arrow at where the king goes', () => {
    const state = reduce(reduce(start('learn', castling), { type: 'hint' }), { type: 'hint' });
    expect(hintView(state).arrow).toEqual({ from: 'e1', to: 'g1' });
  });

  it('shows nothing on the board when it is not the student to move', () => {
    expect(hintView(start('drill', ends))).toEqual({ showPrompt: false });
  });
});
