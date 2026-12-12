import { STORAGE_WARN_CHARS } from '../config';
import { lichessStudyId, loadLichessStudy, withoutStudy, withStudy } from '../core/pgn/library';
import { studyTitle } from '../core/pgn/loadStudy';
import { poolChapters } from '../core/scheduler/pickChapter';
import type { Color, Settings, Store, StudyFileSaver, StudySource } from '../core/types';
import { addStudyFile } from './addStudyFile';
import { h } from './dom';
import type { Library } from './library';
import { renderLichessSettings } from './lichessSettings';
import type { Session } from './session';
import { renderSettings } from './settings';

export interface SettingsDialog {
  readonly element: HTMLDialogElement;
  open(): void;
  /** Redraws an open dialog after the studies changed. */
  refresh(): void;
}

export interface SettingsDialogDependencies {
  readonly session: Session;
  readonly store: Store;
  readonly source: StudySource;
  readonly saver: StudyFileSaver;
  readonly library: Library;
  /** Runs after any saved change. */
  readonly onChange: () => void;
}

/** The settings dialog, with its backup and Lichess actions. */
export function createSettingsDialog(deps: SettingsDialogDependencies): SettingsDialog {
  const { session, store, source, saver, library } = deps;
  const element = h('dialog', { class: 'settings' });
  let message = '';
  let lichessMessage = '';
  let link = '';
  let fileSide: Color = 'white';
  let fileMessage = '';
  let busy = false;

  const changed = (): void => {
    render();
    deps.onChange();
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

  const addFile = async (file: File): Promise<void> => {
    fileMessage = await addStudyFile(file, fileSide, session, saver);
    changed();
  };

  const download = async (from: string, done: string): Promise<void> => {
    busy = true;
    lichessMessage = 'Loading from Lichess…';
    render();
    try {
      const { id, pgn } = await source.fetchStudy(from, session.data().lichess.token);
      const study = { id, title: studyTitle(pgn) ?? id, pgn, fetchedAt: Date.now() };
      const { chapters } = loadLichessStudy(study).study;
      if (!chapters.some((chapter) => chapter.mainlineLength > 0)) {
        throw new Error('That study has no moves to drill.');
      }
      session.update((data) => withStudy(data, study));
      link = '';
      lichessMessage = session.persistent()
        ? `${done} ${study.title}.`
        : `${done} ${study.title}, but your browser could not save it.`;
    } catch (error) {
      lichessMessage = error instanceof Error ? error.message : 'Could not load the study.';
    }
    busy = false;
    changed();
  };

  const remove = (id: string): void => {
    const title = session.data().lichess.studies.find((study) => study.id === id)?.title ?? id;
    if (!window.confirm(`Remove "${title}" from this app? It stays on Lichess.`)) return;
    session.update((data) => withoutStudy(data, id));
    lichessMessage = `Removed ${title}.`;
    changed();
  };

  const setToken = (token: string): void => {
    session.update((data) => {
      const { studies } = data.lichess;
      return { ...data, lichess: token ? { studies, token } : { studies } };
    });
  };

  const renderLichess = (): HTMLElement => {
    const data = session.data();
    const studies = library.studies();
    return renderLichessSettings({
      studies: data.lichess.studies.map(({ id, title }) => ({
        id,
        title,
        chapters: studies.find((study) => study.id === lichessStudyId(id))?.chapters.length ?? 0,
      })),
      link,
      token: data.lichess.token ?? '',
      busy,
      message: lichessMessage,
      storageNearlyFull: JSON.stringify(data).length > STORAGE_WARN_CHARS,
      onLink: (value) => (link = value),
      onAdd: () => void download(link, 'Added'),
      onRefresh: (id) => void download(id, 'Refreshed'),
      onRemove: remove,
      onToken: setToken,
    });
  };

  const render = (): void => {
    const { settings, stats } = session.data();
    const studies = library.studies();
    const chapters = studies.flatMap((study) => study.chapters);
    const drilled = chapters.filter((chapter) => stats[chapter.key]);
    const runs = drilled.reduce((sum, chapter) => sum + (stats[chapter.key]?.runs ?? 0), 0);
    const focused = document.activeElement?.id;

    element.replaceChildren(
      ...renderSettings({
        settings,
        studies,
        poolSize: poolChapters(studies, settings).length,
        progress: `Progress: ${drilled.length} of ${chapters.length} chapters drilled, ${runs} ${
          runs === 1 ? 'run' : 'runs'
        }.`,
        message,
        lichess: renderLichess(),
        fileSide,
        fileMessage,
        onFileSide: (side) => (fileSide = side),
        onAddFile: (file) => void addFile(file),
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
    refresh() {
      if (element.open) render();
    },
    open() {
      message = '';
      fileMessage = '';
      lichessMessage = busy ? lichessMessage : '';
      render();
      element.showModal();
    },
  };
}
