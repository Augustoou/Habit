// O motor das chamas. Cada foguinho é uma conta feita pela placa de vídeo (WebGL), ponto por ponto:
// línguas de fogo que se juntam, um ruído que sobe e o efeito próprio de cada chama.
// Um quadro só, fora da tela, desenha todas; cada <canvas> da página recebe a sua por cópia.

import { FLAMES } from '../domain/flames.js';

/** O desenho passa do tamanho da chama para caber o brilho: 1,7 vez a altura, com 0,35 abaixo da base. */
export const FRAME = 1.7;
export const BELOW = 0.35;

// Línguas (fire) e peças (pieces: pétalas, penas, cristais, folhas), na unidade "altura da chama":
// [x, y, ângulo, curva, comprimento, meia largura, afinamento, ritmo]
const SHAPES = [
  // Faísca
  { wide: 0.52, warp: 0.8, depth: 0.2, sparks: 4, spread: 0.5, fire: [[0, 0.02, 0, 0.05, 0.9, 0.2, 1.5, 0], [0.09, 0.1, 16, 0.1, 0.46, 0.085, 1.2, 2.6]] },
  // Brasa
  { wide: 0.7, warp: 1, depth: 0.22, sparks: 9, spread: 0.72, fire: [[0.01, 0, 2, 0.07, 1, 0.23, 1.7, 0], [-0.13, 0.08, -17, -0.1, 0.64, 0.12, 1.3, 2.1], [0.15, 0.09, 19, 0.1, 0.52, 0.11, 1.3, 4.2]] },
  // Solar
  { wide: 1.02, warp: 0.75, depth: 0.19, sparks: 3, spread: 0.5, fire: [[0, 0.16, 0, 0.05, 0.68, 0.18, 1.5, 0], [-0.1, 0.22, -17, -0.08, 0.4, 0.09, 1.2, 2.4], [0.11, 0.22, 18, 0.08, 0.36, 0.085, 1.2, 4.4]] },
  // Rubi
  { wide: 0.74, warp: 0.9, depth: 0.24, sparks: 4, spread: 0.7, fire: [[-0.01, 0, -3, -0.07, 1.02, 0.25, 1.6, 0.6], [0.14, 0.08, 15, 0.12, 0.72, 0.13, 1.3, 2.8], [-0.16, 0.09, -19, -0.08, 0.52, 0.11, 1.2, 4.6]] },
  // Lótus
  { wide: 0.98, warp: 0.9, depth: 0.2, sparks: 6, spread: 0.9, fire: [[0, 0.1, 0, 0.04, 0.94, 0.18, 1.5, 0], [-0.09, 0.16, -13, -0.08, 0.64, 0.1, 1.3, 2], [0.09, 0.16, 13, 0.08, 0.6, 0.1, 1.3, 4]],
    pieces: [[0, 0, 0, 0, 0.56, 0.13, 0, 0], [0, 0, -29, -0.05, 0.56, 0.125, 0, 1], [0, 0, 29, 0.05, 0.56, 0.125, 0, 1], [0, 0, -56, -0.14, 0.54, 0.11, 0, 2], [0, 0, 56, 0.14, 0.54, 0.11, 0, 2], [0, 0, -80, -0.24, 0.46, 0.09, 0, 3], [0, 0, 80, 0.24, 0.46, 0.09, 0, 3]] },
  // Fênix
  { wide: 1.14, warp: 0.8, depth: 0.17, sparks: 7, spread: 1, fire: [[0, 0, 0, 0.03, 1, 0.175, 1.8, 0], [-0.07, 0.07, -9, -0.08, 0.6, 0.09, 1.3, 2], [0.07, 0.07, 9, 0.08, 0.6, 0.09, 1.3, 4]],
    pieces: [[-0.05, 0.2, -80, -0.3, 0.5, 0.075, 0, 2], [0.05, 0.2, 80, 0.3, 0.5, 0.075, 0, 2], [-0.05, 0.22, -60, -0.28, 0.66, 0.09, 0, 1], [0.05, 0.22, 60, 0.28, 0.66, 0.09, 0, 1], [-0.04, 0.24, -38, -0.24, 0.72, 0.095, 0, 0], [0.04, 0.24, 38, 0.24, 0.72, 0.095, 0, 0]] },
  // Feitiço
  { wide: 1.04, warp: 1.1, depth: 0.21, sparks: 6, spread: 0.9, fire: [[-0.01, 0, -4, 0.22, 1.02, 0.22, 1.7, 0], [0.12, 0.08, 20, -0.24, 0.72, 0.11, 1.4, 3], [-0.14, 0.1, -20, -0.14, 0.5, 0.1, 1.3, 5]] },
  // Trovão
  { wide: 0.8, warp: 1.25, depth: 0.22, sparks: 5, spread: 0.9, fire: [[0, 0, 0, 0, 1, 0.23, 1.7, 0], [-0.14, 0.09, -17, 0.12, 0.74, 0.115, 1.5, 1.7], [0.14, 0.09, 17, -0.12, 0.78, 0.115, 1.5, 3.9]] },
  // Maré
  { wide: 0.76, warp: 0.7, depth: 0.26, sparks: 0, spread: 0.7, fire: [[-0.02, 0, -6, 0.32, 1, 0.27, 1.4, 0], [0.16, 0.11, 13, 0.24, 0.54, 0.13, 1.2, 2.6], [-0.18, 0.11, -18, 0.2, 0.52, 0.11, 1.2, 4.9]] },
  // Glacial
  { wide: 0.86, warp: 0.9, depth: 0.22, sparks: 7, spread: 0.9, fire: [[0, 0, 0, 0.05, 1.02, 0.25, 1.4, 0], [-0.17, 0.07, -16, -0.08, 0.7, 0.13, 1.2, 2.2], [0.17, 0.07, 16, 0.08, 0.66, 0.13, 1.2, 4.1]],
    pieces: [[0.03, 0, 5, 0, 0.72, 0.085, 0, 0], [-0.1, 0, -14, 0, 0.56, 0.075, 0, 1], [0.15, 0, 22, 0, 0.5, 0.07, 0, 2], [-0.17, 0, -33, 0, 0.38, 0.06, 0, 3], [0.06, 0, 11, 0, 0.36, 0.065, 0, 4], [-0.04, 0, -6, 0, 0.3, 0.06, 0, 5]] },
  // Aurora
  { wide: 0.92, warp: 1.2, depth: 0.24, sparks: 5, spread: 0.9, fire: [[-0.01, 0.02, 0, 0.1, 1.04, 0.24, 1.5, 0], [-0.18, 0.1, -11, -0.08, 0.82, 0.13, 1.2, 1.6], [0.17, 0.1, 10, 0.12, 0.88, 0.13, 1.2, 3.1]] },
  // Bosque
  { wide: 0.96, warp: 0.95, depth: 0.21, sparks: 6, spread: 0.95, fire: [[0, 0.04, 0, 0.08, 1, 0.2, 1.5, 0], [-0.13, 0.1, -15, -0.1, 0.7, 0.11, 1.3, 2], [0.13, 0.1, 15, 0.1, 0.76, 0.11, 1.3, 4]],
    pieces: [[-0.02, 0, -20, 0.12, 0.6, 0.1, 0, 0], [0.02, 0, 22, -0.12, 0.54, 0.1, 0, 1], [-0.02, 0, -50, 0.16, 0.5, 0.09, 0, 2], [0.02, 0, 52, -0.16, 0.5, 0.09, 0, 3], [0, 0, -78, 0.2, 0.38, 0.07, 0, 4], [0, 0, 78, -0.2, 0.38, 0.07, 0, 5]] },
  // Cosmos
  { wide: 1.1, warp: 1, depth: 0.27, sparks: 6, spread: 1, fire: [[0, 0, 0, 0.08, 1.06, 0.28, 1.5, 0], [-0.18, 0.1, -17, -0.1, 0.74, 0.135, 1.3, 1.9], [0.18, 0.1, 17, 0.1, 0.8, 0.135, 1.3, 3.7]] },
];
/** Largura da chama em relação à altura, para o texto ao lado não encostar nela. */
export const flameWidth = (level) => SHAPES[level].wide;

