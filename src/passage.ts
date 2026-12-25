import { clamp, enter, smooth, still } from './motion';
import type { Stage } from './stage';

/** Closer than this, in screens, the page simply scrolls. */
const NEAR = 1.6;
/** Everything that arrives as one piece. */
const PIECES = '.name, .statement, .index, .words > *, .scene, .about > .title, .work > *, .closing, .write, .foot';

interface Trip { y: number; start: number; out: number; total: number; way: 1 | -1; moved: boolean; shown: boolean; arrived: () => void }
interface Tools {
  main: HTMLElement;
  stage: Stage;
  /** Puts the page at a height, in one step. */
  place(y: number): void;
  /** Scrolls smoothly, or returns false if that isn't possible. */
  scroll(y: number, seconds: number, done: () => void): boolean;
  /** Runs when the trip is over, however it ended. */
  over(): void;
}

/**
 * Travels from one part of the page to another. The words leave, the light runs through the
 * colours in between, and the new part arrives. The page itself moves once, while nothing on it shows.
 */
export class Passage {
  private trip: Trip | null = null;
  private entering: Animation[] = [];
  /** Where the page is heading, until it is there. */
  goal: number | null = null;

  constructor(private readonly tools: Tools) {
    // The reader is never locked out: whatever they do next ends the trip at its destination.
    for (const type of ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const) addEventListener(type, this.end, { passive: true, capture: true });
  }

  go(y: number, arrived: () => void, quick = false): void {
    this.end();
    const { main, stage, place, scroll } = this.tools;
    const far = Math.abs(y - scrollY) / innerHeight;
    if (still) {
      const cut = (): void => { place(y); stage.tick(performance.now()); };
      if ('startViewTransition' in document) document.startViewTransition(cut);
      else cut();
      arrived();
      this.tools.over();
      return;
    }
    this.goal = y;
    if (far < NEAR && scroll(y, quick ? 0.65 : 0.7 + far * 0.25, () => { arrived(); this.finish(); })) return;
    const way = y > scrollY ? 1 : -1;
    const total = quick ? 600 : 1050 + 350 * clamp((far - NEAR) / 16);
    this.trip = { y, start: performance.now(), out: quick ? 130 : 210, total, way, moved: false, shown: false, arrived };
    stage.depart(y, way, 0.3 + 0.45 * clamp(far / 18));
    main.style.willChange = 'opacity, transform';
  }

  /** Called on every frame. */
  tick(now: number): void {
    const { trip } = this;
    if (!trip) return;
    const { main, stage } = this.tools;
    const ms = now - trip.start;
    const t = clamp(ms / trip.total);
    const gone = clamp(ms / trip.out);
    if (!trip.moved) {
      main.style.opacity = String(1 - smooth(gone));
      main.style.transform = `translateY(${(-trip.way * 34 * gone * gone).toFixed(1)}px)`;
      if (gone === 1) this.move(trip);
    } else if (!trip.shown && t > 0.6) this.show(trip, trip.total * 0.4);
    // One ease from start to end, for the colours and for the light that streams by.
    const along = (1 - Math.cos(Math.PI * t)) / 2;
    stage.travel(along, trip.moved ? 1 - smooth((t - 0.58) / 0.42) : smooth(gone), trip.moved ? smooth((t - 0.52) / 0.36) : 1 - gone, t);
    if (t === 1) this.finish();
  }

  /** Lands at once. */
  readonly end = (): void => {
    const { trip } = this;
    if (trip) {
      if (!trip.moved) this.move(trip);
      if (!trip.shown) this.show(trip, 0);
      for (const a of this.entering) a.finish();
    }
    // A short scroll that is under way stops where it is.
    else if (this.goal !== null) this.tools.place(scrollY);
    if (trip || this.goal !== null) this.finish();
  };

  private move(trip: Trip): void {
    trip.moved = true;
    this.tools.main.style.opacity = '0';
    this.tools.main.style.transform = '';
    this.tools.place(trip.y);
    trip.arrived();
  }

  private show(trip: Trip, duration: number): void {
    trip.shown = true;
    const { main } = this.tools;
    main.style.opacity = main.style.willChange = '';
    if (!duration) return;
    const here = [...main.querySelectorAll<HTMLElement>(PIECES)].filter((n) => {
      const r = n.getBoundingClientRect();
      return r.bottom > 0 && r.top < innerHeight;
    });
    this.entering = enter(here, duration, trip.way);
  }

  private finish(): void {
    if (this.trip) this.tools.stage.arrive();
    this.trip = null;
    this.goal = null;
    this.tools.over();
  }
}
