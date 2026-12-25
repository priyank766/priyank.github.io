import './anchor.css';
import { el, steps, svg, type Scene } from './kit';

const fact = (): HTMLElement => el('span', { className: 'a-fact' }, 'Tests run with ', el('code', {}, 'pnpm test'), ', not npm');
const slot = (): HTMLElement => el('div', { className: 'a-slot' }, fact());
const code = (text: string, className = ''): HTMLElement => el('p', { className: `a-code ${className}` }, text);

/** Where a node sits inside the visual, not counting anything that is moving. */
function place(node: HTMLElement, root: HTMLElement): { x: number; y: number; w: number; h: number } {
  let x = 0, y = 0;
  for (let n: HTMLElement | null = node; n && n !== root; n = n.offsetParent as HTMLElement | null) {
    x += n.offsetLeft + (n === node ? 0 : n.clientLeft);
    y += n.offsetTop + (n === node ? 0 : n.clientTop);
  }
  return { x, y, w: node.offsetWidth, h: node.offsetHeight };
}

export function mount(root: HTMLElement): Scene {
  const learned = slot(), kept = slot(), cursorSlot = slot(), codexSlot = slot();
  const bar = (name: string, state: string): HTMLElement =>
    el('div', { className: 'a-bar' }, el('span', {}, name), el('span', { className: 'note' }, state));

  const claude = el('div', { className: 'sheet a-win a-claude' }, bar('Claude Code', 'Learns it'),
    code('> npm test'), code('This project uses pnpm.', 'a-dim'), learned);
  const memory = el('div', { className: 'a-memory' },
    el('div', { className: 'a-title' }, 'Project memory'), kept,
    el('p', { className: 'a-old' }, 'The database is Postgres'),
    el('p', { className: 'a-old' }, 'Prices are kept in cents'));
  const cursor = el('div', { className: 'sheet a-win a-cursor' }, bar('Cursor', 'New session'), cursorSlot,
    code('> Check the login page'), code('$ pnpm test login', 'a-dim'));
  const codex = el('div', { className: 'sheet a-win a-codex' }, bar('Codex', 'New session'), codexSlot,
    code('> Fix the refund bug'), code('$ pnpm test refunds', 'a-dim'));

  const paths = [1, 2, 3].map((n) => svg('path', { class: `a-path a-path-${n}`, pathLength: 1 }));
  const lines = svg('svg', { class: 'a-lines' }, ...paths);
  // The same strip all the way. Two copies wait exactly under the one kept in memory.
  const strips = [1, 2, 3].map((n) => {
    const s = fact();
    s.classList.add('a-strip', `a-strip-${n}`);
    return s;
  });
  const all = el('div', { className: 'a-all' }, claude, memory, cursor, codex);
  all.append(lines, ...strips);
  all.setAttribute('aria-hidden', 'true');
  root.replaceChildren(all);

  const measure = (): void => {
    const [a, m, u, x] = [learned, kept, cursorSlot, codexSlot].map((n) => place(n, root)) as
      [ReturnType<typeof place>, ReturnType<typeof place>, ReturnType<typeof place>, ReturnType<typeof place>];
    if (!a.w) return;
    for (const [k, p] of Object.entries({ a, m, u, x })) {
      all.style.setProperty(`--${k}x`, `${p.x}px`);
      all.style.setProperty(`--${k}y`, `${p.y}px`);
    }
    const mid = (p: typeof a): number => Math.round(p.y + p.h / 2) + 0.5;
    const narrow = root.clientWidth <= 640;
    const down = Math.round(a.x + a.w * (narrow ? 0.88 : 0.95)) + 0.5;
    paths[0]?.setAttribute('d', `M${down} ${a.y + a.h}V${m.y}`);
    if (narrow) {
      const far = root.clientWidth - 10.5;
      paths[1]?.setAttribute('d', `M${down} ${m.y + m.h}V${u.y}`);
      paths[2]?.setAttribute('d', `M${m.x + m.w} ${mid(m)}H${far}V${mid(x)}H${x.x + x.w}`);
    } else {
      const cx = Math.round(x.x + x.w * 0.82) + 0.5;
      paths[1]?.setAttribute('d', `M${m.x} ${mid(m)}H16.5V${mid(u)}H${u.x}`);
      paths[2]?.setAttribute('d', `M${m.x + m.w} ${mid(m)}H${cx}V${x.y}`);
    }
  };
  measure();
  new ResizeObserver(measure).observe(root);
  void document.fonts.ready.then(measure);
  return steps(root, [500, 1250, 2050, 2500, 2950, 3400]);
}
