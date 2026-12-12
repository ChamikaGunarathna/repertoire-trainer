import { recordRun, runResult } from '../core/stats/stats';
import type { SavedData, Store, TrainerState } from '../core/types';

export interface Session {
  data(): SavedData;
  /** False once the browser has refused to save. */
  persistent(): boolean;
  update(change: (data: SavedData) => SavedData): void;
  recordFinishedRun(state: TrainerState): void;
}

export function createSession(store: Store): Session {
  let data = store.load();
  let persistent = store.save(data);

  const update = (change: (data: SavedData) => SavedData): void => {
    // Start from what is stored, so that another open tab's runs are not overwritten.
    data = change(store.load());
    persistent = store.save(data);
  };

  return {
    data: () => data,
    persistent: () => persistent,
    update,
    recordFinishedRun(state) {
      const { key } = state.chapter;
      update((current) => ({
        ...current,
        stats: {
          ...current.stats,
          [key]: recordRun(current.stats[key], runResult(state), Date.now()),
        },
      }));
    },
  };
}
