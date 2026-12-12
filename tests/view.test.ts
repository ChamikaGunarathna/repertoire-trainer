import { describe, expect, it } from 'vitest';
import { loadStudy } from '../src/core/pgn/loadStudy';
import { createTrainer, reduce } from '../src/core/trainer/trainer';
import { boardView, panelView, positionView, viewFen } from '../src/core/trainer/view';
import type { Mode, TrainerState } from '../src/core/types';
import pgn from './fixtures/trainer.pgn?raw';

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const [white, ends, castling] = loadStudy('t', 'T', pgn).study.chapters;

function start(chapter = white, mode: Mode = 'learn'): TrainerState {
  if (!chapter) throw new Error('missing fixture chapter');
  return reduce(createTrainer(chapter, mode, { opponentVaries: false }), { type: 'begin' });
}

const play = (state: TrainerState, uci: string) => reduce(state, { type: 'studentMove', uci });

describe('positionView', () => {
  it('describes the start position', () => {
    const view = positionView({ fen: START, orientation: 'black' });
    expect(view).toMatchObject({
      orientation: 'black',
      turnColor: 'white',
      movableColor: undefined,
      check: false,
      shapes: [],
    });
    expect(view.dests.get('e2')).toEqual(['e3', 'e4']);
    expect(view.lastMove).toBeUndefined();
  });

  it('shows the last move and check', () => {
    const view = positionView({
      fen: 'rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3',
      orientation: 'white',
      lastMoveUci: 'd8h4',
    });
    expect(view.check).toBe(true);
    expect(view.lastMove).toEqual(['d8', 'h4']);
  });

  it('turns comment shapes into arrows and square highlights', () => {
    const view = positionView({
      fen: START,
      orientation: 'white',
      shapes: [
        { color: 'green', from: 'g1', to: 'f3' },
        { color: 'red', from: 'f7', to: 'f7' },
      ],
    });
    expect(view.shapes).toStrictEqual([
      { orig: 'g1', dest: 'f3', brush: 'green' },
      { orig: 'f7', brush: 'red' },
    ]);
  });
});

describe('boardView', () => {
  it('lets only the student move, and only on their turn', () => {
    expect(boardView(start()).movableColor).toBe('white');
    expect(boardView(play(start(), 'e2e4')).movableColor).toBeUndefined();
  });

  it('leaves a wrong move on the board with a red mark until the takeback', () => {
    const wrong = play(start(), 'a2a3');
    expect(viewFen(wrong)).not.toBe(wrong.fen);
    expect(boardView(wrong)).toMatchObject({ lastMove: ['a2', 'a3'], movableColor: undefined });
    expect(boardView(wrong).shapes).toEqual([{ orig: 'a3', brush: 'red' }]);

    const back = reduce(wrong, { type: 'takeback' });
    expect(viewFen(back)).toBe(back.fen);
    expect(boardView(back).shapes).toEqual([]);
  });

  it('marks where a correct castling move put the king', () => {
    expect(boardView(play(start(castling), 'e1g1')).shapes).toEqual([
      { orig: 'g1', brush: 'green' },
    ]);
  });

  it('holds back comment arrows in Drill mode until the second hint', () => {
    const chapter = loadStudy('t', 'T', '{ [%cal Ge2e4] } 1. e4 *').study.chapters[0];
    const arrow = [{ orig: 'e2', dest: 'e4', brush: 'green' }];
    expect(boardView(start(chapter, 'learn')).shapes).toEqual(arrow);

    let drill = start(chapter, 'drill');
    expect(boardView(drill).shapes).toEqual([]);
    drill = reduce(reduce(drill, { type: 'hint' }), { type: 'hint' });
    // The level 1 square highlight is there too.
    expect(boardView(drill).shapes).toEqual([...arrow, { orig: 'e2', brush: 'blue' }]);
  });
});

describe('boardView hints', () => {
  it('draws the highlight and then the arrow in blue', () => {
    let state = reduce(start(white, 'drill'), { type: 'hint' });
    expect(boardView(state).shapes).toEqual([{ orig: 'e2', brush: 'blue' }]);
    state = reduce(reduce(state, { type: 'hint' }), { type: 'hint' });
    expect(boardView(state).shapes).toContainEqual({ orig: 'e2', dest: 'e4', brush: 'blue' });
  });
});

describe('panelView', () => {
  const reply = (state: TrainerState) => reduce(state, { type: 'opponentMove', rng: () => 0 });
  const hint = (state: TrainerState) => reduce(state, { type: 'hint' });

  it('shows the name and every note in Learn mode', () => {
    const intro = createTrainer(start().chapter, 'learn', { opponentVaries: false });
    expect(panelView(intro)).toMatchObject({ title: 'White', note: 'Intro.' });

    const moved = play(start(), 'e2e4');
    expect(panelView(moved).note).toBe('Good.');
    expect(panelView(reply(moved)).note).toBe('Now develop.');
  });

  it('gives nothing away in Drill mode before the end', () => {
    const intro = createTrainer(start().chapter, 'drill', { opponentVaries: false });
    expect(panelView(intro)).toEqual({
      title: undefined,
      note: 'Find the moves - you play White.',
      canHint: false,
    });

    const states = [start(white, 'drill')];
    states.push(play(states[0] as TrainerState, 'e2e4'));
    states.push(reply(states[1] as TrainerState));
    for (const state of states) {
      expect(panelView(state)).toMatchObject({ title: undefined, note: '' });
      expect(boardView(state).shapes.filter((shape) => shape.brush !== 'green')).toEqual([]);
    }

    const done = play(states[2] as TrainerState, 'g1f3');
    expect(panelView(done)).toMatchObject({ title: 'White', note: 'Summary.' });
  });

  it('shows the note at the second Drill hint, or says there is none', () => {
    const first = hint(start(white, 'drill'));
    expect(panelView(first).note).toBe('');
    expect(panelView(hint(first)).note).toBe('Intro.');
    expect(panelView(hint(hint(start(ends, 'drill'))))).toMatchObject({ note: '' });
    const silent = reply(start(ends, 'drill'));
    expect(panelView(hint(hint(silent))).note).toBe('No note for this move.');
  });

  it('stops offering hints once the arrow is shown', () => {
    const learn = hint(start(white, 'learn'));
    expect(panelView(learn).canHint).toBe(true);
    expect(panelView(hint(learn)).canHint).toBe(false);

    const drill = hint(hint(start(white, 'drill')));
    expect(panelView(drill).canHint).toBe(true);
    expect(panelView(hint(drill)).canHint).toBe(false);
  });
});