// Cada chama vira um programa próprio, só com o que ela usa: montar os treze de uma vez travava a página por segundos.
const FRAGMENT = `
precision highp float;
uniform vec2 uOrigin;
uniform float uUnit, uTime, uSeed, uLit, uGrow, uWarp, uDepth, uSpread;
uniform vec4 uF0[TONGUES];
uniform vec4 uF1[TONGUES];
#if PIECES > 0
uniform vec4 uP0[PIECES];
uniform vec4 uP1[PIECES];
#endif
uniform vec3 uEdge, uMain, uLight, uCore, uTip;
uniform sampler2D uNoise;

// ---------- ferramentas ----------
vec4 noise(vec2 p) { vec2 i = floor(p), f = p - i; f = f * f * (3. - 2. * f); return texture2D(uNoise, (i + f + .5) / 64.); }
vec4 dice(float a, float b) { return texture2D(uNoise, (vec2(mod(a, 64.), mod(b, 64.)) + .5) / 64.); }
void over(inout vec4 o, vec3 c, float a) { a = clamp(a, 0., 1.); o = vec4(c * a, a) + o * (1. - a); }
float fill(float d) { return clamp(.5 - d * uUnit, 0., 1.); }
float line(float d, float w) { return fill(abs(d) - max(w, .55 / uUnit)); }
vec2 turn(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(c * p.x - s * p.y, s * p.x + c * p.y); }
float melt(float a, float b, float k) { float h = max(k - abs(a - b), 0.) / k; return min(a, b) - h * h * k * .25; }
vec3 rainbow(float h) { return .58 + .42 * cos(6.28318 * (h + vec3(0., .36, .68))); }

// Da borda (0) ao miolo (1). As pontas puxam para a segunda cor da chama.
vec3 ramp(float heat, float high) {
  vec3 c = mix(uEdge, uMain, smoothstep(0., .3, heat));
  c = mix(c, uLight, smoothstep(.22, .62, heat));
  c = mix(c, uCore, smoothstep(.56, 1., heat));
  return mix(c, uTip, smoothstep(.36, 1.05, high) * (1. - smoothstep(.12, .75, heat)) * .9);
}

// ---------- formas ----------
// Língua de fogo: gota com a base redonda e a ponta que afina, balança e entorta.
float tongue(vec2 p, vec4 a, vec4 b) {
  p = turn(p - a.xy, a.z);
  float t = clamp(p.y / b.x, 0., 1.25), pinch = 1. + b.z * t * t;
  p.x -= (a.w * t * t + sin(t * 4.4 - uTime * 2.2 + b.w) * .05 * t) * b.x;
  p.x = abs(p.x * pinch);
  float r = b.y, h = b.x - r, k = r / h, m = sqrt(1. - k * k);
  p.y -= r;
  float e = dot(p, vec2(-k, m));
  float d = e < 0. ? length(p) - r : e > m * h ? length(p - vec2(0., h)) : dot(p, vec2(m, k)) - r;
  return d > 0. ? d : d / mix(1., pinch, .55);
}

// Folha, pétala ou pena: pontuda nas duas pontas. q = (lado, comprimento de 0 a 1).
float leaf(vec2 p, vec4 a, vec4 b, float open, out vec2 q) {
  p = turn(p - a.xy, a.z * open);
  float t = clamp(p.y / b.x, 0., 1.);
  p.x += a.w * t * t * b.x;
  q = vec2(p.x / b.y, p.y / b.x);
  float l = b.x * .5, r = (b.y * b.y + l * l) / (2. * b.y);
  return length(vec2(abs(p.x) + r - b.y, p.y - l)) - r;
}

// Cristal: abre até o ombro e fecha na ponta.
float shard(vec2 p, vec4 a, vec4 b, out vec2 q) {
  p = turn(p - a.xy, a.z);
  q = vec2(p.x / b.y, p.y / b.x);
  float s = b.x * .66;
  vec2 g = vec2(abs(p.x), p.y);
  float up = dot(g - vec2(b.y, s), normalize(vec2(b.x - s, b.y)));
  float low = dot(g - vec2(b.y * .6, 0.), normalize(vec2(s, -b.y * .4)));
  return max(max(up, low), -p.y);
}

// ---------- efeitos ----------
#if KIND == 2
// Coroa do sol: labaredas em volta de um disco, espelhadas dos dois lados.
void sun(inout vec4 o, vec2 p) {
  vec2 c = p - vec2(0., .45);
  float r = length(c), g = abs(atan(c.x, c.y));
  g += (noise(vec2(g * 3. + 40., r * 7. - uTime * .8)).x - .5) * .34 * smoothstep(.3, .6, r);
  float a = 1. - abs(noise(vec2(g * 5. + 3., uTime * .16)).x * 2. - 1.), b = 1. - abs(noise(vec2(g * 9. + 20., 9. - uTime * .23)).y * 2. - 1.);
  float reach = .345 + .2 * pow(a, 3.) + .13 * pow(b, 3.) + .012 * sin(uTime * 1.7), d = (r - reach) * .6, far = clamp((r - .28) / .26, 0., 1.);
  over(o, uLight, exp(-max(r - .3, 0.) * 8.) * .5);
  over(o, mix(mix(uCore, uLight, smoothstep(0., .35, far)), mix(uMain, uTip, smoothstep(.75, 1.1, far)), smoothstep(.2, .8, far)), fill(d) * mix(1., .72, far));
  over(o, uCore, line(r - .335, .004) * .8);
  over(o, uCore, fill(r - .3) * .55);
}
#endif

#if KIND == 6 || KIND == 12
void ring(inout vec4 o, vec2 p, vec2 size, float tilt, float front, vec3 c1, vec3 c2) {
  vec2 c = turn(p, tilt);
  if (c.y * front > 0.) return;
  vec2 e = c / size;
  float r = length(e), d = (r - 1.) * r / max(length(c / (size * size)), .001);
  float g = atan(e.y, e.x), tail = fract((g + uTime * 1.5) / 3.14159);
  over(o, mix(c2, c1, tail), exp(-max(abs(d) - .004, 0.) * 40.) * .42 * tail);
  over(o, mix(c2, c1, tail * tail), line(d, .005 + .012 * tail * tail) * (.4 + .6 * tail));
  float head = 1. - tail;
  over(o, uCore, fill(length(vec2(head * size.x * 1.4, d)) - .03));
}
#endif

#if KIND == 3
void gem(inout vec4 o, vec2 p) {
  vec2 g = p - vec2(0., .37 + .014 * sin(uTime * 1.9));
  float W = .175, top = .075, low = .185, x = abs(g.x);
  float d = max(max(g.y - top, dot(vec2(x - W, g.y), normalize(vec2(top, W * .42)))), dot(vec2(x - W, g.y), normalize(vec2(low, -W))));
  float tone;
  if (g.y > 0.) { float k = g.y / top; tone = x < mix(.34, .58, k) * W ? mix(.86, 1., k) : g.x < 0. ? .72 : .42; }
  else { float k = 1. + g.y / low; tone = x < .34 * W * k ? .62 : g.x < 0. ? .5 : .22; }
  tone += .18 * smoothstep(.05, 0., abs(fract(g.x * 1.3 + g.y * .8 - uTime * .3) - .5));
  vec3 c = mix(vec3(.46, 0., .13), vec3(.93, .05, .24), smoothstep(.15, .55, tone));
  c = mix(c, vec3(1., .86, .88), smoothstep(.55, 1., tone));
  over(o, uCore, exp(-max(d, 0.) * 22.) * .85);
  over(o, c, fill(d));
  over(o, vec3(1.), line(d + .006, .0035) * .7);
}
#endif

#if KIND == 7
void bolts(inout vec4 o, vec2 p, float d) {
  for (int i = 0; i < 3; i++) {
    float k = float(i), beat = floor(uTime * 9. + k * 3.7);
    vec4 n = noise(p * (8. + k * 3.) + vec2(beat * 3.1, beat * 1.7 + k * 9.));
    vec4 m = noise(p * 2.6 + vec2(beat * 1.3 + k * 21., beat * .9));
    float e = abs(d - .035 - .025 * k - (n.x - .5) * .17 * (.6 + .3 * k));
    float on = smoothstep(.5, .6, m.y) * step(.25, dice(beat, 3. + k).x);
    over(o, uTip, exp(-e * 60.) * .55 * on);
    over(o, mix(uMain, uTip, .35), line(e, .006) * on);
    if (i == 0) over(o, vec3(1.), line(e, .003) * on * step(d, .02));
  }
}
#endif

#if KIND == 8
void bubbles(inout vec4 o, vec2 p, float inside) {
  for (int i = 0; i < 8; i++) {
    float k = float(i), life = uTime * (.2 + .03 * k) + k * .37, f = fract(life);
    vec4 r = dice(k + 11., floor(life));
    vec2 c = vec2((r.x - .5) * .62 + .03 * sin(f * 9. + k), .04 + f * (.75 + .45 * r.y));
    float size = (.018 + .034 * r.z) * smoothstep(0., .2, f) * smoothstep(1., .9, f), d = length(p - c) - size;
    vec3 tone = mix(uMain, uCore, inside);
    over(o, tone, fill(d) * .28);
    over(o, tone, line(d, .0045) * .95 * step(.004, size));
    over(o, uCore, fill(length(p - c - size * vec2(-.35, .35)) - size * .22));
  }
}
#endif

#if KIND == 11
void flies(inout vec4 o, vec2 p) {
  for (int i = 0; i < 6; i++) {
    float k = float(i), s = uTime * (.35 + .05 * k) + k * 2.1;
    vec2 c = vec2(sin(s * 1.3 + k) * .46, .5 + sin(s * .9 + k * 1.7) * .46);
    float on = .35 + .65 * pow(.5 + .5 * sin(uTime * 2.2 + k * 1.9), 2.), d = length(p - c);
    over(o, uLight, exp(-d * 26.) * .8 * on);
    over(o, vec3(1., 1., .72), fill(d - .016) * (.4 + .6 * on));
  }
}
#endif

#if SPARKS > 0
// Faíscas que nascem na chama, sobem e somem: pontos, estrelas, pétalas ou neve.
void sparks(inout vec4 o, vec2 p, float inside) {
  for (int i = 0; i < SPARKS; i++) {
    float k = float(i), life = uTime * (.26 + .035 * k) + k * .618 + uSeed, f = fract(life);
    vec4 r = dice(k, floor(life));
    vec2 c = vec2((r.x - .5) * uSpread * (.55 + .6 * f) + .035 * sin(f * 8. + r.z * 6.), .1 + f * (.8 + .35 * r.y));
    float show = smoothstep(0., .18, f) * smoothstep(1., .55, f), size = (.022 + .036 * r.w) * show;
    vec2 q = p - c;
    vec3 tone = mix(mix(uMain, uTip, r.z), uCore, inside);
    size = max(size, .0005);
#if KIND == 1 || KIND == 7
    float d = length(q) - size * .42, a = fill(d);
    over(o, tone, exp(-max(d, 0.) * 60.) * .4 * show);
#elif KIND == 4
    q = turn(q, f * 5. + r.z * 6.);
    vec2 u = abs(q) / size;
    float a = fill((length(vec2(u.x + .9, u.y)) - 1.36) * size);
    tone = mix(uLight, uMain, .4 + .6 * r.y);
#elif KIND == 9
    q = turn(q, f * 2. + r.z * 6.);
    float w = 1.047198, g = mod(atan(q.x, q.y) + w * .5, w) - w * .5;
    vec2 u = length(q) * vec2(sin(g), cos(g));
    float a = max(fill(max(abs(u.x) - .0045, u.y - size)), fill(abs(abs(u.x) - (u.y - size * .5) * .7) - .004) * step(size * .5, u.y) * step(u.y, size * .85));
#else
    vec2 u = sqrt(abs(q) / (size * 1.35));
    float a = clamp((1. - u.x - u.y) * size * uUnit * 1.1, 0., 1.);
#endif
    over(o, tone, a * min(1., show * 1.6) * step(.6, size * uUnit));
  }
}
#endif

void main() {
  vec2 p = (gl_FragCoord.xy - uOrigin) / uUnit / max(uGrow, .001);
  float t = uTime, high = clamp(p.y, 0., 1.3);
  vec4 o = vec4(0.);

  // O fogo: línguas que se juntam, deformadas por um ruído que sobe e aumenta com a altura.
  vec4 big = noise(vec2(p.x * 2.5 + 9., p.y * 2.1 - t * 1.15) + uSeed), small = noise(vec2(p.x * 6.4, p.y * 4.4 - t * 2.4) + uSeed * 1.7);
  float lift = smoothstep(.06, .95, p.y) * uWarp;
  vec2 w = vec2(p.x + ((big.x - .5) * .36 + (small.x - .5) * .13) * lift, p.y);
  float d = 9.;
  for (int i = 0; i < TONGUES; i++) d = melt(d, tongue(w, uF0[i], uF1[i]), .12);
  float smooth_d = d;
  d += ((big.y - .5) * .12 + (small.y - .5) * .11) * lift;

  if (uLit < .5) {
#if KIND == 9
    for (int i = 0; i < PIECES; i++) { vec2 q; d = min(d, shard(p, uP0[i], uP1[i], q)); }
#elif PIECES > 0
    for (int i = 0; i < PIECES; i++) { vec2 q; d = min(d, leaf(p, uP0[i], uP1[i], 1., q)); }
#endif
    over(o, mix(uEdge, uLight, clamp(-d / uDepth, 0., 1.)), fill(d));
    gl_FragColor = o;
    return;
  }

  float flow = noise(vec2(w.x * 10., w.y * 2.5 - t * 2.1) + 31.).z;
  float heat = -d / uDepth * (1.2 - .5 * high) + (flow - .5) * .34 * smoothstep(0., .12, -d);
  float body = fill(d), inside = smoothstep(.01, -.03, d);
  vec3 c = ramp(heat, high);

  // Atrás do fogo: brilho, raios do sol, asas e metade dos anéis.
  float edge = smoothstep(.84, .55, abs(p.x)) * smoothstep(-.34, -.06, p.y) * smoothstep(1.34, 1.05, p.y);
  float halo = (exp(-max(smooth_d, 0.) * 13.) * .46 + exp(-max(smooth_d, 0.) * 5.) * .16) * edge * smoothstep(1.25, .7, p.y);
  vec3 air = mix(uMain, uTip, smoothstep(.3, 1.1, high));
#if KIND == 12
  air = rainbow(p.y * .7 - p.x * .4 + t * .08);
#endif
  over(o, air, halo);
#if KIND == 2
  sun(o, p);
#elif KIND == 6
  ring(o, p - vec2(0., .3), vec2(.5, .14), .22, -1., uTip, uMain);
  ring(o, p - vec2(.02, .62), vec2(.3, .08), -.3, -1., uLight, uTip);
#elif KIND == 12
  ring(o, p - vec2(0., .36), vec2(.54, .15), -.3, -1., vec3(.36, .86, 1.), vec3(1., .42, .84));
#elif KIND == 5
  {
    float flap = 1. + .07 * sin(t * 2.1);
    for (int i = 0; i < PIECES; i++) {
      vec2 q; float e = leaf(p + vec2(0., (small.x - .5) * .05), uP0[i], uP1[i], flap - .02 * uP1[i].w * sin(t * 2.1 - .7), q);
      float far = clamp(q.y, 0., 1.);
      vec3 f = mix(mix(uCore, uLight, smoothstep(0., .25, far)), mix(uMain, uTip, smoothstep(.45, 1., far)), smoothstep(.12, .6, far));
      f = mix(f, uCore, line(q.x * uP1[i].y, .004) * (1. - far) * .8 + (1. - smoothstep(0., .02, -e)) * .35);
      over(o, uEdge, exp(-max(e, 0.) * 30.) * .28);
      over(o, f, fill(e));
    }
  }
#endif

  // O corpo da chama.
#if KIND == 10
  {
    // Aurora: três cortinas de luz, uma na frente da outra. A barra é viva e o alto se desfaz.
    for (int i = 0; i < 3; i++) {
      float k = float(i), x = p.x + .05 * sin(p.y * 4. - t * .7 + k * 2.) * p.y;
      float hem = .03 + .05 * k + .95 * x * x + .035 * sin(x * 8. + t * .8 + k * 2.1) + .016 * sin(x * 17. - t * 1.1 + k);
      float side = smoothstep(.42 - .04 * k, .04, abs(x + .04 * sin(t * .5 + k * 2.)));
      float tall = (.36 + .8 * noise(vec2(x * 6. + t * .25 + k * 7., t * .3 + k)).x) * (.25 + .85 * side) * step(.001, side);
      float v = (p.y - hem) / max(tall, .01);
      float rays = noise(vec2(x * 30. + k * 11., t * .5)).y * .6 + noise(vec2(x * 13. - t * .4, k * 5.)).z * .5;
      vec3 f = mix(mix(uCore, uMain, smoothstep(0., .14, v)), uEdge, smoothstep(.1, .5, v) * .5 * (1. - rays));
      f = mix(f, uLight, smoothstep(.5, .95, rays) * .75 * smoothstep(.02, .2, v));
      f = mix(f, uTip, smoothstep(.34, .95, v + (rays - .5) * .25));
      over(o, f, fill((hem - p.y) * .8) * smoothstep(0., .3, side) * smoothstep(1., .35, v) * (.62 + .45 * rays));
    }
    body = 0.;
  }
#elif KIND == 8
  {
    // Maré: a chama é um copo de água viva, com ondas por dentro.
    float back = .5 + .035 * sin(p.x * 11. - t * 1.9) + .02 * sin(p.x * 19. + t * 2.6), front = .4 + .04 * sin(p.x * 9. + t * 2.3) + .016 * sin(p.x * 21. - t * 3.);
    float light = pow(1. - abs(noise(vec2(p.x * 9. + t * .5, p.y * 9. - t * .4)).x * 2. - 1.), 9.);
    c = mix(c, mix(uMain, uLight, .35), smoothstep(.006, -.006, p.y - back) * .75);
    vec3 deep = mix(uEdge, uMain, smoothstep(0., .42, p.y)) + light * .22 * smoothstep(0., .3, p.y) * vec3(.4, .9, 1.);
    c = mix(c, deep, smoothstep(.006, -.006, p.y - front) * .92);
    c = mix(c, uCore, line(p.y - front, .008) + line(p.y - back, .004) * .7);
  }
#elif KIND == 12
  {
    // Cosmos: céu, nebulosa, estrelas e uma galáxia girando no miolo.
    float gas = noise(p * 4. + vec2(t * .12, -t * .2)).x * .6 + noise(p * 9. + vec2(-t * .1, -t * .3)).y * .4;
    c = mix(vec3(.07, .04, .27), vec3(.26, .08, .56), smoothstep(.25, .75, gas));
    c = mix(c, vec3(.95, .25, .72), smoothstep(.55, .85, gas) * .75);
    c = mix(c, vec3(.15, .62, .98), smoothstep(.55, .85, noise(p * 5. + vec2(20., -t * .25)).z) * .7);
    vec2 g = turn(p - vec2(0., .34), .5) * vec2(1., 2.1);
    float r = length(g), arm = .5 + .5 * cos(2. * atan(g.y, g.x) + 13. * sqrt(r) - t * 1.3);
    c = mix(c, vec3(1., .78, .95), clamp(exp(-r * 8.) * (.35 + .9 * arm), 0., 1.));
    c = mix(c, vec3(1.), clamp(exp(-r * 22.) * 1.5, 0., 1.));
    vec2 cell = floor(p * 17.); vec4 s = dice(cell.x + 30., cell.y + 30.);
    float star = length(fract(p * 17.) - .25 - .5 * s.xy) / 17.;
    c = mix(c, vec3(1.), fill(star - .006 - .006 * s.z) * step(.55, s.w) * (.45 + .55 * sin(t * 2. + s.x * 40.)));
    vec3 rim = rainbow(p.y * .9 - p.x * .5 + t * .1);
    c = mix(c, rim, 1. - smoothstep(.0, .05, -d));
  }
#endif
#if KIND != 12
  c = mix(c, uLight, (1. - smoothstep(0., .022, -d)) * .4);
#endif
  over(o, c, body);

  // Na frente do fogo.
#if KIND == 4 || KIND == 11
  {
    float open = 1. + (KIND == 4 ? .09 : .03) * sin(t * 1.3);
    for (int i = 0; i < PIECES; i++) {
      vec2 q; float e = leaf(p, uP0[i], uP1[i], open + .02 * sin(t * 1.3 + uP1[i].w), q);
      float far = clamp(q.y, 0., 1.), wide = clamp(abs(q.x), 0., 1.);
      vec3 f = mix(mix(uCore, uLight, smoothstep(0., .3, far)), uMain, smoothstep(.2, .8, far));
      f = mix(f, uEdge, smoothstep(.65, 1., far) * .85);
#if KIND == 4
      f = mix(f, uCore, (1. - wide) * .35 * (1. - far));
#else
      f = mix(f, uEdge, line(q.x * uP1[i].y, .0045) * .55 * step(far, .96));
      f = mix(f, uEdge, line(fract(q.y * 7. - abs(q.x) * 1.3) * .08 - .04, .002) * .35 * step(.1, far));
#endif
      f = mix(f, uCore, (1. - smoothstep(0., .014, -e)) * .55);
      over(o, uEdge, exp(-max(e, 0.) * 34.) * .34 * inside);
      over(o, f, fill(e));
    }
    over(o, uCore, exp(-length((p - vec2(0., .06)) * vec2(1., 1.3)) * 14.) * .9 * step(.5, o.a));
  }
#elif KIND == 9
    for (int i = 0; i < PIECES; i++) {
      vec2 q; float e = shard(p, uP0[i], uP1[i], q);
      float ridge = .12 - .5 * max(q.y - .66, 0.);
      vec3 f = q.x < ridge ? mix(uLight, uCore, .25 + .7 * q.y) : mix(uMain, uLight, q.y * .9);
      if (q.y > .66 + .1 * abs(q.x)) f = mix(f, uCore, .45);
      f = mix(uEdge, f, smoothstep(-.12, .38, q.y));
      f = mix(f, vec3(1.), line((q.x - ridge) * uP1[i].y, .002) * .8 + smoothstep(.07, 0., abs(fract(p.x * .8 + p.y * .55 - t * .2) - .5)) * .5);
      over(o, uEdge, exp(-max(e, 0.) * 36.) * .3 * inside);
      over(o, f, fill(e));
      over(o, vec3(1.), line(e + .004, .0025) * .75);
    }
#elif KIND == 3
  gem(o, p);
#elif KIND == 6
  ring(o, p - vec2(0., .3), vec2(.5, .14), .22, 1., uTip, uMain);
  ring(o, p - vec2(.02, .62), vec2(.3, .08), -.3, 1., uLight, uTip);
#elif KIND == 12
  ring(o, p - vec2(0., .36), vec2(.54, .15), -.3, 1., vec3(.36, .86, 1.), vec3(1., .42, .84));
#elif KIND == 7
  bolts(o, p, d);
#elif KIND == 8
  bubbles(o, p, inside);
#endif
#if KIND == 11
  flies(o, p);
#endif
#if SPARKS > 0
  sparks(o, p, inside);
#endif
  gl_FragColor = o * smoothstep(.85, .76, abs(p.x)) * smoothstep(-.35, -.26, p.y) * smoothstep(1.35, 1.24, p.y);
}`;

