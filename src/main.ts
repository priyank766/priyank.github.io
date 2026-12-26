import Lenis from 'lenis';
import { contact } from './contact';
import { projects, type ProjectId } from './content';
import { Field } from './field/field';
import { clamp, easeInOut, mix, smooth, still } from './motion';
import { Passage } from './passage';
import { Places } from './places';
import { Scenes } from './scenes';
import { Stage } from './stage';

const one = <T extends HTMLElement>(selector: string, root: ParentNode = document): T => {
  const node = root.querySelector<T>(selector);
  if (!node) throw new Error(`Missing ${selector}`);
  return node;
};
const all = (selector: string, root: ParentNode = document): HTMLElement[] => [...root.querySelectorAll<HTMLElement>(selector)];

const html = document.documentElement;
const bar = one('[data-bar]');
const opening = one('.opening');
const stage = new Stage(bar);
const mainSections = all('main > [data-field]');

history.scrollRestoration = 'manual';
const places = new Places(() => passage.goal ?? scrollY);
const lenis = still ? null : new Lenis({
  lerp: 0.115,
  wheelMultiplier: 1,
  // A sideways swipe belongs to the browser: it means Back or Forward.
  virtualScroll: ({ deltaX, deltaY, event }) => event.type !== 'wheel' || (Math.abs(deltaX) <= Math.abs(deltaY) && !stepping()),
});
const scrollTo = (y: number): void => {
  lenis?.resize();
  if (lenis) lenis.scrollTo(y, { immediate: true, force: true });
  window.scrollTo(0, y);
  mark();
};
const passage = new Passage({
  main: one('main'),
  stage,
  place(y) {
    scrollTo(y);
    scrub();
  },
  scroll(y, seconds, done) {
    if (!lenis) return false;
    lenis.resize();
    lenis.scrollTo(y, { duration: seconds, easing: easeInOut, force: true, onComplete: done });
    return true;
  },
  over: () => mark(),
});
const topOf = (node: HTMLElement): number => node.getBoundingClientRect().top + scrollY;

/* ---------- The first screen: the name goes to the corner ---------- */

const nameBox = one('.name');
const nameText = one('.name > span');
const brand = one('.brand');
const openingRest = all('.statement, .index');

function scrub(): void {
  if (still) return;
  const vh = innerHeight;
  const y = scrollY;

  // On a phone the words follow close behind the name, so it moves up with the page and only shrinks.
  const phone = innerWidth <= 760;
  const land = clamp(y / (phone ? Math.max(80, nameBox.offsetTop - brand.offsetTop) : vh * 0.62));
  html.classList.toggle('landed', land >= 1);
  nameText.style.visibility = land >= 1 ? 'hidden' : '';
  if (land < 1) {
    nameText.style.transform = 'none';
    const from = nameText.getBoundingClientRect();
    const to = brand.getBoundingClientRect();
    const e = easeInOut(land);
    // The natural box has already scrolled up, so work from where it began.
    const startTop = from.top + y;
    const left = mix(from.left, to.left, e);
    const k = mix(1, to.width / from.width, 1 - (1 - e) ** 1.7);
    const top = mix(startTop, to.top + to.height / 2 - (from.height * (to.width / from.width)) / 2, phone ? land : e);
    nameText.style.transform = `translate(${left - from.left}px, ${top - from.top}px) scale(${k})`;
  }

  // Wait until the whole list has been on screen before it fades.
  const start = Math.max(0, opening.offsetHeight - vh);
  const fade = 1 - smooth((y - start) / (vh * 0.26));
  for (const node of openingRest) node.style.opacity = fade > 0.995 ? '' : String(fade);
  opening.style.pointerEvents = fade < 0.3 ? 'none' : '';
}

/* ---------- The bar always says which part of the page this is ---------- */

