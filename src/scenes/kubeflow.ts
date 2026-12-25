import './kubeflow.css';
import { el, steps, svg, type Scene } from './kit';

/** Each step of the request: its name, what it does, and when it starts and ends in milliseconds. */
const rows = [
  { name: 'Limit', does: 'Is this too many at once?', from: 0, to: 80, missing: true },
  { name: 'Preview', does: 'Shows what will change', from: 80, to: 170 },
  { name: 'Confirm', does: 'Asks before going on', from: 170, to: 290 },
  { name: 'Run', does: 'Stops the job', from: 290, to: 420 },
  { name: 'Log', does: 'Writes down what was done', from: 420, to: 500, missing: true },
];
const LONG = 500;

export function mount(root: HTMLElement): Scene {
  const lane = (kind: string, r: (typeof rows)[number], i: number): HTMLElement => {
    const box = el('div', { className: `lane ${kind}` });
    box.style.gridRow = String(i + 2);
    const bar = el('span', { className: 'bar' });
    if (kind === 'sent' && r.missing) {
      box.classList.add('gap', r.from ? 'late' : 'early');
      box.append(el('span', { className: 'slot' }, bar), el('span', { className: 'word' }, el('span', { textContent: 'Missing' }), el('span', { textContent: 'Added' })), el('span', { className: 'wire' }));
    } else box.append(bar);
    box.style.setProperty('--from', String(r.from / LONG));
    box.style.setProperty('--long', String((r.to - r.from) / LONG));
    box.style.setProperty('--i', String(i));
    return box;
  };
  const axis = (kind: string): HTMLElement => el('div', { className: `axis ${kind}` }, el('span', { textContent: '0' }), el('span', { textContent: '500 ms' }));
  const grid = el('div', { className: 'grid' },
    el('span', { className: 'rule good' }), el('span', { className: 'rule sent' }),
    el('span', { className: 'head good', textContent: 'Expected' }), el('span', { className: 'head sent', textContent: 'Sent for review' }),
    ...rows.flatMap((r, i) => {
      const name = el('div', { className: 'part' }, el('b', { textContent: r.name }), el('span', { textContent: r.does }));
      name.style.gridRow = String(i + 2);
      return [name, lane('good', r, i), lane('sent', r, i)];
    }),
    axis('good'), axis('sent'), el('span', { className: 'spine' }));
  const tick = svg('svg', { viewBox: '0 0 18 18', width: 18, height: 18, 'aria-hidden': 'true' }, svg('path', { d: 'M2.5 9.5 7 14 15.5 4.5', fill: 'none', stroke: 'currentColor', 'stroke-width': 2 }));
  root.append(
    el('div', { className: 'sheet trace' }, el('p', { className: 'ask' }, el('span', { textContent: 'An agent asks' }), el('b', { textContent: 'Stop training job' })), grid),
    el('div', { className: 'sheet comment' },
      el('p', { className: 'who' }, el('span', { textContent: 'Priyank’s review' }), el('span', { className: 'fixed' }, tick, 'Fixed')),
      el('p', { className: 'text', textContent: 'This path skips the limit and the log.' })),
    el('p', { className: 'note', textContent: 'Example, based on problems caught in review.' }));
  // Both versions run, the gaps show, the comment points at them, the bars fill in, fixed.
  return steps(root, [100, 1300, 1800, 3300, 3900]);
}
