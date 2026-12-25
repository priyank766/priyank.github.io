import './hermes-bio.css';
import { el, steps, type Scene } from './kit';

/* An invented protein in the shape scientists draw them: a sheet of five strands above, helices below,
   and a drug in the cleft between them. All lengths are in angstroms, x right, y up, z towards the reader. */

type V = [number, number, number];
const add = (a: V, b: V, k = 1): V => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const sub = (a: V, b: V): V => add(a, b, -1);
const mul = (a: V, k: number): V => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a: V, b: V): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: V): V => mul(a, 1 / (Math.hypot(...a) || 1));
const mix = (a: V, b: V, t: number): V => add(mul(a, 1 - t), b, t);

type Kind = 'loop' | 'helix' | 'strand';
/** One point the chain runs through. side is the wide direction of the ribbon, core the nearest point on a helix's axis. */
type Knot = { p: V; side: V; core?: V; kind: Kind; part: number };

/** The upper sheet is a saddle, so its strands fan and twist as real ones do. u is across, v along. */
const saddle = (u: number, v: number): V => [u + v * 0.2, 13.4 + v - u * 0.12, -1.5 - 0.088 * u * v - 0.022 * v * v + 0.015 * u * u];

function chain(): Knot[] {
  const out: Knot[] = [];
  let part = 0;
  const loop = (...via: V[]): void => { part++; for (const p of via) out.push({ p, side: [0, 0, 1], kind: 'loop', part }); };
  const run = (at: (t: number) => V, across: (t: number) => V, n: number): void => {
    part++;
    for (let i = 0; i <= n; i++) out.push({ p: at(i / n), side: unit(across(i / n)), kind: 'strand', part });
  };
  const sheet = (u: number, v0: number, v1: number): void => {
    const v = (t: number): number => v0 + (v1 - v0) * t;
    run((t) => saddle(u, v(t)), (t) => sub(saddle(u + 0.5, v(t)), saddle(u - 0.5, v(t))), 6);
  };
  /** A turn between two strands, placed from the sheet itself. */
  const bend = (u: number, v: number, x: number, y: number, z: number): V => add(saddle(u, v), [x, y, z]);
  const helix = (a: V, b: V): void => {
    part++;
    const axis = unit(sub(b, a)), length = Math.hypot(...sub(b, a));
    const e1 = unit(cross(axis, Math.abs(axis[1]) > 0.8 ? [1, 0, 0] : [0, 1, 0])), e2 = cross(axis, e1);
    const last = out.at(-1)?.p ?? a;
    const at = (d: number, turn: number): V => add(add(add(a, axis, d), e1, 2.3 * Math.cos(turn)), e2, 2.3 * Math.sin(turn));
    let start = 0;
    for (let k = 1; k < 24; k++) if (Math.hypot(...sub(at(0, k * Math.PI / 12), last)) < Math.hypot(...sub(at(0, start), last))) start = k * Math.PI / 12;
    const n = Math.round(length / 5.4 * 9);
    for (let i = 0; i <= n; i++) out.push({ p: at(length * i / n, start + (length * i / n) / 5.4 * 2 * Math.PI), side: axis, core: add(a, axis, length * i / n), kind: 'helix', part });
  };

  loop([-20, 9, 2], [-18, 6, 2], [-15.5, 4.2, -2], bend(-9.6, -8, -2.2, -1.8, 0));
  sheet(-9.6, -8, 8);
  loop(bend(-9.6, 8, 0.9, 2.6, 0.8), bend(-4.8, 8.5, -0.9, 2.6, 0.8));
  sheet(-4.8, 8.5, -8.5);
  loop(bend(-4.8, -8.5, 0.8, -2.2, -0.6), bend(0, -8, -0.8, -2.4, -0.6));
  sheet(0, -8, 9);
  loop(bend(0, 9, 1, 2.6, -1.5), [6, 26, -11], [12, 24.5, -15]);
  helix([17, 21, -13], [15.5, 3.5, -9.5]);
  loop([13.5, 0.8, -5], bend(9.6, -7.5, 1, -2.4, -0.5));
  sheet(9.6, -7.5, 8);
  loop(bend(9.6, 8, -0.6, 2.6, 0.6), bend(4.8, 8, 0.9, 2.6, 0.6));
  sheet(4.8, 8, -8.5);
  // The hinge between the two halves, behind the drug
  loop(bend(4.8, -8.5, 0.8, -2.4, -1), [8, -0.8, -5.5]);
  helix([11.5, -4, -3], [21, -9, 2]);
  loop([24, -13, 1], [22, -17, -4]);
  helix([18, -16.5, -8], [-13, -11, -8]);
  loop([-16, -8, -6], [-14.5, -5, -2]);
  run((t) => [-12.5 + 10 * t, -5.5 + 1.2 * Math.sin(t * 2), 1 + 3 * t], (t) => [0.1, 1, -0.5 - 0.5 * t], 4);
  loop([-0.2, -5.4, 6], [-0.4, -8.6, 6.8]);
  run((t) => [-2.5 - 10 * t, -9.6 - 0.6 * t, 6.2 - 2.6 * t], (t) => [0.1, 1, -0.9 + 0.5 * t], 4);
  loop([-16.5, -9, 4.5], [-19.5, -12, 7.5], [-18, -16.5, 9.5], [-14.5, -18, 7.5]);
  helix([-11, -19, 4], [11, -16.5, 6]);
  loop([14.5, -14, 9.5], [18.5, -16, 10]);
  helix([20, -20, 6.5], [11.5, -30.5, 2.5]);
  loop([8, -33, 0], [5, -31.5, -1.5]);
  helix([2, -28.5, 1], [-15, -28, 3]);
  loop([-19, -26.5, 0.5], [-19.5, -23, -4]);
  helix([-16, -21, -8], [7, -25, -8.5]);
  loop([11, -23, -11], [15, -24, -9], [18.5, -27, -8]);
  return out;
}