const partLinks = all('.topbar nav a');
const parts = mainSections;
let part = '';
let barFrom = 0;
let settling = false;
function mark(): void {
  if (still) html.classList.toggle('landed', scrollY > innerHeight * 0.62);
  bar.classList.toggle('over', scrollY > innerHeight * (innerWidth <= 760 ? 0.44 : 0.6));
  // The bar leaves while the reader moves down, and is back with the first small move up.
  const moved = scrollY - barFrom;
  if (passage.goal !== null || settling || scrollY < innerHeight * 0.7) {
    barFrom = scrollY;
    if (scrollY < innerHeight * 0.7 || passage.goal !== null) bar.classList.remove('away');
  } else if (Math.abs(moved) > 5) {
    barFrom = scrollY;
    bar.classList.toggle('away', moved > 0);
  }
  let now = 'top';
  for (const node of parts) if (node.getBoundingClientRect().top < innerHeight * 0.5) now = node.dataset.part ?? node.id;
  if (scrollY + innerHeight > document.documentElement.scrollHeight - 40) now = 'contact';
  if (passage.goal === null) point(now);
}
/** Marks one part in the menu. */
function point(now: string): void {
  if (now === part) return;
  part = now;
  for (const link of partLinks) {
    if (link.dataset.jump === now) link.setAttribute('aria-current', 'true');
    else link.removeAttribute('aria-current');
  }
}
addEventListener('scroll', mark, { passive: true });

/* ---------- On a computer each part fits one screen, and scrolling moves by whole parts ----------
 * A small scroll moves one part. A long or fast one flows on through several, without stopping
 * on the way. The next scroll never has to wait for the last one: it simply moves the goal. */

const snaps = matchMedia('(min-width: 1000px) and (min-height: 600px) and (pointer: fine)');
const stepping = (): boolean => lenis !== null && snaps.matches && mainSections.every((n) => n.offsetHeight <= innerHeight * 1.03);

/** How far a scroll has to go before the page follows, in pixels of wheel travel. */
const HOLD = 24;
/** How much further it has to go for each extra part. Notches of a mouse wheel count for more. */
const EXTRA = { touch: 950, mouse: 220 };
const scroll = { sum: 0, peak: 0, last: 0, at: 0, base: 0, mouse: false };
let goal = 0;
let speed = 0;
/** Runs ahead of the page towards the goal, so the page sets off gently instead of at full speed. */
let lead = 0;

const partNow = (): number => {
  const tops = mainSections.map(topOf);
  return tops.reduce((best, y, i) => (Math.abs(y - scrollY) < Math.abs((tops[best] ?? 0) - scrollY) ? i : best), 0);
};
function aim(index: number): void {
  const next = Math.min(mainSections.length - 1, Math.max(0, index));
  if (next === (settling ? goal : partNow()) && !settling) return;
  if (!settling) {
    speed = 0;
    lead = scrollY;
  }
  goal = next;
  settling = true;
}

/** Follows the goal like a damped spring, so a new goal bends the movement instead of restarting it. */
function follow(dt: number): void {
  const part = mainSections[goal];
  if (!settling || !part || !lenis) return;
  const to = topOf(part);
  let y = Math.abs(exact - scrollY) < 1.5 ? exact : scrollY;
  // Leaving the first screen, the name has to reach the corner, so that move takes longer.
  const pull = goal <= 1 && y < innerHeight + 2 ? 8.5 : 11.5;
  for (let left = Math.min(dt, 0.05); left > 0; left -= 0.004) {
    const h = Math.min(left, 0.004);
    lead += (to - lead) * (1 - Math.exp(-pull * h));
    speed += (pull * pull * (lead - y) - 2 * pull * speed) * h;
    y += speed * h;
  }
  const done = Math.abs(to - y) < 0.6 && Math.abs(speed) < 12;
  // The name is still on its way to the bar while the first screen is being left.
  bar.classList.toggle('away', (done ? barWay : Math.sign(speed)) > 0 && y > innerHeight * 0.7);
  if (Math.abs(speed) > 12) barWay = Math.sign(speed);
  exact = done ? to : y;
  lenis.scrollTo(exact, { immediate: true, force: true });
  if (!done) return;
  settling = false;
  speed = 0;
  barFrom = scrollY;
}
let barWay = 1;
let exact = 0;

