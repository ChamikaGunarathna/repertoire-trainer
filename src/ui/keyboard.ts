export interface Commands {
  readonly start: () => void;
  readonly continue: () => void;
  readonly hint: () => void;
  readonly retry: () => void;
  readonly next: () => void;
}

/**
 * H hint, N next, R retry, Space start or continue. Commands that do not fit the current phase
 * do nothing. `isBusy` keeps keys from acting behind an open promotion picker or settings.
 */
export function listenForShortcuts(commands: Commands, isBusy: () => boolean): void {
  document.addEventListener('keydown', (event) => {
    const { target } = event;
    if (event.repeat || event.ctrlKey || event.metaKey || event.altKey || isBusy()) return;
    // Letters typed into a list jump between its options.
    if (target instanceof HTMLSelectElement) return;

    const key = event.key.toLowerCase();
    if (key === 'h') commands.hint();
    else if (key === 'n') commands.next();
    else if (key === 'r') commands.retry();
    else if (key === ' ' && !(target instanceof HTMLButtonElement)) {
      event.preventDefault(); // no page scroll
      commands.start();
      commands.continue();
    }
  });
}