const VERTEX = 'attribute vec2 a; void main() { gl_Position = vec4(a, 0., 1.); }';
const UNIFORMS = ['Origin', 'Unit', 'Time', 'Seed', 'Lit', 'Grow', 'Warp', 'Depth', 'Spread', 'F0', 'F1', 'P0', 'P1', 'Edge', 'Main', 'Light', 'Core', 'Tip'];
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
const place = (rows) => new Float32Array(rows.flatMap(([x, y, angle, bend]) => [x, y, (angle * Math.PI) / 180, bend]));
const form = (rows) => new Float32Array(rows.flatMap((row) => row.slice(4)));
const PRESETS = SHAPES.map(({ fire, pieces = [], ...rest }, i) => ({
  ...rest,
  tones: FLAMES[i].tones.map(rgb),
  shape: [place(fire), form(fire), place(pieces), form(pieces)],
  source: `#define KIND ${i}\n#define TONGUES ${fire.length}\n#define PIECES ${pieces.length}\n#define SPARKS ${rest.sparks}\n${FRAGMENT}`,
}));

// ---------- placa de vídeo ----------

/** undefined: ainda não tentou. null: o aparelho não tem. */
let engine;

function start() {
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, powerPreference: 'low-power' });
  if (!gl) return null;
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  // Ruído sempre igual, para a mesma chama ficar com a mesma cara em qualquer aparelho.
  let seed = 7;
  const bytes = new Uint8Array(64 * 64 * 4).map(() => { seed = (seed * 48271) % 2147483647; return (seed >> 8) & 255; });
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 64, 64, 0, gl.RGBA, gl.UNSIGNED_BYTE, bytes);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.enable(gl.SCISSOR_TEST);
  canvas.addEventListener('webglcontextlost', () => {
    engine = undefined;
    live.forEach((f) => { f.drawn = false; });
    setTimeout(wake, 500);
  }, { once: true });
  return { canvas, gl, programs: [], building: 0, parallel: gl.getExtension('KHR_parallel_shader_compile') };
}

