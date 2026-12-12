import type { TrainerState } from '../types';
import { landingSquare } from '../util/position';
import { nextMoves } from './trainer';

export interface HintView {
  readonly highlightFrom?: string;
  readonly showPrompt: boolean;
  readonly arrow?: { readonly from: string; readonly to: string };
}

/**
 * What the current hint level reveals. Learn mode already shows the prompt, so its arrow comes
 * one level earlier than Drill mode's.
 */
export function hintView(state: TrainerState): HintView {
  const { mode, phase, hintLevel } = state;
  const learn = mode === 'learn';
  const showPrompt = learn || hintLevel >= 2;
  const move = nextMoves(state)[0];
  if (phase !== 'studentToMove' || hintLevel === 0 || !move) return { showPrompt };

  const from = move.uci.slice(0, 2);
  const to = hintLevel >= (learn ? 2 : 3) ? landingSquare(state.fen, move.uci) : undefined;
  return { showPrompt, highlightFrom: from, ...(to ? { arrow: { from, to } } : {}) };
}
