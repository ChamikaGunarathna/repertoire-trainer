import { parsePgn } from 'chessops/pgn';
import { describe, expect, it } from 'vitest';
import caroKann from '../src/data/studies/caro-kann-repertoire.pgn?raw';
import openingTraps from '../src/data/studies/opening-traps-guided.pgn?raw';
import slav from '../src/data/studies/slav-repertoire.pgn?raw';

describe('bundled studies', () => {
  it.each([
    ['Caro-Kann', caroKann, 23],
    ['Slav', slav, 22],
    ['Opening Traps', openingTraps, 24],
  ])('%s has all its chapters', (_title, pgn, chapters) => {
    expect(parsePgn(pgn)).toHaveLength(chapters);
  });
});
