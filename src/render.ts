import { groups, projects, type Link, type Project, type SceneId } from './content';
import { fieldIds, ink, palettes } from './palettes';

const links = (list: Link[]): string =>
  list.length ? `<p class="actions">${list.map((l, i) => `<a class="${i ? 'link' : 'button'}" href="${l.href}">${l.label}</a>`).join('')}</p>` : '';
const joint = (p: Project): string => (/-$/.test(p.title[0] ?? '') ? '' : ' ');
const lines = (p: Project): string => p.title.map((l) => `<span class="line">${l}</span>`).join(joint(p));
const name = (p: Project): string => p.title.join(joint(p));

/** The colours as CSS, so the page still has them when there is no WebGL. */
export const colorCss = (): string =>
  fieldIds
    .map((id) => {
      const s = palettes[id];
      return `[data-field="${id}"]{--ground:${s[0]};--mid:${s[1]};--hot:${s[2]};--light:${s[3]};--accent:${s[4]};--ink:${ink}}`;
    })
    .join('');

const scene = (id: SceneId, label: string): string => `<div class="scene" data-scene="${id}" role="img" aria-label="${label}"><p class="scene-plain">${label}</p></div>`;

const chapter = (p: Project, i: number): string => {
  const first = projects[i - 1]?.group !== p.group ? groups.find((g) => g.id === p.group) : undefined;
  return `
<section class="chapter${i % 2 ? '' : ' flip'}" id="${p.id}" data-field="${p.id}" data-part="${p.group}" aria-labelledby="t-${p.id}">
  <div class="words" data-calm>
    ${first ? `<h2 class="group" id="${first.id}">${first.title}</h2>` : ''}
    <h3 class="title" id="t-${p.id}" tabindex="-1">${lines(p)}</h3>
    <p class="headline">${p.line}</p>
    <p class="plain">${p.text}</p>
    ${p.facts.length ? `<ul class="facts">${p.facts.map((f) => `<li><strong>${f.figure}</strong> ${f.means}</li>`).join('')}</ul>` : ''}
    ${links(p.links)}
    ${p.built ? `<p class="built">Built with ${p.built}</p>` : ''}
  </div>
  ${scene(p.id, p.scene)}
</section>`;
};

const row = (target: string, title: string, short: string): string =>
  `<li><a href="#${target}" data-jump="${target}"><b data-name>${title}</b><span>${short}</span></a></li>`;

export const page = (): string => `
<a class="skip" href="#work" data-jump="work">Skip to my work</a>
<canvas id="field" aria-hidden="true"></canvas>
<header class="topbar" data-bar>
  <a class="brand" href="#top" data-jump="top" data-calm="tight"><span class="line">Priyank</span> <span class="line">Patel</span></a>
  <nav aria-label="Main" data-calm="tight">
    <a href="#work" data-jump="work">Work</a>
    ${groups.map((g) => `<a href="#${g.id}" data-jump="${g.id}">${g.title}</a>`).join('')}
    <a href="#contact" data-jump="contact">Contact</a>
  </nav>
</header>
<main id="main">
  <section class="opening" id="top" data-field="opening" data-part="top">
    <h1 class="name" tabindex="-1"><span data-calm="tight"><span class="line">Priyank</span> <span class="line">Patel</span></span></h1>
    <div class="opening-foot">
      <div class="statement" data-calm>
        <p class="headline">I’m an AI engineer.<br> I build AI agents and the systems around them.</p>
        <p class="plain">I live in Ahmedabad, India, and I’m in the final year of an engineering degree in AI and machine learning.</p>
      </div>
      <nav class="index" aria-label="Everything on this page" data-calm>
        <section><h2>Work</h2><ul>${row('work', 'SaarthiOS', 'AI product engineer')}</ul></section>
        ${groups.map((g) => `<section><h2>${g.title}</h2><ul>${projects.filter((p) => p.group === g.id).map((p) => row(p.id, name(p), p.short)).join('')}</ul></section>`).join('')}
      </nav>
    </div>
  </section>
  <section class="work" id="work" data-field="work" data-part="work" aria-labelledby="t-work">
    <h2 class="title" id="t-work" tabindex="-1" data-calm="tight"><span>Work</span></h2>
    <div class="words" data-calm>
      <p class="headline">AI product engineer at <a href="https://saarthios.com/">SaarthiOS</a>, since June 2026.</p>
      <p class="plain">We build AI employees that take on a company’s follow-up work, so its people only have to approve.</p>
      <p class="plain">I take a product from the first client conversation to production: the agents, the backend and the database. Two are in use by enterprise clients.</p>
    </div>
  </section>
  ${projects.map(chapter).join('')}
  <section class="finale" id="about" data-field="finale" data-part="contact" aria-labelledby="t-about">
    <div class="about">
      <h2 class="title" id="t-about" tabindex="-1" data-calm="tight">About</h2>
      <div class="words" data-calm>
        <p class="headline">I like the whole job, not just the model.</p>
        <p class="plain">The first messy conversation, the build, and the day someone actually uses it.</p>
        <p class="plain">Some of my projects start with something that annoyed me. Agents kept forgetting what I’d told them, so I made <a href="#anchor" data-jump="anchor">Anchor</a>. AI code reviews were mostly noise, so I made <a href="#review-suite" data-jump="review-suite">Review Suite</a>.</p>
        <p class="plain">Others start with a paper I want to see working. That’s how <a href="#rlm" data-jump="rlm">RLM</a> happened.</p>
      </div>
    </div>
    <div class="contact" id="contact">
    <h2 class="closing" id="t-contact" tabindex="-1" data-calm="tight"><span class="visually-hidden">Contact. </span><span class="line">Building something with AI agents?</span> <span class="line">Tell me about it.</span></h2>
    <div class="write" data-calm="tight">
      <button class="idea" type="button"></button>
      <p class="said" hidden><q></q> <button class="link" type="button">Edit</button></p>
      <form novalidate>
        <label class="visually-hidden" for="message">Your message</label>
        <input id="message" type="text" placeholder="Write it here, I’ll read it." autocomplete="off" enterkeyhint="next">
        <input class="visually-hidden" type="text" name="_honey" tabindex="-1" autocomplete="off" aria-hidden="true">
        <button type="submit" aria-label="Next"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10h11M10.5 5.5 15 10l-4.5 4.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
      </form>
      <p class="form-note" role="status"></p>
    </div>
    </div>
    <div class="foot">
      <p class="email" data-calm="tight"><a href="mailto:priyank8445@gmail.com">priyank8445@gmail.com</a><button class="copy" type="button" data-copy="priyank8445@gmail.com" aria-label="Copy email address" title="Copy email address"><svg viewBox="0 0 20 20" aria-hidden="true"><g class="sheets"><rect x="7" y="7" width="9.5" height="9.5" rx="2"/><path d="M13 7V5.5a2 2 0 0 0-2-2H5.5a2 2 0 0 0-2 2V11a2 2 0 0 0 2 2H7"/></g><path class="tick" d="M4 10.5 8.2 14.5 16 6" pathLength="1"/></svg></button><span class="copied" role="status"></span></p>
      <p class="profiles" data-calm="tight"><a href="https://github.com/priyank766">GitHub</a><a href="https://www.linkedin.com/in/priyank766/">LinkedIn</a></p>
    </div>
  </section>
</main>`;
