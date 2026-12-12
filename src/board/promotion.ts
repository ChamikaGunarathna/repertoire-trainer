import type { Color, PromotionRole } from '../core/types';

const CHOICES: readonly PromotionRole[] = ['queen', 'knight', 'rook', 'bishop'];

/** Shows the Q/N/R/B picker over the board. Returns a function that removes it. */
export function showPromotionPicker(
  container: HTMLElement,
  color: Color,
  onPick: (role: PromotionRole) => void,
  onCancel: () => void,
): () => void {
  // cg-wrap lets the buttons reuse chessground's piece images.
  const overlay = document.createElement('div');
  overlay.className = 'cg-wrap promotion';
  const close = (): void => overlay.remove();

  for (const role of CHOICES) {
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-label', `Promote to ${role}`);
    const piece = document.createElement('piece');
    piece.className = `${role} ${color}`;
    button.append(piece);
    button.addEventListener('click', () => {
      close();
      onPick(role);
    });
    overlay.append(button);
  }

  overlay.addEventListener('click', (event) => {
    if (event.target !== overlay) return;
    close();
    onCancel();
  });
  container.append(overlay);
  return close;
}
