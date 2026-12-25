import './cadai.css';
import { el, steps, type Scene } from './kit';

/** A phone stand, in millimetres: a flat block, a second block leaning back, a slot and a hole. */
const WIDE = 40, FRONT = -32, REAR = 48, THICK = 16, TALL = 100;
const LEAN = 0.36, LS = Math.sin(LEAN), LC = Math.cos(LEAN);
/** The second block. FOOT is where its front face meets the first block. */
const HALF = 31, FOOT = 5, DEEP = 11, LONG = (TALL - THICK) / LC;
const SLOT = 12, SINK = 10, HOLE = 10, HOLE_UP = 50;
/** Where the eye is: turned a little to the right and looking down. No perspective, like a drawing. */
const TURN = 0.6, LOOK = 0.46, SIN = Math.sin(LOOK), COS = Math.cos(LOOK), TS = Math.sin(TURN), TC = Math.cos(TURN);
const EYE = [TS * COS, -TC * COS, SIN] as const, UP = [-TS * SIN, TC * SIN, COS] as const;

const commands = [
  { say: 'Make a flat block, 80 mm wide', done: 'Flat block', at: 50, type: 450, build: 450 },
  { say: 'Add a second block, leaning back', done: 'Leaning block', at: 1100, type: 500, build: 550 },
  { say: 'Cut a phone slot and a cable hole', done: 'Slot and hole', at: 2350, type: 550, build: 650 },
] as const;
const END = 3600;

interface Part { thick: number; long: number; slot: number; hole: number; lit: [number, number, number]; dims: [number, number, number] }

const clamp = (v: number): number => Math.max(0, Math.min(1, v));
const ease = (v: number): number => { const x = clamp(v); return x * x * (3 - 2 * x); };

/** The part at a moment, in milliseconds from the start. */
function partAt(ms: number): Part {
  const go = commands.map((c) => clamp((ms - c.at - c.type) / c.build));
  const [a = 0, b = 0, c = 0] = go;
  const lit = go.map((g, i) => {
    const next = commands[i + 1];
    return g <= 0 ? 0 : next ? 1 - ease((ms - next.at - next.type + 250) / 250) : 1;
  }) as Part['lit'];
  return {
    thick: THICK * ease(a), long: LONG * ease(b), slot: SINK * ease(c / 0.6), hole: (DEEP + 1) * ease((c - 0.4) / 0.6),
    lit, dims: go.map((g) => ease((g - 0.6) / 0.4)) as Part['dims'],
  };
}

/** Distance from a point to the solid. */
function solid(x: number, y: number, z: number, s: Part): number {
  const box = (a: number, b: number, c: number): number => Math.min(Math.max(a, b, c), 0) + Math.hypot(Math.max(a, 0), Math.max(b, 0), Math.max(c, 0));
  const ax = Math.abs(x), mid = (FRONT + REAR) / 2;
  let d = box(ax - WIDE, Math.abs(y - mid) - (REAR - FRONT) / 2, Math.abs(z - s.thick / 2) - s.thick / 2);
  // How far in front of the leaning face, and how far up along it.
  const out = -(y - FOOT) * LC + (z - THICK) * LS, up = (y - FOOT) * LS + (z - THICK) * LC;
  if (s.long > 0) d = Math.min(d, box(ax - HALF, Math.abs(out + DEEP / 2) - DEEP / 2, Math.abs(up - (s.long - 4) / 2) - (s.long + 4) / 2));
  if (s.slot > 0) d = Math.max(d, Math.min(out, SLOT - out, up + s.slot));
  if (s.hole > 0) d = Math.max(d, Math.min(HOLE - Math.hypot(x, up - HOLE_UP), out + s.hole));
  return d;
}

