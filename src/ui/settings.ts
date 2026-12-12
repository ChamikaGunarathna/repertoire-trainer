import type { Settings, SideFilter, Study } from '../core/types';
import { h } from './dom';

export interface SettingsProps {
  readonly settings: Settings;
  readonly studies: readonly Study[];
  readonly poolSize: number;
  readonly progress: string;
  readonly message: string; // outcome of the last backup action
  readonly lichess: HTMLElement; // the section for studies added from Lichess
  readonly onChange: (change: Partial<Settings>) => void;
  readonly onReset: () => void;
  readonly onExport: () => void;
  readonly onImport: (file: File) => void;
  readonly onClose: () => void;
}

const SIDES: ReadonlyArray<readonly [SideFilter, string]> = [
  ['both', 'Both'],
  ['white', 'White'],
  ['black', 'Black'],
];

export function renderSettings(props: SettingsProps): HTMLElement[] {
  const { settings } = props;
  const file = h('input', {
    type: 'file',
    accept: '.json,application/json',
    hidden: true,
    onchange: () => {
      const chosen = file.files?.[0];
      if (chosen) props.onImport(chosen);
    },
  });
  const button = (id: string, label: string, onClick: () => void): HTMLButtonElement =>
    h('button', { id, type: 'button', onclick: onClick }, label);

  return [
    h('h2', {}, 'Settings'),
    h(
      'fieldset',
      {},
      h('legend', {}, 'Studies in the drill pool'),
      ...props.studies.map((study) => studyBox(props, study)),
    ),
    h(
      'fieldset',
      {},
      h('legend', {}, 'Drill the chapters where you play'),
      ...SIDES.map(([side, label]) =>
        check(`side-${side}`, label, 'radio', settings.side === side, () =>
          props.onChange({ side }),
        ),
      ),
    ),
    h(
      'p',
      { role: 'status' },
      props.poolSize
        ? `${props.poolSize} chapters in the drill pool.`
        : 'No chapter matches. Choose another study or side.',
    ),
    check(
      'varies',
      'Opponent may play side lines (Drill)',
      'checkbox',
      settings.opponentVaries,
      (opponentVaries) => props.onChange({ opponentVaries }),
    ),
    props.lichess,
    h('p', {}, props.progress),
    h(
      'div',
      { class: 'controls wrap' },
      button('export', 'Export backup', props.onExport),
      button('import', 'Import backup', () => file.click()),
      button('reset', 'Reset progress', props.onReset),
    ),
    file,
    ...(props.message ? [h('p', { role: 'status' }, props.message)] : []),
    h('div', { class: 'controls' }, button('close-settings', 'Close', props.onClose)),
  ];
}

function studyBox(props: SettingsProps, study: Study): HTMLElement {
  const { poolStudyIds } = props.settings;
  return check(
    `pool-${study.id}`,
    `${study.title} (${study.chapters.length})`,
    'checkbox',
    poolStudyIds.includes(study.id),
    (checked) =>
      props.onChange({
        poolStudyIds: checked
          ? [...poolStudyIds, study.id]
          : poolStudyIds.filter((id) => id !== study.id),
      }),
  );
}

function check(
  id: string,
  label: string,
  type: 'checkbox' | 'radio',
  checked: boolean,
  onChange: (checked: boolean) => void,
): HTMLElement {
  const input = h('input', {
    id,
    type,
    checked,
    onchange: () => onChange(input.checked),
  });
  return h('label', { class: 'option' }, input, label);
}
