import type { FieldId } from '../palettes';

export const vertex = `#version 300 es
in vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }`;

/*
 * Every field returns three numbers per pixel:
 *   x  position along the project's colour ramp, 0 is the calm colour behind text
 *   y  light and shade, roughly -1 to 1
 *   z  amount of the accent colour
 */
const prelude = `#version 300 es
precision highp float;
uniform vec2 uRes;
uniform float uTime;
uniform float uProgress;
uniform float uPulse;
uniform float uZoom;
uniform float uShift;
uniform vec2 uFocus;
uniform vec4 uPointer;
out vec4 outColor;

float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x),
             mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
vec2 drift(vec2 p, float t) {
  return vec2(noise(p + vec2(t, 3.1)), noise(p + vec2(7.7, -t))) - 0.5;
}
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
float ease(float x) { x = clamp(x, 0.0, 1.0); return x * x * x * (x * (x * 6.0 - 15.0) + 10.0); }
`;

const epilogue = `
void main() {
  float unit = sqrt(uRes.x * uRes.y);
  vec2 p = (gl_FragCoord.xy - 0.5 * uRes) / unit;
  vec2 away = p - uPointer.xy;
  p -= uPointer.zw * exp(-dot(away, away) * 14.0);
  p = (p - uFocus) * uZoom + uFocus;
  p.y += uShift;
  outColor = vec4(field(p), 1.0);
}`;

/** A quiet version of the same folds, for the sections with a drawing. Never brighter than the second colour. */
const folds = (level: string): string => `
vec3 field(vec2 p) {
  float t = uTime * 0.11;
  vec2 q = p * 1.5 + vec2(0.4, 0.0);
  for (float i = 1.0; i < 5.0; i++) {
    q.x += 0.62 / i * sin(i * 1.35 * q.y + t * 1.7 + i * 1.9);
    q.y += 0.50 / i * cos(i * 1.15 * q.x - t * 1.3 + i * 0.7);
  }
  float s = q.x * 0.55 + q.y * 0.35 + t * 0.35;
  float f = fract(s);
  float fold = smoothstep(0.0, 0.72, f) * (1.0 - smoothstep(0.86, 1.0, f));
  float side = smoothstep(-0.75, 0.55, p.x + p.y * 0.35);
  float a = 0.08 + fold * mix(0.42, 0.98, side);
  float glow = smoothstep(0.45, 1.0, sin(q.y * 1.3 + 2.0 + t)) * fold * side * smoothstep(0.55, 0.92, a);
  ${level}
}`;

/** The light behind each part of the page. */
const quiet = folds('return vec3(a * 0.33, (f - 0.45) * 0.12, 0.0);');
export const baseFields: Partial<Record<FieldId, string>> = {
  ...Object.fromEntries((['work', 'anchor', 'software-factory', 'rlm', 'hermes-bio', 'review-suite', 'cadai', 'kubeflow'] as const).map((id) => [id, quiet])),
  // Wide slow folds. The last screen returns to them, settled into green.
  opening: folds('return vec3(a, (f - 0.45) * 0.42, glow * 0.8);'),
  // At the end the light lies along the bottom edge, under the words.
  finale: folds(`float low = smoothstep(0.34, -0.16, p.y - uShift - 0.16 * p.x + 0.10 * sin(p.x * 3.0 + t));
  return vec3(0.05 + mix(0.45, 1.0, a) * low, (f - 0.45) * 0.42 * low, glow * 0.8 * low);`),
  ending: quiet,
};

export const baseFragment = (source: string): string => prelude + source + epilogue;
export const MAX_CALM = 18;

