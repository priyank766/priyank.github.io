import type { FieldId } from '../palettes';
import { baseFields, baseFragment, compositeFragment, MAX_CALM, vertex } from './shaders';

export interface Layer {
  id: FieldId;
  /** How far the reader is through this section, 0 to 1. */
  progress: number;
  /** Which side the light sits on: 1 is right, -1 is left. */
  side: number;
  /** Height of the brightest point. */
  lift: number;
  /** Slow vertical travel of the field against the page. */
  shift: number;
}

export interface Frame {
  a: Layer;
  b: Layer | null;
  c: Layer | null;
  mixC: number;
  /** Colours at four heights from the top of the screen to the bottom, as OKLab. */
  grades: Float32Array;
  /** Where layer b begins, in CSS pixels from the top. */
  front: number;
  soft: number;
  quiet: number;
  zoom: number;
  pulse: number;
  reveal: number;
  time: number;
  /** The still ribs of light on the last screen: foot, height, strength. */
  art: readonly [number, number, number];
  /** Their four colours, from deep to bright, as OKLab. */
  inks: Float32Array;
  /** Text areas as [centre x, centre y, half width, half height, strength] in CSS pixels.
   * A negative half height asks for a tighter edge. */
  calm: readonly (readonly [number, number, number, number, number])[];
}

interface Program {
  program: WebGLProgram;
  ready: boolean;
  uniforms: Map<string, WebGLUniformLocation>;
}

interface Target {
  texture: WebGLTexture;
  buffer: WebGLFramebuffer;
  depth: WebGLRenderbuffer;
}

const FIELD_SCALE = 0.7;

export class Field {
  private readonly gl: WebGL2RenderingContext;
  private readonly parallel: { COMPLETION_STATUS_KHR: number } | null;
  private readonly programs = new Map<FieldId, Program>();
  private readonly composite: Program;
  private readonly targets: [Target, Target, Target];
  private readonly half: boolean;
  private readonly calm = new Float32Array(MAX_CALM * 4);
  private readonly calmLevel = new Float32Array(MAX_CALM);
  private width = 1;
  private height = 1;
  private dpr = 1;
  private readonly pointer = { x: 0, y: 0, vx: 0, vy: 0 };

  constructor(private readonly canvas: HTMLCanvasElement) {
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('WebGL 2 is not available');
    this.gl = gl;
    this.parallel = gl.getExtension('KHR_parallel_shader_compile') as { COMPLETION_STATUS_KHR: number } | null;
    this.half = gl.getExtension('EXT_color_buffer_float') !== null;
    const quad = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.composite = this.compile(compositeFragment);
    this.targets = [this.target(), this.target(), this.target()];
  }

  private prepare(id: FieldId): boolean {
    if (this.programs.has(id)) return true;
    const base = baseFields[id];
    if (!base) return false;
    this.programs.set(id, this.compile(baseFragment(base)));
    return true;
  }

  isReady(id: FieldId): boolean {
    if (!this.prepare(id)) return false;
    const program = this.programs.get(id);
    if (!program) return false;
    return this.check(program) && this.check(this.composite);
  }

