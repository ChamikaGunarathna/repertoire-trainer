import { describe, expect, it } from 'vitest';
import { loadStudy } from '../src/core/pgn/loadStudy';
import {
  boardUci,
  createTrainer,
  lineEndPly,
  positionNote,
  reduce,
} from '../src/core/trainer/trainer';
import type { Action, TrainerState } from '../src/core/types';
import { mulberry32 } from '../src/core/util/rng';
import pgn from './fixtures/trainer.pgn?raw';

const [white, ends, castling, promotion, varied] = loadStudy('t', 'T', pgn).study.chapters;

function start(chapter = white, opponentVaries = false): TrainerState {
  if (!chapter) throw new Error('missing fixture chapter');
  return reduce(createTrainer(chapter, 'learn', { opponentVaries }), { type: 'begin' });
}

const play = (state: TrainerState, uci: string) => reduce(state, { type: 'studentMove', uci });
const reply = (state: TrainerState, rng = () => 0) => reduce(state, { type: 'opponentMove', rng });

describe('trainer', () => {
  it('starts in the intro, then gives the turn to the right side', () => {
    expect(createTrainer(start().chapter, 'learn', { opponentVaries: false }).phase).toBe('intro');
    expect(start(white).phase).toBe('studentToMove');
    expect(start(ends).phase).toBe('opponentToMove');
  });

  it('accepts the main line and plays the reply', () => {
    const moved = play(start(), 'e2e4');
    expect(moved).toMatchObject({ phase: 'opponentToMove', mistakes: 0 });
    expect(moved.feedback).toMatchObject({ kind: 'correct', uci: 'e2e4' });

    const replied = reply(moved);
    expect(replied).toMatchObject({ phase: 'studentToMove', feedback: null });
    expect(positionNote(replied)).toBe('Now develop.');
  });

  it('shows the side line comment for a known wrong move and keeps the position', () => {
    const before = start();
    const after = play(before, 'd2d4');
    expect(after).toMatchObject({ phase: 'wrong', mistakes: 1, fen: before.fen });
    expect(after.feedback).toMatchObject({ kind: 'knownWrong', text: 'Not d4 here.' });
  });

  it('uses the default message for other moves, and for a side line without a comment', () => {
    expect(play(start(), 'a2a3').feedback).toMatchObject({
      kind: 'wrong',
      text: 'Not the move here. Try again.',
    });
    expect(play(start(), 'c2c4').feedback).toMatchObject({
      kind: 'knownWrong',
      text: 'Not the move here. Try again.',
    });
  });

  it('returns to the student after a takeback, keeping the feedback', () => {
    const back = reduce(play(start(), 'a2a3'), { type: 'takeback' });
    expect(back.phase).toBe('studentToMove');
    expect(back.feedback?.kind).toBe('wrong');
    expect(play(back, 'e2e4').feedback?.kind).toBe('correct');
  });

  it('ignores illegal moves and actions that do not fit the phase', () => {
    const state = start();
    const unfit: Action[] = [
      { type: 'begin' },
      { type: 'takeback' },
      { type: 'opponentMove', rng: () => 0 },
      { type: 'studentMove', uci: 'e2e5' },
    ];
    for (const action of unfit) expect(reduce(state, action)).toBe(state);
  });

  it('counts each hint level once per move', () => {
    let state = start();
    for (let i = 0; i < 4; i++) state = reduce(state, { type: 'hint' });
    expect(state).toMatchObject({ hintLevel: 3, hintsUsed: 3 });

    state = reduce(play(state, 'a2a3'), { type: 'takeback' });
    expect(state.hintLevel).toBe(3);

    state = reply(play(state, 'e2e4'));
    expect(state).toMatchObject({ hintLevel: 0, hintsUsed: 3 });
    expect(reduce(state, { type: 'hint' }).hintsUsed).toBe(4);
  });

  it('finishes on the last student move or the last opponent move', () => {
    const studentLast = play(reply(play(start(), 'e2e4')), 'g1f3');
    expect(studentLast.phase).toBe('done');
    expect(positionNote(studentLast)).toBe('Summary.');

    const opponentLast = reply(play(reply(start(ends)), 'e7e5'));
    expect(opponentLast.phase).toBe('done');
  });

  it('accepts castling as a king step or as king takes rook', () => {
    for (const uci of ['e1g1', 'e1h1']) {
      expect(play(start(castling), uci).feedback?.kind).toBe('correct');
    }
  });

  it('tells promotion pieces apart', () => {
    expect(play(start(promotion), boardUci('a7', 'a8', 'knight')).phase).toBe('done');
    expect(play(start(promotion), boardUci('a7', 'a8', 'queen')).feedback?.text).toBe(
      'Not a queen.',
    );
    expect(play(start(promotion), 'a7a8').phase).toBe('studentToMove');
  });

  it('lets the opponent pick side lines only when asked to', () => {
    const firstMoves = (opponentVaries: boolean) => {
      const rng = mulberry32(1);
      return new Set(
        Array.from({ length: 30 }, () => reply(start(varied, opponentVaries), rng).path[0]?.san),
      );
    };
    expect(firstMoves(false)).toEqual(new Set(['e4']));
    expect(firstMoves(true)).toEqual(new Set(['e4', 'd4', 'c4']));
  });

  it('measures the line actually being played', () => {
    expect(lineEndPly(start(varied, true))).toBe(2);
    expect(lineEndPly(start(white))).toBe(3);
  });

  it('restarts the same chapter', () => {
    const restarted = reduce(play(start(), 'a2a3'), { type: 'restart' });
    expect(restarted).toMatchObject({ phase: 'intro', mistakes: 0, feedback: null, path: [] });
    expect(restarted.chapter).toBe(white);
  });
});
