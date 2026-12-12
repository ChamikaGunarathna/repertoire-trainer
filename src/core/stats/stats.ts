import { RECENT_RESULTS_KEPT } from '../../config';
import type { ChapterStats, RunResult } from '../types';
import { fnv1a } from '../util/hash';

// Built from content, not position, so stats survive reordering and reset when the line changes.
export function chapterKey(studyId: string, name: string, mainlineUcis: readonly string[]): string {
  return `${studyId}:${fnv1a(`${name}|${mainlineUcis.join(' ')}`)}`;
}

export function runResult(run: {
  readonly mistakes: number;
  readonly hintsUsed: number;
}): RunResult {
  if (run.mistakes > 0) return 'mistakes';
  return run.hintsUsed > 0 ? 'hints' : 'clean';
}

/** The chapter's stats after one more finished run. */
export function recordRun(
  previous: ChapterStats | undefined,
  result: RunResult,
  now: number,
): ChapterStats {
  return {
    runs: (previous?.runs ?? 0) + 1,
    cleanRuns: (previous?.cleanRuns ?? 0) + (result === 'clean' ? 1 : 0),
    lastRunAt: now,
    recent: [...(previous?.recent ?? []), result].slice(-RECENT_RESULTS_KEPT),
  };
}
