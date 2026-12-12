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
