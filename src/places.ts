/**
 * Remembers where the reader was on each history entry, so that Back and Forward
 * return to that exact place. It outlives a reload, because leaving for another
 * site and coming back may build the page again.
 */
export interface Place { y: number; link: number }

const NAME = 'places';
const read = (): Record<string, Place> => {
  try {
    return JSON.parse(sessionStorage.getItem(NAME) ?? '{}') as Record<string, Place>;
  } catch {
    return {};
  }
};
const keyOf = (state: unknown): string | null => (state as { key?: string } | null)?.key ?? null;
const fresh = (): string => Math.random().toString(36).slice(2, 10);
const links = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>('a[href]')];

export class Places {
  private key: string;
  private link = -1;
  /** Where the reader was, if this page was opened by coming back to it. */
  readonly found: Place | null;

  /** where: the height the page is at, or is on its way to. */
  constructor(private readonly where: () => number) {
    const known = keyOf(history.state);
    this.found = known ? read()[known] ?? null : null;
    this.key = known ?? fresh();
    if (!known) history.replaceState({ key: this.key }, '');
    this.link = this.found?.link ?? -1;
    addEventListener('pagehide', () => this.save());
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.save(); });
  }

  /** Notes the link that is being followed, so that focus can go back to it. */
  follow(link: Element): void {
    this.link = links().indexOf(link as HTMLElement);
    this.save();
  }

  save(): void {
    try {
      const all = read();
      all[this.key] = { y: this.where(), link: this.link };
      sessionStorage.setItem(NAME, JSON.stringify(all));
    } catch { /* Storage can be switched off. Back still works, it lands on the section. */ }
  }

  /** Adds one entry to the history. */
  push(hash: string): void {
    this.save();
    this.key = fresh();
    this.link = -1;
    history.pushState({ key: this.key }, '', hash);
  }

  /** The browser moved to another entry. Returns the place kept for it. */
  moved(state: unknown): Place | null {
    this.save();
    const known = keyOf(state);
    this.key = known ?? fresh();
    if (!known) history.replaceState({ key: this.key }, '');
    const place = known ? read()[known] ?? null : null;
    this.link = place?.link ?? -1;
    return place;
  }

  focus(place: Place): void {
    links()[place.link]?.focus({ preventScroll: true });
  }
}
