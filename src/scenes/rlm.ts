import './rlm.css';
import { el, steps, svg, type Scene } from './kit';

/** The three lines that are opened: which column they are in and how far down. */
const found = [
  { line: '1,204', col: 1, at: 0.13, text: ['Stolen bicycles are covered', 'up to £900 each.'] },
  { line: '6,871', col: 0, at: 0.46, text: ['For anything kept in a shed,', 'the limit is halved.'] },
  { line: '13,530', col: 1, at: 0.84, text: ['We take', '£100 off every payment.'] },
] as const;

/** The fine print, set at its real size in the page: every line below can be read if you zoom in far enough. */
const clauses: readonly [string, string][] = [
  ['Your agreement', 'This policy is a contract between you and us. It is made up of this booklet, your schedule and any changes we have confirmed in writing. Please read them together and keep them somewhere safe. If anything in your schedule is wrong, tell us within fourteen days of receiving it.'],
  ['What we mean by home', 'Home means the private house or flat at the address in your schedule, with its garages, sheds and greenhouses, used only for living in. It does not include land you rent to others or any building used for trade.'],
  ['Escape of water', 'We cover damage caused by water escaping from a fixed tank, pipe, washing machine or dishwasher. We do not cover the cost of repairing the item the water came from, unless it burst because it froze.'],
  ['Storm and flood', 'We cover damage caused by storm or flood. We do not cover fences, gates and hedges, damage caused by frost, or damage that happened slowly over a period of time, such as damp, rot or rising ground water.'],
  ['Theft', 'We cover theft or attempted theft from the home. If the home is lent, let or shared, we cover theft only where someone has broken in by force. You must report any theft to the police as soon as you can and send us the reference they give you.'],
  ['Unoccupied homes', 'If nobody has lived in the home for more than sixty days in a row, cover for theft, escape of water and malicious damage stops until someone moves back in. The heating must be left on at a low setting from November to March.'],
  ['Money and cards', 'We cover money stolen from the home and the cost of cards used without your permission, as long as you told the card company within a day of finding out. We do not cover money lost through a mistake in counting or giving change.'],
  ['Valuables', 'Jewellery, watches, works of art and collections are covered up to the single item limit in your schedule. Any item worth more than that must be listed by name, with a valuation that is less than three years old.'],
  ['Freezer contents', 'We cover food in your freezer that is spoiled because the temperature changed. We do not cover this if the supplier cut off the power on purpose or if the freezer is more than ten years old.'],
  ['Garden', 'We cover plants, lawns and garden furniture against fire, theft and vandalism. We do not cover damage by weather, pests or animals, or plants that die because they were not looked after.'],
  ['Your legal duty to others', 'If someone is hurt or their property is damaged and you are responsible as the owner of the home, we will pay the amount you legally owe, together with costs we agreed to beforehand. We do not cover claims by people who live with you.'],
  ['Making a claim', 'Tell us as soon as possible and in any case within thirty days. Do not throw away damaged items until we have had the chance to look at them. We may ask for receipts, photographs, bank statements or an estimate for the repair.'],
  ['How we settle claims', 'We will choose whether to repair, replace or pay for what was lost or damaged. If we can replace an item but agree to pay cash instead, we will pay no more than it would have cost us to replace it through our own suppliers.'],
  ['Matching items', 'We do not pay for undamaged parts of a set, suite or pair just because the damaged part cannot be matched. We will pay half the cost of replacing the undamaged parts of a fitted kitchen or bathroom.'],
  ['Wear and tear', 'We do not cover anything that happens gradually, including wear, fading, rust, rot, mould, insects and vermin, or the cost of routine maintenance. Keep the home in a good state of repair at all times.'],
  ['Other insurance', 'If another policy covers the same loss, we will pay only our share of the claim. You must give us the details of the other insurer when we ask for them.'],
  ['Changes you must tell us about', 'Tell us if you change address, start building work, take in lodgers, run a business from home or are convicted of any offence other than a driving offence. We may change your premium or your terms, or end the policy.'],
  ['Fraud', 'If you or anyone acting for you makes a claim that is false or exaggerated in any way, we will not pay it, we may end the policy from the date of the false claim, and we may tell the police.'],
  ['Cancelling', 'You may cancel within fourteen days of the start date and receive a full refund if you have not claimed. After that we will return the part of the premium that covers the time left, less an administration charge.'],
  ['Complaints', 'If you are unhappy with our service, contact the team that dealt with you first. If we have not settled the matter within eight weeks, you may take it to the ombudsman free of charge. This does not affect your right to go to court.'],
];
const pitch = 5, size = 4;

