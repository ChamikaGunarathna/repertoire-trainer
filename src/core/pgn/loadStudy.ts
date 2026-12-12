import { makeUci } from 'chessops';
import type { Position } from 'chessops/chess';
import { makeFen } from 'chessops/fen';
import {
  emptyHeaders,
  parsePgn,
  startingPosition,
  type ChildNode,
  type Game,
  type PgnNodeData,
} from 'chessops/pgn';
import { parseSan } from 'chessops/san';
import { chapterKey } from '../stats/stats';
import type { Chapter, Color, LoadError, MoveNode, Study } from '../types';
import { readComments } from './comments';

export interface LoadResult {
  readonly study: Study;
  readonly errors: readonly LoadError[];
}

type ReportIllegal = (path: string, san: string, played: readonly string[]) => void;

export function loadStudy(
  id: string,
  title: string,
  pgnText: string,
  // The student side of chapters that have no Orientation tag.
  defaultSide: Color = 'white',
): LoadResult {
  const errors: LoadError[] = [];
  const chapters: Chapter[] = [];
  // Without emptyHeaders, chessops fills in Event "?" and hides that it was missing.
  parsePgn(pgnText, emptyHeaders).forEach((game, index) => {
    const chapter = loadChapter(id, index, game, defaultSide, errors);
    if (chapter) chapters.push(chapter);
  });
  return { study: { id, title, chapters }, errors };
}

/** The study's own name, from the headers Lichess writes. */
export function studyTitle(pgnText: string): string | undefined {
  const headers = parsePgn(pgnText, emptyHeaders)[0]?.headers;
  if (!headers) return undefined;
  const fromEvent = header(headers, 'Event')?.split(':')[0]?.trim();
  const title = header(headers, 'StudyName') ?? (fromEvent || undefined);
  // Some files write their name in block capitals, such as "CARO-KANN".
  return title && title === title.toUpperCase() ? titleCase(title) : title;
}

export function titleCase(text: string): string {
  return text
    .toLowerCase()
    .replace(/(^|[^\p{L}'’])(\p{L})/gu, (_, before: string, letter: string) => {
      return before + letter.toUpperCase();
    });
}

export function mainline(root: readonly MoveNode[]): MoveNode[] {
  const line: MoveNode[] = [];
  for (let node = root[0]; node; node = node.children[0]) line.push(node);
  return line;
}

function loadChapter(
  studyId: string,
  index: number,
  game: Game<PgnNodeData>,
  defaultSide: Color,
  errors: LoadError[],
): Chapter | undefined {
  const { headers } = game;
  const name = header(headers, 'ChapterName') ?? header(headers, 'Event') ?? `Chapter ${index + 1}`;
  const fail = (path: string, san: string, message: string): void => {
    errors.push({ studyId, chapter: name, path, san, message });
  };

  const start = startingPosition(headers);
  if (start.isErr) {
    fail('', '', `Bad start position: ${start.error.message}`);
    return undefined;
  }
  const position = start.value;
  if (position.rules !== 'chess') {
    fail('', '', `Unsupported variant: ${position.rules}`);
    return undefined;
  }

  const root = buildNodes(game.moves.children, position, '', [], (path, san, played) => {
    const where = played.length ? `after ${played.join(' ')}` : 'at the start';
    fail(path, san, `Illegal move ${san} ${where}`);
  });
  const intro = readComments(game.comments ?? []);
  const line = mainline(root);

  return {
    key: chapterKey(
      studyId,
      name,
      line.map((node) => node.uci),
    ),
    studyId,
    index,
    name,
    orientation: studentSide(header(headers, 'Orientation'), defaultSide),
    startFen: makeFen(position.toSetup()),
    intro: intro.text,
    introShapes: intro.shapes,
    root,
    mainlineLength: line.length,
  };
}

function studentSide(tag: string | undefined, fallback: Color): Color {
  return tag === 'white' || tag === 'black' ? tag : fallback;
}

function header(headers: Map<string, string>, key: string): string | undefined {
  const value = headers.get(key)?.trim();
  return value && value !== '?' ? value : undefined;
}

function buildNodes(
  children: readonly ChildNode<PgnNodeData>[],
  position: Position,
  parentId: string,
  played: readonly string[],
  reportIllegal: ReportIllegal,
): MoveNode[] {
  const nodes: MoveNode[] = [];
  for (const child of children) {
    const { san, startingComments, comments, nags } = child.data;
    const id = parentId ? `${parentId}.${nodes.length}` : `${nodes.length}`;
    const move = parseSan(position, san);
    if (!move) {
      reportIllegal(id, san, played);
      continue;
    }
    const next = position.clone();
    next.play(move);
    const comment = readComments([...(startingComments ?? []), ...(comments ?? [])]);
    const dots = position.turn === 'white' ? '.' : '...';
    const label = `${position.fullmoves}${dots}${san}`;

    nodes.push({
      id,
      ply: (position.fullmoves - 1) * 2 + (position.turn === 'white' ? 1 : 2),
      san,
      uci: makeUci(move),
      mover: position.turn,
      fenAfter: makeFen(next.toSetup()),
      comment: comment.text,
      shapes: comment.shapes,
      nags: nags ?? [],
      children: buildNodes(child.children, next, id, [...played, label], reportIllegal),
    });
  }
  return nodes;
}
