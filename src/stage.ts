import type { Field, Frame, Layer } from './field/field';
import { baseFields } from './field/shaders';
import { clamp, easeOut, mix, smooth, still } from './motion';
import { between, cssOf, oklab, palettes, type FieldId } from './palettes';

interface Section { node: HTMLElement; id: FieldId }

/** A passage through the light, from one part of the page to another. */
interface Trip {
  path: FieldId[]; grades: Float32Array; way: 1 | -1; reach: number; base: number; shift: number; least: number;
  along: number; mix: number; calm: number; t: number; ended: number;
}

const MAX_CALM = 18;
const inks = new Float32Array(['#14523f', '#3f7a55', '#a3bf8c', '#fff8ee'].flatMap((h) => oklab(h)));

/** Reads the page every frame and tells the field what to show, and where. */
export class Stage {
  private field: Field | null = null;
  private sections: Section[] = [];
  private readonly visible = new Set<HTMLElement>();
  private readonly watcher: IntersectionObserver;
  private time = still ? 8.6 : 3.2;
  private last = 0;
  private born = 0;
  private entrance = 1800;
  skipEntrance = (): void => { this.entrance = 1; };

  private pulseLevel = 0;
  private dpr = Math.min(devicePixelRatio || 1, 1.5);
  private slow = 0;
  private frames = 0;
  private dirty = true;