type Point = { p: V; t: V; side: V; core: V; kind: Kind; part: number; along: number };

/** A centripetal Catmull-Rom curve through the knots, with a frame carried smoothly along it. */
function curve(knots: Knot[]): Point[] {
  const out: Point[] = [], fine = 6;
  const at = (i: number): Knot => knots[Math.max(0, Math.min(knots.length - 1, i))] as Knot;
  for (let i = 0; i < knots.length - 1; i++) {
    const a = at(i - 1).p, b = at(i).p, c = at(i + 1).p, d = at(i + 2).p;
    const gap = (m: V, n: V): number => Math.max(1e-3, Math.hypot(...sub(m, n)) ** 0.5);
    const t1 = i ? gap(a, b) : 1, t2 = t1 + gap(b, c), t3 = t2 + (i + 2 < knots.length ? gap(c, d) : 1);
    const start = i ? a : sub(mul(b, 2), c), end = i + 2 < knots.length ? d : sub(mul(c, 2), b);
    for (let k = 0; k < fine; k++) {
      const t = t1 + (t2 - t1) * k / fine;
      const A1 = mix(start, b, t / t1), A2 = mix(b, c, (t - t1) / (t2 - t1)), A3 = mix(c, end, (t - t2) / (t3 - t2));
      const p = mix(mix(A1, A2, t / t2), mix(A2, A3, (t - t1) / (t3 - t1)), (t - t1) / (t2 - t1));
      const k0 = at(i), k1 = at(i + 1), same = k0.part === k1.part;
      // The bridge between two parts belongs to the loop.
      out.push({ p, t: [0, 0, 1], core: mix(k0.core ?? p, (same ? k1.core : k0.core) ?? p, k / fine), side: same ? mix(k0.side, k1.side, k / fine) : k0.side, kind: same || k === 0 ? k0.kind : 'loop', part: same || k === 0 ? k0.part : -i - 1, along: 0 });
    }
  }
  let along = 0;
  out.forEach((q, i) => {
    const before = out[Math.max(0, i - 1)] ?? q, after = out[Math.min(out.length - 1, i + 1)] ?? q;
    q.t = unit(sub(after.p, before.p));
    along += Math.hypot(...sub(q.p, before.p));
    q.along = along;
  });
  let carried: V = [0, 0, 1];
  for (const q of out) {
    if (q.kind !== 'loop') carried = q.side;
    else q.side = carried;
    q.side = unit(add(q.side, q.t, -dot(q.side, q.t)));
    carried = q.side;
  }
  return out;
}

