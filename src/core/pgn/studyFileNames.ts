// Shared by the page and the dev server's config, so it imports nothing at run time.
import type { Color } from '../types';

// Messages between the page and the dev server.
export const ADD_STUDY_EVENT = 'study-files:add';
export const STUDY_ADDED_EVENT = 'study-files:added';

// Deliberately narrow: nothing in it can leave the studies folder.
const SAFE_NAME = /^[a-z0-9][a-z0-9-]{0,59}(\.black)?\.pgn$/;

/**
 * The name an added file is saved under. A `.black` part records that the student plays Black in
 * chapters that do not say, without changing the file's content.
 */
export function studyFileName(originalName: string, side: Color): string {
  const slug = studySlug(originalName)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+/, '')
    .slice(0, 60)
    .replace(/-+$/, '');
  return `${slug || 'study'}${side === 'black' ? '.black' : ''}.pgn`;
}

export function isStudyFileName(name: string): boolean {
  return SAFE_NAME.test(name);
}

/** The file name without its endings: the same study whatever side it is saved with. */
export function studySlug(fileName: string): string {
  return fileName.replace(/\.pgn$/i, '').replace(/\.black$/i, '');
}
