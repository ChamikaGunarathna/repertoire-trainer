import { createBoard } from '../board/board';
import { OPPONENT_DELAY_MS, RECENT_CHAPTERS_EXCLUDED, TAKEBACK_DELAY_MS } from '../config';
import { pickChapter } from '../core/scheduler/pickChapter';
import { boardUci, createTrainer, reduce } from '../core/trainer/trainer';
import { boardView, panelView } from '../core/trainer/view';
import type { Action, Chapter, LoadError, Mode, Study, TrainerState } from '../core/types';
import { h } from './dom';
import { listenForShortcuts } from './keyboard';
import { renderErrors, renderPanel } from './panel';
import { renderTopBar } from './settings';

export function startApp(
  root: HTMLElement,
  studies: readonly Study[],
  errors: readonly LoadError[],
  rng: () => number,
): void {
  const banner = h('div');
  const topBar = h('header', { class: 'top-bar' });
  const boardElement = h('div', { class: 'board' });
  const panel = h('section', { class: 'panel' });
  root.replaceChildren(banner, topBar, boardElement, panel);

  const chapters = studies.flatMap((study) => study.chapters);
  let mode: Mode = 'learn';
  let trainer: TrainerState | undefined;
  let lastKeys: readonly string[] = [];
  let timer: number | undefined;
  let errorsDismissed = false;

  const board = createBoard(boardElement, (orig, dest, promotion) =>
    dispatch({ type: 'studentMove', uci: boardUci(orig, dest, promotion) }),
  );

  const open = (chapter: Chapter | undefined): void => {
    if (!chapter) return;
    window.clearTimeout(timer);
    lastKeys = [...lastKeys, chapter.key].slice(-RECENT_CHAPTERS_EXCLUDED);
    trainer = createTrainer(chapter, mode, { opponentVaries: false });
    render();
  };

  const dispatch = (action: Action): void => {
    if (!trainer) return;
    const next = reduce(trainer, action);
    if (next !== trainer) {
      trainer = next;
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

  // Learn mode goes through the chapters in order; Drill mode picks at random.
  const next = (): void => {
    if (!trainer) return;
    const following = chapters[(chapters.indexOf(trainer.chapter) + 1) % chapters.length];
    open(mode === 'drill' ? pickChapter(chapters, rng, lastKeys) : following);
  };

  const setMode = (chosen: Mode): void => {
    if (chosen === mode) return;
    mode = chosen;
    // Drilling the chapter on screen would be no test, so Drill starts with a new one.
    open(chosen === 'drill' ? pickChapter(chapters, rng, lastKeys) : trainer?.chapter);
  };

  const commands = {
    start: () => dispatch({ type: 'begin' }),
    continue: () => {
      if (trainer && waitsForContinue(trainer)) dispatch({ type: 'opponentMove', rng });
    },
    hint: () => {
      if (trainer && panelView(trainer).canHint) dispatch({ type: 'hint' });
    },
    retry: () => dispatch({ type: 'restart' }),
    next,
  };

  const render = (): void => {
    // Re-rendering replaces the controls, so put focus back for keyboard users.
    const focused = document.activeElement?.id;
    const showErrors = errors.length > 0 && !errorsDismissed;
    banner.replaceChildren(...(showErrors ? [renderErrors(errors, dismissErrors)] : []));
    if (!trainer) {
      panel.replaceChildren(h('p', {}, 'No chapter to show.'));
      return;
    }

    const { chapter } = trainer;
    const studyIndex = studies.findIndex((study) => study.id === chapter.studyId);
    topBar.replaceChildren(
      ...renderTopBar({
        mode,
        studies,
        studyIndex,
        chapterIndex: studies[studyIndex]?.chapters.indexOf(chapter) ?? 0,
        onMode: setMode,
        onStudy: (index) => open(studies[index]?.chapters[0]),
        onChapter: (index) => open(studies[studyIndex]?.chapters[index]),
      }),
    );
    panel.replaceChildren(
      ...renderPanel({
        state: trainer,
        canContinue: waitsForContinue(trainer),
        onStart: commands.start,
        onContinue: commands.continue,
        onHint: commands.hint,
        onRetry: commands.retry,
        onNext: commands.next,
      }),
    );
    panel.dataset['plies'] = String(trainer.path.length);
    panel.dataset['phase'] = trainer.phase;
    boardElement.classList.toggle('shake', trainer.phase === 'wrong');
    board.render(boardView(trainer));
    if (focused) document.getElementById(focused)?.focus();
  };

  const dismissErrors = (): void => {
    errorsDismissed = true;
    render();
  };

  listenForShortcuts(commands, () => board.isPicking());
  open(chapters[0]);
  if (!trainer) render();
}
