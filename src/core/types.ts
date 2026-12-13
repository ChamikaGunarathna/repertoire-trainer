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

export type SideFilter = Color | 'both';

export interface Settings {
  readonly mode: Mode;
  readonly poolStudyIds: readonly string[]; // studies that Drill mode picks from
  readonly side: SideFilter; // filters the pool by student side
  readonly opponentVaries: boolean;
  readonly sound: boolean;
}

export type SoundCue = 'move' | 'capture' | 'castle' | 'check' | 'wrong' | 'done';

export type RunResult = 'clean' | 'hints' | 'mistakes';

export interface ChapterStats {
  readonly runs: number;
  readonly cleanRuns: number;
  readonly lastRunAt: number; // ms since epoch
  readonly recent: readonly RunResult[]; // newest last
}

export type Stats = Readonly<Record<string, ChapterStats>>;

export interface LichessStudy {
  readonly id: string;
  readonly title: string;
  readonly pgn: string;
  readonly fetchedAt: number;
}

export interface SavedData {
  readonly version: 1;
  readonly settings: Settings;
  readonly stats: Stats;
  readonly lichess: { readonly studies: readonly LichessStudy[]; readonly token?: string };
}

export interface Store {
  load(): SavedData;
  /** False when the browser would not keep the data. It is then held until the page closes. */
  save(data: SavedData): boolean;
  /** The backup file's text. It never contains the Lichess token. */
  toBackup(data: SavedData): string;
  /** Undefined when the text is not a backup from this app. */
  parseBackup(text: string): SavedData | undefined;
}

export interface StudySource {
  /** Takes a study link or ID. Rejects with an Error whose message can be shown to the user. */
  fetchStudy(link: string, token?: string): Promise<{ readonly id: string; readonly pgn: string }>;
}

/** A PGN file of the studies folder. The bundled originals carry a fixed id and title. */
export interface StudyFile {
  readonly fileName: string;
  readonly id?: string;
  readonly title?: string;
  readonly pgn: string;
}

export interface StudyFileSaver {
  /** Writes a new file into the studies folder. Rejects with a message that can be shown. */
  save(fileName: string, pgn: string): Promise<void>;
}
