import { describe, expect, it } from 'vitest';
import { loadStudy } from '../src/core/pgn/loadStudy';
import { soundCues } from '../src/core/trainer/sound';
import { createTrainer, nextMoves, reduce } from '../src/core/trainer/trainer';
import type { Action, SoundCue, TrainerState } from '../src/core/types';

// Both sides castle, capture and give check, and the line ends with mate.
const PGN = '1. e4 e5 2. Bc4 Nc6 3. Nf3 Nf6 4. O-O Nxe4 5. Bxf7+ Kxf7 6. d3 *';

function start(pgn = PGN): TrainerState {
  const [chapter] = loadStudy('t', 't', pgn).study.chapters;
  if (!chapter) throw new Error('no chapter');
  return reduce(createTrainer(chapter, 'learn', { opponentVaries: false }), { type: 'begin' });
}

function nextAction(state: TrainerState): Action {
  if (state.phase === 'opponentToMove') return { type: 'opponentMove', rng: () => 0 };
  return { type: 'studentMove', uci: nextMoves(state)[0]?.uci ?? '' };
}

/** Plays the main line and lists what is heard at each move. */
function heard(pgn: string): (readonly SoundCue[])[] {
  let state = start(pgn);
  const cues = [];
  while (state.phase !== 'done') {
    const next = reduce(state, nextAction(state));
    cues.push(soundCues(state, next));
    state = next;
  }
  return cues;
}

describe('soundCues', () => {
  it('tells moves, captures, castling and checks apart, and marks the end', () => {
    expect(heard(PGN)).toEqual([
      ['move'],
      ['move'],
      ['move'],
      ['move'],
      ['move'],
      ['move'],
      ['castle'],
      ['capture'],
      ['check'],
      ['capture'],
      ['move', 'done'],
    ]);
  });

  it('sounds a wrong move once, and stays silent for the takeback', () => {
    const state = start();
    const wrong = reduce(state, { type: 'studentMove', uci: 'd2d4' });
    expect(soundCues(state, wrong)).toEqual(['wrong']);
    expect(soundCues(wrong, reduce(wrong, { type: 'takeback' }))).toEqual([]);
  });

  it('is silent for hints, ignored actions and restarts', () => {
    const state = start();
    const played = reduce(state, nextAction(state));
    for (const [from, action] of [
      [state, { type: 'hint' }],
      [state, { type: 'takeback' }],
      [played, { type: 'restart' }],
    ] as const) {
      expect(soundCues(from, reduce(from, action))).toEqual([]);
    }
  });
});
