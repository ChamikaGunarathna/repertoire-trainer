/*
 * The board library only draws straight arrows. This redraws the ones that span a knight's jump
 * as an L: two squares first, then one. It covers arrows from comments, hints and the mouse alike.
 */

type Point = readonly [number, number];

// In the library's drawing, one square is one unit and a knight's jump is this long.
const JUMP = Math.hypot(1, 2);
// The library stops an arrow short of its target square by at most this much.
const MAX_GAP = 20 / 64;

/** The corner and the tip of the L, if the straight arrow from `start` to `end` is a knight's. */
export function knightPath(start: Point, end: Point): readonly [Point, Point] | undefined {
  const dx = end[0] - start[0];
  const dy = end[1] - start[1];
  const length = Math.hypot(dx, dy);
  const gap = JUMP - length;
  if (gap < -0.001 || gap > MAX_GAP + 0.001) return undefined;

  const x = (dx / length) * JUMP;
  const y = (dy / length) * JUMP;
  const isJump = [x, y].every((part) => Math.abs(part - Math.round(part)) < 0.001);
  if (!isJump) return undefined;

  const [jumpX, jumpY] = [Math.round(x), Math.round(y)];
  const wideFirst = Math.abs(jumpX) === 2;
  const corner: Point = wideFirst ? [start[0] + jumpX, start[1]] : [start[0], start[1] + jumpY];
  // The arrow head follows the last leg, so the gap is taken off that leg.
  const tip: Point = wideFirst
    ? [corner[0], start[1] + jumpY - Math.sign(jumpY) * gap]
    : [start[0] + jumpX - Math.sign(jumpX) * gap, corner[1]];
  return [corner, tip];
}

/** Keeps the knight arrows inside `element` bent, however often the board redraws them. */
export function bendKnightArrows(element: HTMLElement): void {
  const bend = (): void => element.querySelectorAll('svg line').forEach(bendArrow);
  new MutationObserver(bend).observe(element, { childList: true, subtree: true });
  bend();
}

function bendArrow(line: Element): void {
  const value = (name: string): number => Number(line.getAttribute(name));
  const start: Point = [value('x1'), value('y1')];
  const bent = knightPath(start, [value('x2'), value('y2')]);
  if (!bent) return;

  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  for (const name of ['stroke', 'stroke-width', 'stroke-linecap', 'marker-end', 'opacity']) {
    path.setAttribute(name, line.getAttribute(name) ?? '');
  }
  const [corner, tip] = bent;
  path.setAttribute('d', `M${start.join(' ')} L${corner.join(' ')} L${tip.join(' ')}`);
  path.setAttribute('fill', 'none');
  path.setAttribute('stroke-linejoin', 'round');
  line.replaceWith(path);
}
