import { poolChapters } from '../core/scheduler/pickChapter';
import type { Settings, Store, Study } from '../core/types';
import { h } from './dom';
import type { Session } from './session';
import { renderSettings } from './settings';

export interface SettingsDialog {
  readonly element: HTMLDialogElement;
  open(): void;
}

/** The settings dialog and its backup actions. `onChange` runs after any saved change. */
export function createSettingsDialog(
  session: Session,
  store: Store,
  studies: readonly Study[],
  onChange: () => void,
): SettingsDialog {
  const element = h('dialog', { class: 'settings' });
  let message = '';

  const changed = (): void => {
    render();
    onChange();
  };

  const change = (settings: Partial<Settings>): void => {
    session.update((data) => ({ ...data, settings: { ...data.settings, ...settings } }));
    message = '';
    changed();
  };

  const reset = (): void => {
    if (!window.confirm('Delete all recorded runs? This cannot be undone.')) return;
    session.update((data) => ({ ...data, stats: {} }));
    message = 'Progress reset.';
    changed();
  };

  const exportBackup = (): void => {
    const blob = new Blob([store.toBackup(session.data())], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const day = new Date().toISOString().slice(0, 10);
    h('a', { href: url, download: `chess-trainer-backup-${day}.json` }).click();
    // Revoking at once can cancel the download in some browsers.
    window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
  };

  const importBackup = async (file: File): Promise<void> => {
    const backup = store.parseBackup(await file.text());
    if (!backup) {
      message = 'That file is not a backup from this app.';
    } else if (window.confirm('Replace your progress and settings with this backup?')) {
      session.update((data) => ({
        ...backup,
        // Backups carry no token, so keep the one already here.
        lichess: { ...data.lichess, studies: backup.lichess.studies },
      }));
      message = 'Backup imported.';
    } else {
      return;
    }
    changed();
  };

  const render = (): void => {
    const { settings, stats } = session.data();
    const chapters = studies.flatMap((study) => study.chapters);
    const drilled = chapters.filter((chapter) => stats[chapter.key]);
    const runs = drilled.reduce((sum, chapter) => sum + (stats[chapter.key]?.runs ?? 0), 0);
    const focused = document.activeElement?.id;

    element.replaceChildren(
      ...renderSettings({
        settings,
        studies,
        poolSize: poolChapters(studies, settings).length,
        progress: `Progress: ${drilled.length} of ${chapters.length} chapters drilled, ${runs} ${runs === 1 ? 'run' : 'runs'}.`,
        message,
        onChange: change,
        onReset: reset,
        onExport: exportBackup,
        onImport: (file) => void importBackup(file),
        onClose: () => element.close(),
      }),
    );
    if (focused) document.getElementById(focused)?.focus();
  };

  return {
    element,
    open() {
      message = '';
      render();
      element.showModal();
    },
  };
}