addEventListener('wheel', (event) => {
  if (event.ctrlKey || Math.abs(event.deltaX) > Math.abs(event.deltaY) || !stepping()) return;
  event.preventDefault();
  const now = performance.now();
  const push = event.deltaY * (event.deltaMode === 1 ? 33 : event.deltaMode === 2 ? innerHeight : 1);
  const size = Math.abs(push);
  if (!size) return;
  // A trackpad keeps sending ever smaller moves after the fingers have left. A clear rise after that is a new scroll.
  const again = scroll.last < scroll.peak * 0.55 && size > scroll.last * 1.6 + 6;
  if (now - scroll.at > 150 || again || (scroll.sum !== 0 && Math.sign(push) !== Math.sign(scroll.sum))) {
    scroll.sum = scroll.peak = 0;
    scroll.base = settling ? goal : partNow();
    scroll.mouse = size >= 80;
  }
  if (size !== scroll.last && scroll.sum !== 0) scroll.mouse = false;
  scroll.at = now;
  scroll.last = size;
  scroll.peak = Math.max(scroll.peak, size);
  scroll.sum += push;
  const far = Math.abs(scroll.sum);
  if (far < HOLD) return;
  aim(scroll.base + Math.sign(scroll.sum) * (1 + Math.floor((far - HOLD) / (scroll.mouse ? EXTRA.mouse : EXTRA.touch))));
}, { passive: false });

addEventListener('keydown', (event) => {
  const target = event.target as Element;
  if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || !stepping() || target.closest('input')) return;
  const space = event.key === ' ' && !target.closest('button, a');
  const way = event.key === 'ArrowDown' || event.key === 'PageDown' || (space && !event.shiftKey) ? 1
    : event.key === 'ArrowUp' || event.key === 'PageUp' || (space && event.shiftKey) ? -1 : 0;
  if (!way) return;
  event.preventDefault();
  aim((settling ? goal : partNow()) + way);
});

// A new window size keeps the reader on the same part.
let standing = 0;
let tall = innerHeight;
let align = 0;
addEventListener('scroll', () => { if (innerHeight === tall) standing = mainSections.indexOf(sectionNow()); }, { passive: true });
addEventListener('resize', () => {
  clearTimeout(align);
  align = window.setTimeout(() => {
    const here = mainSections[standing];
    if (here && stepping()) {
      settling = false;
      scrollTo(topOf(here));
    }
    tall = innerHeight;
  }, 120);
});
const isProject = (id: string | undefined): id is ProjectId => projects.some((p) => p.id === id);

const targetOf = (id: string): HTMLElement | null => (id === 'top' ? opening : document.getElementById(id));
/** The section in the middle of the screen. */
const sectionNow = (): HTMLElement => [...mainSections].reverse().find((n) => n.getBoundingClientRect().top < innerHeight * 0.5) ?? opening;

const sectionOf = (id: string): HTMLElement | null => targetOf(id)?.closest<HTMLElement>('[data-field]') ?? null;
const headOf = (id: string): HTMLElement => targetOf(id)?.querySelector<HTMLElement>('[tabindex="-1"]') ?? one('.name');
const titleFor = (id: string): HTMLElement => (isProject(id) ? one(`#${id} .title`) : headOf(id));

/** Travels to a height of the page. The menu points at the destination from the start. */
function travel(id: string, y: number, arrived: () => void, quick = false): void {
  settling = false;
  passage.end();
  scenes.prepare(sectionOf(id));
  passage.go(y, arrived, quick);
  if (passage.goal !== null) point(sectionOf(id)?.dataset.part ?? 'top');
}

/** Follows a link inside the page. One click adds one entry, unless the reader is already in that section. */
function go(id: string, link: HTMLElement): void {
  if (sectionOf(id) !== sectionNow()) {
    places.follow(link);
    places.push(`#${id}`);
  }
  travel(id, placeOf(id), () => titleFor(id).focus({ preventScroll: true }));
}

/** Where the page has to stand for this part to be read. */
function placeOf(id: string): number {
  if (id === 'top') return 0;
  if (id === 'contact') return document.body.scrollHeight - innerHeight;
  const head = one(`#${id}`);
  const y = topOf(head.closest<HTMLElement>('[data-field]') ?? head);
  return Math.min(y, document.body.scrollHeight - innerHeight);
}

