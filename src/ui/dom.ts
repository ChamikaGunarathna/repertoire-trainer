type Attributes = Record<string, string | number | boolean | EventListener | undefined>;
type Child = Node | string | false | undefined;

/** Creates an element. Function attributes named `on...` become event listeners. */
export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attributes: Attributes = {},
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) {
    if (typeof value === 'function') element.addEventListener(name.slice(2), value);
    else if (value === true) element.setAttribute(name, '');
    else if (value !== false && value !== undefined) element.setAttribute(name, String(value));
  }
  element.append(...children.filter((child) => child !== false && child !== undefined));
  return element;
}

/**
 * Click handler that drops focus after a mouse or touch click, so the keyboard shortcuts are not
 * swallowed by the button. Keyboard activation keeps focus.
 */
export function releaseAfterClick(action: () => void): EventListener {
  return (event) => {
    if ((event as MouseEvent).detail > 0) (event.currentTarget as HTMLElement).blur();
    action();
  };
}

export function select(
  id: string,
  labels: readonly string[],
  selected: number,
  onPick: (index: number) => void,
): HTMLSelectElement {
  const element = h(
    'select',
    { id, 'aria-label': id, onchange: () => onPick(element.selectedIndex) },
    ...labels.map((label, index) => h('option', { selected: index === selected }, label)),
  );
  return element;
}
