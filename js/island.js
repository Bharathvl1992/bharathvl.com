// The island, live. Light was path-traced once in Blender for three switches (studio lamp,
// room, town lights) and stored. Here those three are mixed, so lamp on, lamp off and
// everything between them are correct and cheap.
import * as T from "../vendor/three.js";

const V3 = T.Vector3;
const COMMON = /* glsl */ `
precision highp float; precision highp int;
uniform vec3 uCam, uKey, uSky, uTown, uKeyDir, uRoomLo, uRoomHi; uniform float uNight, uTime, uMirror, uExpo, uSpec;
uniform sampler2D uGrain; uniform vec3 uMax;
vec3 lin(vec3 c) { return c * (c * (c * .305306011 + .682171111) + .012522878); }
float lum(vec3 c) { return dot(c, vec3(.2126, .7152, .0722)); }
vec3 un(vec3 v, float m) { return v * v * m; }

// what shiny things see: a soft grey room with one big studio softbox
vec3 room(vec3 r, float rough, float seen) {
  vec3 c = mix(uRoomLo, uRoomHi, smoothstep(-.3, .95, r.z));
  vec3 X = normalize(cross(vec3(0., 0., 1.), uKeyDir)), Y = cross(uKeyDir, X);
  float k = dot(r, uKeyDir);
  if (k > 0.) {
    vec2 q = abs(vec2(dot(r, X), dot(r, Y)) / k), s = vec2(.23, .17); float w = .03 + rough * .9;
    c += uKey * uSpec * seen * smoothstep(s.x + w, s.x - w * .6, q.x) * smoothstep(s.y + w, s.y - w * .6, q.y) / (1. + rough * 5.);
  }
  return c;
}

vec3 tone(vec3 c) {                      // AgX, with a little more punch
  c *= uExpo;
  c = mat3(.6274, .0691, .0164, .3293, .9195, .0880, .0433, .0113, .8956) * c;
  c = mat3(.856627153315983, .137318972929847, .11189821299995, .0951212405381588, .761241990602591, .0767994186031903, .0482516061458583, .101439036467562, .811302368396859) * c;
  c = clamp((log2(max(c, 1e-10)) + 12.47393) / 16.5, 0., 1.);
  vec3 a = c * c, b = a * a;
  c = 15.5 * b * a - 40.14 * b * c + 31.96 * b - 6.868 * a * c + .4298 * a + .1191 * c - .00232;
  c = pow(max(c, 0.), vec3(1.30)); float l = lum(c); c = max(l + (c - l) * 1.20, 0.);
  c = mat3(1.1271005818144368, -.1413297634984383, -.14132976349843826, -.11060664309660323, 1.157823702216272, -.11060664309660294, -.016493938717834573, -.016493938717834257, 1.2519364065950405) * c;
  c = pow(max(c, 0.), vec3(2.2));
  c = mat3(1.6605, -.1246, -.0182, -.5876, 1.1329, -.1006, -.0728, -.0083, 1.1187) * c;
  return clamp(c, 0., 1.);
}
vec3 srgb(vec3 c) { return mix(c * 12.92, 1.055 * pow(max(c, 1e-5), vec3(1. / 2.4)) - .055, step(.0031308, c)); }
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
vec4 finish(vec3 c) {
  if (uMirror > .5) return vec4(sqrt(clamp(c / 4., 0., 1.)), 1.);
  return vec4(srgb(tone(c)) + (hash(gl_FragCoord.xy) - .5) / 255., 1.);
}
`;

