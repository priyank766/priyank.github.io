import { still } from './motion';

const EMAIL = 'priyank8445@gmail.com';
const ENDPOINT = `https://formsubmit.co/ajax/${EMAIL}`;
/** Reasons people write. One shows at a time, and a tap borrows it. */
const lines = [
  'We have an idea for an AI agent. Can you help us build it?',
  'Our agent works perfectly, but only in the demo.',
  'We’re hiring an AI engineer. Are you free to talk this week?',
  'My agent has 40 tools and still picks the wrong one.',
  'We want AI to take over our follow-up work. Where do we start?',
  'Can you build an agent that sits in meetings for me? Asking for everyone.',
];

/** Takes a message, then an email to reply to, and sends both to my inbox. */
export function contact(root: HTMLElement): void {
  const get = <T extends Element>(selector: string): T => {
    const node = root.querySelector<T>(selector);
    if (!node) throw new Error(`Missing ${selector}`);
    return node;
  };
  const form = get<HTMLFormElement>('form'), input = get<HTMLInputElement>('#message'), honey = get<HTMLInputElement>('[name=_honey]');
  const label = get<HTMLElement>('label'), send = get<HTMLButtonElement>('[type=submit]'), note = get<HTMLElement>('.form-note');
  const idea = get<HTMLButtonElement>('.idea'), said = get<HTMLElement>('.said'), saidText = get<HTMLElement>('.said q');
  const HINT = 'Write your own, or tap the line above to use it.';
  let asking: 'message' | 'email' = 'message';
  let message = '', at = 0, typing = 0, over = false, busy = false;

  const ready = (): void => { form.classList.toggle('ready', input.value.trim() !== ''); };
  const show = (what: 'message' | 'email', value: string): void => {
    asking = what;
    const mail = what === 'email';
    input.type = mail ? 'email' : 'text';
    input.placeholder = mail ? 'Your email, so I can write back' : 'Write it here, I’ll read it.';
    input.autocomplete = mail ? 'email' : 'off';
    input.enterKeyHint = mail ? 'send' : 'next';
    input.value = value;
    label.textContent = mail ? 'Your email' : 'Your message';
    send.setAttribute('aria-label', mail ? 'Send' : 'Next');
    saidText.textContent = message;
    said.hidden = !mail;
    idea.hidden = mail;
    ready();
  };
  const turn = (what: 'message' | 'email', value: string, focus = true): void => {
    show(what, value);
    if (focus) input.focus({ preventScroll: true });
    if (!still) input.animate({ transform: ['translateX(-16px)', 'none'], opacity: [0, 1] }, { duration: 360, easing: 'cubic-bezier(.16, 1, .3, 1)' });
  };
  const refuse = (why: string): void => {
    note.textContent = why;
    input.focus({ preventScroll: true });
    if (!still) form.animate({ transform: ['none', 'translateX(-6px)', 'translateX(5px)', 'translateX(-2px)', 'none'] }, { duration: 340 });
  };

  idea.textContent = lines[0] ?? '';
  note.textContent = HINT;
  setInterval(() => {
    if (still || over || document.hidden || asking === 'email' || root.contains(document.activeElement)) return;
    at = (at + 1) % lines.length;
    const away = idea.animate({ opacity: [1, 0], transform: ['none', 'translateY(-8px)'] }, { duration: 240, easing: 'ease-in', fill: 'forwards' });
    away.onfinish = () => {
      idea.textContent = lines[at] ?? '';
      away.cancel();
      idea.animate({ opacity: [0, 1], transform: ['translateY(8px)', 'none'] }, { duration: 420, easing: 'cubic-bezier(.16, 1, .3, 1)' });
    };
  }, 3800);
  idea.addEventListener('pointerenter', () => { over = true; });
  idea.addEventListener('pointerleave', () => { over = false; });
  idea.addEventListener('click', () => {
    const whole = idea.textContent ?? '';
    const run = ++typing;
    input.focus({ preventScroll: true });
    if (still) { input.value = whole; ready(); return; }
    let k = 0;
    const next = (): void => {
      // As soon as the reader types, the line is theirs.
      if (run !== typing) return;
      input.value = whole.slice(0, (k += 2));
      ready();
      if (k < whole.length) setTimeout(next, 24);
    };
    next();
  });
  for (const type of ['keydown', 'pointerdown'] as const) input.addEventListener(type, () => { typing++; });
  input.addEventListener('input', () => {
    ready();
    if (asking === 'message') note.textContent = input.value.trim() ? 'Next: your email, so I can reply.' : HINT;
  });
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && asking === 'email' && !busy) turn('message', message);
  });
  get<HTMLButtonElement>('.said button').addEventListener('click', () => {
    if (busy) return;
    turn('message', message);
    note.textContent = 'Next: your email, so I can reply.';
  });

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (busy) return;
    typing++;
    const value = input.value.trim();
    if (asking === 'message') {
      if (!value) { refuse('Write a message first.'); return; }
      message = value;
      turn('email', '');
      note.textContent = 'This goes straight to my inbox.';
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) { refuse('That email doesn’t look right.'); return; }
    void deliver(value);
  });

  async function deliver(email: string): Promise<void> {
    busy = true;
    form.classList.add('busy');
    note.textContent = 'Sending…';
    try {
      const answer = await fetch(ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ email, message, _subject: 'Hello from priyank.is-a.dev', _template: 'table', _captcha: 'false', _honey: honey.value }),
      });
      const result = await answer.json() as { success?: unknown };
      if (!answer.ok || String(result.success) !== 'true') throw new Error('Not sent');
      message = '';
      turn('message', '', false);
      note.textContent = `Sent. I’ll reply to ${email}.`;
    } catch {
      note.textContent = 'It couldn’t be sent from here, so your mail app will open instead.';
      const url = `mailto:${EMAIL}?subject=${encodeURIComponent('Hello from your site')}&body=${encodeURIComponent(message)}`;
      setTimeout(() => { location.href = url; }, 900);
    } finally {
      busy = false;
      form.classList.remove('busy');
    }
  }
}
