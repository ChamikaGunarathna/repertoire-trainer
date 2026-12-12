import { EXCLUDE_RECENT_ABOVE_POOL_SIZE, RECENT_CHAPTERS_EXCLUDED } from '../../config';
import type { Chapter } from '../types';

/** Uniform random choice for now; weighting by stats comes in milestone 4. */
export function pickChapter(
  pool: readonly Chapter[],
  rng: () => number,
  lastKeys: readonly string[],
): Chapter | undefined {
  const skip = new Set(
    pool.length > EXCLUDE_RECENT_ABOVE_POOL_SIZE ? lastKeys.slice(-RECENT_CHAPTERS_EXCLUDED) : [],
  );
  const candidates = pool.filter((chapter) => !skip.has(chapter.key));
  return candidates[Math.floor(rng() * candidates.length)];
}