const f = (n: number): string => n.toFixed(5);
const shader = `#version 300 es
precision highp float;
uniform vec2 uSize, uMid; uniform float uScale; uniform int uFine;
uniform float uThick, uLong, uSlot, uHole; uniform vec3 uLit;
uniform vec3 uDark, uBody, uPale, uAccent;
out vec4 color;
float box(vec3 q) { return min(max(q.x, max(q.y, q.z)), 0.) + length(max(q, 0.)); }
vec2 lean(vec3 p) { vec2 q = p.yz - vec2(${f(FOOT)}, ${f(THICK)}); return vec2(dot(q, vec2(${f(-LC)}, ${f(LS)})), dot(q, vec2(${f(LS)}, ${f(LC)}))); }
float map(vec3 p) {
  float d = box(abs(p - vec3(0., ${f((FRONT + REAR) / 2)}, uThick * .5)) - vec3(${f(WIDE)}, ${f((REAR - FRONT) / 2)}, uThick * .5));
  vec2 q = lean(p);
  if (uLong > 0.) d = min(d, box(abs(vec3(p.x, q.x + ${f(DEEP / 2)}, q.y - (uLong - 4.) * .5)) - vec3(${f(HALF)}, ${f(DEEP / 2)}, (uLong + 4.) * .5)));
  if (uSlot > 0.) d = max(d, min(min(q.x, ${f(SLOT)} - q.x), q.y + uSlot));
  if (uHole > 0.) d = max(d, min(${f(HOLE)} - length(vec2(p.x, q.y - ${f(HOLE_UP)})), q.x + uHole));
  return d;
}
const vec3 E = vec3(${EYE.map(f).join()}), U = vec3(${UP.map(f).join()}), R = vec3(${f(TC)}, ${f(TS)}, 0.);
vec4 look(vec2 s) {
  vec3 o = R * s.x + U * s.y;
  float hi = ${f(TALL)};
  vec3 p = o + E * (hi + .3 - o.z) / E.z;
  bool hit = false;
  for (int i = 0; i < 140; i++) {
    float d = map(p);
    if (d < .008) { hit = true; break; }
    p -= E * d;
    if (p.z < -.3) break;
  }
  if (!hit) return vec4(0.);
  vec2 e = vec2(.02, 0.);
  vec3 n = normalize(vec3(map(p + e.xyy) - map(p - e.xyy), map(p + e.yxy) - map(p - e.yxy), map(p + e.yyx) - map(p - e.yyx)));
  float shut = 0.;
  for (int i = 1; i < 5; i++) { float h = float(i) * 2.2; shut += max(0., h - map(p + n * h)) / h; }
  float key = max(0., dot(n, normalize(vec3(-.35, -.62, .85)))), fill = max(0., dot(n, normalize(vec3(.9, -.2, .1))));
  float t = (.10 + .80 * key + .16 * fill) * (1. - .13 * shut);
  vec2 q = lean(p);
  float on = p.z > ${f(THICK + 0.01)} ? uLit.y : 0.;
  if (uSlot > 0. && p.z < ${f(THICK - 0.02)} && q.x > -.03 && q.x < ${f(SLOT + 0.03)} && q.y > -uSlot - .03 && abs(p.x) < ${f(WIDE - 0.02)}) on = uLit.z;
  if (uHole > 0. && q.x < -.02 && length(vec2(p.x, q.y - ${f(HOLE_UP)})) < ${f(HOLE + 0.03)}) on = uLit.z;
  on = max(on, uLit.x);
  vec3 plain = t < .5 ? mix(uDark, uBody, t * 2.) : mix(uBody, uPale, t * 2. - 1.);
  vec3 bright = uAccent * clamp(.8 + t * .3, 0., 1.);
  return vec4(mix(plain, bright, on), 1.);
}
void main() {
  vec4 sum = vec4(0.);
  int n = uFine;
  for (int i = 0; i < n * n; i++) {
    vec2 at = gl_FragCoord.xy - .5 + (vec2(i % n, i / n) + .5) / float(n);
    sum += look((vec2(at.x, uSize.y - at.y) - uMid) * vec2(1., -1.) / uScale);
  }
  color = sum / float(n * n);
}`;

type Rgb = [number, number, number];
interface Paint { draw(part: Part, view: View, fine: boolean): void }
interface View { w: number; h: number; dpr: number; scale: number; x: number; y: number; tint: Record<'dark' | 'body' | 'pale' | 'accent', Rgb> }

