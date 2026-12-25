import './review-suite.css';
import { el, steps, svg, type Scene } from './kit';

/** The change under review: line number, what happened to the line, the code, and if phones show it. */
const code: [number, '' | '+' | '−', string, boolean][] = [
  [41, '', '@router.post("/orders/{id}/refund")', false],
  [42, '', 'async def refund_order(', false],
  [43, '', '    id: str, body: RefundIn,', false],
  [44, '', '):', false],
  [45, '', '    order = await orders.get(id)', true],
  [46, '−', '    await tickets.open(order)', false],
  [46, '+', '    try:', true],
  [47, '+', '        await payments.refund(', true],
  [48, '+', '            order.charge_id,', true],
  [49, '+', '            amount=body.amount,', true],
  [50, '+', '        )', true],
  [51, '+', '    except PaymentError as err:', true],
  [52, '+', '        log.error("refund %s", err)', true],
  [53, '+', '    order.status = "refunded"', false],
  [54, '+', '    await orders.save(order)', false],
  [55, '', '    return {"ok": True}', true],
];

interface Remark { row: number; score: string; title: string; why?: string; fix?: string }
const remarks: Remark[] = [
  { row: 1, score: '3.1', title: 'Add a docstring' },
  { row: 1, score: '2.4', title: 'Use a longer name' },
  { row: 2, score: '5.2', title: 'Rename the id' },
  { row: 4, score: '9.4', title: 'No owner check', why: 'Anyone can refund any order. Nothing checks who is asking.' },
  { row: 4, score: '6.8', title: 'Could be slow' },
  { row: 5, score: '4.0', title: 'Explain the removal' },
  { row: 7, score: '8.8', title: 'Can refund twice', why: 'If it tries again, the same order is refunded twice.' },
  { row: 9, score: '6.1', title: 'Say it’s in cents' },
  { row: 11, score: '5.5', title: 'Shorten this name' },
  { row: 12, score: '8.3', title: 'Hides the failure', why: 'A failed refund still answers ok.', fix: 'return {"ok": False}' },
  { row: 13, score: '3.8', title: 'Make it a constant' },
  { row: 15, score: '4.6', title: 'Return the order too' },
];

export function mount(root: HTMLElement): Scene {
  const fixOf = (r: Remark): HTMLElement[] => (r.fix ? [el('span', { className: 'rv-fix' }, el('small', { textContent: 'Suggested fix' }), el('code', { textContent: r.fix }))] : []);
  const rows = code.map(([n, sign, text, phone], i) => {
    const line = el('div', { className: 'rv-line' }, el('span', { className: 'rv-n', textContent: String(n) }), el('span', { className: 'rv-sign', textContent: sign }), el('code', { textContent: text }));
    if (sign) line.classList.add(sign === '+' ? 'plus' : 'minus');
    if (!phone) line.classList.add('wide');
    const strong = remarks.find((r) => r.row === i && r.why);
    if (!strong) return [line];
    line.classList.add('marked');
    // On a phone the comment opens under its line.
    return [line, el('div', { className: 'rv-under' }, el('div', {}, el('p', {}, el('b', { textContent: strong.score }), el('span', {}, strong.why ?? '', ...fixOf(strong)))))];
  });
  const cards = remarks.map((r, i) => {
    const card = el('div', { className: r.why ? 'rv-remark strong' : 'rv-remark weak' }, el('b', { textContent: r.score }), el('span', { className: 'rv-title', textContent: r.title }));
    if (r.why) card.append(el('p', { className: 'rv-why' }, r.why, ...fixOf(r)));
    card.style.setProperty('--i', String(i));
    return card;
  });
  const wires = svg('svg', { 'aria-hidden': 'true', class: 'rv-wires' });
  const listing = el('div', { className: 'rv-code' }, ...rows.flat());
  const side = el('div', { className: 'rv-side' }, ...cards);
  const body = el('div', { className: 'rv-body' }, listing, side, wires);
  const strip = el('p', { className: 'rv-strip' }, ...remarks.map((r) => el('span', { className: r.why ? 'strong' : 'weak', textContent: r.score })));
  strip.setAttribute('aria-hidden', 'true');
  const count = (sign: string): number => code.filter((c) => c[1] === sign).length;
  root.append(el('div', { className: 'sheet rv-pull' },
    el('p', { className: 'rv-head' }, el('b', { textContent: 'Refund orders from the API' }), el('span', { textContent: '#482' })),
    el('p', { className: 'rv-file' }, el('code', { textContent: 'api/refunds.py' }), el('span', { textContent: `+${count('+')} −${count('−')}` })),
    body,
    el('p', { className: 'rv-end' }, el('span', { className: 'rv-total' }, el('b', { textContent: '12 found.' }), el('b', { className: 'rv-posted', textContent: ' 3 posted.' })), strip, el('span', { className: 'note', textContent: 'Example' }))));

  /** Puts the comments beside the code: all twelve in a list first, then the three next to their lines. */
  function place(): void {
    const high = body.clientHeight, lineAt = (row: number): number => { const l = rows[row]?.[0]; return l ? l.offsetTop + l.offsetHeight / 2 : 0; };
    if (!side.offsetWidth) return;
    const step = high / remarks.length, mid = 11;
    const from = listing.offsetLeft + listing.offsetWidth, to = side.offsetLeft - 6;
    wires.replaceChildren();
    const wire = (kind: string, a: number, b: number): void => {
      const bend = (to - from) / 3;
      wires.append(svg('path', { class: kind, d: `M${from} ${a}H${from + bend}L${to - bend} ${b}H${to}` }));
    };
    const ends = new Map<number, number>();
    let floor = high;
    for (let i = remarks.length - 1; i >= 0; i--) {
      const r = remarks[i], card = cards[i];
      if (!r?.why || !card) continue;
      const top = Math.max(0, Math.min(lineAt(r.row) - mid, floor - card.offsetHeight));
      ends.set(i, top);
      floor = top - 18;
    }
    remarks.forEach((r, i) => {
      const a = lineAt(r.row), start = i * step + step / 2 - mid, end = ends.get(i);
      cards[i]?.style.setProperty('--start', `${start}px`);
      cards[i]?.style.setProperty('--end', `${end ?? start}px`);
      wire(end === undefined ? 'weak' : 'first', a, start + mid);
      if (end !== undefined) wire('last', a, end + mid);
    });
  }
  new ResizeObserver(place).observe(root);
  void document.fonts.ready.then(place);
  place();
  // All twelve arrive, the weak are struck, they leave, the three take their places, the count.
  return steps(root, [150, 1500, 2100, 2500, 3200]);
}
