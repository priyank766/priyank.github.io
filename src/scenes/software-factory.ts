import './software-factory.css';
import { el, steps, svg, type Scene } from './kit';

interface Job { id: number; area: string; item: string; fault: string; tech: string; window: string; part: 'van' | 'depot'; from: number; to: number }

// One working day, in hours. The time now is 12:40.
const jobs: Job[] = [
  { id: 4181, area: 'Elm Park', item: 'Washer', fault: 'won’t drain', tech: 'Dana', window: '09-11', part: 'van', from: 9, to: 10.5 },
  { id: 4182, area: 'Harbour St', item: 'Oven', fault: 'no heat', tech: 'Luis', window: '09-11', part: 'van', from: 9.5, to: 11.25 },
  { id: 4183, area: 'Mill Lane', item: 'Dishwasher', fault: 'leaks', tech: 'Dana', window: '11-13', part: 'van', from: 11.25, to: 13 },
  { id: 4184, area: 'Old Town', item: 'Dryer', fault: 'no heat', tech: 'Mei', window: '09-11', part: 'van', from: 9, to: 10.75 },
  { id: 4185, area: 'Park Row', item: 'Hob', fault: 'one ring dead', tech: 'Omar', window: '10-12', part: 'van', from: 10, to: 11.75 },
  { id: 4186, area: 'Station Rd', item: 'Freezer', fault: 'ices up', tech: 'Luis', window: '12-14', part: 'van', from: 12.25, to: 14 },
  { id: 4187, area: 'Hill Road', item: 'Fridge', fault: 'not cooling', tech: 'Omar', window: '13-15', part: 'depot', from: 15 + 2 / 3, to: 17 },
  { id: 4188, area: 'Canal St', item: 'Washer', fault: 'no spin', tech: 'Mei', window: '12-14', part: 'van', from: 12.5, to: 14.25 },
  { id: 4189, area: 'Elm Park', item: 'Dryer', fault: 'noisy', tech: 'Dana', window: '14-16', part: 'van', from: 14, to: 15.75 },
  { id: 4190, area: 'West End', item: 'Oven', fault: 'door broken', tech: 'Luis', window: '15-17', part: 'van', from: 15, to: 16.75 },
  { id: 4191, area: 'Quay St', item: 'Freezer', fault: 'not cold', tech: 'Mei', window: '15-17', part: 'van', from: 15.25, to: 17 },
];
const late = 4187, now = 12 + 2 / 3;

interface Box { x: number; y: number; w: number; h: number }

/** Where a node sits inside the visual, not counting anything that is moving. */
function place(node: HTMLElement, root: HTMLElement): Box {
  let x = 0, y = 0;
  for (let n: HTMLElement | null = node; n && n !== root; n = n.offsetParent as HTMLElement | null) {
    x += n.offsetLeft + (n === node ? 0 : n.clientLeft);
    y += n.offsetTop + (n === node ? 0 : n.clientTop);
  }
  return { x, y, w: node.offsetWidth, h: node.offsetHeight };
}

const head = (long: string, short: string): HTMLElement =>
  el('b', {}, el('span', { className: 'f-long' }, long), el('span', { className: 'f-short' }, short));
const at = (node: HTMLElement, from: number, to: number): HTMLElement => {
  node.style.setProperty('--s', from.toFixed(3));
  node.style.setProperty('--e', to.toFixed(3));
  return node;
};