export function mount(root: HTMLElement): Scene {
  const page = el('div', { className: 'page sheet' });
  const finds = found.map((f, i) => el('li', { className: `find f${i}` }, el('span', { className: 'where' }, `Line ${f.line}`), el('p', {}, `${f.text[0]} `, el('b', {}, f.text[1]))));
  const text = el('canvas', { className: 'text', ariaHidden: 'true' });
  const scan = svg('path', { class: 'scan' });
  const marks = found.map((_, i) => svg('path', { class: `mark m${i}` }));
  const leads = found.map((_, i) => svg('path', { class: `lead l${i}`, pathLength: 1 }));
  const drawing = svg('svg', { class: 'drawing', 'aria-hidden': 'true' }, scan, ...leads, ...marks);
  const body = el('div', { className: 'body' }, page, text, el('ol', {}, ...finds),
    el('div', { className: 'answer' }, el('p', { className: 'sum' }, '£350'), el('p', { className: 'why' }, '£900, halved, minus £100.')), drawing);
  root.replaceChildren(
    el('p', { className: 'ask' }, 'My £1,200 bike was stolen from my shed. How much will I get back?'),
    el('p', { className: 'run' }, el('code', {}, 'policy.search("bicycles|shed|off every")')),
    el('div', { className: 'doc' }, el('span', {}, el('span', { className: 'kind' }, 'Insurance policy, '), '14,200 lines', el('span', { className: 'opened' }, ', 3 opened')), el('span', { className: 'note' }, 'Example')),
    body,
  );

  const draw = (): void => {
    const w = page.offsetWidth, h = page.offsetHeight, x0 = page.offsetLeft, y0 = page.offsetTop;
    if (!w || !h) return;
    const pad = w > 160 ? 18 : 11, gutter = 14, cols = w > 160 ? 2 : 1;
    const wide = Math.floor((w - pad * 2 - gutter * (cols - 1)) / cols), rows = Math.floor((h - pad * 2) / pitch);
    const spots = found.map((f) => ({ col: Math.min(cols - 1, f.col), row: Math.round(f.at * rows) }));
    // Whole device pixels, and never fewer than two for each CSS pixel of width, so the letters keep their shape.
    const scale = Math.max(2, Math.ceil(devicePixelRatio)), pen = text.getContext('2d');
    text.width = w * scale;
    text.height = h * scale;
    text.style.cssText = `left:${x0}px;top:${y0}px;width:${w}px;height:${h}px`;
    if (pen) {
      pen.scale(scale, scale);
      pen.fillStyle = getComputedStyle(root).color;
      pen.textBaseline = 'middle';
      const family = getComputedStyle(root).fontFamily, plain = `460 ${size}px ${family}`, strong = `720 ${size}px ${family}`;
      let clause = 0, words: string[] = [], head = '';
      for (let c = 0; c < cols; c++) {
        const x = pad + c * (wide + gutter);
        for (let r = 0; r < rows; r++) {
          const y = pad + r * pitch + 0.5;
          // Leave clear space around an opened line, and a gap where its line has to pass.
          if (spots.some((s) => Math.abs(s.row - r) < 2 && s.col <= c)) continue;
          if (!words.length && !head) {
            const next = clauses[clause % clauses.length];
            if (!next) break;
            clause++;
            head = `${clause}. ${next[0]}`;
            words = next[1].split(' ');
            if (r > 0) continue;
          }
          if (head) {
            pen.font = strong;
            pen.fillText(head, x, y);
            head = '';
            continue;
          }
          pen.font = plain;
          let line = words.shift() ?? '';
          while (words[0] && pen.measureText(`${line} ${words[0]}`).width <= wide) line += ` ${words.shift()}`;
          // Set flush on both sides, as printed policies are.
          const gaps = line.split(' ').length - 1;
          pen.wordSpacing = words.length && gaps ? `${Math.max(0, (wide - pen.measureText(line).width) / gaps)}px` : '0px';
          pen.fillText(line, x, y);
          pen.wordSpacing = '0px';
        }
      }
    }
    scan.setAttribute('d', `M${x0 + 1} ${y0 + pad + 0.5}h${w - 2}`);
    root.style.setProperty('--drop', `${rows * pitch}px`);
    const list = body.querySelector('ol')?.offsetLeft ?? 0, room = list - (x0 + w);
    spots.forEach((s, i) => {
      const x = x0 + pad + s.col * (wide + gutter), y = y0 + pad + s.row * pitch + 0.5;
      const to = finds[i];
      if (!to) return;
      const end = to.offsetTop + 10.5, bend = Math.round(x0 + w + room * 0.5) + 0.5;
      marks[i]?.setAttribute('d', `M${x} ${y}h${wide}`);
      leads[i]?.setAttribute('d', `M${x + wide} ${y}H${bend}V${end}H${list - 8}`);
    });
  };
  new ResizeObserver(draw).observe(root);
  void document.fonts.ready.then(draw);
  return steps(root, [350, 1000, 2000, 2450, 2900, 3500]);
}
