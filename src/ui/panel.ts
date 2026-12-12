import type { Chapter, LoadError, Study } from '../core/types';
import { h } from './dom';

export interface PickerProps {
  readonly studies: readonly Study[];
  readonly studyIndex: number;
  readonly chapterIndex: number;
  readonly onStudy: (index: number) => void;
  readonly onChapter: (index: number) => void;
}

export interface PanelProps {
  readonly chapter: Chapter;
  readonly note: string;
  readonly lastMove: string;
  readonly step: number;
  readonly onStep: (step: number) => void;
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
  const { chapter, step, onStep } = props;
  const total = chapter.mainlineLength;
  const side = chapter.orientation === 'white' ? 'White' : 'Black';
  const button = (id: string, label: string, target: number): HTMLButtonElement =>
    h(
      'button',
      {
        id,
        type: 'button',
        disabled: target < 0 || target > total || target === step,
        onclick: () => onStep(target),
      },
      label,
    );

  return [
    h('h1', {}, chapter.name),
    h(
      'p',
      { class: 'meta' },
      `You play ${side} · step ${step} of ${total}`,
      props.lastMove && ` · ${props.lastMove}`,
    ),
    h('p', { class: 'note' }, props.note),
    h(
      'div',
      { class: 'controls' },
      button('first', 'Start', 0),
      button('back', 'Back', step - 1),
      button('next', 'Next', step + 1),
    ),
  ];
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