  constructor(private readonly bar: HTMLElement) {
    this.watcher = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) this.visible.add(e.target as HTMLElement);
          else this.visible.delete(e.target as HTMLElement);
        }
        this.dirty = true;
      },
      { rootMargin: '160px' },
    );
    document.querySelectorAll<HTMLElement>('[data-calm]').forEach(this.calm);
    addEventListener('scroll', () => { this.dirty = true; }, { passive: true });
    addEventListener('resize', () => { this.dirty = true; });
  }

  calm = (node: HTMLElement): void => { this.watcher.observe(node); };

  attach(field: Field): void {
    this.field = field;
    this.dirty = true;
    addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' && !still) field.movePointer(e.clientX, e.clientY); }, { passive: true });
  }

  /** The sections of the page, from top to bottom. */
  show(nodes: HTMLElement[]): void {
    this.sections = nodes.map((node) => ({ node, id: node.dataset.field as FieldId }));
    this.dirty = true;
  }

  wake = (): void => { this.dirty = true; };

  get current(): FieldId {
    return [...this.sections].reverse().find((s) => s.node.getBoundingClientRect().top < innerHeight * 0.5)?.id ?? 'opening';
  }

  pulse = (): void => { if (!still) this.pulseLevel = 1; };

  private trip: Trip | null = null;

  /** Gets ready to pass through the colours between here and another height of the page. */
  depart(y: number, way: 1 | -1, reach: number): void {
    const edge = innerHeight * 0.5;
    const at = (top: number): number => Math.max(0, this.sections.findLastIndex((s) => s.node.getBoundingClientRect().top + scrollY < top + edge));
    const from = at(scrollY), to = at(y);
    const passed = this.sections.slice(Math.min(from, to), Math.max(from, to) + 1).map((s) => s.id);
    if (way < 0) passed.reverse();
    const first = this.sections[from];
    const old = this.trip;
    this.trip = {
      path: passed.filter((id, i) => i === 0 || palettes[id] !== palettes[passed[i - 1] ?? id]),
      grades: this.grades.slice(), way, reach,
      base: old ? old.shift : first && baseFields[first.id] ? this.shiftOf(first) : 0,
      shift: old ? old.shift : 0, least: old ? old.mix : 0,
      along: 0, mix: old ? old.mix : 0, calm: 1, t: 0, ended: 0,
    };
  }

  /** along: how far through the colours. mix: how much only the light shows. calm: how much of the page's words do. */
  travel(along: number, mix: number, calm: number, t: number): void {
    const { trip } = this;
    if (!trip) return;
    trip.along = along;
    trip.mix = t < 0.5 ? Math.max(mix, trip.least) : mix;
    trip.calm = calm;
    trip.t = t;
  }

  arrive(): void {
    if (this.trip) this.trip.ended = performance.now();
  }

  private shiftOf(s: Section): number {
    const r = s.node.getBoundingClientRect(), vh = innerHeight;
    return ((s.id === 'finale' ? r.bottom - vh * 0.5 : r.top + Math.min(r.height, vh * 1.4) / 2) - vh / 2) / vh * 0.16;
  }

  tick(now: number): void {
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    const { field } = this;
    this.grade(dt);
    if (still && !this.dirty && (this.born || !field)) return;
    if (!still) this.time += dt;
    if (!field || !this.sections.length) {
      this.dirty = false;
      return;
    }
    this.pulseLevel *= Math.exp(-dt * 1.5);
    this.adapt(dt);
    field.resize(innerWidth, innerHeight, this.dpr);
    if (field.draw(this.frame(now))) {
      this.dirty = false;
      if (!this.born) {
        this.born = now;
        document.documentElement.classList.add('lit');
      }
    }
    this.frames++;
  }

  private frame(now: number): Frame {
    const vh = innerHeight;
    const soft = vh * 0.22;
    const boxes = this.sections.map((s) => s.node.getBoundingClientRect());
    const layer = (i: number): Layer => {
      const s = this.sections[i] ?? this.sections[0];
      const r = boxes[i] ?? boxes[0];
      if (!s || !r) throw new Error('No sections to draw');
      return {
        id: s.id,
        side: 1,
        lift: 0.2,
        progress: clamp((vh * 0.75 - r.top) / Math.max(vh, r.height * 0.75)),
        shift: this.shiftOf(s),
      };
    };

    let index = 0;
    boxes.forEach((r, i) => { if (r.top < -soft * 2.7) index = i; });
    const a = layer(index);
    let b = index + 1 < boxes.length ? layer(index + 1) : null;
    const front = (boxes[index + 1]?.top ?? 1e5) + soft * 0.9;
    if (front > vh + soft * 1.8) b = null;

    let c: Layer | null = null;
    let mixC = 0;
    const { trip } = this;
    if (trip) {
      // After a trip is cut short, what is left of it clears quickly.
      mixC = trip.mix * (trip.ended ? 1 - smooth((now - trip.ended) / 220) : 1);
      trip.shift = trip.base - trip.way * trip.reach * trip.along;
      if (trip.ended && mixC <= 0.002) this.trip = null;
      else c = { id: 'opening', side: 1, lift: 0.2, progress: 0.75, shift: trip.shift };
    }

    return {
      a, b, c, mixC, front, soft, grades: this.grades,
      quiet: 0,
      zoom: 1,
      pulse: this.pulseLevel,
      reveal: still ? 1 : easeOut((now - (this.born || now)) / this.entrance),
      // On a phone the light drifts back and forth through its best shapes, so it is never too big or too small.
      time: innerWidth <= 760 ? 27.5 - 7.5 * Math.cos((this.time - 3.2) / 7.5) : this.time,
      art: this.artwork(vh),
      inks,
      calm: this.calmAreas(vh),
    };
  }

  private readonly finale = document.querySelector('.finale');
  private readonly write = document.querySelector('.write');
  /** The ribs stand on the bottom edge of the last screen, behind the last words. */
  private artwork(vh: number): [number, number, number] {
    const foot = this.finale?.getBoundingClientRect().bottom ?? 0;
    // They reach just past the suggested line above the message box.
    const line = this.write?.getBoundingClientRect();
    const tall = line?.height ? foot - line.top + 34 : Math.min(270, Math.max(170, vh * 0.27));
    return [foot, tall, this.finale && foot - tall < vh ? 1 : 0];
  }

  private calmAreas(vh: number): [number, number, number, number, number][] {
    const areas: [number, number, number, number, number][] = [];
    const vw = innerWidth;
    for (const node of this.visible) {
      const r = node.getBoundingClientRect();
      if (!r.width || r.bottom < -200 || r.top > vh + 200) continue;
      const tight = node.dataset.calm === 'tight';
      const level = node.closest('.gone') ? 0 : Number(node.style.opacity || 1) * (this.trip && !this.trip.ended && !node.closest('header') ? this.trip.calm : 1);
      if (level < 0.01) continue;
      // Text near the edge of the page keeps the light calm all the way out.
      const left = r.left < vw * 0.09 ? -vw * 0.3 : r.left;
      // On a phone the calm runs from the big name down to the words below it and out to both edges,
      // so the light above is one shape.
      const big = vw <= 760 && node.parentElement?.classList.contains('name') ? clamp((r.height - 30) / 110) : 0;
      const right = r.right > vw * 0.92 ? vw * 1.3 : mix(r.right, vw * 1.3, big);
      const bottom = r.bottom + big * 90;
      // On a phone the line under a title is close, so the gap between them stays calm too.
      const below = tight && vw <= 760 && r.height > 40 ? 64 : 0;
      const half = Math.max(1, (bottom - r.top + below) / 2 - (tight ? 8 : 0));
      areas.push([(left + right) / 2, (r.top + bottom + below) / 2, Math.max(1, (right - left) / 2 - (tight ? 8 : 0)), tight ? -half : half, level]);
      if (areas.length === MAX_CALM) break;
    }
    return areas;
  }

  private readonly grades = new Float32Array(60);
  private graded = false;
  private barColor = '';

  /** The colours the story has reached at a height on the screen. */
  private at(y: number): Float32Array {
    const vh = innerHeight;
    let from = this.sections[0]?.id ?? 'opening';
    for (const s of this.sections.slice(1)) {
      const t = (y - s.node.getBoundingClientRect().top + vh * 0.2) / (vh * 0.42);
      if (t <= 0) break;
      if (t < 1) return between(from, s.id, t);
      from = s.id;
    }
    return between(from, from, 0);
  }

  /** Follows the page, a moment behind it, so that even a jump is a change of light and not a cut. */
  private grade(dt: number): void {
    if (!this.sections.length) return;
    const pull = still || !this.graded ? 1 : 1 - Math.exp(-dt * 5.5);
    this.graded = true;
    const trip = this.trip?.ended ? null : this.trip;
    for (let row = 0; row < 4; row++) {
      const here = this.at((innerHeight * row) / 3);
      if (trip) {
        // The edge the reader travels towards changes first.
        const steps = trip.path.length - 1;
        const u = clamp(trip.along * 1.14 - 0.07 + trip.way * (row / 3 - 0.5) * 0.14) * steps;
        const i0 = Math.min(Math.floor(u), Math.max(0, steps - 1));
        const from = trip.path[i0] ?? 'opening';
        const way = between(from, trip.path[i0 + 1] ?? from, u - i0);
        const leave = smooth(trip.t / 0.25), land = smooth((trip.t - 0.75) / 0.25);
        way.forEach((v, i) => {
          const old = trip.grades[row * 15 + i] ?? v;
          this.grades[row * 15 + i] = mix(mix(old, v, leave), here[i] ?? v, land);
        });
        continue;
      }
      here.forEach((v, i) => {
        const now = this.grades[row * 15 + i] ?? v;
        this.grades[row * 15 + i] = now + (v - now) * pull;
      });
    }
    const color = cssOf(this.grades);
    if (color === this.barColor) return;
    this.barColor = color;
    this.bar.style.setProperty('--ground', color);
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', color);
  }

  /** Lowers the resolution on machines that can't keep up. */
  private adapt(dt: number): void {
    if (still || this.frames < 60) return;
    this.slow = this.slow * 0.97 + (dt > 0.0215 ? 0.03 : 0);
    if (this.slow > 0.6 && this.dpr > 0.7) {
      this.dpr = Math.max(0.66, this.dpr * 0.75);
      this.slow = 0;
    }
  }
}
