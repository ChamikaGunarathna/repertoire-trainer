import { createBoard } from '../board/board';
import { OPPONENT_DELAY_MS, RECENT_CHAPTERS_EXCLUDED, TAKEBACK_DELAY_MS } from '../config';
import type { LoadResult } from '../core/pgn/loadStudy';
import { pickChapter, poolChapters } from '../core/scheduler/pickChapter';
import { soundCues } from '../core/trainer/sound';
import { boardUci, createTrainer, reduce } from '../core/trainer/trainer';
import { boardView, panelView } from '../core/trainer/view';
import type {
  Action,
  Chapter,
  LoadError,
  Mode,
  Store,
  StudyFileSaver,
  StudySource,
  TrainerState,
} from '../core/types';
import { h } from './dom';
import { listenForShortcuts } from './keyboard';
import { createLibrary } from './library';
import { renderErrors, renderPanel } from './panel';
import { createSession } from './session';
import { createSettingsDialog } from './settingsDialog';
import { createSoundPlayer } from './sounds';
import { renderTopBar } from './topBar';

export interface AppDependencies {
  readonly bundled: readonly LoadResult[];
  readonly rng: () => number;
  readonly store: Store;
  readonly source: StudySource;
  readonly saver: StudyFileSaver;
}

export interface App {
  /** Takes the studies folder's content again. */
  setBundled(results: readonly LoadResult[]): void;
}

