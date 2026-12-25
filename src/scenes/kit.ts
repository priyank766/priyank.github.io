export interface Scene {
  /** Plays the visual from the start. Called each time it comes well into view. */
  play(): void;
  /** Shows the finished picture at once. */
  rest(): void;
}

export interface SceneModule { mount(root: HTMLElement): Scene }

type Child = Node | string;
type Props<K extends keyof HTMLElementTagNameMap> = Partial<Omit<HTMLElementTagNameMap[K], 'style' | 'children'>>;

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Props<K> = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  Object.assign(node, props);
  node.append(...children);
  return node;
}

export function svg<K extends keyof SVGElementTagNameMap>(tag: K, props: Record<string, string | number> = {}, ...children: Child[]): SVGElementTagNameMap[K] {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [name, value] of Object.entries(props)) node.setAttribute(name, String(value));
  node.append(...children);
  return node;
}

/**
 * Moves a visual through its steps. The root carries data-step (0, 1, 2 and so on) and the
 * stylesheet does the rest, so the last step is always the finished picture.
 * times: when each step after 0 begins, in milliseconds.
 */
export function steps(root: HTMLElement, times: readonly number[], on?: (step: number) => void): Scene {
  let timers: number[] = [];
  const set = (step: number): void => {
    root.dataset.step = String(step);
    on?.(step);
  };
  const clear = (): void => {
    timers.forEach(clearTimeout);
    timers = [];
  };
  return {
    play() {
      clear();
      // Go back to the start without showing the way back.
      root.classList.add('reset');
      set(0);
      void root.offsetWidth;
      root.classList.remove('reset');
      timers = times.map((at, i) => window.setTimeout(() => set(i + 1), at));
    },
    rest() {
      clear();
      root.classList.add('reset');
      set(times.length);
      void root.offsetWidth;
      root.classList.remove('reset');
    },
  };
}
