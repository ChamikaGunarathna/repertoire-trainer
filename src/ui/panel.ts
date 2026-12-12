import { panelView } from '../core/trainer/view';
import type { LoadError, TrainerState } from '../core/types';
import { h, releaseAfterClick } from './dom';

export interface PanelProps {
  readonly state: TrainerState;
  readonly canContinue: boolean;
  readonly onStart: () => void;
  readonly onContinue: () => void;
  readonly onHint: () => void;
  readonly onRetry: () => void;
  readonly onNext: () => void;
}

export function renderPanel(props: PanelProps): HTMLElement[] {
  const { state } = props;
  const { chapter, feedback, phase } = state;
  const view = panelView(state);
  const side = chapter.orientation === 'white' ? 'White' : 'Black';
  const button = (
    id: string,
    label: string,
    onClick: () => void,
    disabled = false,
  ): HTMLButtonElement =>
    h('button', { id, type: 'button', disabled, onclick: releaseAfterClick(onClick) }, label);

  const elements: HTMLElement[] = [
    ...(view.title === undefined ? [] : [h('h1', {}, view.title)]),
    h('p', { class: 'meta' }, `You play ${side} · ${progress(state)}`),
  ];
  if (feedback) {
    const tone = feedback.kind === 'correct' ? 'correct' : 'wrong';
    elements.push(h('p', { class: `feedback ${tone}`, role: 'status' }, feedback.text));
  }
  elements.push(h('p', { class: 'note' }, view.note));
  if (phase === 'done') elements.push(h('p', { class: 'result' }, result(state)));

  elements.push(
    h(
      'div',
      { class: 'controls' },
      phase === 'intro' && button('start', 'Start', props.onStart),
      props.canContinue && button('continue', 'Continue', props.onContinue),
      phase === 'studentToMove' && button('hint', 'Hint', props.onHint, !view.canHint),
      button('retry', 'Retry', props.onRetry),
      button('next', 'Next', props.onNext),
    ),
  );
  return elements;
}

export function renderErrors(errors: readonly LoadError[], onDismiss: () => void): HTMLElement {
  return h(
    'div',
    { class: 'errors', role: 'alert' },
    h('strong', {}, 'Some moves could not be loaded'),
    h(
      'ul',
      {},
      ...errors.map((error) => h('li', {}, `${error.studyId}, ${error.chapter}: ${error.message}`)),
    ),
    h('button', { type: 'button', onclick: onDismiss }, 'Dismiss'),
  );
}

function progress(state: TrainerState): string {
  let last = state.chapter.root[0];
  while (last?.children[0]) last = last.children[0];
  const moveNumber = (ply: number): number => Math.ceil(ply / 2);
  const current = moveNumber(state.path.at(-1)?.ply ?? 0);
  const mistakes = state.mistakes ? ` · ${count(state.mistakes, 'mistake')}` : '';
  return `Move ${current} of ${moveNumber(last?.ply ?? 0)}${mistakes}`;
}

function result(state: TrainerState): string {
  if (!state.mistakes && !state.hintsUsed) return 'Chapter complete. Clean run!';
  return `Chapter complete: ${count(state.mistakes, 'mistake')}, ${count(state.hintsUsed, 'hint')}.`;
}

function count(amount: number, word: string): string {
  return `${amount} ${word}${amount === 1 ? '' : 's'}`;
}
