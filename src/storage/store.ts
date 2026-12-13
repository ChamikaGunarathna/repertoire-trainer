import type {
  ChapterStats,
  LichessStudy,
  RunResult,
  SavedData,
  Settings,
  Store,
} from '../core/types';

const KEY = 'chess-trainer:v1';
// Data that cannot be read is moved here, so that saving defaults does not destroy it.
const UNREADABLE_KEY = `${KEY}:unreadable`;

export type Backend = Pick<Storage, 'getItem' | 'setItem'>;

export function createStore(
  defaultPool: readonly string[],
  // A function, because merely touching localStorage can throw.
  backend: () => Backend = () => window.localStorage,
): Store {
  const defaults: SavedData = {
    version: 1,
    settings: {
      mode: 'learn',
      poolStudyIds: defaultPool,
      side: 'both',
      opponentVaries: false,
      sound: true,
    },
    stats: {},
    lichess: { studies: [] },
  };
  let held: SavedData | undefined;
  let failed = false;

  const parse = (text: string): SavedData | undefined => parseData(text, defaults.settings);

  return {
    load() {
      // After a failed save, what is stored is older than what is held.
      if (failed && held) return held;
      try {
        const raw = backend().getItem(KEY);
        if (raw === null) return held ?? defaults;
        const data = parse(raw);
        if (data) return data;
        backend().setItem(UNREADABLE_KEY, raw);
      } catch {
        failed = true;
      }
      return held ?? defaults;
    },
    save(data) {
      held = data;
      try {
        backend().setItem(KEY, JSON.stringify(data));
        failed = false;
      } catch {
        failed = true;
      }
      return !failed;
    },
    toBackup(data) {
      const lichess = { studies: data.lichess.studies };
      return JSON.stringify({ ...data, lichess }, null, 2);
    },
    parseBackup: parse,
  };
}

function parseData(text: string, fallback: Settings): SavedData | undefined {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return undefined;
  }
  if (!isRecord(value) || value['version'] !== 1) return undefined;
  const { settings, stats, lichess } = value;
  if (!isRecord(settings) || !isRecord(stats)) return undefined;

  return {
    version: 1,
    settings: readSettings(settings, fallback),
    stats: Object.fromEntries(
      Object.entries(stats).flatMap(([key, entry]) => {
        const read = readStats(entry);
        return read ? [[key, read]] : [];
      }),
    ),
    lichess: readLichess(lichess),
  };
}

function readSettings(value: Record<string, unknown>, fallback: Settings): Settings {
  const { mode, poolStudyIds, side, opponentVaries, sound } = value;
  return {
    mode: mode === 'learn' || mode === 'drill' ? mode : fallback.mode,
    poolStudyIds: Array.isArray(poolStudyIds)
      ? poolStudyIds.filter((id) => typeof id === 'string')
      : fallback.poolStudyIds,
    side: side === 'white' || side === 'black' || side === 'both' ? side : fallback.side,
    opponentVaries: typeof opponentVaries === 'boolean' ? opponentVaries : fallback.opponentVaries,
    sound: typeof sound === 'boolean' ? sound : fallback.sound,
  };
}

function readStats(value: unknown): ChapterStats | undefined {
  if (!isRecord(value)) return undefined;
  const { runs, cleanRuns, lastRunAt, recent } = value;
  if (typeof runs !== 'number' || typeof cleanRuns !== 'number') return undefined;
  if (typeof lastRunAt !== 'number' || !Array.isArray(recent)) return undefined;
  const isResult = (item: unknown): item is RunResult =>
    item === 'clean' || item === 'hints' || item === 'mistakes';
  return { runs, cleanRuns, lastRunAt, recent: recent.filter(isResult) };
}

function readLichess(value: unknown): SavedData['lichess'] {
  if (!isRecord(value)) return { studies: [] };
  const { studies, token } = value;
  const isStudy = (item: unknown): item is LichessStudy =>
    isRecord(item) &&
    typeof item['id'] === 'string' &&
    typeof item['title'] === 'string' &&
    typeof item['pgn'] === 'string' &&
    typeof item['fetchedAt'] === 'number';
  return {
    studies: Array.isArray(studies) ? studies.filter(isStudy) : [],
    ...(typeof token === 'string' ? { token } : {}),
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
