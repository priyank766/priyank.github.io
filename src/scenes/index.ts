import './base.css';
import type { SceneId } from '../content';
import { still } from '../motion';
import type { Scene, SceneModule } from './kit';

const load: Record<SceneId, () => Promise<SceneModule>> = {
  anchor: () => import('./anchor'),
  'software-factory': () => import('./software-factory'),
  rlm: () => import('./rlm'),
  'hermes-bio': () => import('./hermes-bio'),
  'review-suite': () => import('./review-suite'),
  cadai: () => import('./cadai'),
  kubeflow: () => import('./kubeflow'),
};

/** Loads each visual when the reader gets near it, and plays it when it is well on screen. */
export class Scenes {
  private readonly ready = new Map<HTMLElement, Scene>();
  private readonly asked = new Set<HTMLElement>();
  private readonly shown = new Set<HTMLElement>();
  private readonly played: Set<HTMLElement>;

  constructor(roots: HTMLElement[], returning: boolean) {
    // When the reader comes back, what they had already seen is shown finished instead of played again.
    this.played = new Set(returning ? roots.filter((r) => r.getBoundingClientRect().top < innerHeight * 0.66) : []);
    const near = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) { near.unobserve(e.target); this.load(e.target as HTMLElement); }
    }, { rootMargin: '130% 0px' });
    const arrive = new IntersectionObserver((entries) => {
      for (const e of entries) {
        const root = e.target as HTMLElement;
        if (!e.isIntersecting) continue;
        arrive.unobserve(root);
        this.shown.add(root);
        this.begin(root);
      }
    }, { threshold: 0.45 });
    for (const root of roots) { near.observe(root); arrive.observe(root); }
  }

  /** Loads a section's visual ahead of time, because the reader is about to go there. */
  prepare(section: Element | null | undefined): void {
    const root = section?.querySelector<HTMLElement>('.scene');
    if (root) this.load(root);
  }

  private load(root: HTMLElement): void {
    if (this.asked.has(root)) return;
    this.asked.add(root);
    void this.open(root).catch((error: unknown) => console.error('A visual could not start.', error));
  }

  private async open(root: HTMLElement): Promise<void> {
    const { mount } = await load[root.dataset.scene as SceneId]();
    root.replaceChildren();
    const scene = mount(root);
    this.ready.set(root, scene);
    if (still || this.played.has(root)) scene.rest();
    else this.begin(root);
  }

  private begin(root: HTMLElement): void {
    if (still || this.played.has(root) || !this.shown.has(root)) return;
    const scene = this.ready.get(root);
    if (!scene) return;
    this.played.add(root);
    scene.play();
  }
}
