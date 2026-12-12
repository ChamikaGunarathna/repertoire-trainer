import { describe, expect, it } from 'vitest';
import { loadStudy, mainline } from '../src/core/pgn/loadStudy';
import comments from './fixtures/comments.pgn?raw';
import errorsPgn from './fixtures/errors.pgn?raw';
import headers from './fixtures/headers.pgn?raw';
import sideLines from './fixtures/sideLines.pgn?raw';
import specialMoves from './fixtures/specialMoves.pgn?raw';

const chapters = (pgn: string) => loadStudy('test', 'Test', pgn).study.chapters;
const ucis = (pgn: string) => chapters(pgn).map((c) => mainline(c.root).map((n) => n.uci));

describe('loadStudy', () => {
  it('reads the student side', () => {
    expect(chapters(sideLines).map((c) => c.orientation)).toEqual(['white', 'black']);
  });

  it('keeps side lines for both sides, nested, with path ids', () => {
    const [chapter] = chapters(sideLines);
    const [e4, d4] = chapter?.root ?? [];
    const [e5, c5] = e4?.children ?? [];
    expect([e4?.id, d4?.id, e5?.id, c5?.id]).toEqual(['0', '1', '0.0', '0.1']);
    expect([d4?.san, c5?.san]).toEqual(['d4', 'c5']);
    expect(c5?.children.map((n) => n.san)).toEqual(['Nf3', 'Nc3']);
    expect(e5?.children[0]?.nags).toEqual([1]);
    expect(chapter?.mainlineLength).toBe(4);
  });

  it('records ply, mover and position', () => {
    const e4 = chapters(sideLines)[0]?.root[0];
    expect(e4).toMatchObject({ ply: 1, mover: 'white', uci: 'e2e4' });
    expect(e4?.fenAfter).toBe('rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1');
  });

  it('handles castling, en passant, promotion and a FEN start', () => {
    expect(ucis(specialMoves)).toEqual([
      ['e1h1', 'e8a8'],
      ['e1a1', 'e8h8'],
      ['e2e4', 'a7a6', 'e4e5', 'd7d5', 'e5d6'],
      ['a7a8n'],
      ['a2a1q'],
    ]);
    const blackStarts = chapters(specialMoves)[4];
    expect(blackStarts?.startFen).toBe('8/7k/8/8/8/8/p6K/8 b - - 0 1');
    expect(blackStarts?.root[0]).toMatchObject({ ply: 2, mover: 'black' });
  });

  it('separates comment text from shapes', () => {
    const [chapter] = chapters(comments);
    expect(chapter?.intro).toBe('The intro text.');
    expect(chapter?.introShapes).toEqual([{ color: 'green', from: 'e2', to: 'e4' }]);

    const [e4, d4] = chapter?.root ?? [];
    expect(e4?.comment).toBe('');
    expect(e4?.shapes).toEqual([
      { color: 'green', from: 'g1', to: 'f3' },
      { color: 'red', from: 'f7', to: 'f7' },
    ]);
    expect(d4?.comment).toBe('Before the side line. After it.');
    expect(e4?.children[0]?.comment).toBe('First. Second.');
  });

  it('falls back for a missing name and orientation', () => {
    expect(chapters(headers).map((c) => [c.name, c.orientation])).toEqual([
      ['Named by event', 'white'],
      ['Chapter 2', 'white'],
    ]);
  });

  it('reports bad content and keeps the rest', () => {
    const { study, errors } = loadStudy('test', 'Test', errorsPgn);
    expect(study.chapters.map((c) => c.name)).toEqual(['Illegal side line', 'Still loads']);
    expect(study.chapters[0]?.mainlineLength).toBe(3);
    expect(errors.map((e) => e.chapter)).toEqual([
      'Illegal side line',
      'Bad start',
      'Other variant',
    ]);
    expect(errors[0]).toMatchObject({
      path: '0.1',
      san: 'e4',
      message: 'Illegal move e4 after 1.e4',
    });
  });

  it('gives a chapter the same key wherever it sits, and a new one when the line changes', () => {
    const one = '[ChapterName "One"]\n\n1. e4 e5 *\n\n';
    const two = '[ChapterName "Two"]\n\n1. d4 d5 *\n\n';
    const keys = (pgn: string) => chapters(pgn).map((c) => c.key);

    expect(keys(two + one)).toEqual(keys(one + two).reverse());
    expect(keys(one.replace('e5', 'c5'))).not.toEqual(keys(one));
    expect(keys(one)[0]).toMatch(/^test:[0-9a-f]{8}$/);
  });
});
