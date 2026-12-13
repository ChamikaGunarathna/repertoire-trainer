export const OPPONENT_DELAY_MS = 500;
export const TAKEBACK_DELAY_MS = 600;

// A chapter just played is not picked again, unless the pool is too small to skip it.
export const RECENT_CHAPTERS_EXCLUDED = 2;
export const EXCLUDE_RECENT_ABOVE_POOL_SIZE = 3;

// Chapter weights for the random pick (technical plan §8).
export const UNSEEN_WEIGHT = 4;
export const MISTAKE_WEIGHT = 2;
export const HINT_WEIGHT = 1;
export const STALENESS_STEP_DAYS = 3;
export const MAX_STALENESS = 3;
export const RECENT_RESULTS_KEPT = 5;

// Lichess asks clients to wait a full minute after HTTP 429.
export const RATE_LIMIT_WAIT_MS = 60_000;
// localStorage holds about 5 million characters; warn well before that.
export const STORAGE_WARN_CHARS = 3_000_000;

// How loud the synthesised sounds are, from 0 to 1.
export const SOUND_VOLUME = 0.5;

// Far above any real repertoire; stops a wrong file from being copied into the project.
export const STUDY_FILE_MAX_CHARS = 2_000_000;
