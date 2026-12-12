import type { Mode, Study } from '../core/types';
import { h, releaseAfterClick, select } from './dom';

export interface TopBarProps {
  readonly mode: Mode;
  readonly studies: readonly Study[];
  readonly studyIndex: number;
  readonly chapterIndex: number;
  readonly poolLabel: string;
  readonly onMode: (mode: Mode) => void;
  readonly onSettings: () => void;
  readonly onStudy: (index: number) => void;
  readonly onChapter: (index: number) => void;
}

/** Mode toggle and settings, then the chapter list (Learn) or the pool (Drill). */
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
  const settings = h(
    'button',
    {
      id: 'open-settings',
      type: 'button',
      'aria-label': 'Settings',
      title: 'Settings',
      onclick: releaseAfterClick(props.onSettings),
    },
    '⚙',
  );

  return [
    h('div', { class: 'mode-toggle' }, modeButton('learn', 'Learn'), modeButton('drill', 'Drill')),
    settings,
    // Drill mode must not name the chapter, so it gets no chapter list.
    props.mode === 'learn' ? renderChapterList(props) : renderPool(props),
  ];
}

function renderPool(props: TopBarProps): HTMLElement {
  return h(
    'div',
    { class: 'picker' },
    h(
      'button',
      { id: 'pool', type: 'button', onclick: releaseAfterClick(props.onSettings) },
      `${props.poolLabel} ▾`,
    ),
  );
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