const VERT = /* glsl */ `
precision highp float;
uniform mat4 modelMatrix, viewMatrix, projectionMatrix; uniform vec3 uLo, uSize; uniform float uMirror;
in vec3 position; in vec4 aNrm, aCol;
#ifdef LIT
in vec4 aLitA; in vec4 aLitB; out vec3 vK, vS, vL; uniform vec3 uMax;
#endif
#ifdef ATLAS
in vec2 aUv; out vec2 vUv;
#endif
#ifdef LIVE
in vec4 aAo; out float vAo;
#endif
out vec3 vP, vN, vC; flat out int vM; flat out float vR; out vec3 vO;
void main() {
  vec3 p = uLo + position * uSize; vO = p;
  vec4 w = modelMatrix * vec4(p, 1.);
  vP = w.xyz; vN = mat3(modelMatrix) * aNrm.xyz;
  if (uMirror > .5) { vP.z = -vP.z; vN.z = -vN.z; }
  vC = aCol.rgb; vM = int(aCol.w * 255. + .5); float r = aNrm.w * 127.; vR = r < -.5 ? r + 256. : r;
#ifdef LIT
  vK = vec3(aLitA.x * aLitA.x * uMax.x); vS = vec3(aLitA.yzw); vS *= vS * uMax.y; vL = aLitB.xyz; vL *= vL * uMax.z;
#endif
#ifdef ATLAS
  vUv = aUv;
#endif
#ifdef LIVE
  vAo = aAo.x;
#endif
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const FRAG = /* glsl */ `
in vec3 vP, vN, vC, vO; flat in int vM; flat in float vR; out vec4 o;
uniform sampler2D uMK, uMS, uML; uniform vec4 uGround; uniform float uK0, uAlert;
#ifdef LIT
in vec3 vK, vS, vL;
#endif
#ifdef ATLAS
in vec2 vUv;
#endif
#ifdef LIVE
in float vAo; uniform float uAfloat;
#endif
#ifdef STOCK
uniform float uStock;
#endif
void main() {
  if (uMirror > .5 && vP.z < .004) discard;
#ifdef STOCK
  if (vR / 256. > uStock) discard;                         // cartons leave the shelves one by one
#endif
  vec3 N = normalize(vN), V = normalize((uMirror > .5 ? vec3(uCam.xy, -uCam.z) : uCam) - vP);
#ifndef LIVE
  if (dot(N, V) < 0. && vM == 0) N = N;
#endif
  vec3 a = lin(vC), K, S, L; float rough = .62, f0 = .04, metal = 0.; vec3 glow = vec3(0.);
#ifdef GROUND
  vec2 g = vec2((vP.x - uGround.x) / (uGround.y - uGround.x), (vP.y - uGround.z) / (uGround.w - uGround.z));
  K = un(texture(uMK, g).rgb, uMax.x); S = un(texture(uMS, g).rgb, uMax.y); L = un(texture(uML, g).rgb, uMax.z);
#endif
#ifdef ATLAS
  K = un(texture(uMK, vUv).rgb, uMax.x); S = un(texture(uMS, vUv).rgb, uMax.y); L = un(texture(uML, vUv).rgb, uMax.z);
#endif
#ifdef LIT
  K = vK * vec3(1.064, .989, .872); S = vS; L = vL;
#endif
#ifdef LIVE
  float seen = 1., sky = 1.; L = vec3(0.);
  if (uAfloat < .5) {
    vec2 g = vec2((vP.x - uGround.x) / (uGround.y - uGround.x), (vP.y - uGround.z) / (uGround.w - uGround.z));
    seen = clamp(lum(un(textureLod(uMK, g, 2.).rgb, uMax.x)) / uK0, 0., 1.); sky = .35 + .65 * lum(un(textureLod(uMS, g, 3.).rgb, uMax.y));
    L = un(textureLod(uML, g, 3.).rgb, uMax.z) * (.45 + .4 * N.z) * 1.4;
  }
  K = vec3(1.064, .989, .872) * (uK0 * 1.27 * seen * smoothstep(-.12, 1.02, dot(N, uKeyDir)) * mix(.55, 1., vAo)); S = vec3(vAo * sky * (.66 + .34 * N.z));
#endif
  vec3 q = vO;
  if (vM == 0 || vM == 13) { a *= .955 + .09 * texture(uGrain, q.xy * .21 + q.z * .17).b; if (vM == 13) rough = .6; }
  else if (vM == 1) {                                     // birch plywood, seen from the edge
    float w = texture(uGrain, q.xy * .043).b, z = q.z / .064 + w * .35, f = fract(z * .5);
    float seam = min(abs(f - .5), min(f, 1. - f)), fw = fwidth(z) * .5;
    vec3 pale = vec3(.71, .51, .30), dark = vec3(.43, .25, .135);
    a = mix(pale, dark, smoothstep(.5 - fw, .5 + fw, f)); a = mix(a, mix(pale, dark, .5), clamp(fw * 1.6 - .3, 0., 1.));
    a *= mix(1., .62, (1. - smoothstep(.012, .034 + fw, seam)) * (1. - clamp(fw * 2.2, 0., 1.)));
    a *= .84 + .3 * texture(uGrain, vec2((q.x + q.y) * .9, q.z * 5.)).g; rough = .7;
  }
  else if (vM == 2 || vM == 14) { a = vec3(.022, .032, .038); rough = .05; f0 = .07;
    if (vM == 2) { float r = vR / 256.; float on = step(r, .62); float fl = step(.02, fract(sin(floor(uTime * .07 + vR * .37) * 91.7 + vR) * 437.5));
      vec3 h = mix(vec3(1., .52, .20), vec3(1., .74, .42), fract(r * 37.)); glow = h * (.55 + .75 * fract(r * 91.)) * on * fl * uNight * 1.75; a = mix(a, vec3(.05), uNight); } }
  else if (vM == 3) { metal = .85; rough = .38; }
  else if (vM == 4) { rough = .24; f0 = .05; a *= .97 + .06 * texture(uGrain, q.xy * .3 + q.z * .2).b; }
  else if (vM == 5) { glow = vec3(1., .68, .36) * uNight * 7.; }
  else if (vM == 6) { glow = vec3(1., .10, .05) * uNight * 3.2 * (.35 + .65 * step(.45, fract(uTime * .55 + vR * .013))); }
  else if (vM == 7) { glow = vec3(.1, 1., .35) * uNight * 2.4; }
  else if (vM == 8) { float n1 = texture(uGrain, q.xy * 1.15 + q.z * .53).g, n2 = texture(uGrain, q.yz * 1.3 + q.x * .41).g; a *= .42 + 1.16 * n1 * (.5 + n2); rough = .95; f0 = .02;
    N = normalize(N + (vec3(n1, n2, fract(n1 * 3.7)) - .5) * .5); }
  else if (vM == 9) { rough = .9; f0 = .02; a *= .9 + .2 * texture(uGrain, q.xy * 1.4 + q.z).g; }
  else if (vM == 10) { a *= texture(uGrain, q.xy * vec2(.105, .125)).r * 1.275; rough = .46; }
  else if (vM == 11) { a *= .8 + .4 * texture(uGrain, q.xy * .9).g; rough = .86; f0 = .02; }
  else if (vM == 15) { glow = vec3(1., .33, .06) * (.25 + uNight * 3.) * (.85 + .15 * sin(uTime * 7. + sin(uTime * 3.1) * 2.)); }
  else if (vM == 16) { glow = a * (uNight * 1.7 + .02); }
  vec3 c = a * (1. - metal) * (K * uKey + S * uSky + L * uTown);
  vec3 R = reflect(-V, N); float nv = max(dot(N, V), 0.), F = f0 + (1. - f0) * pow(1. - nv, 5.) * (1. - rough * .85);
  float open = clamp(lum(S) * 1.15, 0., 1.), key = smoothstep(.12, .75, lum(K) / uK0);
  vec3 sp = room(R, rough, key) * open + L * uTown * .25;
  c += mix(vec3(F), a * 1.15, metal) * sp + glow;
  o = finish(c);
}`;

const SEA_FRAG = /* glsl */ `
in vec3 vW; out vec4 o;
uniform sampler2D uSeaMap, uCoast, uRefl, uShipSh; uniform vec4 uSeaBox, uPatch; uniform vec2 uRes, uShipOff; uniform float uHasRefl, uK0, uLines; uniform vec3 uDeep, uShoal, uFlat; uniform float uFlatMix;
float coast(vec2 u) { vec2 c = texture(uCoast, u).rg; float v = (c.x * 65280. + c.y * 255.) / 65535.; return v * v * 25.; }
float coastS(vec2 u) {                                     // 16 bits in two channels, so blend by hand
  vec2 s = vec2(textureSize(uCoast, 0)), p = u * s - .5, f = fract(p); p = (floor(p) + .5) / s; vec2 e = 1. / s;
  return mix(mix(coast(p), coast(p + vec2(e.x, 0.)), f.x), mix(coast(p + vec2(0., e.y)), coast(p + e), f.x), f.y);
}
void main() {
  vec2 u = vec2((vW.x - uSeaBox.x) / (uSeaBox.y - uSeaBox.x), (vW.y - uSeaBox.z) / (uSeaBox.w - uSeaBox.z)); vec2 cu = clamp(u, .002, .998);
  vec3 m = texture(uSeaMap, cu).rgb; float K = m.r * m.r * uMax.x, S = m.g * m.g * uMax.y, L = m.b * m.b * .5; float out_ = length(max(abs(u - .5) - .498, 0.)) * 40.;
  vec2 h = (vW.xy - uShipOff - uPatch.xz) / vec2(uPatch.y - uPatch.x, uPatch.w - uPatch.z);
  if (all(greaterThan(h, vec2(0.))) && all(lessThan(h, vec2(1.)))) { vec2 e = smoothstep(0., .08, h) * smoothstep(0., .08, 1. - h); vec3 q = mix(vec3(1.), texture(uShipSh, h).rgb, e.x * e.y); K *= q.r; S *= q.g; }
  float d = coastS(cu) + out_;
  vec2 t = vec2(uTime * .008, uTime * .005);
  vec2 g1 = vW.xy * .021 + t, g2 = vW.yx * .034 - t * 1.3; const float e1 = .02;
  vec2 n = vec2(textureLod(uGrain, g1 + vec2(e1, 0.), 2.).b - textureLod(uGrain, g1 - vec2(e1, 0.), 2.).b, textureLod(uGrain, g1 + vec2(0., e1), 2.).b - textureLod(uGrain, g1 - vec2(0., e1), 2.).b)
         + .6 * vec2(textureLod(uGrain, g2 + vec2(e1, 0.), 2.).b - textureLod(uGrain, g2 - vec2(e1, 0.), 2.).b, textureLod(uGrain, g2 + vec2(0., e1), 2.).b - textureLod(uGrain, g2 - vec2(0., e1), 2.).b);
  vec3 a = mix(uDeep, uShoal, .75 * exp(-d * 1.9) + .16 * exp(-d * .34));
  float x = sqrt(d) * 2.1, w = fwidth(x) * .75, ln = 1. - smoothstep(w * .45, w * 1.25, abs(fract(x + .5) - .5));     // depth lines, as on a chart
  a = mix(a, uShoal * 1.25, ln * uLines * exp(-d * .16) * step(.35, x));
  vec3 c = a * (K * uKey + S * uSky + L * uTown);
  vec3 V = normalize(uCam - vW), N = normalize(vec3(n * .05, 1.)), R = reflect(-V, N); float F = .03 + .97 * pow(1. - max(dot(V, N), 0.), 5.);
  vec3 r = room(R, .06, clamp(K / uK0, 0., 1.));
  if (uHasRefl > .5) { vec2 s = gl_FragCoord.xy / uRes + n * vec2(.010, .022); vec4 q = texture(uRefl, s) * .5 + texture(uRefl, s + vec2(0., 2.5 / uRes.y)) * .25 + texture(uRefl, s - vec2(0., 2.5 / uRes.y)) * .25; r = mix(r, q.rgb * q.rgb * 4., q.a); }
  c = mix(c, r, clamp(F * 1.15, 0., 1.));
  o = finish(c);
}`;
const SEA_VERT = /* glsl */ `precision highp float; uniform mat4 viewMatrix, projectionMatrix; in vec3 position; out vec3 vW; void main() { vW = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`;

// soft contact and studio-lamp shadow under a moving box
const SHADOW_FRAG = /* glsl */ `precision highp float; in vec2 vQ; out vec4 o; uniform vec2 uHalf, uSlide; uniform float uH, uKs, uSs;
float rect(vec2 p, vec2 h, float b) { vec2 q = smoothstep(h + b, h - b, abs(p)); return q.x * q.y; }
void main() { float k = rect(vQ - uSlide * uH * .5, uHalf + abs(uSlide) * uH * .42, .05 + uH * .28), a = rect(vQ, uHalf * .96, .07 + uH * .10); o = vec4(vec3(1. - clamp(k * uKs + a * uSs, 0., .86)), 1.); }`;
const SHADOW_VERT = /* glsl */ `precision highp float; uniform mat4 modelMatrix, viewMatrix, projectionMatrix; uniform vec2 uHalf, uSlide; uniform float uH; in vec3 position; out vec2 vQ;
void main() { vQ = position.xy * 2. * (uHalf + abs(uSlide) * uH + .3); gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(vQ, 0., 1.); }`;

// a glowing line that runs along the road
const ROUTE_VERT = /* glsl */ `precision highp float; uniform mat4 viewMatrix, projectionMatrix; in vec3 position; in vec2 aS; out vec2 vS; void main() { vS = aS; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`;
const ROUTE_FRAG = /* glsl */ `precision highp float; in vec2 vS; out vec4 o; uniform float uTime, uHead, uTail, uAlpha; uniform vec3 uColor;
void main() { float e = smoothstep(1., .55, abs(vS.y)), on = step(vS.x, uHead) * step(uTail, vS.x), d = fract(vS.x * 1.55 - uTime * 1.1); float dash = smoothstep(0., .06, d) * smoothstep(.62, .54, d); float a = e * on * (.28 + .72 * dash) * uAlpha; if (a < .01) discard; o = vec4(uColor, a); }`;

// gulls: two bent wings each, beating now and then, gliding the rest
const GULL_VERT = /* glsl */ `precision highp float; uniform mat4 viewMatrix, projectionMatrix; uniform float uTime; in vec3 position; in vec4 aAt; in vec4 aHow; out float vL;
void main() { float beat = sin(uTime * 7. + aHow.y) * smoothstep(-.1, .5, sin(uTime * .37 + aHow.y * 1.7)); float far = smoothstep(9., 18., -(viewMatrix * vec4(aAt.xyz, 1.)).z); vec3 p = position * .27; p.z = abs(position.y) * (.10 + beat * .16) * (abs(position.y) > .6 ? .75 : 1.) * .9; float c = cos(aHow.x), s = sin(aHow.x), b = aHow.z; p.z += p.y * b; p *= far; vL = .74 + .26 * step(0., position.y * sign(b)) ; vec3 w = aAt.xyz + vec3(p.x * c - p.y * s, p.x * s + p.y * c, p.z); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`;
const GULL_FRAG = /* glsl */ `precision highp float; in float vL; out vec4 o; uniform float uNight; void main() { o = vec4(vec3(.95, .96, .95) * vL * mix(1., .16, uNight), 1.); }`;

const GLOW_VERT = /* glsl */ `precision highp float; uniform mat4 viewMatrix, projectionMatrix; uniform float uPx; in vec3 position; in vec4 aG; out vec3 vG; void main() { vG = aG.rgb; vec4 v = viewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * v; gl_PointSize = clamp(aG.w * uPx * projectionMatrix[1][1] / -v.z, 0., 260.); }`;
const GLOW_FRAG = /* glsl */ `precision highp float; in vec3 vG; out vec4 o; uniform float uNight; void main() { float r = length(gl_PointCoord - .5) * 2.; float a = pow(max(1. - r, 0.), 3.2) * .55 + pow(max(1. - r * 3.4, 0.), 2.) * .8; o = vec4(vG * a * uNight, 1.); }`;

// tilt-shift: a photograph of something small
const POST_VERT = /* glsl */ `precision highp float; in vec3 position; out vec2 u; void main() { u = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }`;
const POST_FRAG = /* glsl */ `precision highp float; in vec2 u; out vec4 o; uniform sampler2D uImg; uniform vec2 uRes; uniform vec4 uTilt; uniform float uVig, uTime;
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  float b = smoothstep(uTilt.y, uTilt.z, abs(u.y - uTilt.x)) * uTilt.w; vec3 c;
  if (b < .35) c = texture(uImg, u).rgb;
  else { vec3 s = vec3(0.); float w = 0., a0 = hash(gl_FragCoord.xy) * 6.283; float lod = max(log2(b) - 1.1, 0.);
    for (int i = 0; i < 14; i++) { float f = (float(i) + .5) / 14., a = a0 + float(i) * 2.39996; vec2 d = vec2(cos(a), sin(a)) * sqrt(f) * b / uRes; vec3 t = textureLod(uImg, u + d, lod).rgb; float g = .35 + dot(t, vec3(.4)); s += t * g; w += g; } c = s / w; }
  vec2 v = (u - .5) * vec2(1., .92); c *= 1. - uVig * smoothstep(.32, .95, dot(v, v) * 2.4);
  o = vec4(c + (hash(gl_FragCoord.xy + fract(uTime) * 61.) - .5) * .014, 1.); }`;

async function read(url, seen) {
  const r = await fetch(url); if (!r.ok) throw new Error(url + " " + r.status);
  const rd = r.body.getReader(), out = []; let n = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; out.push(value); n += value.length; seen(value.length); }
  const b = new Uint8Array(n); let k = 0; for (const c of out) { b.set(c, k); k += c.length; } return b;
}
async function unpack(b) {
  if (b[0] !== 0x1f || b[1] !== 0x8b) return b.buffer;                                       // the server already unpacked it
  return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
}

const mixc = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const DAY = { key: [1.22, 1.22, 1.22], sky: [.47, .53, .59], town: [0, 0, 0], lo: [.05, .16, .18], hi: [.42, .48, .54], deep: [.004, .215, .255], shoal: [.05, .47, .46], expo: 1.12, night: 0, lines: .30 };
const NIGHT = { key: [.014, .022, .036], sky: [.060, .104, .132], town: [1.55, 1.42, 1.28], lo: [.006, .013, .022], hi: [.026, .054, .070], deep: [.004, .125, .140], shoal: [.02, .26, .29], expo: 1.34, night: 1, lines: .34 };

export async function createIsland(canvas, { base = "island/", tier = "high", onProgress = () => {}, still = false } = {}) {
  const gl = canvas.getContext("webgl2", { antialias: tier !== "high", alpha: false, powerPreference: "high-performance", stencil: false });
  if (!gl) throw new Error("WebGL 2 is not available");
  const R = new T.WebGLRenderer({ canvas, context: gl, antialias: tier !== "high", alpha: false });
  R.autoClear = false; R.info.autoReset = true; R.sortObjects = true;
  const small = tier === "low", sfx = small ? "-s" : "";
  const names = ["ground-key", "ground-sky", "ground-lamp", "atlas-key", "atlas-sky", "atlas-lamp"].map((n) => n + sfx + ".webp").concat(["grain.webp", "sea.webp", "coast.png", "shipshadow.webp"]);
  let got = 0; const total = small ? 2.45e6 : 3.75e6, seen = (n) => { got += n; onProgress(Math.min(.98, got / total)); };
  const tex = (b, name, rep) => new Promise((ok, no) => {
    const im = new Image(), url = URL.createObjectURL(new Blob([b], { type: name.endsWith("png") ? "image/png" : "image/webp" }));
    im.onload = () => { const t = new T.Texture(im); t.colorSpace = T.NoColorSpace; t.wrapS = t.wrapT = rep ? T.RepeatWrapping : T.ClampToEdgeWrapping; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.anisotropy = rep || name.startsWith("ground") ? Math.min(8, R.capabilities.getMaxAnisotropy()) : 1;
      if (name === "coast.png") { t.minFilter = t.magFilter = T.NearestFilter; t.generateMipmaps = false; } t.needsUpdate = true; URL.revokeObjectURL(url); ok(t); };
    im.onerror = no; im.src = url;
  });
  const [bin, ...tx] = await Promise.all([read(base + "island.txt", seen).then((b) => unpack(Uint8Array.from(atob(new TextDecoder().decode(b)), (c) => c.charCodeAt(0)))), ...names.map((n) => read(base + n, seen).then((b) => tex(b, n, n === "grain.webp")))]);
  const [gK, gS, gL, aK, aS, aL, grain, seaMap, coast, shipSh] = tx;

  // ── unpack geometry ──
  const hl = new Uint32Array(bin, 0, 1)[0], meta = JSON.parse(new TextDecoder().decode(new Uint8Array(bin, 4, hl))), off = 4 + hl;
  const KIND = { uint8: Uint8Array, int8: Int8Array, uint16: Uint16Array, uint32: Uint32Array };
  const arr = (n) => { const [o, k, s] = meta.chunks[n]; return new KIND[k](bin, off + o, s.reduce((a, b) => a * b, 1)); };
  const undelta = (a, k) => { for (let i = k; i < a.length; i++) a[i] += a[i - k]; return a; };
  const geom = (n, live) => {
    const g = new T.BufferGeometry(), A = (k, a, s) => g.setAttribute(k, new T.BufferAttribute(a, s, true));
    A("position", live ? arr(n + ".pos") : undelta(arr(n + ".pos"), 3), 3); A("aNrm", arr(n + ".nrm"), 4); A("aCol", arr(n + ".col"), 4);
    if (meta.chunks[n + ".lit"]) { const l = arr(n + ".lit"), k = l.length / 8; g.setAttribute("aLitA", new T.BufferAttribute(l.filter((_, i) => i % 8 < 4), 4, true)); g.setAttribute("aLitB", new T.BufferAttribute(l.filter((_, i) => i % 8 > 3), 4, true)); }
    if (meta.chunks[n + ".uv"]) A("aUv", arr(n + ".uv"), 2);
    if (meta.chunks[n + ".ao"]) A("aAo", arr(n + ".ao"), 4);
    g.setIndex(new T.BufferAttribute(live ? arr(n + ".idx") : undelta(arr(n + ".idx"), 1), 1));
    g.boundingSphere = new T.Sphere(new V3(), 1e4); return g;
  };

  // ── shared state ──
  const K0 = 1.16, U = {
    uCam: { value: new V3() }, uKey: { value: new V3() }, uSky: { value: new V3() }, uTown: { value: new V3() }, uKeyDir: { value: new V3(-.6103, .0949, .7865) }, uRoomLo: { value: new V3() }, uRoomHi: { value: new V3() },
    uNight: { value: 0 }, uTime: { value: 0 }, uMirror: { value: 0 }, uExpo: { value: 1 }, uSpec: { value: 7 }, uGrain: { value: grain }, uMax: { value: new V3(...meta.max) }, uGround: { value: new T.Vector4(...meta.ground) }, uK0: { value: K0 }, uAlert: { value: 0 },
  };
  const lo = new V3(...meta.lo), size = new V3(...meta.hi).sub(lo);
  const mat = (def, u, extra = {}) => new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: Object.keys(def).map((d) => `#define ${d}\n`).join("") + VERT, fragmentShader: Object.keys(def).map((d) => `#define ${d}\n`).join("") + COMMON + FRAG, uniforms: { ...U, uLo: { value: lo }, uSize: { value: size }, ...u }, ...extra });
  const maps = (k, s, l) => ({ uMK: { value: k }, uMS: { value: s }, uML: { value: l } });
  const scene = new T.Scene(), root = new T.Group(), top = new T.Group(); scene.add(root); scene.matrixAutoUpdate = false;
  const add = (g, m, to = root) => { const o = new T.Mesh(g, m); o.frustumCulled = false; to.add(o); return o; };
  add(geom("ground"), mat({ GROUND: 1 }, maps(gK, gS, gL))); add(geom("atlas"), mat({ ATLAS: 1 }, maps(aK, aS, aL))); add(geom("vlit"), mat({ LIT: 1 }, {})); const uStock = { value: 1 }; add(geom("stock"), mat({ LIT: 1, STOCK: 1 }, { uStock }));
  const ship = new T.Group(); root.add(ship); add(geom("ship"), mat({ LIT: 1 }, {}), ship);

  // ── things that move ──
  const kits = {}; for (const n of Object.keys(meta.chunks).filter((k) => /^d\..*\.box$/.test(k)).map((k) => k.slice(2, -4))) {
    const [a, b] = meta.chunks[`d.${n}.box`], l = new V3(...a), s = new V3(...b).sub(l), g = geom("d." + n, true);
    const u = { ...maps(gK, gS, gL), uLo: { value: l }, uSize: { value: s } };
    kits[n] = { g, land: mat({ LIVE: 1 }, { ...u, uAfloat: { value: 0 } }), afloat: mat({ LIVE: 1 }, { ...u, uAfloat: { value: 1 } }), half: [s.x / 2, s.y / 2], mid: [l.x + s.x / 2, l.y + s.y / 2], h: b[2] };
  }
  const quad = new T.PlaneGeometry(1, 1), shadeU = { ks: { value: 0 }, ss: { value: 0 } };
  function spawn(name, { afloat = false, shadow = true } = {}) {
    const k = kits[name], o = new T.Group(); add(k.g, afloat ? k.afloat : k.land, o); o.rotation.order = "ZYX"; root.add(o);
    if (shadow) {
      const m = new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: SHADOW_VERT, fragmentShader: SHADOW_FRAG, transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.ZeroFactor, blendDst: T.SrcColorFactor, blendEquation: T.AddEquation, uniforms: { uHalf: { value: new T.Vector2(...k.half) }, uSlide: { value: new T.Vector2() }, uH: { value: k.h }, uKs: shadeU.ks, uSs: shadeU.ss } });
      const q = add(quad, m, top); q.renderOrder = 2; o.userData.shadow = q; q.userData.mid = k.mid; q.position.z = -1e3;
    }
    o.place = (x, y, z, rz = 0, ry = 0) => {
      o.position.set(x, y, z); o.rotation.set(0, ry, rz); const q = o.userData.shadow; if (!q) return;
      const c = Math.cos(rz), s = Math.sin(rz), m = q.userData.mid; q.position.set(x + m[0] * c - m[1] * s, y + m[0] * s + m[1] * c, z + .006); q.rotation.set(0, ry, rz); q.rotation.order = "ZYX";
      q.material.uniforms.uSlide.value.set(.776 * c - .121 * s, -.776 * s - .121 * c);
    };
    o.show = (v) => { o.visible = v; if (o.userData.shadow) o.userData.shadow.visible = v; }; return o;
  }
  scene.add(top);

  // ── sea ──
  const sea = { uSeaMap: { value: seaMap }, uCoast: { value: coast }, uRefl: { value: null }, uShipSh: { value: shipSh }, uSeaBox: { value: new T.Vector4(...meta.sea) }, uPatch: { value: new T.Vector4(...meta.patch) }, uRes: { value: new T.Vector2(1, 1) }, uShipOff: { value: new T.Vector2() }, uHasRefl: { value: 0 }, uLines: { value: .3 }, uDeep: { value: new V3() }, uShoal: { value: new V3() } };
  const sg = new T.BufferGeometry(); sg.setAttribute("position", new T.BufferAttribute(new Float32Array([-260, -160, 0, 260, -160, 0, 260, 320, 0, -260, 320, 0]), 3)); sg.setIndex([0, 1, 2, 0, 2, 3]);
  const seaM = add(sg, new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: SEA_VERT, fragmentShader: COMMON + SEA_FRAG, uniforms: { ...U, ...sea } }), scene); seaM.renderOrder = 1;

  // ── halos round the lamps ──
  const G = []; const lampAt = (x, y, z, r, c) => G.push(x, y, z, ...c, r); const warm = [1, .58, .24];
  (meta.spots.lamps || []).forEach((p) => lampAt(...p, .85, warm)); meta.docks.forEach((x) => lampAt(x + .27, -3.92, 1.13, .55, warm)); const at = meta.place;
  lampAt(at.lighthouse[0], at.lighthouse[1], at.lighthouse[2] + 2.32, 3.4, [1, .72, .38]); lampAt(at.foundry[0], at.foundry[1] - .95, at.foundry[2] + .3, 1.5, [1, .30, .06]); lampAt(at.observatory[0], at.observatory[1] - .6, at.observatory[2] + 1.2, 1.6, [1, .62, .26]);
  for (const s of [-1.02, 1.02]) lampAt(at.bank[0] + s, at.bank[1] - .72 - s * .12, at.bank[2] + .58, .8, warm); for (const [x, y] of [[-10.35, -1.45], [-5, -1.35], [-3.45, -3.75]]) lampAt(x, y, 2.15, 1.3, [1, .74, .44]);
  lampAt(at.home[0] + .24, at.home[1] - .5, at.home[2] + .34, .8, warm);
  const gg = new T.BufferGeometry(), n = G.length / 7, gp = new Float32Array(n * 3), gc = new Float32Array(n * 4); for (let i = 0; i < n; i++) { gp.set(G.slice(i * 7, i * 7 + 3), i * 3); gc.set(G.slice(i * 7 + 3, i * 7 + 7), i * 4); }
  gg.setAttribute("position", new T.BufferAttribute(gp, 3)); gg.setAttribute("aG", new T.BufferAttribute(gc, 4)); const uPx = { value: 1 };
  const halo = new T.Points(gg, new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: GLOW_VERT, fragmentShader: GLOW_FRAG, transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, blendEquation: T.AddEquation, uniforms: { uNight: U.uNight, uPx } })); halo.frustumCulled = false; halo.renderOrder = 5; top.add(halo);

  // ── routes ──
  function route(points, color = [.98, .62, .10], width = .085) {
    const k = points.length, P = new Float32Array(k * 6), S = new Float32Array(k * 4), I = []; let s = 0;
    for (let i = 0; i < k; i++) {
      const p = points[i], a = points[Math.max(i - 1, 0)], b = points[Math.min(i + 1, k - 1)]; if (i) s += Math.hypot(p[0] - a[0], p[1] - a[1], p[2] - a[2]);
      let tx = b[0] - a[0], ty = b[1] - a[1]; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
      P.set([p[0] + ty * width, p[1] - tx * width, p[2] + .022, p[0] - ty * width, p[1] + tx * width, p[2] + .022], i * 6); S.set([s, 1, s, -1], i * 4); if (i < k - 1) I.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
    }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(P, 3)); g.setAttribute("aS", new T.BufferAttribute(S, 2)); g.setIndex(I);
    const u = { uTime: U.uTime, uHead: { value: 0 }, uTail: { value: -1 }, uAlpha: { value: 1 }, uColor: { value: new V3(...color) } };
    const m = add(g, new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: ROUTE_VERT, fragmentShader: ROUTE_FRAG, transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: u }), top); m.renderOrder = 3;
    return { length: s, u, remove() { top.remove(m); g.dispose(); m.material.dispose(); } };
  }

  // ── gulls ──
  function gulls(list) {
    const wing = [[.22, 0, 0], [-.18, 0, 0], [.10, .5, 0], [-.16, .5, 0], [-.10, 1.05, 0]], tri = [[0, 2, 1], [1, 2, 3], [2, 4, 3]], P = []; for (const s of [1, -1]) for (const t of tri) for (const i of t) P.push(wing[i][0], wing[i][1] * s, 0);
    const n = P.length / 3, pos = new Float32Array(P.length * list.length), at = new Float32Array(n * 4 * list.length), how = new Float32Array(n * 4 * list.length); list.forEach((_, i) => pos.set(P, i * P.length));
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(pos, 3)); const A = new T.BufferAttribute(at, 4), H_ = new T.BufferAttribute(how, 4); g.setAttribute("aAt", A); g.setAttribute("aHow", H_);
    const m = add(g, new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: GULL_VERT, fragmentShader: GULL_FRAG, side: T.DoubleSide, uniforms: { uTime: U.uTime, uNight: U.uNight } }), top); m.renderOrder = 4;
    return (t) => { list.forEach(([x, y, z, r], i) => { const dir = i % 2 ? 1 : -1, a = dir * t * (.42 / r + .06) * 1.6 + i * 1.9, px = x + Math.cos(a) * r, py = y + Math.sin(a) * r * .7, h = Math.atan2(Math.cos(a) * .7 * dir, -Math.sin(a) * dir); for (let k = 0; k < n; k++) { const q = (i * n + k) * 4; at[q] = px; at[q + 1] = py; at[q + 2] = z + Math.sin(t * .5 + i) * .25; how[q] = h; how[q + 1] = i * 2.3; how[q + 2] = -dir * .28; } }); A.needsUpdate = H_.needsUpdate = true; };
  }

  // ── camera ──
  const cam = new T.PerspectiveCamera(24, 1, 6, 420); cam.up.set(0, 0, 1);
  const view = { x: 1.2, y: -.2, z: .6, az: -26, el: 33, dist: 46, fov: 24, sx: 0, sy: 0, focus: .5, blur: 0 };
  const sway = { az: 0, el: 0 };
  function aim() {
    const a = T.MathUtils.degToRad(view.az + sway.az), e = T.MathUtils.degToRad(view.el + sway.el), d = view.dist;
    cam.position.set(view.x + Math.sin(a) * Math.cos(e) * d, view.y - Math.cos(a) * Math.cos(e) * d, view.z + Math.sin(e) * d); cam.lookAt(view.x, view.y, view.z);
    cam.fov = view.fov; cam.near = Math.max(1, d * .25); cam.far = d * 6 + 60; cam.updateProjectionMatrix(); cam.projectionMatrix.elements[8] = -view.sx * 2; cam.projectionMatrix.elements[9] = -view.sy * 2; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); cam.updateMatrixWorld(true); U.uCam.value.copy(cam.position);
  }

  // ── targets ──
  let W = 1, H = 1, dpr = 1, main = null, refl = null; const post = tier === "high", mirror = tier !== "low";
  const ps = new T.Scene(), pcam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), pu = { uImg: { value: null }, uRes: { value: new T.Vector2() }, uTilt: { value: new T.Vector4(.5, .2, .6, 0) }, uVig: { value: .10 }, uTime: U.uTime };
  const pg = new T.BufferGeometry(); pg.setAttribute("position", new T.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); const pm = new T.Mesh(pg, new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: POST_VERT, fragmentShader: POST_FRAG, uniforms: pu, depthTest: false, depthWrite: false })); pm.frustumCulled = false; ps.add(pm);
  function size_(w, h, ratio) {
    W = w; H = h; dpr = ratio; R.setPixelRatio(ratio); R.setSize(w, h, false); const pw = Math.floor(w * ratio), ph = Math.floor(h * ratio); cam.aspect = w / h; sea.uRes.value.set(pw, ph); uPx.value = ph / 2;
    main?.dispose(); refl?.dispose(); main = refl = null;
    if (post) { main = new T.WebGLRenderTarget(pw, ph, { samples: 4, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, depthBuffer: true }); pu.uRes.value.set(pw, ph); pu.uImg.value = main.texture; }
    if (mirror) { const q = post ? .5 : .4; refl = new T.WebGLRenderTarget(Math.ceil(pw * q), Math.ceil(ph * q), { minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: true, samples: post ? 2 : 0 }); sea.uRefl.value = refl.texture; sea.uHasRefl.value = 1; }
  }

  // ── light switch ──
  let level = 0; const set3 = (u, v) => u.value.set(...v);
  function light(t) {
    level = t; const p = DAY, q = NIGHT, k = t, e = t * t * (3 - 2 * t); set3(U.uKey, mixc(p.key, q.key, e)); set3(U.uSky, mixc(p.sky, q.sky, e)); set3(U.uTown, mixc(p.town, q.town, Math.max(0, k * 1.25 - .25))); set3(U.uRoomLo, mixc(p.lo, q.lo, e)); set3(U.uRoomHi, mixc(p.hi, q.hi, e)); set3(sea.uDeep, mixc(p.deep, q.deep, e)); set3(sea.uShoal, mixc(p.shoal, q.shoal, e));
    U.uExpo.value = p.expo + (q.expo - p.expo) * e; U.uNight.value = Math.max(0, k * 1.25 - .25); sea.uLines.value = p.lines + (q.lines - p.lines) * e; const ks = 1 - e; shadeU.ks.value = .62 * ks + .04; shadeU.ss.value = .30 + .16 * e;
  }
  light(0);

  const _v = new V3();
  return {
    meta, view, sway, ship, stock: uStock, spawn, route, gulls, light, get level() { return level; }, size: size_, uniforms: U, sea, kits, renderer: R,
    mirror(on) { sea.uHasRefl.value = on && refl ? 1 : 0; },
    tilt(focus, near, far, px) { pu.uTilt.value.set(focus, near, far, px * dpr); },
    project(x, y, z) { _v.set(x, y, z).project(cam); return [(_v.x * .5 + .5) * W, (.5 - _v.y * .5) * H, _v.z]; },
    render(time) {
      U.uTime.value = time; aim(); sea.uShipOff.value.set(ship.position.x, ship.position.y);
      if (refl && sea.uHasRefl.value) {
        U.uMirror.value = 1; root.scale.z = -1; root.updateMatrixWorld(true); top.visible = false; seaM.visible = false; R.setRenderTarget(refl); R.setClearColor(0, 0); R.clear(); R.render(scene, cam);
        root.scale.z = 1; U.uMirror.value = 0; root.updateMatrixWorld(true); top.visible = true; seaM.visible = true;
      }
      R.setRenderTarget(main); R.setClearColor(0, 1); R.clear(); R.render(scene, cam);
      if (main) { R.setRenderTarget(null); R.render(ps, pcam); }
    },
    dispose() { main?.dispose(); refl?.dispose(); R.dispose(); },
  };
}