type Tones = { helix: V; inside: V; strand: V; loop: V; drug: V; ground: V };
/** Each corner: place, normal, direction of the outline, colour, how open it is to light. */
const stride = 13;
type Mesh = { data: Float32Array; index: Uint32Array; ribbon: number };

function build(tones: Tones): Mesh {
  const path = curve(chain()), data: number[] = [], index: number[] = [];
  const shade = path.filter((_, i) => i % 5 === 0).map((q) => q.p);
  const corner = (p: V, n: V, o: V, c: V, lit = true): number => {
    let hidden = 0;
    if (lit) for (const s of shade) {
      const d = sub(s, p), r2 = dot(d, d);
      if (r2 > 200 || r2 < 5) continue;
      hidden += Math.max(0, dot(n, d)) / Math.sqrt(r2) / (1 + r2 / 22);
    }
    data.push(...p, ...n, ...o, ...c, Math.exp(-hidden * 0.17));
    return data.length / stride - 1;
  };
  const tube = (points: { p: V; t: V; side: V }[], r: number, c: V, lit = true): void => {
    const around = 12;
    let prev: number[] = [];
    points.forEach((q, i) => {
      const up = cross(q.t, q.side), ring: number[] = [];
      for (let k = 0; k <= around; k++) {
        const a = k / around * 2 * Math.PI, n = add(mul(q.side, Math.cos(a)), up, Math.sin(a));
        ring.push(corner(add(q.p, n, r), n, n, c, lit));
      }
      if (i) for (let k = 0; k < around; k++) index.push(prev[k]!, prev[k + 1]!, ring[k]!, ring[k]!, prev[k + 1]!, ring[k + 1]!);
      prev = ring;
    });
  };
  const slab = (points: Point[], kind: 'helix' | 'strand'): void => {
    const first = points[0]!.along, last = points.at(-1)!.along, head = 6;
    const deep = kind === 'helix' ? 0.24 : 0.36;
    // Arrowheads begin with a square step, so the point there is used twice.
    const rows = points.map((q) => ({ q, w: 0 })), neck = points.findIndex((q) => last - q.along <= head);
    rows.forEach((r) => {
      const left = last - r.q.along;
      r.w = kind === 'helix' ? 1.45 * Math.min(1, 0.3 + (r.q.along - first) / 3, 0.3 + left / 3) : left <= head ? 0.05 + 2.75 * left / head : 1.6;
    });
    if (kind === 'strand' && neck > 0) rows.splice(neck, 0, { q: points[neck]!, w: 1.6 });
    const frame = (q: Point): V => {
      const n = unit(cross(q.t, q.side));
      if (kind === 'strand') return n;
      return dot(n, sub(q.p, q.core)) < 0 ? mul(n, -1) : n;
    };
    const faces: [number, number, number, number, 'n' | 's', number][] = [
      [-1, 1, 1, 1, 'n', 1], [1, -1, -1, -1, 'n', -1], [1, 1, 1, -1, 's', 1], [-1, -1, -1, 1, 's', -1],
    ];
    const cast = rows.map(({ q, w }) => ({ q, w, n: frame(q) }));
    for (const [i, [s0, n0, s1, n1, which, sign]] of faces.entries()) {
      let prev: [number, number] | undefined;
      for (const { q, w, n } of cast) {
        const place = (s: number, m: number): V => add(add(q.p, q.side, s * w), n, m * deep);
        const normal = mul(which === 'n' ? n : q.side, sign);
        const tone = kind === 'strand' ? tones.strand : i === 1 ? tones.inside : tones.helix;
        const lay = (s: number, m: number): number => corner(place(s, m), normal, unit(add(mul(q.side, s), n, m)), tone);
        const pair: [number, number] = [lay(s0, n0), lay(s1, n1)];
        if (prev) index.push(prev[0], prev[1], pair[0], pair[0], prev[1], pair[1]);
        prev = pair;
      }
    }
    for (const end of [cast[0]!, cast.at(-1)!]) {
      const n = mul(end.q.t, end === cast[0] ? -1 : 1), tone = kind === 'strand' ? tones.strand : tones.helix;
      const v = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([s = 0, m = 0]) => corner(add(add(end.q.p, end.q.side, s * end.w), end.n, m * deep), n, unit(add(mul(end.q.side, s), end.n, m)), tone));
      index.push(v[0]!, v[1]!, v[2]!, v[0]!, v[2]!, v[3]!);
    }
  };

  // Walk the chain in order, so drawing the first part of the list draws the first part of the chain.
  for (let i = 0; i < path.length;) {
    const kind = path[i]!.kind;
    let j = i;
    while (j < path.length && path[j]!.kind === kind && (kind === 'loop' || path[j]!.part === path[i]!.part)) j++;
    if (kind === 'loop') tube(path.slice(Math.max(0, i - 3), Math.min(path.length, j + 3)), 0.42, tones.loop);
    else slab(path.slice(i, Math.min(path.length, j + (kind === 'strand' && path[j]?.kind === 'loop' ? 1 : 0))), kind);
    i = j;
  }
  const ribbon = index.length;
  for (const [a, b] of drug()) {
    const t = unit(sub(b, a)), side = unit(cross(t, Math.abs(t[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), r = 0.46;
    // Rounded ends, no wider than the stick, so sticks meet cleanly.
    const rows: number[][] = [];
    const up = cross(t, side), cap = 4;
    for (let k = 0; k <= cap * 2 + 1; k++) {
      const far = k > cap, m = far ? k - cap - 1 : cap - k, g = m / cap * Math.PI / 2, base = far ? b : a, out = far ? 1 : -1;
      const ring: number[] = [];
      for (let q = 0; q <= 12; q++) {
        const h = q / 12 * 2 * Math.PI, n = add(mul(add(mul(side, Math.cos(h)), up, Math.sin(h)), Math.cos(g)), t, Math.sin(g) * out);
        ring.push(corner(add(base, n, r), n, n, tones.drug, false));
      }
      rows.push(ring);
    }
    for (let k = 1; k < rows.length; k++) for (let q = 0; q < 12; q++) {
      const x = rows[k - 1]!, y = rows[k]!;
      index.push(x[q]!, x[q + 1]!, y[q]!, y[q]!, x[q + 1]!, y[q + 1]!);
    }
  }
  return { data: new Float32Array(data), index: new Uint32Array(index), ribbon };
}

// Imatinib as sticks: element and place of its 37 atoms, then bonds as from-to-order.
const atomData = 'C 0.866 6.500 C 1.732 6.000 C 2.598 6.500 C 3.464 6.000 C 3.464 5.000 N 4.330 4.500 C 5.196 5.000 O 5.196 6.000 C 6.062 4.500 C 6.928 5.000 C 7.794 4.500 C 7.794 3.500 C 8.660 3.000 N 9.526 3.500 C 9.526 4.500 C 10.392 5.000 N 11.258 4.500 C 12.124 5.000 C 11.258 3.500 C 10.392 3.000 C 6.928 3.000 C 6.062 3.500 C 2.598 4.500 C 1.732 5.000 N 0.866 4.500 C 0.866 3.500 N 0.000 3.000 C 0.000 2.000 C 0.866 1.500 C 1.732 2.000 N 1.732 3.000 C 2.598 1.500 C 3.464 2.000 C 4.330 1.500 C 4.330 0.500 N 3.464 0.000 C 2.598 0.500';
const bondData = '0-1-1 1-2-2 2-3-1 3-4-2 4-5-1 5-6-1 6-7-2 6-8-1 8-9-2 9-10-1 10-11-2 11-12-1 12-13-1 13-14-1 14-15-1 15-16-1 16-17-1 16-18-1 18-19-1 13-19-1 11-20-1 20-21-2 8-21-1 4-22-1 22-23-2 1-23-1 23-24-1 24-25-1 25-26-2 26-27-1 27-28-2 28-29-1 29-30-2 25-30-1 29-31-1 31-32-2 32-33-1 33-34-2 34-35-1 35-36-2 31-36-1';

function drug(): [V, V][] {
  const n = atomData.split(' '), atoms: V[] = [];
  for (let i = 0; i < n.length; i += 3) {
    const x = (Number(n[i + 1]) - 6) * 1.4, y = (3.6 - Number(n[i + 2])) * 1.4;
    // Laid into the cleft: leaning back, with a gentle bend along its length.
    const lean = 0.5;
    atoms.push([x * 0.98 + 1, y * Math.cos(lean) + 0.9, 5 - y * Math.sin(lean) - 0.035 * x * x + 0.1 * x]);
  }
  return bondData.split(' ').map((b) => {
    const [i = 0, j = 0] = b.split('-').map(Number);
    return [atoms[i]!, atoms[j]!];
  });
}

const vertex = `
attribute vec3 p, n, o, c; attribute float a;
uniform vec4 view; uniform vec3 shift, middle; uniform vec2 turn; uniform float line, tilt;
varying vec3 vn, vc; varying float va, vz;
vec3 spin(vec3 v) {
  v = vec3(v.x * turn.x + v.z * turn.y, v.y, v.z * turn.x - v.x * turn.y);
  float s = sin(tilt), k = cos(tilt);
  return vec3(v.x, v.y * k - v.z * s, v.y * s + v.z * k);
}
void main() {
  vec3 q = spin(p + shift - middle);
  vn = spin(n); vc = c; va = a; vz = q.z;
  q += spin(o) * line;
  float w = 1.0 - q.z / 190.0;
  gl_Position = vec4(q.x * view.x + view.z * w, q.y * view.y + view.w * w, -q.z / 60.0 * w, w);
}`;
const fragment = `
precision highp float;
varying vec3 vn, vc; varying float va, vz;
uniform vec3 ground; uniform float line;
void main() {
  float far = clamp((6.0 - vz) / 34.0, 0.0, 1.0) * 0.5;
  if (line > 0.0) {
    if (normalize(vn).z > -0.02) discard;
    gl_FragColor = vec4(mix(ground * 0.45, ground, far), 1.0); return; }
  vec3 n = normalize(vn);
  float key = max(0.0, dot(n, normalize(vec3(-0.45, 0.65, 0.75))));
  float fill = max(0.0, dot(n, normalize(vec3(0.8, -0.1, 0.5))));
  float shine = pow(max(0.0, dot(n, normalize(vec3(-0.25, 0.42, 0.95)))), 38.0);
  vec3 c = vc * (0.3 + 0.78 * key + 0.24 * fill) * mix(0.35, 1.0, va) + shine * 0.16 * va;
  gl_FragColor = vec4(mix(c, ground, far), 1.0);
}`;

const middle: V = [1, -2.5, -1], tilt = 0.12, reach = 31.5;
const finish = 4300;
type Pose = { drawn: number; yaw: number; slide: number };
const ease = (t: number): number => 1 - (1 - Math.max(0, Math.min(1, t))) ** 3;
const poseAt = (ms: number): Pose => ({
  drawn: Math.max(0, Math.min(1, (ms - 250) / 2500)),
  yaw: -0.3 - 0.55 * (1 - ease(ms / finish)),
  slide: 1 - ease((ms - 2800) / 1200),
});

/** Where the protein sits in the frame, in CSS pixels. */
type Room = { w: number; h: number; x: number; y: number; scale: number };
type Draw = (pose: Pose, room: Room) => void;

function withGL(canvas: HTMLCanvasElement, mesh: Mesh, ground: V): Draw | null {
  const gl = canvas.getContext('webgl', { antialias: true, alpha: true });
  if (!gl || !gl.getExtension('OES_element_index_uint')) return null;
  const program = gl.createProgram();
  for (const [type, code] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const s = gl.createShader(type);
    if (!s) return null;
    gl.shaderSource(s, code);
    gl.compileShader(s);
    gl.attachShader(program, s);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, mesh.data, gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.index, gl.STATIC_DRAW);
  [['p', 3], ['n', 3], ['o', 3], ['c', 3], ['a', 1]].reduce((from, [name, size]) => {
    const at = gl.getAttribLocation(program, String(name));
    if (at >= 0) {
      gl.enableVertexAttribArray(at);
      gl.vertexAttribPointer(at, Number(size), gl.FLOAT, false, stride * 4, from * 4);
    }
    return from + Number(size);
  }, 0);
  const u = (name: string): WebGLUniformLocation | null => gl.getUniformLocation(program, name);
  const view = u('view'), shift = u('shift'), turn = u('turn'), line = u('line');
  gl.uniform3fv(u('middle'), middle);
  gl.uniform3fv(u('ground'), ground);
  gl.uniform1f(u('tilt'), tilt);
  gl.enable(gl.DEPTH_TEST);
  return (pose, room) => {
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform4f(view, 2 * room.scale / room.w, 2 * room.scale / room.h, 2 * room.x / room.w - 1, 1 - 2 * room.y / room.h);
    gl.uniform2f(turn, Math.cos(pose.yaw), Math.sin(pose.yaw));
    const count = Math.floor(mesh.ribbon / 3 * pose.drawn) * 3;
    const pass = (thick: number): void => {
      gl.uniform1f(line, thick);
      gl.uniform3f(shift, 0, 0, 0);
      gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_INT, 0);
      if (pose.slide >= 1) return;
      gl.uniform3f(shift, 5 * pose.slide, 0, 34 * pose.slide);
      gl.drawElements(gl.TRIANGLES, mesh.index.length - mesh.ribbon, gl.UNSIGNED_INT, mesh.ribbon * 4);
    };
    pass(0);
    // The outline is the same shape, slightly larger, pushed behind.
    gl.enable(gl.POLYGON_OFFSET_FILL);
    gl.polygonOffset(1, 4);
    pass(1.25 / room.scale);
    gl.disable(gl.POLYGON_OFFSET_FILL);
  };
}

/** Without WebGL: the same model as flat faces, painted from back to front. */
function with2D(canvas: HTMLCanvasElement, mesh: Mesh, ground: V): Draw {
  const pen = canvas.getContext('2d');
  return (_, room) => {
    if (!pen) return;
    const { data, index } = mesh, { yaw } = poseAt(finish), c = Math.cos(yaw), s = Math.sin(yaw), tc = Math.cos(tilt), ts = Math.sin(tilt);
    const spin = ([x, y, z]: V): V => { const a = x * c + z * s, b = z * c - x * s; return [a, y * tc - b * ts, y * ts + b * tc]; };
    const read = (i: number, at: number): V => [data[i * stride + at]!, data[i * stride + at + 1]!, data[i * stride + at + 2]!];
    const faces: { z: number; at: V[]; fill: string }[] = [], key = unit([-0.45, 0.65, 0.75]);
    for (let i = 0; i < index.length; i += 3) {
      const ids = [index[i]!, index[i + 1]!, index[i + 2]!], at = ids.map((k) => spin(sub(read(k, 0), middle)));
      const n = spin(read(ids[0]!, 3));
      if (n[2] < -0.15) continue;
      const z = (at[0]![2] + at[1]![2] + at[2]![2]) / 3, light = (0.38 + 0.72 * Math.max(0, dot(n, key))) * (0.35 + 0.65 * data[ids[0]! * stride + 12]!);
      const tone = mix(mul(read(ids[0]!, 9), light), ground, Math.max(0, Math.min(1, (6 - z) / 34)) * 0.5);
      faces.push({ z, at, fill: `rgb(${tone.map((v) => Math.round(Math.min(1, v) * 255)).join(' ')})` });
    }
    faces.sort((a, b) => a.z - b.z);
    const k = canvas.width / room.w;
    pen.setTransform(k, 0, 0, k, 0, 0);
    pen.clearRect(0, 0, room.w, room.h);
    pen.lineWidth = 0.6;
    pen.lineJoin = 'round';
    for (const f of faces) {
      pen.beginPath();
      for (const p of f.at) { const w = 1 - p[2] / 190; pen.lineTo(room.x + p[0] * room.scale / w, room.y - p[1] * room.scale / w); }
      pen.closePath();
      pen.fillStyle = pen.strokeStyle = f.fill;
      pen.fill();
      pen.stroke();
    }
  };
}

/** Reads the section's colours, whatever way they are written. */
function tonesOf(root: HTMLElement): Tones {
  const dab = el('canvas', { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true }), style = getComputedStyle(root);
  const read = (name: string, or: string): V => {
    if (!dab) return [0.5, 0.6, 0.5];
    dab.fillStyle = or;
    dab.fillStyle = style.getPropertyValue(name).trim() || or;
    dab.fillRect(0, 0, 1, 1);
    const [r = 0, g = 0, b = 0] = dab.getImageData(0, 0, 1, 1).data;
    return [r / 255, g / 255, b / 255];
  };
  const light = read('--light', '#a3bf8c'), ink = read('--ink', '#fff8ee'), mid = read('--hot', '#3f7a55'), ground = read('--ground', '#082f2a');
  return { helix: mix(light, ink, 0.12), inside: mix(light, mid, 0.6), strand: mix(light, ink, 0.42), loop: mix(light, mid, 0.2), drug: read('--accent', '#f4561c'), ground: mul(ground, 0.86) };
}

export function mount(root: HTMLElement): Scene {
  let canvas = el('canvas', { ariaHidden: 'true' });
  const frame = el('div', { className: 'viewer sheet' }, canvas,
    el('div', { className: 'read' },
      el('p', { className: 'protein' }, 'Protein: ', el('b', {}, 'ABL1')),
      el('p', { className: 'fits' }, 'Fits: ', el('b', {}, 'imatinib')),
      el('p', { className: 'also' }, 'Also: dasatinib, nilotinib')),
    el('p', { className: 'note mark' }, 'Illustration'));
  root.replaceChildren(
    el('p', { className: 'ask' }, 'What might help with chronic myeloid leukaemia?'),
    frame,
    el('p', { className: 'note' }, 'Textbook example. Not medical advice.'),
  );

  const tones = tonesOf(root), mesh = build(tones);
  let draw: Draw, pose = poseAt(finish), frameId = 0;
  const begin = (): void => {
    const gl = withGL(canvas, mesh, tones.ground);
    if (gl) { draw = gl; return; }
    const plain = el('canvas', { ariaHidden: 'true' });
    canvas.replaceWith(plain);
    canvas = plain;
    draw = with2D(plain, mesh, tones.ground);
  };
  begin();
  const show = (): void => {
    const w = frame.clientWidth, h = frame.clientHeight;
    if (!w || !h) return;
    const k = Math.max(2, Math.min(3, devicePixelRatio)), W = Math.round(w * k), H = Math.round(h * k);
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    const narrow = w < 480, top = narrow ? 52 : 8, tall = h - top - 8;
    const scale = Math.min(tall / 2 / reach, w / (narrow ? 50 : 68));
    draw(pose, { w, h, x: narrow ? w / 2 : w * 0.61, y: top + tall / 2, scale });
  };
  canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());
  canvas.addEventListener('webglcontextrestored', () => { begin(); show(); });
  new ResizeObserver(show).observe(frame);

  const words = steps(root, [2500, 3300]);
  return {
    play() {
      cancelAnimationFrame(frameId);
      words.play();
      const from = performance.now();
      const tick = (now: number): void => {
        const ms = Math.max(0, now - from);
        pose = poseAt(ms);
        show();
        if (ms < finish) frameId = requestAnimationFrame(tick);
      };
      tick(from);
    },
    rest() {
      cancelAnimationFrame(frameId);
      words.rest();
      pose = poseAt(finish);
      show();
    },
  };
}
