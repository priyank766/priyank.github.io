export const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const OUT = 'cubic-bezier(.22, .8, .3, 1)';

export const clamp = (v: number, low = 0, high = 1): number => Math.min(high, Math.max(low, v));
export const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
export const smooth = (t: number): number => {
  const x = clamp(t);
  return x * x * (3 - 2 * x);
};
export const easeInOut = (t: number): number => {
  const x = clamp(t);
  return x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2;
};
export const easeOut = (t: number): number => 1 - (1 - clamp(t)) ** 4;

/** Brings the parts of a view in, one just after the other, from the direction of travel. */
export function enter(nodes: HTMLElement[], duration: number, way: 1 | -1): Animation[] {
  const step = Math.min(45, (duration * 0.35) / Math.max(1, nodes.length));
  return nodes.map((node, i) =>
    node.animate([{ opacity: 0, transform: `translateY(${way * 30}px)` }, { opacity: 1, transform: 'none' }], {
      duration: duration - step * i, delay: step * i, easing: OUT, fill: 'backwards',
    }),
  );
}