export function startApp(root: HTMLElement, dependencies: AppDependencies): App {
  const { bundled, rng, store, source, saver } = dependencies;
  const banner = h('div', { class: 'banner' });
  const topBar = h('header', { class: 'top-bar' });
  const boardElement = h('div', { class: 'board' });
  const panel = h('section', { class: 'panel' });
  const session = createSession(store);
  const sounds = createSoundPlayer();
  const library = createLibrary(bundled, session);
  const settingsDialog = createSettingsDialog({
    session,
    store,
    source,
    saver,
    library,
    onChange: () => settingsChanged(),
  });
  const allChapters = (): Chapter[] => library.studies().flatMap((study) => study.chapters);
  root.replaceChildren(banner, topBar, boardElement, panel, settingsDialog.element);

  let trainer: TrainerState | undefined;
  let lastKeys: readonly string[] = [];
  let timer: number | undefined;
  const dismissed = new Set<LoadError>();

  const board = createBoard(boardElement, (orig, dest, promotion) =>
    dispatch({ type: 'studentMove', uci: boardUci(orig, dest, promotion) }),
  );

  const mode = (): Mode => session.data().settings.mode;

  const start = (chapter: Chapter): TrainerState => {
    const { opponentVaries } = session.data().settings;
    // Side lines for the opponent belong to Drill; a lesson follows the main line.
    return createTrainer(chapter, mode(), {
      opponentVaries: opponentVaries && mode() === 'drill',
    });
  };

  const open = (chapter: Chapter | undefined): void => {
    window.clearTimeout(timer);
    if (chapter) lastKeys = [...lastKeys, chapter.key].slice(-RECENT_CHAPTERS_EXCLUDED);
    trainer = chapter && start(chapter);
    render();
  };

  const randomChapter = (): Chapter | undefined => {
    const { settings, stats } = session.data();
    const pool = poolChapters(library.studies(), settings);
    return pickChapter(pool, stats, Date.now(), rng, lastKeys);
  };

  const dispatch = (action: Action): void => {
    if (!trainer) return;
    const previous = trainer;
    const next = reduce(previous, action);
    if (next !== previous) {
      trainer = next;
      if (next.phase === 'done' && previous.phase !== 'done') session.recordFinishedRun(next);
      if (session.data().settings.sound) sounds.play(soundCues(previous, next));
      schedule(next);
    }
    // Render even without a change: a rejected move has to be put back on the board.
    render();
  };

  // A note on the student's own move waits for "Continue" instead of a timer.
  const waitsForContinue = (state: TrainerState): boolean =>
    state.phase === 'opponentToMove' &&
    state.mode === 'learn' &&
    Boolean(state.path.at(-1)?.comment);

  const schedule = (state: TrainerState): void => {
    window.clearTimeout(timer);
    if (state.phase === 'opponentToMove' && !waitsForContinue(state)) {
      timer = window.setTimeout(() => dispatch({ type: 'opponentMove', rng }), OPPONENT_DELAY_MS);
    } else if (state.phase === 'wrong') {
      timer = window.setTimeout(() => dispatch({ type: 'takeback' }), TAKEBACK_DELAY_MS);
    }
  };

  // Learn mode goes through the chapters in order; Drill mode picks by weight.
  const next = (): void => {
    if (mode() === 'drill') return open(randomChapter());
    const chapters = allChapters();
    const current = trainer ? chapters.indexOf(trainer.chapter) : -1;
    open(chapters[(current + 1) % chapters.length]);
  };

  const setMode = (chosen: Mode): void => {
    if (chosen === mode()) return;
    session.update((data) => ({ ...data, settings: { ...data.settings, mode: chosen } }));
    // Drilling the chapter on screen would be no test, so Drill starts with a new one.
    open(chosen === 'drill' ? randomChapter() : (trainer?.chapter ?? allChapters()[0]));
  };

  // Settings can change the mode, fill an empty pool, or remove or refresh the chapter on screen.
  const settingsChanged = (): void => {
    const current = trainer?.chapter;
    const chapters = allChapters();
    const same = chapters.find(
      (chapter) => chapter.studyId === current?.studyId && chapter.key === current.key,
    );
    const sameMode = trainer?.mode === mode();
    if (sameMode && same === current) return render();

    const fallback = mode() === 'drill' ? randomChapter() : chapters[0];
    open(sameMode || mode() === 'learn' ? (same ?? fallback) : fallback);
  };

  const commands = {
    start: () => dispatch({ type: 'begin' }),
    continue: () => {
      if (trainer && waitsForContinue(trainer)) dispatch({ type: 'opponentMove', rng });
    },
    hint: () => {
      if (trainer && panelView(trainer).canHint) dispatch({ type: 'hint' });
    },
    // A fresh trainer rather than a restart, so that changed settings apply.
    retry: () => {
      if (!trainer) return;
      window.clearTimeout(timer);
      trainer = start(trainer.chapter);
      render();
    },
    next,
  };

  const renderBanner = (): void => {
    const errors = library.errors().filter((error) => !dismissed.has(error));
    banner.replaceChildren(
      ...(session.persistent()
        ? []
        : [h('p', { class: 'errors' }, "Your browser is not saving: progress won't be kept.")]),
      ...(errors.length ? [renderErrors(errors, () => dismissErrors(errors))] : []),
    );
  };

  const renderHeader = (): void => {
    const studies = library.studies();
    const chapter = trainer?.chapter;
    const studyIndex = Math.max(
      0,
      studies.findIndex((study) => study.id === chapter?.studyId),
    );
    const poolSize = poolChapters(studies, session.data().settings).length;
    topBar.replaceChildren(
      ...renderTopBar({
        mode: mode(),
        studies,
        studyIndex,
        chapterIndex: chapter ? (studies[studyIndex]?.chapters.indexOf(chapter) ?? 0) : 0,
        poolLabel: `Drill pool: ${poolSize} ${poolSize === 1 ? 'chapter' : 'chapters'}`,
        onMode: setMode,
        onSettings: settingsDialog.open,
        onStudy: (index) => open(studies[index]?.chapters[0]),
        onChapter: (index) => open(studies[studyIndex]?.chapters[index]),
      }),
    );
  };

  const renderTrainer = (state: TrainerState): void => {
    panel.replaceChildren(
      ...renderPanel({
        state,
        canContinue: waitsForContinue(state),
        onStart: commands.start,
        onContinue: commands.continue,
        onHint: commands.hint,
        onRetry: commands.retry,
        onNext: commands.next,
      }),
    );
    panel.dataset['plies'] = String(state.path.length);
    panel.dataset['phase'] = state.phase;
    boardElement.classList.toggle('shake', state.phase === 'wrong');
    board.render(boardView(state));
  };

  const render = (): void => {
    // Re-rendering replaces the controls, so put focus back for keyboard users.
    const focused = document.activeElement?.id;
    renderBanner();
    renderHeader();
    if (trainer) renderTrainer(trainer);
    else panel.replaceChildren(h('p', {}, emptyText()));
    if (focused) document.getElementById(focused)?.focus();
  };

  const emptyText = (): string =>
    allChapters().length
      ? 'No chapter matches your drill settings.'
      : 'No studies yet. Add a PGN file in Settings (⚙).';

  const dismissErrors = (errors: readonly LoadError[]): void => {
    errors.forEach((error) => dismissed.add(error));
    render();
  };

  listenForShortcuts(commands, () => board.isPicking() || settingsDialog.element.open);
  open(mode() === 'drill' ? randomChapter() : allChapters()[0]);

  return {
    setBundled(results) {
      library.setBundled(results);
      settingsChanged();
      settingsDialog.refresh();
    },
  };
}
