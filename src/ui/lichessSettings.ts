import { h } from './dom';

export interface LichessSettingsProps {
  readonly studies: ReadonlyArray<{
    readonly id: string;
    readonly title: string;
    readonly chapters: number;
  }>;
  readonly link: string;
  readonly token: string;
  readonly busy: boolean;
  readonly message: string;
  readonly storageNearlyFull: boolean;
  readonly onLink: (link: string) => void;
  readonly onAdd: () => void;
  readonly onRefresh: (id: string) => void;
  readonly onRemove: (id: string) => void;
  readonly onToken: (token: string) => void;
}

export function renderLichessSettings(props: LichessSettingsProps): HTMLElement {
  const { busy } = props;
  const link = h('input', {
    id: 'lichess-link',
    type: 'text',
    value: props.link,
    placeholder: 'Study link or ID',
    'aria-label': 'Lichess study link or ID',
    autocomplete: 'off',
    autocapitalize: 'none',
    spellcheck: 'false',
    oninput: () => props.onLink(link.value),
  });
  const token = h('input', {
    id: 'lichess-token',
    type: 'password',
    value: props.token,
    autocomplete: 'off',
    onchange: () => props.onToken(token.value.trim()),
  });
  const button = (id: string, label: string, onClick: () => void): HTMLButtonElement =>
    h('button', { id, type: 'button', disabled: busy, onclick: onClick }, label);

  return h(
    'fieldset',
    {},
    h('legend', {}, 'Lichess studies'),
    h(
      'form',
      {
        class: 'row',
        onsubmit: (event: Event) => {
          event.preventDefault();
          props.onAdd();
        },
      },
      link,
      h('button', { id: 'lichess-add', type: 'submit', disabled: busy }, 'Add'),
    ),
    props.message !== '' && h('p', { role: 'status' }, props.message),
    ...props.studies.map((study) =>
      h(
        'div',
        { class: 'row' },
        h('span', {}, `${study.title} (${study.chapters})`),
        button(`refresh-${study.id}`, 'Refresh', () => props.onRefresh(study.id)),
        button(`remove-${study.id}`, 'Remove', () => props.onRemove(study.id)),
      ),
    ),
    h('label', { class: 'field' }, 'Token, for unlisted or private studies', token),
    h(
      'small',
      {},
      'Create it on lichess.org with only the study:read permission. ',
      'It stays in this browser and is left out of backups.',
    ),
    props.storageNearlyFull &&
      h('p', { role: 'alert' }, 'Browser storage is getting full. Remove a study to make room.'),
  );
}
