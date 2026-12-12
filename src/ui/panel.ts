import { positionNote } from '../core/trainer/trainer';
import type { LoadError, Study, TrainerState } from '../core/types';
import { h } from './dom';

export interface PickerProps {
  readonly studies: readonly Study[];
  readonly studyIndex: number;
  readonly chapterIndex: number;
  readonly onStudy: (index: number) => void;
  readonly onChapter: (index: number) => void;
}

export interface PanelProps {
  readonly state: TrainerState;
  readonly canContinue: boolean;
  readonly onStart: () => void;
  readonly onContinue: () => void;
  readonly onRetry: () => void;
  readonly onNext: () => void;
}

export function renderPicker(props: PickerProps): HTMLElement[] {
  const study = props.studies[props.studyIndex];
  return [
    select(
      'study',
      props.studies.map((item) => item.title),
      props.studyIndex,
      props.onStudy,
    ),
    select(
      'chapter',
      study?.chapters.map((chapter) => chapter.name) ?? [],
      props.chapterIndex,
      props.onChapter,
    ),
  ];
}

export function renderPanel(props: PanelProps): HTMLElement[] {
  const { state } = props;
  const { chapter, feedback, phase } = state;
  const side = chapter.orientation === 'white' ? 'White' : 'Black';
  const button = (id: string, label: string, onClick: () => void): HTMLButtonElement =>
    h('button', { id, type: 'button', onclick: onClick }, label);

  const elements: HTMLElement[] = [
    h('h1', {}, chapter.name),
    h('p', { class: 'meta' }, `You play ${side} · ${progress(state)}`),
  ];
  if (feedback) {
    const tone = feedback.kind === 'correct' ? 'correct' : 'wrong';
    elements.push(h('p', { class: `feedback ${tone}`, role: 'status' }, feedback.text));
  }
  // While a move is wrong, only the feedback speaks.
  elements.push(h('p', { class: 'note' }, phase === 'wrong' ? '' : positionNote(state)));
  if (phase === 'done') elements.push(h('p', { class: 'result' }, result(state)));

  elements.push(
    h(
      'div',
      { class: 'controls' },
      phase === 'intro' && button('start', 'Start', props.onStart),
      props.canContinue && button('continue', 'Continue', props.onContinue),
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

function select(
  id: string,
  labels: readonly string[],
  selected: number,
  onPick: (index: number) => void,
): HTMLSelectElement {
  const element = h(
    'select',
    { id, 'aria-label': id, onchange: () => onPick(element.selectedIndex) },
    ...labels.map((label, index) => h('option', { selected: index === selected }, label)),
  );
  return element;
}
