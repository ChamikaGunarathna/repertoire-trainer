import type { MoveNode, SoundCue, TrainerState } from '../types';

/** What should be heard when the trainer goes from one state to the next. */
export function soundCues(previous: TrainerState, next: TrainerState): readonly SoundCue[] {
  if (next.phase === 'wrong') return previous.phase === 'wrong' ? [] : ['wrong'];
  // Hints, takebacks and restarts add no move, so they are silent.
  const node = next.path.at(-1);
  if (!node || next.path.length <= previous.path.length) return [];
  const move = moveCue(node);
  return next.phase === 'done' ? [move, 'done'] : [move];
}

// SAN already says what kind of move it was. A check matters most, then a capture.
function moveCue({ san }: MoveNode): SoundCue {
  if (san.includes('+') || san.includes('#')) return 'check';
  if (san.includes('x')) return 'capture';
  return san.startsWith('O-O') ? 'castle' : 'move';
}
