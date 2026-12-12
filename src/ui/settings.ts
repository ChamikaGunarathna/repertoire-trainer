import type { Mode, Study } from '../core/types';
import { h, releaseAfterClick } from './dom';

export interface TopBarProps {
  readonly mode: Mode;
  readonly studies: readonly Study[];
  readonly studyIndex: number;
  readonly chapterIndex: number;
  readonly onMode: (mode: Mode) => void;
  readonly onStudy: (index: number) => void;
  readonly onChapter: (index: number) => void;
}

/** Mode toggle, plus the chapter list in Learn mode. Drill mode must not name the chapter. */
export function renderTopBar(props: TopBarProps): HTMLElement[] {
  const modeButton = (mode: Mode, label: string): HTMLButtonElement =>
    h(
      'button',
      {
        id: `mode-${mode}`,
        type: 'button',
        'aria-pressed': String(props.mode === mode),
        onclick: releaseAfterClick(() => props.onMode(mode)),
      },
      label,
    );

  return [
    h('div', { class: 'mode-toggle' }, modeButton('learn', 'Learn'), modeButton('drill', 'Drill')),
    props.mode === 'learn'
      ? renderChapterList(props)
      : h('p', { class: 'picker pool-note' }, 'Random chapter from all studies'),
  ];
}

function renderChapterList(props: TopBarProps): HTMLElement {
  const study = props.studies[props.studyIndex];
  return h(
    'div',
    { class: 'picker' },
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
