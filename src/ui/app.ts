import { createBoard } from '../board/board';
import { mainline } from '../core/pgn/loadStudy';
import { positionView } from '../core/trainer/view';
import type { LoadError, Study } from '../core/types';
import { h } from './dom';
import { renderErrors, renderPanel, renderPicker } from './panel';

// Temporary main-line viewer; the trainer replaces it in milestone 2.
interface ViewerState {
  readonly studyIndex: number;
  readonly chapterIndex: number;
  readonly step: number;
  readonly errorsDismissed: boolean;
}

export function startApp(
  root: HTMLElement,
  studies: readonly Study[],
  errors: readonly LoadError[],
): void {
  const banner = h('div');
  const picker = h('header', { class: 'picker' });
  const boardElement = h('div', { class: 'board' });
  const panel = h('section', { class: 'panel' });
  root.replaceChildren(banner, picker, boardElement, panel);
  const board = createBoard(boardElement);

  let state: ViewerState = { studyIndex: 0, chapterIndex: 0, step: 0, errorsDismissed: false };

  const update = (change: Partial<ViewerState>): void => {
    state = { ...state, ...change };
    // Re-rendering replaces the controls, so put focus back for keyboard users.
    const focused = document.activeElement?.id;
    render();
    if (focused) document.getElementById(focused)?.focus();
  };

  const render = (): void => {
    const showErrors = errors.length > 0 && !state.errorsDismissed;
    banner.replaceChildren(
      ...(showErrors ? [renderErrors(errors, () => update({ errorsDismissed: true }))] : []),
    );
    picker.replaceChildren(
      ...renderPicker({
        studies,
        studyIndex: state.studyIndex,
        chapterIndex: state.chapterIndex,
        onStudy: (studyIndex) => update({ studyIndex, chapterIndex: 0, step: 0 }),
        onChapter: (chapterIndex) => update({ chapterIndex, step: 0 }),
      }),
    );

    const chapter = studies[state.studyIndex]?.chapters[state.chapterIndex];
    if (!chapter) {
      panel.replaceChildren(h('p', {}, 'No chapter to show.'));
      return;
    }
    const node = mainline(chapter.root)[state.step - 1];
    board.render(
      positionView({
        fen: node?.fenAfter ?? chapter.startFen,
        orientation: chapter.orientation,
        lastMoveUci: node?.uci,
        shapes: node?.shapes ?? chapter.introShapes,
      }),
    );
    panel.replaceChildren(
      ...renderPanel({
        chapter,
        note: node ? node.comment : chapter.intro,
        lastMove: node
          ? `${Math.ceil(node.ply / 2)}${node.mover === 'white' ? '.' : '...'}${node.san}`
          : '',
        step: state.step,
        onStep: (step) => update({ step }),
      }),
    );
  };

  render();
}