function withGl(canvas: HTMLCanvasElement): Paint | null {
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false });
  if (!gl) return null;
  const program = gl.createProgram();
  for (const [kind, code] of [[gl.VERTEX_SHADER, '#version 300 es\nvoid main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);gl_Position=vec4(p,0.,1.);}'], [gl.FRAGMENT_SHADER, shader]] as const) {
    const s = gl.createShader(kind);
    if (!s) return null;
    gl.shaderSource(s, code);
    gl.compileShader(s);
    gl.attachShader(program, s);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  const at = (name: string): WebGLUniformLocation | null => gl.getUniformLocation(program, name);
  const names = ['uSize', 'uMid', 'uScale', 'uFine', 'uThick', 'uLong', 'uSlot', 'uHole', 'uLit', 'uDark', 'uBody', 'uPale', 'uAccent'] as const;
  const u = Object.fromEntries(names.map((n) => [n, at(n)])) as Record<(typeof names)[number], WebGLUniformLocation | null>;
  return {
    draw(p, v, fine) {
      const w = Math.round(v.w * v.dpr), h = Math.round(v.h * v.dpr);
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      gl.viewport(0, 0, w, h);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      if (p.thick < 0.01) return;
      gl.uniform2f(u.uSize, w, h);
      gl.uniform2f(u.uMid, v.x * v.dpr, v.y * v.dpr);
      gl.uniform1f(u.uScale, v.scale * v.dpr);
      gl.uniform1i(u.uFine, fine ? 3 : 1);
      gl.uniform1f(u.uThick, p.thick); gl.uniform1f(u.uLong, p.long); gl.uniform1f(u.uSlot, p.slot); gl.uniform1f(u.uHole, p.hole);
      gl.uniform3fv(u.uLit, p.lit);
      gl.uniform3fv(u.uDark, v.tint.dark); gl.uniform3fv(u.uBody, v.tint.body); gl.uniform3fv(u.uPale, v.tint.pale); gl.uniform3fv(u.uAccent, v.tint.accent);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}

/** Sends a ray from a point towards the eye. True when the solid is in the way. */
function hidden(x: number, y: number, z: number, s: Part): boolean {
  for (let t = 0.3, i = 0; i < 80; i++) {
    const zz = z + EYE[2] * t;
    if (zz > TALL + 0.1) return false;
    const d = solid(x + EYE[0] * t, y + EYE[1] * t, zz, s);
    if (d < 0.01) return true;
    t += Math.max(d, 0.04);
  }
  return false;
}

/** Without WebGL the faces are flat colours found one pixel at a time, only for the finished states. */
function withoutGl(canvas: HTMLCanvasElement): Paint {
  const g = canvas.getContext('2d');
  let last = '';
  return {
    draw(p, v) {
      if (!g) return;
      const whole = commands.map((_, i) => p.dims[i as 0] >= 1);
      const count = whole.lastIndexOf(true), key = `${count} ${v.w} ${v.h} ${v.scale}`;
      if (key === last) return;
      last = key;
      const w = canvas.width = Math.round(v.w * v.dpr), h = canvas.height = Math.round(v.h * v.dpr);
      const done = commands[count];
      if (!done) return;
      const s = partAt(done.at + done.type + done.build), image = g.createImageData(w, h), k = v.scale * v.dpr;
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
        const sx = (i + 0.5 - v.x * v.dpr) / k, up = -(j + 0.5 - v.y * v.dpr) / k;
        let q = (TALL + 0.3 - up * COS) / SIN, x = 0, y = 0, z = 0, hit = false;
        for (let n = 0; n < 90; n++) {
          x = sx * TC + up * UP[0] + EYE[0] * q; y = sx * TS + up * UP[1] + EYE[1] * q; z = up * COS + SIN * q;
          if (z < -0.3) break;
          const d = solid(x, y, z, s);
          if (d < 0.02) { hit = true; break; }
          q -= d;
        }
        if (!hit) continue;
        const e = 0.03, nx = solid(x + e, y, z, s) - solid(x - e, y, z, s), ny = solid(x, y + e, z, s) - solid(x, y - e, z, s), nz = solid(x, y, z + e, s) - solid(x, y, z - e, s);
        const len = Math.hypot(nx, ny, nz) || 1;
        const t = 0.1 + 0.8 * Math.max(0, (-0.316 * nx - 0.559 * ny + 0.767 * nz) / len) + 0.16 * Math.max(0, (0.97 * nx - 0.216 * ny + 0.108 * nz) / len);
        const out = -(y - FOOT) * LC + (z - THICK) * LS, along = (y - FOOT) * LS + (z - THICK) * LC;
        const sloped = (s.slot > 0 && z < THICK - 0.05 && out > -0.05 && out < SLOT + 0.05 && along > -SINK - 0.05 && Math.abs(x) < WIDE - 0.05) || (s.hole > 0 && out < -0.05 && Math.hypot(x, along - HOLE_UP) < HOLE + 0.05);
        const from: Rgb = sloped ? [0, 0, 0] : t < 0.5 ? v.tint.dark : v.tint.body, to = sloped ? v.tint.accent : t < 0.5 ? v.tint.body : v.tint.pale;
        const mix = clamp(sloped ? 0.8 + t * 0.3 : t < 0.5 ? t * 2 : t * 2 - 1), o = (j * w + i) * 4;
        for (let c = 0; c < 3; c++) image.data[o + c] = 255 * (from[c as 0] + (to[c as 0] - from[c as 0]) * mix);
        image.data[o + 3] = 255;
      }
      g.putImageData(image, 0, 0);
    },
  };
}

type Point = [number, number, number];

/** Every edge the part could show. Pieces that are cut away or behind something are left out later. */
function edges(s: Part): { n: number; at: (t: number) => Point }[] {
  const list: { n: number; at: (t: number) => Point }[] = [];
  const line = (a: Point, b: Point): void => { list.push({ n: 40, at: (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t] }); };
  /** A point given by how far it is in front of the leaning face and how far up along it. */
  const lean = (x: number, out: number, up: number): Point => [x, FOOT - out * LC + up * LS, THICK + out * LS + up * LC];
  /** How far up the leaning direction the top of the first block is. */
  const level = (out: number): number => -out * LS / LC;
  for (const x of [-WIDE, WIDE]) {
    for (const z of [0, s.thick]) line([x, FRONT, z], [x, REAR, z]);
    for (const y of [FRONT, REAR]) line([x, y, 0], [x, y, s.thick]);
  }
  for (const y of [FRONT, REAR]) for (const z of [0, s.thick]) line([-WIDE, y, z], [WIDE, y, z]);
  if (s.long > 0.05) {
    for (const x of [-HALF, HALF]) {
      for (const out of [0, -DEEP]) line(lean(x, out, level(out)), lean(x, out, s.long));
      line(lean(x, 0, s.long), lean(x, -DEEP, s.long));
      line(lean(x, 0, 0), lean(x, -DEEP, level(-DEEP)));
    }
    for (const out of [0, -DEEP]) line(lean(-HALF, out, s.long), lean(HALF, out, s.long));
    if (s.slot <= 0) line(lean(-HALF, 0, 0), lean(HALF, 0, 0));
  }
  if (s.slot > 0.05) {
    line(lean(-WIDE, SLOT, level(SLOT)), lean(WIDE, SLOT, level(SLOT)));
    line(lean(-WIDE, 0, 0), lean(-HALF, 0, 0)); line(lean(HALF, 0, 0), lean(WIDE, 0, 0));
    for (const out of [0, SLOT]) line(lean(-WIDE, out, -s.slot), lean(WIDE, out, -s.slot));
    for (const x of [-WIDE, WIDE]) {
      for (const out of [0, SLOT]) line(lean(x, out, level(out)), lean(x, out, -s.slot));
      line(lean(x, 0, -s.slot), lean(x, SLOT, -s.slot));
    }
  }
  if (s.hole > 0.05) for (const out of [0, -Math.min(DEEP, s.hole)]) list.push({ n: 120, at: (t) => { const a = t * Math.PI * 2; return lean(HOLE * Math.cos(a), out, HOLE_UP + HOLE * Math.sin(a)); } });
  return list;
}

/** Where a point lands on the drawing, in millimetres from the middle, y upwards. */
const flat = ([x, y, z]: Point): [number, number] => [x * TC + y * TS, x * UP[0] + y * UP[1] + z * UP[2]];
/** The two sizes: how wide the first block is and how tall the stand is. */
const NEAR = FRONT - 13, SIDE = WIDE + 13, TOP_Y = FOOT + LONG * LS;

export function mount(root: HTMLElement): Scene {
  const typed = el('span'), command = el('p', { className: 'sheet say' }, typed, el('i'));
  const faces = el('canvas'), lines = el('canvas');
  const words = ['80', '100'].map((t) => el('span', { className: 'dim', textContent: t }));
  const stage = el('div', { className: 'stage' }, faces, lines, ...words);
  stage.setAttribute('aria-hidden', 'true');
  const list = el('ol', { className: 'made' }, ...commands.map((c) => el('li', { textContent: c.done })));
  root.append(command, stage, list);

  let paint = withGl(faces);
  if (!paint) paint = withoutGl(swap());
  /** A canvas that tried WebGL can't draw in 2D, so the fallback gets a new one. */
  function swap(): HTMLCanvasElement {
    const fresh = el('canvas');
    stage.querySelector('canvas')?.replaceWith(fresh);
    return fresh;
  }
  faces.addEventListener('webglcontextlost', () => { paint = withoutGl(swap()); draw(now, true); });

  const pen = lines.getContext('2d'), probe = el('canvas', { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true });
  let now = 0, frame = 0, view: View | null = null;

  function measure(): void {
    const w = stage.clientWidth, h = stage.clientHeight;
    if (!w || !h) { view = null; return; }
    const style = getComputedStyle(root);
    const tint = (name: string): Rgb => {
      if (!probe) return [1, 1, 1];
      probe.fillStyle = style.getPropertyValue(name).trim();
      probe.fillRect(0, 0, 1, 1);
      const d = probe.getImageData(0, 0, 1, 1).data;
      return [(d[0] ?? 0) / 255, (d[1] ?? 0) / 255, (d[2] ?? 0) / 255];
    };
    const blend = (a: Rgb, b: Rgb, t: number): Rgb => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
    const ground = tint('--ground'), light = tint('--light'), ink = tint('--ink');
    const all = ([[-WIDE, NEAR - 3, 0], [WIDE, NEAR - 3, 0], [SIDE + 3, TOP_Y, 0], [SIDE + 3, TOP_Y, TALL], [-HALF, TOP_Y, TALL], [-WIDE, REAR, THICK], [-WIDE, FRONT, 0]] as Point[]).map(flat);
    const left = -Math.min(...all.map((p) => p[0])) + 1, right = Math.max(...all.map((p) => p[0])) + 5, up = Math.max(...all.map((p) => p[1])) + 1, down = -Math.min(...all.map((p) => p[1])) + 1;
    const scale = Math.min(w / (left + right), h / (up + down));
    view = {
      w, h, dpr: Math.min(3, Math.max(1, devicePixelRatio)), scale,
      x: Math.round((w - (left + right) * scale) / 2 + left * scale), y: Math.round((h - (up + down) * scale) / 2 + up * scale),
      tint: { dark: blend(ground, tint('--mid'), 0.8), body: blend(light, tint('--hot'), 0.12), pale: blend(light, ink, 0.85), accent: tint('--accent') },
    };
    const css = (c: Rgb): string => `rgb(${c.map((n) => Math.round(n * 255)).join(' ')})`;
    dark = css(ground); bright = css(ink);
  }
  let dark = '#000', bright = '#fff';

  function draw(ms: number, fine: boolean): void {
    now = ms;
    if (!view || !pen || !paint) return;
    const v = view, s = partAt(ms);
    paint.draw(s, v, fine);
    const w = Math.round(v.w * v.dpr), h = Math.round(v.h * v.dpr);
    if (lines.width !== w || lines.height !== h) { lines.width = w; lines.height = h; }
    pen.setTransform(v.dpr, 0, 0, v.dpr, 0, 0);
    pen.clearRect(0, 0, v.w, v.h);
    pen.lineCap = pen.lineJoin = 'round';
    pen.strokeStyle = dark;
    pen.lineWidth = v.scale > 3 ? 1.4 : 1.15;
    if (s.thick > 0.01) for (const c of edges(s)) {
      const seen = (t: number): [number, number] | null => {
        const p = c.at(t);
        if (Math.abs(solid(...p, s)) > 0.03 || hidden(...p, s)) return null;
        const [x, y] = flat(p);
        return [v.x + x * v.scale, v.y - y * v.scale];
      };
      pen.beginPath();
      let was: [number, number] | null = null;
      for (let i = 0; i <= c.n; i++) {
        const t = i / c.n, p = seen(t);
        if (i && !p !== !was) {
          // Find exactly where the line goes behind the part.
          let a = (i - 1) / c.n, b = t, edge = was ?? p;
          for (let j = 0; j < 7; j++) { const m = (a + b) / 2, q = seen(m); if (!q === !was) a = m; else b = m; edge = q ?? edge; }
          if (edge) { if (was) pen.lineTo(...edge); else pen.moveTo(...edge); }
        }
        if (p) { if (i) pen.lineTo(...p); else pen.moveTo(...p); }
        was = p;
      }
      pen.stroke();
    }
    sizes(s, v, pen);
  }

  /** The sizes, drawn the way a workshop drawing does it. */
  function sizes(s: Part, v: View, g: CanvasRenderingContext2D): void {
    const on = (p: Point): [number, number] => { const [x, y] = flat(p); return [v.x + x * v.scale, v.y - y * v.scale]; };
    const line = (a: [number, number], b: [number, number]): void => { g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); };
    const size = (i: number, a: Point, b: Point, room: number): void => {
      const [ax, ay] = on(a), [bx, by] = on(b), long = Math.hypot(bx - ax, by - ay), dx = (bx - ax) / long, dy = (by - ay) / long, mx = (ax + bx) / 2, my = (ay + by) / 2;
      line([ax, ay], [mx - dx * room, my - dy * room]); line([mx + dx * room, my + dy * room], [bx, by]);
      for (const [x, y, w] of [[ax, ay, -1], [bx, by, 1]] as const) {
        g.beginPath(); g.moveTo(x, y);
        g.lineTo(x - w * dx * 9 - dy * 3, y - w * dy * 9 + dx * 3); g.lineTo(x - w * dx * 9 + dy * 3, y - w * dy * 9 - dx * 3); g.fill();
      }
      const word = words[i];
      if (word) { word.style.translate = `calc(${mx}px - 50%) calc(${my}px - 50%)`; word.style.opacity = String(s.dims[i as 0]); }
    };
    g.lineWidth = 1;
    g.strokeStyle = g.fillStyle = bright;
    g.globalAlpha = s.dims[0];
    for (const x of [-WIDE, WIDE]) line(on([x, FRONT - 2.5, 0]), on([x, NEAR - 3, 0]));
    size(0, [-WIDE, NEAR, 0], [WIDE, NEAR, 0], 18);
    g.globalAlpha = s.dims[1];
    line(on([HALF + 9, TOP_Y, TALL]), on([SIDE + 3, TOP_Y, TALL])); line(on([WIDE + 2.5, TOP_Y, 0]), on([SIDE + 3, TOP_Y, 0]));
    size(1, [SIDE, TOP_Y, 0], [SIDE, TOP_Y, TALL], 14);
    g.globalAlpha = 1;
  }

  const type = (ms: number): void => {
    const c = [...commands].reverse().find((x) => ms >= x.at) ?? commands[0];
    const text = c.say.slice(0, Math.round(clamp((ms - c.at) / (c.type - 80)) * c.say.length));
    if (typed.textContent !== text) typed.textContent = text;
  };
  const show = (ms: number, fine: boolean): void => { type(ms); draw(ms, fine); };
  // One step when each command has finished building.
  const list4 = steps(root, commands.map((c) => c.at + c.type + c.build * 0.7));

  new ResizeObserver(() => { measure(); draw(now, true); }).observe(stage);
  measure();
  return {
    play() {
      cancelAnimationFrame(frame);
      measure();
      list4.play();
      const start = performance.now();
      const tick = (): void => {
        const ms = Math.min(END, performance.now() - start);
        show(ms, ms >= END);
        if (ms < END) frame = requestAnimationFrame(tick);
      };
      tick();
    },
    rest() { cancelAnimationFrame(frame); measure(); list4.rest(); show(END, true); },
  };
}
