import type { LichessStudy, SavedData } from '../types';
import { loadStudy, type LoadResult } from './loadStudy';

export function lichessStudyId(id: string): string {
  return `lichess:${id}`;
}

export function loadLichessStudy(saved: LichessStudy): LoadResult {
  return loadStudy(lichessStudyId(saved.id), `${saved.title} (Lichess)`, saved.pgn);
}

/** Adds a study, or replaces it with a newer copy. A new study also joins the drill pool. */
export function withStudy(data: SavedData, study: LichessStudy): SavedData {
  const { studies } = data.lichess;
  const known = studies.some((item) => item.id === study.id);
  return {
    ...data,
    settings: known
      ? data.settings
      : {
          ...data.settings,
          poolStudyIds: [...data.settings.poolStudyIds, lichessStudyId(study.id)],
        },
    lichess: {
      ...data.lichess,
      studies: known
        ? studies.map((item) => (item.id === study.id ? study : item))
        : [...studies, study],
    },
  };
}

/** Stats are kept, so adding the study again brings its history back. */
export function withoutStudy(data: SavedData, id: string): SavedData {
  return {
    ...data,
    settings: {
      ...data.settings,
      poolStudyIds: data.settings.poolStudyIds.filter((item) => item !== lichessStudyId(id)),
    },
    lichess: { ...data.lichess, studies: data.lichess.studies.filter((item) => item.id !== id) },
  };
}