/** Colours the fields, joins two sections, keeps the light away from text, and adds the grain. */
export const compositeFragment = `#version 300 es
precision highp float;
uniform sampler2D uFieldA, uFieldB, uFieldC;
uniform vec3 uGrades[20];
uniform vec2 uRes;
uniform float uDpr;
uniform float uTime;
uniform float uFront;
uniform float uSoft;
uniform float uMixC;
uniform float uQuiet;
uniform float uReveal;
uniform int uCalmCount;
uniform vec4 uCalm[${MAX_CALM}];
uniform float uCalmLevel[${MAX_CALM}];
out vec4 outColor;

float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x),
             mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
// Colours arrive as OKLab, so blends stay clean instead of going grey.
vec3 toLinear(vec3 c) {
  float l = c.x + 0.3963377774 * c.y + 0.2158037573 * c.z;
  float m = c.x - 0.1055613458 * c.y - 0.0638541728 * c.z;
  float s = c.x - 0.0894841775 * c.y - 1.2914855480 * c.z;
  l = l * l * l; m = m * m * m; s = s * s * s;
  return vec3(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
             -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
             -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s);
}
vec3 paint(vec3 f, vec3 k[5], float calm) {
  float a = clamp(f.x, 0.0, 1.0) * (1.0 - calm) * 3.0;
  vec3 c = mix(k[0], k[1], smoothstep(0.0, 1.0, a));
  c = mix(c, k[2], smoothstep(1.0, 2.0, a));
  c = mix(c, k[3], smoothstep(2.0, 3.0, a));
  c = mix(c, k[4], clamp(f.z, 0.0, 1.0) * (1.0 - calm));
  c.x += f.y * 0.22 * (1.0 - calm);
  return c;
}
void main() {
  vec2 px = gl_FragCoord.xy / uDpr;
  vec2 size = uRes / uDpr;
  float y = size.y - px.y;

  vec2 cell = floor(px * 1.25);
  float r1 = hash(cell), r2 = hash(cell + 71.7);
  vec2 spray = vec2(cos(r1 * 6.2832), sin(r1 * 6.2832)) * r2 * r2 * 15.0;
  vec2 uv = (px + spray) / size;

  // Loose edges, so the quiet areas read as part of the light and never as boxes.
  float loose = noise(px * 0.0032 + vec2(uTime * 0.05, 2.0)) * 0.65 + noise(px * 0.0085 - uTime * 0.04) * 0.35;
  float open = 1.0;
  for (int i = 0; i < ${MAX_CALM}; i++) {
    if (i >= uCalmCount) break;
    vec4 r = uCalm[i];
    vec2 e = max(abs(vec2(px.x, y) - r.xy) - abs(r.zw), 0.0);
    float reach = min(r.w < 0.0 ? min(74.0 - r.w * 1.4, 190.0) : 150.0, size.x * 0.24);
    float d = pow(pow(e.x, 1.5) + pow(e.y, 1.5), 0.6667) / (reach * mix(0.42, 2.0, smoothstep(0.12, 0.88, loose)));
    open *= 1.0 - 0.93 * exp(-d * d * 1.8) * smoothstep(1.8, 0.9, d) * uCalmLevel[i];
  }
  float calm = max(1.0 - open, uQuiet);

  // One form of light turns into the next over a long stretch. The colours change even more slowly.
  float bend = (noise(vec2(px.x * 0.0022, uTime * 0.08)) - 0.5) * uSoft * 1.1;
  float m = smoothstep(-uSoft, uSoft, y - uFront + bend + (r1 - 0.5) * uSoft * 0.5);
  vec3 f = texture(uFieldA, uv).xyz;
  if (m > 0.0) f = mix(f, texture(uFieldB, uv).xyz, m);
  if (uMixC > 0.001) {
    float at = noise(px * 0.0045 + 3.0) * 0.6 + 0.2;
    f = mix(f, texture(uFieldC, uv).xyz, smoothstep(at - 0.3, at + 0.3, uMixC * 1.6 - 0.3));
  }

  vec3 k[5];
  float down = clamp(y / size.y + bend / size.y * 0.5 + (r1 - 0.5) * 0.06, 0.0, 1.0);
  float row = down * 3.0;
  int r0 = min(int(row), 2);
  for (int i = 0; i < 5; i++) k[i] = mix(uGrades[r0 * 5 + i], uGrades[r0 * 5 + 5 + i], row - float(r0));
  vec3 c = paint(f, k, calm);

  c.x += (hash(gl_FragCoord.xy + floor(uTime * 12.0) * 17.0) - 0.5) * 0.034;
  c.x *= mix(0.55, 1.0, uReveal);
  vec3 rgb = clamp(toLinear(c), 0.0, 1.0);
  outColor = vec4(mix(12.92 * rgb, 1.055 * pow(rgb, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, rgb)), 1.0);
}`;