/* The browser's Back and Forward, and the swipe that does the same. */
addEventListener('popstate', (event) => {
  passage.end();
  const place = places.moved(event.state);
  const id = location.hash.slice(1) || 'top';
  const y = place ? place.y : targetOf(id) ? placeOf(id) : 0;
  const arrived = (): void => {
    if (place && place.link >= 0) places.focus(place);
    else titleFor(id).focus({ preventScroll: true });
  };
  if (event.hasUAVisualTransition) {
    // The browser has already shown its own movement.
    scrollTo(y);
    scrub();
    arrived();
    return;
  }
  // The place itself decides which part this is: the reader may have scrolled on from the address.
  const part = [...mainSections].reverse().find((n) => topOf(n) < y + innerHeight * 0.5) ?? opening;
  travel(part.id || 'about', y, arrived, true);
});

// A visual can be ready before the click, so the way there stays smooth.
for (const link of all('a[data-jump]')) for (const type of ['pointerenter', 'focus'] as const) link.addEventListener(type, () => scenes.prepare(sectionOf(link.dataset.jump ?? '')), { once: true });

bar.addEventListener('focusin', () => bar.classList.remove('away'));

document.addEventListener('click', (event) => {
  if (event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const link = (event.target as Element).closest<HTMLElement>('a[href], [data-copy]');
  if (!link) return;
  const { jump: to, copy } = link.dataset;
  if (!to && !copy) {
    // A link to another site. The browser opens it here, and Back returns to this place.
    places.follow(link);
    return;
  }
  event.preventDefault();
  if (to) go(to, link);
  else if (copy) void copyText(link, copy);
});

let copied = 0;
async function copyText(button: HTMLElement, text: string): Promise<void> {
  const said = one('.copied');
  try {
    await navigator.clipboard.writeText(text);
    button.classList.add('done');
    said.textContent = 'Copied';
  } catch {
    // Without permission to copy, select the address so it can be copied by hand.
    getSelection()?.selectAllChildren(one('.email a'));
    said.textContent = 'Selected';
  }
  clearTimeout(copied);
  copied = window.setTimeout(() => {
    button.classList.remove('done');
    said.textContent = '';
  }, 2200);
}

/* ---------- Start ---------- */

stage.show(mainSections);
contact(one('.write'));
const wanted = location.hash.replace(/^#\/?/, '');
const back = places.found;
function arrive(): void {
  if (back) scrollTo(back.y);
  else if (wanted !== 'top' && (isProject(wanted) || wanted === 'about' || partLinks.some((l) => l.dataset.jump === wanted))) scrollTo(placeOf(wanted));
  scrub();
}
if (back) {
  // Coming back: stand in the same place before anything is shown, and skip the entrance.
  stage.skipEntrance();
  html.classList.add('settled');
  arrive();
  const show = (): void => {
    if (!html.classList.contains('returning')) return;
    arrive();
    html.classList.remove('returning');
    places.focus(back);
  };
  void document.fonts.load("1em 'Bricolage Grotesque Variable'").then(show, show);
  setTimeout(show, 500);
} else arrive();
mark();

const plain = (): void => {
  html.classList.remove('lit');
  html.classList.add('plain-colors');
};
const scenes = new Scenes(all('.scene'), back !== null);
try {
  const field = new Field(one<HTMLCanvasElement>('#field'));
  stage.attach(field);
} catch (error) {
  html.classList.add('plain-colors');
  console.info('Showing the page without the moving field.', error);
}
one('#field').addEventListener('webglcontextlost', plain);

let lastFrame = performance.now();
function loop(now: number): void {
  lenis?.raf(now);
  follow((now - lastFrame) / 1000);
  lastFrame = now;
  passage.tick(now);
  scrub();
  try {
    stage.tick(now);
  } catch (error) {
    plain();
    console.info('The field stopped, the page carries on without it.', error);
    return;
  }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
void document.fonts.ready.then(scrub);