export function mount(root: HTMLElement): Scene {
  const old = el('div', { className: 'f-in f-old' }, head('Old system', 'Old app'),
    el('pre', {}, ['NORTHSIDE REPAIRS  12/05', 'JOB  TECH ST  AREA', ...jobs.map((j) =>
      `${j.id} ${j.tech.toUpperCase().padEnd(4)} ${j.to < now ? 'CL' : 'OP'}  ${j.area.toUpperCase()}`)].join('\n')));
  const csv = el('div', { className: 'f-in f-csv' }, head('jobs.csv', 'jobs.csv'),
    el('pre', {}, 'id,area,item,fault,tech,window,part\n', ...jobs.slice(5).map((j) => {
      const text = `${j.id},${j.area},${j.item.toLowerCase()},${j.fault},${j.tech},${j.window},${j.part}\n`;
      return j.id === late ? el('mark', {}, text) : text;
    })));
  const brief = el('div', { className: 'f-in f-brief' }, head('Requirements', 'Must do'),
    el('p', { className: 'f-key' }, el('i', {}, 'R-07'), 'Warn us before a job runs late.'),
    el('p', {}, el('i', {}, 'R-08'), 'Show each technician’s whole day on one screen.'),
    el('p', {}, el('i', {}, 'R-09'), 'Show if the part is in the van or at the depot.'));
  const chat = el('div', { className: 'f-in f-chat' }, head('Ruth, office', 'Ruth'),
    el('p', { className: 'f-key' }, 'If one is late, tell me why.'),
    el('p', {}, 'Customers always ask, and I have to ring the depot to find out.'));
  const inputs = [old, csv, brief, chat];

  const panel = el('div', { className: 'f-panel' });
  const top = el('div', { className: 'f-top' }, el('b', {}, 'Northside Repairs'), el('span', {}, 'Tuesday 12 May'),
    el('span', { className: 'f-legend' }, el('i', { className: 'f-van' }), 'Part in van', el('i', { className: 'f-depot' }), 'At depot'));
  const hours = [9, 10, 11, 12, 13, 14, 15, 16].map((h) =>
    at(el('span', { className: h < 12 ? 'f-hour f-am' : 'f-hour' }, `${h}:00`), h, h + 1));
  const axis = el('div', { className: 'f-axis' }, el('div', { className: 'f-time' }, ...hours));

  const blocks: HTMLElement[] = [];
  const lanes = ['Dana', 'Luis', 'Omar', 'Mei'].map((tech) => {
    const time = el('div', { className: 'f-time' }, ...hours.map((h) => {
      const line = el('i', { className: `f-tickline${h.classList.contains('f-am') ? ' f-am' : ''}` });
      line.style.cssText = h.style.cssText;
      return line;
    }));
    if (tech === 'Omar') time.append(at(el('div', { className: 'f-promise' }, 'Promised', el('span', {}, '\u00a013 to 15')), 13, 15));
    for (const j of jobs.filter((x) => x.tech === tech)) {
      const cls = ['f-job', j.to < 12 && 'f-am', j.to < now && 'f-done', j.id === late && 'f-late'].filter(Boolean).join(' ');
      const block = at(el('div', { className: cls }, el('b', {}, j.item), el('span', {}, j.area),
        el('i', { className: j.part === 'van' ? 'f-van' : 'f-depot' })), j.from, j.to);
      block.style.setProperty('--n', String(blocks.length));
      blocks.push(block);
      time.append(block);
    }
    return el('div', { className: `f-lane f-${tech.toLowerCase()}` }, el('span', { className: 'f-who' }, tech), time);
  });
  const clock = el('div', { className: 'f-now' }, el('div', { className: 'f-time' }, at(el('i'), now, now)));

  const fact = (name: string, value: string): HTMLElement => el('p', {}, el('span', {}, name), value);
  const detail = el('div', { className: 'f-detail' },
    el('div', { className: 'f-what' }, el('b', {}, 'Fridge, not cooling'), el('span', {}, 'Job 4187'), el('strong', {}, '40 min late')),
    el('div', { className: 'f-facts' }, fact('Promised', '13:00 to 15:00'), fact('Arriving', '15:40'),
      el('p', { className: 'f-why' }, el('span', {}, 'Why'), 'Fan motor is at the depot until 15:00')));
  const product = el('div', { className: 'f-product' }, panel, top, axis, ...lanes, clock, detail);

  const checks = el('div', { className: 'f-checks' },
    ...['Read', 'Plan', 'Build', 'Test'].map((c) => el('span', { className: 'f-check' }, c,
      svg('svg', { viewBox: '0 0 16 16' }, svg('path', { d: 'M2.5 8.5l3.6 3.6L13.5 4', pathLength: 1 })))),
    el('span', { className: 'note' }, 'Example'));

  const paths = inputs.map((_, i) => svg('path', { class: `f-path f-path-${i}`, pathLength: 1 }));
  const all = el('div', { className: 'f-all' }, el('div', { className: 'f-inputs' }, ...inputs), product, checks);
  all.append(svg('svg', { class: 'f-lines' }, ...paths));
  all.setAttribute('aria-hidden', 'true');
  root.replaceChildren(all);

  const measure = (): void => {
    const W = root.clientWidth, H = root.clientHeight;
    if (!W) return;
    const from = inputs.map((n) => place(n, root)) as [Box, Box, Box, Box];
    const p = place(panel, root);
    // At the start the four inputs fill the whole visual, two by two.
    inputs.forEach((n, i) => {
      const b = from[i] as Box, s = Math.min(1.7, (W / 2 - 8) / b.w, (H / 2 - 12) / b.h);
      n.style.setProperty('--cx', `${(i % 2 ? W - b.w * s : 0) - b.x}px`);
      n.style.setProperty('--cy', `${(i > 1 ? H / 2 : 0) + (H / 2 - b.h * s) / 2 - b.y}px`);
      n.style.setProperty('--cs', String(s));
      const x = Math.round(b.x + b.w / 2) + 0.5;
      paths[i]?.setAttribute('d', `M${x} ${b.y + b.h}V${p.y}`);
    });
    const fly = (part: HTMLElement, b: Box): void => {
      const q = place(part, root);
      part.style.setProperty('--fx', `${b.x + 8 - q.x}px`);
      part.style.setProperty('--fy', `${b.y + b.h / 2 - q.y}px`);
    };
    const [o, c, , r] = from;
    panel.style.setProperty('--from', `translate(${o.x - p.x}px, ${o.y - p.y}px) scale(${o.w / p.w}, ${o.h / p.h})`);
    blocks.forEach((b) => fly(b, c));
    fly(detail, r);
  };
  measure();
  new ResizeObserver(measure).observe(root);
  void document.fonts.ready.then(measure);
  return steps(root, [650, 1150, 1650, 2400, 2950, 3450]);
}
