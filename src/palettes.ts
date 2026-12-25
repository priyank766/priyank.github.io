/** Five colours, from the calm one behind text to the brightest light, then the accent. */
export type Grade = readonly [string, string, string, string, string];

const red: Grade = ['#650913', '#a80f1b', '#ee3a0e', '#ff7a16', '#ffd27a'];
const blue: Grade = ['#0b1f9c', '#1c3fe0', '#3f74ff', '#c4d8ff', '#ff9040'];
const green: Grade = ['#082f2a', '#14523f', '#3f7a55', '#a3bf8c', '#f4561c'];
const dusk: Grade = ['#0a302b', '#1a5341', '#667a3c', '#ee4a1c', '#ffa04c'];

/** The story: which colours each part of the page lives in. */
export const palettes = {
  opening: red,
  work: red,
  'software-factory': blue,
  anchor: blue,
  rlm: green,
  'hermes-bio': green,
  'review-suite': red,
  cadai: blue,
  kubeflow: blue,
  ending: dusk,
  finale: dusk,
} as const satisfies Record<string, Grade>;

export type FieldId = keyof typeof palettes;
export const fieldIds = Object.keys(palettes) as FieldId[];
export const ink = '#fff8ee';

/** What the light passes through between two colours. It always dims first, so the turn stays deep. */
const turns: [Grade, Grade, Grade[]][] = [
  [red, blue, [
    ['#480a22', '#64102c', '#700f28', '#781322', '#80181e'],
    ['#2c0c58', '#431590', '#4a18a6', '#4f1cb6', '#5522c4'],
    ['#15168c', '#2826cc', '#3442f0', '#3f58fa', '#5a78ff'],
  ]],
  [blue, green, [['#072a55', '#0a4066', '#145c70', '#2a7a78', '#4f9a88']]],
  [green, red, [
    ['#0f211d', '#1b2c24', '#4c2a1a', '#963413', '#d8561a'],
    ['#300b0f', '#520f14', '#9c240f', '#cf430f', '#ff8a2a'],
  ]],
];

export const oklab = (hex: string): [number, number, number] => {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
};

/** The calm colour of a grade as CSS. */
export const cssOf = (g: Float32Array): string =>
  `oklab(${(g[0] ?? 0).toFixed(3)} ${(g[1] ?? 0).toFixed(3)} ${(g[2] ?? 0).toFixed(3)})`;

const cache = new Map<Grade, Float32Array>();
const lab = (g: Grade): Float32Array => {
  let v = cache.get(g);
  if (!v) cache.set(g, (v = new Float32Array(g.flatMap(oklab))));
  return v;
};

/** The colours between two parts of the page, t from 0 to 1. */
export function between(from: FieldId, to: FieldId, t: number): Float32Array {
  const a: Grade = palettes[from], b: Grade = palettes[to];
  if (a === b || t <= 0) return lab(a);
  if (t >= 1) return lab(b);
  const there = turns.find(([x, y]) => x === a && y === b)?.[2];
  const back = turns.find(([x, y]) => x === b && y === a)?.[2];
  const path = [a, ...(there ?? (back ? [...back].reverse() : [])), b].map(lab);
  const at = t * (path.length - 1);
  const i = Math.min(path.length - 2, Math.floor(at));
  const p = path[i] as Float32Array, q = path[i + 1] as Float32Array;
  return p.map((v, k) => v + ((q[k] ?? v) - v) * (at - i));
}
