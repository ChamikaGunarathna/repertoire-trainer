import { describe, expect, it } from 'vitest';
import { positionView } from '../src/core/trainer/view';

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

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