/** Programa de uma chama. Na primeira vez pede para montar e devolve null até ficar pronto. */
function programOf(level) {
  const { gl, programs, parallel } = engine;
  let one = programs[level];
  if (!one) {
    // Poucas de cada vez: assim as primeiras da fila ficam prontas logo.
    if (engine.building > 2) return null;
    engine.building += 1;
    one = { program: gl.createProgram(), at: null };
    programs[level] = one;
    for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, PRESETS[level].source]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(one.program, shader);
    }
    gl.bindAttribLocation(one.program, 0, 'a');
    gl.linkProgram(one.program);
    return null;
  }
  if (one.at) return one;
  if (parallel && !gl.getProgramParameter(one.program, parallel.COMPLETION_STATUS_KHR)) return null;
  engine.building -= 1;
  if (!gl.getProgramParameter(one.program, gl.LINK_STATUS)) {
    if (!gl.isContextLost()) console.error(gl.getAttachedShaders(one.program).map((s) => gl.getShaderInfoLog(s)).join('\n'));
    engine = null;
    return null;
  }
  one.at = Object.fromEntries(UNIFORMS.map((name) => [name, gl.getUniformLocation(one.program, `u${name}`)]));
  return one;
}

/** Desenha as chamas da lista lado a lado num quadro só e copia cada uma para o seu lugar. */
function paint(list, now) {
  const { canvas, gl } = engine;
  let x = 0;
  let y = 0;
  let row = 0;
  let width = 0;
  for (const f of list) {
    if (x + f.side > 2048) { x = 0; y += row; row = 0; }
    f.x = x;
    f.y = y;
    x += f.side;
    row = Math.max(row, f.side);
    width = Math.max(width, x);
  }
  if (canvas.width < width) canvas.width = width;
  if (canvas.height < y + row) canvas.height = y + row;

  for (const f of list) {
    const { program, at } = engine.programs[f.level];
    const preset = PRESETS[f.level];
    const bottom = canvas.height - f.y - f.side;
    const unit = f.side / FRAME;
    const tones = f.lit ? preset.tones : ashOf(f.canvas);
    if (!f.born) f.born = now;
    const age = (now - f.born) / 650;
    gl.useProgram(program);
    gl.viewport(f.x, bottom, f.side, f.side);
    gl.scissor(f.x, bottom, f.side, f.side);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(at.Origin, f.x + f.side / 2, bottom + unit * BELOW);
    gl.uniform1f(at.Unit, unit);
    gl.uniform1f(at.Time, f.still ? 4 + f.level : (now / 1000 + f.seed * 13) % 3600);
    gl.uniform1f(at.Seed, f.seed);
    gl.uniform1f(at.Lit, f.lit ? 1 : 0);
    gl.uniform1f(at.Grow, f.still || age >= 1 ? 1 : 0.4 + 0.6 * (1 - (1 - age) ** 3) + 0.1 * Math.sin(Math.PI * age));
    gl.uniform1f(at.Warp, preset.warp);
    gl.uniform1f(at.Depth, preset.depth);
    gl.uniform1f(at.Spread, preset.spread);
    ['F0', 'F1', 'P0', 'P1'].forEach((name, i) => at[name] && gl.uniform4fv(at[name], preset.shape[i]));
    ['Edge', 'Main', 'Light', 'Core', 'Tip'].forEach((name, i) => gl.uniform3fv(at[name], tones[i]));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  for (const f of list) {
    f.pen.setTransform(1, 0, 0, 1, 0, 0);
    f.pen.clearRect(0, 0, f.side, f.side);
    f.pen.drawImage(canvas, f.x, f.y, f.side, f.side, 0, 0, f.side, f.side);
    f.drawn = true;
  }
}

/** Um brilho com a cor da chama, para o lugar dela nunca aparecer vazio enquanto ela é montada. */
function paintGlow({ pen, side, level }) {
  const unit = side / FRAME;
  const [, main, light] = FLAMES[level].tones;
  pen.setTransform(unit, 0, 0, -unit, side / 2, side - unit * BELOW);
  const glow = pen.createRadialGradient(0, 0.3, 0, 0, 0.36, 0.46);
  glow.addColorStop(0, `${light}e6`);
  glow.addColorStop(0.35, `${main}80`);
  glow.addColorStop(1, `${main}00`);
  pen.fillStyle = glow;
  pen.fillRect(-0.6, -0.2, 1.2, 1.2);
}

/** Sem placa de vídeo, ou enquanto ela demora: três gotas, uma dentro da outra. */
function paintSimple(f) {
  const { pen, side } = f;
  const unit = side / FRAME;
  pen.setTransform(1, 0, 0, 1, 0, 0);
  pen.clearRect(0, 0, side, side);
  pen.setTransform(unit, 0, 0, -unit, side / 2, side - unit * BELOW);
  (f.lit ? [1, 0.66, 0.36] : [1]).forEach((s, i) => {
    pen.beginPath();
    pen.moveTo(0, s);
    pen.bezierCurveTo(0.1 * s, 0.7 * s, 0.3 * s, 0.55 * s, 0.3 * s, 0.28 * s);
    pen.bezierCurveTo(0.3 * s, 0.1 * s, 0.17 * s, 0, 0, 0);
    pen.bezierCurveTo(-0.17 * s, 0, -0.3 * s, 0.1 * s, -0.3 * s, 0.28 * s);
    pen.bezierCurveTo(-0.3 * s, 0.5 * s, -0.08 * s, 0.6 * s, 0, s);
    pen.fillStyle = f.lit ? FLAMES[f.level].tones[i + 1] : getComputedStyle(f.canvas).color;
    pen.fill();
  });
  f.simple = true;
}

// ---------- quem está aceso ----------

const live = new Set();
const calm = matchMedia('(prefers-reduced-motion: reduce)');
let waiting = false;
let last = 0;

const wants = (f) => f.seen && f.canvas.isConnected && (!f.drawn || (f.lit && !f.still));

function wake() {
  if (waiting || document.hidden || ![...live].some(wants)) return;
  waiting = true;
  requestAnimationFrame((now) => {
    waiting = false;
    // Trinta quadros por segundo bastam para fogo e poupam bateria.
    if (now - last >= 30) {
      last = now;
      if (engine === undefined) engine = start();
      // As maiores primeiro: é nelas que a pessoa está olhando.
      const list = [...live].filter(wants).sort((a, b) => b.side - a.side);
      const ready = engine ? list.filter((f) => engine && programOf(f.level)) : [];
      if (engine && ready.length) paint(ready, now);
      for (const f of list) {
        if (ready.includes(f) && engine) continue;
        f.asked ||= now;
        if (!f.simple && (!engine || now - f.asked > 2500)) paintSimple(f);
        if (!engine) f.drawn = f.still = true;
      }
    }
    wake();
  });
}

const watcher = new IntersectionObserver((entries) => {
  for (const entry of entries) for (const f of live) if (f.canvas === entry.target) f.seen = entry.isIntersecting;
  wake();
}, { rootMargin: '80px' });
document.addEventListener('visibilitychange', wake);
// As apagadas usam a cor do tema: mudou o tema, desenha de novo.
new MutationObserver(() => { for (const f of live) if (!f.lit) f.drawn = f.simple = false; wake(); }).observe(document.documentElement, { attributeFilter: ['data-theme'] });

/** Tons de uma chama apagada, tirados da cor do elemento. */
function ashOf(canvas) {
  const color = getComputedStyle(canvas).color.match(/[\d.]+/g).slice(0, 3).map((v) => v / 255);
  return [0, 0.1, 0.45, 0.5, 0].map((k) => color.map((v) => v + (1 - v) * k));
}

/** Acende uma chama num canvas. Devolve a função que apaga. */
export function burn(canvas, { level, lit, size, still }) {
  const side = Math.round(size * FRAME * Math.min(2, window.devicePixelRatio || 1));
  canvas.width = side;
  canvas.height = side;
  const f = { canvas, pen: canvas.getContext('2d'), side, level, lit, still: still || !lit || calm.matches, seed: (level * 0.37 + live.size * 0.83) % 7 };
  if (lit) paintGlow(f);
  live.add(f);
  watcher.observe(canvas);
  return () => { live.delete(f); watcher.unobserve(canvas); };
}
