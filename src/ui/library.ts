import { loadLichessStudy } from '../core/pgn/library';
import type { LoadResult } from '../core/pgn/loadStudy';
import type { LoadError, Study } from '../core/types';
import type { Session } from './session';

export interface Library {
  /** The bundled studies, then the ones added from Lichess. */
  studies(): readonly Study[];
  errors(): readonly LoadError[];
}

export function createLibrary(bundled: readonly LoadResult[], session: Session): Library {
  // Parsed once per download, so that chapter objects stay the same between renders.
  const parsed = new Map<string, LoadResult>();

  const all = (): LoadResult[] => [
    ...bundled,
    ...session.data().lichess.studies.map((saved) => {
      const key = `${saved.id}:${saved.fetchedAt}`;
      const result = parsed.get(key) ?? loadLichessStudy(saved);
      parsed.set(key, result);
      return result;
    }),
  ];

  return {
    studies: () => all().map((result) => result.study),
    errors: () => all().flatMap((result) => result.errors),
  };
}
