import {
  EXCLUDE_RECENT_ABOVE_POOL_SIZE,
  HINT_WEIGHT,
  MAX_STALENESS,
  MISTAKE_WEIGHT,
  RECENT_CHAPTERS_EXCLUDED,
  STALENESS_STEP_DAYS,
  UNSEEN_WEIGHT,
} from '../../config';
import type { Chapter, ChapterStats, Settings, Stats, Study } from '../types';

const DAY_MS = 24 * 60 * 60 * 1000;

/** The chapters Drill mode may pick, given the study and side settings. */
export function poolChapters(studies: readonly Study[], settings: Settings): Chapter[] {
  return (
    studies
      .filter((study) => settings.poolStudyIds.includes(study.id))
      .flatMap((study) => study.chapters)
      .filter((chapter) => settings.side === 'both' || chapter.orientation === settings.side)
      // A chapter that is only text has nothing to drill.
      .filter((chapter) => chapter.mainlineLength > 0)
  );
}

/** Weak chapters and chapters not run for a while weigh more. */
export function chapterWeight(stats: ChapterStats | undefined, now: number): number {
  if (!stats) return UNSEEN_WEIGHT;
  const times = (result: string): number => stats.recent.filter((item) => item === result).length;
  const weakness = 1 + MISTAKE_WEIGHT * times('mistakes') + HINT_WEIGHT * times('hints');
  const days = Math.max(0, now - stats.lastRunAt) / DAY_MS;
  const staleness = Math.min(MAX_STALENESS, 1 + days / STALENESS_STEP_DAYS);
  return weakness * staleness;
}

export function pickChapter(
  pool: readonly Chapter[],
  stats: Stats,
  now: number,
  rng: () => number,
  lastKeys: readonly string[],
): Chapter | undefined {
  const skip = new Set(
    pool.length > EXCLUDE_RECENT_ABOVE_POOL_SIZE ? lastKeys.slice(-RECENT_CHAPTERS_EXCLUDED) : [],
  );
  const candidates = pool.filter((chapter) => !skip.has(chapter.key));
  const weights = candidates.map((chapter) => chapterWeight(stats[chapter.key], now));

  let remaining = rng() * weights.reduce((sum, weight) => sum + weight, 0);
  for (const [index, weight] of weights.entries()) {
    remaining -= weight;
    if (remaining < 0) return candidates[index];
  }
  return candidates.at(-1); // only reached through rounding, or with no candidates
}
