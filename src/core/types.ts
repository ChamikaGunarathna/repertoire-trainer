export type Color = 'white' | 'black';

export interface Shape {
  readonly color: 'green' | 'red' | 'yellow' | 'blue';
  readonly from: string;
  readonly to: string; // same as from for a highlighted square
}

export interface MoveNode {
  readonly id: string; // child indexes from the root, e.g. "0.0.1"
  readonly ply: number; // 1 = White's first move
  readonly san: string;
  readonly uci: string; // chessops form: castling is king takes rook
  readonly mover: Color;
  readonly fenAfter: string;
  readonly comment: string;
  readonly shapes: readonly Shape[];
  readonly nags: readonly number[];
  readonly children: readonly MoveNode[]; // children[0] is the main line
}

export interface Chapter {
  readonly key: string;
  readonly studyId: string;
  readonly index: number;
  readonly name: string;
  readonly orientation: Color; // student side
  readonly startFen: string;
  readonly intro: string;
  readonly introShapes: readonly Shape[];
  readonly root: readonly MoveNode[];
  readonly mainlineLength: number;
}

export interface Study {
  readonly id: string;
  readonly title: string;
  readonly chapters: readonly Chapter[];
}

export interface LoadError {
  readonly studyId: string;
  readonly chapter: string;
  readonly path: string; // id the failed move would have had; '' if the chapter was skipped
  readonly san: string;
  readonly message: string;
}

export type Mode = 'learn' | 'drill';
export type Phase = 'intro' | 'studentToMove' | 'opponentToMove' | 'wrong' | 'done';
export type PromotionRole = 'queen' | 'rook' | 'bishop' | 'knight';

export interface Feedback {
  readonly kind: 'correct' | 'knownWrong' | 'wrong';
  readonly text: string;
  readonly uci: string; // the move that was played
}

export interface TrainerState {
  readonly chapter: Chapter;
  readonly mode: Mode;
  readonly path: readonly MoveNode[]; // moves played so far on the chosen line
  readonly fen: string;
  readonly phase: Phase;
  readonly feedback: Feedback | null;
  readonly hintLevel: 0 | 1 | 2 | 3;
  readonly mistakes: number;
  readonly hintsUsed: number; // highest hint level reached at each move, summed
  readonly opponentVaries: boolean;
}

export type Action =
  | { readonly type: 'begin' }
  | { readonly type: 'studentMove'; readonly uci: string }
  | { readonly type: 'opponentMove'; readonly rng: () => number }
  | { readonly type: 'takeback' }
  | { readonly type: 'hint' }
  | { readonly type: 'restart' };