  resize(width: number, height: number, dpr: number): void {
    if (width === this.width && height === this.height && dpr === this.dpr) return;
    this.width = width;
    this.height = height;
    this.dpr = dpr;
    this.canvas.width = Math.round(width * dpr);
    this.canvas.height = Math.round(height * dpr);
    const { gl } = this;
    gl.activeTexture(gl.TEXTURE0);
    for (const t of this.targets) {
      gl.bindTexture(gl.TEXTURE_2D, t.texture);
      const [w, h] = this.fieldSize();
      if (this.half) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
      else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.bindRenderbuffer(gl.RENDERBUFFER, t.depth);
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, w, h);
    }
  }

  movePointer(x: number, y: number): void {
    const unit = Math.sqrt(this.width * this.height);
    const nx = (x - this.width / 2) / unit;
    const ny = (this.height / 2 - y) / unit;
    const p = this.pointer;
    const limit = (v: number): number => Math.max(-0.16, Math.min(0.16, v));
    p.vx = limit(p.vx + (nx - p.x) * 0.35);
    p.vy = limit(p.vy + (ny - p.y) * 0.35);
    p.x = nx;
    p.y = ny;
  }

  draw(frame: Frame): boolean {
    // While a part's own light is still being prepared, the calm one stands in for it.
    const safe = (l: Layer): Layer => (this.isReady(l.id) ? l : { ...l, id: 'ending' });
    if (!this.isReady('ending')) this.isReady('opening');
    const a = safe(frame.a);
    if (!this.isReady(a.id)) return false;
    const { gl, targets } = this;
    this.pointer.vx *= 0.955;
    this.pointer.vy *= 0.955;

    const b = frame.b && this.isReady(safe(frame.b).id) ? safe(frame.b) : null;
    const c = frame.c && frame.mixC > 0.001 && this.isReady(frame.c.id) ? frame.c : null;
    const front = b ? frame.front : 1e5;
    const reach = frame.soft * 2.2;
    // When only the light of a passage shows, the page's own fields can rest.
    const hidden = c !== null && frame.mixC >= 0.999;
    if (front > -reach && !hidden) this.renderField(a, targets[0], frame, 0, front + reach);
    if (b && !hidden) this.renderField(b, targets[1], frame, front - reach, this.height);
    if (c) this.renderField(c, targets[2], frame);

    const { program } = this.composite;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.useProgram(program);
    targets.forEach((t, i) => {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, t.texture);
    });
    const at = (name: string): WebGLUniformLocation | null => this.uniform(this.composite, name);
    gl.uniform1i(at('uFieldA'), 0);
    gl.uniform1i(at('uFieldB'), 1);
    gl.uniform1i(at('uFieldC'), 2);
    gl.uniform3fv(at('uGrades'), frame.grades);
    gl.uniform2f(at('uRes'), this.canvas.width, this.canvas.height);
    gl.uniform1f(at('uDpr'), this.dpr);
    gl.uniform1f(at('uTime'), frame.time);
    gl.uniform1f(at('uFront'), front);
    gl.uniform1f(at('uSoft'), frame.soft);
    gl.uniform1f(at('uMixC'), c ? frame.mixC : 0);
    gl.uniform1f(at('uQuiet'), frame.quiet);
    gl.uniform1f(at('uReveal'), frame.reveal);
    gl.uniform3f(at('uArt'), ...frame.art);
    gl.uniform3fv(at('uInks'), frame.inks);
    const count = Math.min(frame.calm.length, MAX_CALM);
    frame.calm.slice(0, count).forEach(([x, y, w, h, level], i) => {
      this.calm.set([x, y, w, h], i * 4);
      this.calmLevel[i] = level;
    });
    gl.uniform1i(at('uCalmCount'), count);
    gl.uniform4fv(at('uCalm'), this.calm);
    gl.uniform1fv(at('uCalmLevel'), this.calmLevel);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    return true;
  }

  private renderField(layer: Layer, target: Target, frame: Frame, top = 0, bottom = this.height): void {
    const program = this.programs.get(layer.id);
    if (!program) return;
    const { gl, pointer } = this;
    const [w, h] = this.fieldSize();
    const at = (name: string): WebGLUniformLocation | null => this.uniform(program, name);
    gl.bindFramebuffer(gl.FRAMEBUFFER, target.buffer);
    gl.viewport(0, 0, w, h);
    // Only the part of the screen this layer will show.
    const k = h / this.height;
    const low = Math.max(0, Math.floor((this.height - bottom) * k)), high = Math.min(h, Math.ceil((this.height - top) * k));
    if (high <= low) return;
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(0, low, w, high - low);
    gl.useProgram(program.program);
    gl.uniform2f(at('uRes'), w, h);
    gl.uniform1f(at('uTime'), frame.time);
    gl.uniform1f(at('uProgress'), layer.progress);
    gl.uniform1f(at('uPulse'), frame.pulse);
    gl.uniform1f(at('uZoom'), frame.zoom);
    gl.uniform1f(at('uShift'), layer.shift);
    if (this.width > this.height) gl.uniform2f(at('uFocus'), 0.3 * layer.side, layer.lift);
    else gl.uniform2f(at('uFocus'), 0.06, 0.34);
    gl.uniform4f(at('uPointer'), pointer.x, pointer.y, pointer.vx, pointer.vy);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.disable(gl.SCISSOR_TEST);
  }

  private fieldSize(): [number, number] {
    return [Math.max(2, Math.round(this.width * FIELD_SCALE)), Math.max(2, Math.round(this.height * FIELD_SCALE))];
  }

  private target(): Target {
    const { gl } = this;
    const texture = gl.createTexture();
    const buffer = gl.createFramebuffer();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 2, 2, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    const depth = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, 2, 2);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
    return { texture, buffer, depth };
  }

  private compile(fragment: string, vertexSource = vertex): Program {
    const { gl } = this;
    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, vertexSource], [gl.FRAGMENT_SHADER, fragment]] as const) {
      const shader = gl.createShader(type);
      if (!shader) throw new Error('Could not create a shader');
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    ['aPos', 'aNormal', 'aEmber'].forEach((name, i) => { gl.bindAttribLocation(program, i, name); });
    gl.linkProgram(program);
    return { program, ready: false, uniforms: new Map() };
  }

  private check(entry: Program): boolean {
    if (entry.ready) return true;
    const { gl, parallel } = this;
    if (parallel && !gl.getProgramParameter(entry.program, parallel.COMPLETION_STATUS_KHR)) return false;
    if (!gl.getProgramParameter(entry.program, gl.LINK_STATUS)) {
      if (gl.isContextLost()) return false;
      const logs = gl.getAttachedShaders(entry.program)?.map((s) => gl.getShaderInfoLog(s)).join('\n');
      throw new Error(`Shader failed: ${gl.getProgramInfoLog(entry.program)} ${logs}`);
    }
    entry.ready = true;
    return true;
  }

  private uniform(entry: Program, name: string): WebGLUniformLocation | null {
    const known = entry.uniforms.get(name);
    if (known) return known;
    const found = this.gl.getUniformLocation(entry.program, name);
    if (found) entry.uniforms.set(name, found);
    return found;
  }
}
