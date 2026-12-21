/* The model's shaders. One light, one air, one tone curve, shared by everything that is drawn. */

const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DShadow;
`;

const AIR = `
uniform vec3 uCam, uSun, uSunCol, uZen, uMid, uHor, uGlow, uAmbT, uAmbB, uMistCol;
uniform vec4 uMist;            // surface height, density, relief, time
uniform vec3 uFog;             // density, falloff, base height
uniform float uNight, uExpo;
uniform sampler2D uNoise;
const vec3 GREEN = vec3(0.0, 0.381, 0.082);

vec3 enc(vec3 c) { return pow(clamp(c, 0., 1.), vec3(1. / 2.2)); }
vec3 tone(vec3 c) { c *= uExpo; return clamp((c * (2.51 * c + .03)) / (c * (2.43 * c + .59) + .14), 0., 1.); }

vec3 skyCol(vec3 d) {
  float h = max(d.y, 0.);
  vec3 c = mix(uHor, uMid, smoothstep(0., .26, h));
  c = mix(c, uZen, smoothstep(.12, .85, h));
  float s = max(dot(d, uSun), 0.);
  float low = exp(-h * 5.);
  return c + uGlow * (pow(s, 5.) * .22 * low + pow(s, 26.) * .3 + pow(s, 420.) * .7);
}
vec3 horizon(vec3 rd) { return skyCol(normalize(vec3(rd.x, .012 + max(rd.y, 0.) * .4, rd.z))); }

vec4 mistField(vec2 p) {
  vec2 q = p / 900.;
  vec4 a = texture(uNoise, q + uMist.w * vec2(.0021, .0013)), b = texture(uNoise, q * 3.1 - uMist.w * vec2(.0034, -.0019));
  return a * .68 + b * .32;
}
vec3 mistShade(vec4 n, vec3 rd) {
  vec2 g = (n.gb - .5) * 2.;
  float relief = dot(g, normalize(uSun.xz + 1e-4)) * 1.5 + (n.r - .5) * .9;
  float s = max(dot(normalize(vec3(rd.x, 0., rd.z)), normalize(vec3(uSun.x, 0., uSun.z))), 0.);
  return uMistCol * (1. + relief * .2) + uGlow * pow(s, 6.) * .24 * (1. + relief * .5);
}
/** The air between the camera and a point: a sea of mist in the low ground, and haze with distance. */
vec3 air(vec3 c, vec3 P) {
  vec3 v = P - uCam; float d = length(v), clear = d; vec3 rd = v / d;
  if (uMist.y > 0.) {
    float tIn = uCam.y > uMist.x && rd.y < -1e-4 ? (uCam.y - uMist.x) / -rd.y : 0.;
    if (tIn > 0.) clear = min(d, tIn);
    vec4 n = mistField((uCam + rd * min(tIn, d)).xz);
    float deep = uMist.x + (n.r - .5) * uMist.z - P.y;
    float run = uCam.y > uMist.x ? max(deep, 0.) / max(-rd.y, .035) : (rd.y > 0. ? min(d, (uMist.x - uCam.y) / max(rd.y, 1e-3)) : d);
    run = clamp(run, 0., d);
    c = mix(c, mistShade(n, rd), 1. - exp(-run * uMist.y));
  }
  float b = uFog.y, k = rd.y * b;
  float f = uFog.x * exp(-max(uCam.y - uFog.z, 0.) * b) * (abs(k) > 1e-5 ? (1. - exp(-clear * k)) / k : clear);
  return mix(c, horizon(rd), 1. - exp(-max(f, 0.)));
}
`;

const LIGHT = `
uniform sampler2DShadow uShadowMap;
uniform mat4 uShadow;
uniform vec2 uShade;           // one texel, softness in texels
float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
float sunlight(vec3 P, vec3 N) {
  vec4 q = uShadow * vec4(P + N * .55, 1.);
  vec3 p = q.xyz * .5 + .5;
  vec2 m = abs(q.xy);
  if (max(m.x, m.y) > .995 || p.z > 1.) return 1.;
  float a = ign(gl_FragCoord.xy) * 6.2832, sum = 0.;
  for (int i = 0; i < TAPS; i++) {
    float r = sqrt((float(i) + .5) / float(TAPS)), w = a + float(i) * 2.39996;
    sum += texture(uShadowMap, vec3(p.xy + vec2(cos(w), sin(w)) * r * uShade.x * uShade.y, p.z));
  }
  return mix(sum / float(TAPS), 1., smoothstep(.86, .99, max(m.x, m.y)));
}
vec3 lit(vec3 alb, vec3 N, vec3 P, float ao, float sh) {
  vec3 V = normalize(uCam - P);
  float nl = max(dot(N, uSun), 0.);
  float through = pow(max(dot(-V, uSun), 0.), 4.) * .22;        // thin board glows a little with the sun behind it
  vec3 amb = mix(uAmbB, uAmbT, N.y * .5 + .5) * ao;
  return alb * (uSunCol * (nl * sh + through * ao * sh) + amb);
}
`;

const INST_IN = `
layout(location=0) in vec3 aV;
layout(location=1) in vec3 aN;
layout(location=2) in vec3 iPos;
layout(location=3) in vec3 iSize;
layout(location=4) in vec4 iQuat;
layout(location=5) in vec4 iCol;
layout(location=6) in vec4 iBld;
uniform float uClock;
uniform mat4 uVP;
vec3 rot(vec4 q, vec3 v) { return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
float progress() { return clamp((uClock - iBld.x) / max(iBld.y, 1e-3), 0., 1.); }
vec3 place(float k) {
  float e = 1. - pow(1. - k, 3.), g = iBld.z < 0. ? 1. : smoothstep(0., .3, k);
  vec3 w = rot(iQuat, aV * iSize * g) + iPos;
  w.y += iBld.z * (1. - e);
  return w;
}
`;

export const S = {
  /* ---- the sun's depth pass ---- */
  landDepth: [`${HEAD}layout(location=0) in vec3 aP; uniform mat4 uVP; void main() { gl_Position = uVP * vec4(aP, 1.); }`, `${HEAD}void main() {}`],
  partDepth: [`${HEAD}${INST_IN} void main() { float k = progress(); gl_Position = k <= 0. ? vec4(3., 3., 3., 1.) : uVP * vec4(place(k), 1.); }`, `${HEAD}void main() {}`],

  /* ---- the land ---- */
  land: [`${HEAD}
layout(location=0) in vec3 aP; layout(location=1) in vec4 aN; layout(location=2) in vec2 aH;
uniform mat4 uVP; out vec3 vP; out vec4 vN; out vec2 vH;
void main() { vP = aP; vN = aN; vH = aH; gl_Position = uVP * vec4(aP, 1.); }`,
  `${HEAD}${AIR}${LIGHT}
in vec3 vP; in vec4 vN; in vec2 vH; out vec4 o;
uniform float uSheet;
float h1(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
/** Field boundaries and furrows, cut into the board as fine lines. */
float fields(vec2 p) {
  p = mat2(.966, .259, -.259, .966) * p + (texture(uNoise, p / 1400.).gb - .5) * 60.;
  vec2 w = fwidth(p); float fw = max(w.x, w.y), row = floor(p.x / 58.), r = h1(vec2(row, 3.)), len = 74. + 70. * r, q = p.y / len + r * 9., id = floor(q);
  vec2 e = vec2(p.x - row * 58., (q - id) * len); e = min(e, vec2(58., len) - e);
  float cut = 1. - smoothstep(.28, .28 + fw * 1.3, min(e.x, e.y));
  float k = h1(vec2(row, id)), a = floor(k * 7.) * .45, inside = smoothstep(2.4, 3.2, min(e.x, e.y));
  float lines = abs(fract(dot(p, vec2(cos(a), sin(a))) / 3.4) - .5) * 3.4;
  float furrow = (1. - smoothstep(.16, .16 + fw * 1.3, lines)) * step(.52, k) * inside * (1. - smoothstep(.35, 1.1, fw));
  return max(cut * .34 * (1. - smoothstep(1., 4., fw)), furrow * .17);
}
void main() {
  vec3 N = normalize(vN.xyz);
  float ao = vN.w, level = floor(vP.y / uSheet + .5), edge = 0.;
  if (vH.y >= 0.) {
    float f = clamp(vH.x - level, 0., 1.), sl = max(vH.y, 2e-4), wall = (1. - f) / sl;
    ao *= 1. - .42 * exp(-wall / 2.4) - .2 * exp(-wall / 11.);
    edge = exp(-(f / sl) / .5);
  }
  vec3 alb = vec3(.755, .77, .785) * (1. + (fract(sin(level * 12.9898) * 43758.5) - .5) * .05);
  alb *= .97 + .06 * texture(uNoise, vP.xz / 23.).a;
  if (vN.y > .8 && vH.y >= 0.) alb *= 1. - fields(vP.xz) * (1. - smoothstep(.012, .03, vH.y));
  alb = mix(alb, vec3(.95), edge * .6);
  vec3 c = tone(lit(alb, N, vP, ao, sunlight(vP, N)));
  o = vec4(enc(air(c, vP)) + (ign(gl_FragCoord.xy + .5) - .5) / 255., 0.);
}`],

  /* ---- parts ---- */
  part: [`${HEAD}${INST_IN}
out vec3 vP, vN, vL; flat out vec3 vS; flat out vec3 vC; flat out int vM; out float vK, vAo; flat out float vR;
void main() {
  float k = progress();
  vec3 w = place(k);
  vP = w; vN = rot(iQuat, aN); vL = aV * iSize; vS = iSize; vC = pow(iCol.rgb, vec3(2.2)); vM = int(iCol.a * 255. + .5); vK = k;
  vAo = mix(1., smoothstep(-.6, .1, aV.y), iBld.w);
  vR = fract(sin(dot(iPos.xz, vec2(12.9898, 78.233))) * 43758.5453);
  gl_Position = k <= 0. ? vec4(3., 3., 3., 1.) : uVP * vec4(w, 1.);
}`,
  `${HEAD}${AIR}${LIGHT}
in vec3 vP, vN, vL; flat in vec3 vS; flat in vec3 vC; flat in int vM; in float vK, vAo; flat in float vR; out vec4 o;
uniform float uBoxy;
void main() {
  vec3 N = normalize(vN), alb = vC, V = normalize(uCam - vP);
  float ao = vAo, glow = 0.; vec3 em = vec3(0.);
  if (uBoxy > .5) {                       // a hairline of light along each edge, as on cut board
    vec3 e = vS * .5 - abs(vL); float m = min(e.x, min(e.y, e.z)), M = max(e.x, max(e.y, e.z)), mid = e.x + e.y + e.z - m - M;
    alb = mix(alb, vec3(.95), exp(-mid / .22) * .55 * step(.6, min(vS.x, min(vS.y, vS.z))));
  }
  if (vM == 3 && abs(N.y) < .5) {         // windows: faint by day, lit one by one after dark
    vec2 q = vec2(abs(vN.x) > abs(vN.z) ? vP.z : vP.x, vL.y + vS.y * .5) / vec2(3.1, 3.5), id = floor(q), f = fract(q);
    float w = step(.22, f.x) * step(f.x, .78) * step(.3, f.y) * step(f.y, .78) * step(.6, id.y + f.y) * step(id.y + 1., vS.y / 3.5);
    float r = fract(sin(dot(id + vR * 91., vec2(127.1, 311.7))) * 43758.5);
    alb *= 1. - w * .2;
    float on = w * step(r, .62) * uNight;
    em += vec3(1., .66, .32) * on * (.55 + r); glow += on * .5;
  }
  if (vM == 1) { em += vec3(1., .74, .42) * uNight * 1.5; glow += uNight; }
  float sh = sunlight(vP, N);
  vec3 c = lit(alb, N, vP, ao, sh);
  if (vM == 4 || vM == 7) c += uSunCol * pow(max(dot(reflect(-V, N), uSun), 0.), 24.) * .35 * sh;
  if (vM == 5) c = lit(alb, normalize(N + vec3(0., .35, 0.)), vP, mix(.5, 1., vL.y / vS.y + .5), sh) ;
  if (vM == 2 && N.y > .5) {
    vec2 g = (texture(uNoise, vP.xz / 46. + uMist.w * .004).gb - .5) * .22;
    vec3 n = normalize(vec3(g.x, 1., g.y)), r = reflect(-V, n);
    float fr = .12 + .88 * pow(1. - max(dot(n, V), 0.), 4.);
    c = mix(alb * (uAmbT * .8 + uSunCol * .3 * sh), skyCol(vec3(r.x, abs(r.y), r.z)) * 1.1, fr) + uSunCol * pow(max(dot(r, uSun), 0.), 160.) * sh;
  }
  float fresh = 1. - smoothstep(.45, 1., vK);         // what is being built is green, then settles
  c = mix(c, GREEN * (dot(c, vec3(.33)) * 1.5 + .35), fresh * .92);
  c = tone(c) + em;
  o = vec4(enc(air(c, vP)) + (ign(gl_FragCoord.xy + .5) - .5) / 255., clamp(glow + fresh * .22, 0., 1.));
}`],

  /* ---- ribbons: carriageways, ramps, banks, rails, the river ---- */
  ribbon: [`${HEAD}
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aU;
uniform mat4 uVP; out vec3 vP, vN; out vec4 vU;
void main() { vP = aP; vN = aN; vU = aU; gl_Position = uVP * vec4(aP, 1.); }`,
  `${HEAD}${AIR}${LIGHT}
in vec3 vP, vN; in vec4 vU; out vec4 o;
uniform float uClock, uFront, uLampFrom;
float line(float x, float c, float w) { float f = fwidth(x); return clamp((w - abs(x - c)) / max(f, 1e-4) + .5, 0., 1.) * min(1., 2. * w / max(f, 1e-4)); }
float dash(float v, float a, float b) { float f = fract(v / a); float w = fwidth(v) / a; return smoothstep(0., w, f) * (1. - smoothstep(b, b + w, f)); }
void main() {
  int st = int(vU.z + .5);
  if (vU.w > uClock) discard;
  vec3 N = normalize(vN), alb = vec3(.80, .815, .83), V = normalize(uCam - vP);
  float u = vU.x, v = vU.y, ao = 1., glow = 0., green = 0., sh = sunlight(vP, N), au = abs(u);
  vec3 em = vec3(0.);
  vec3 asphalt = vec3(.052, .060, .072) * (1. + (texture(uNoise, vP.xz / 9.).a - .5) * .35);
  bool top = N.y > .5;
  if (st >= 10 && st < 14) {
    float lead = st == 10 ? 42. : st == 11 ? 28. : st == 12 ? 14. : 0.;
    if (v > uFront + lead) discard;
    float near = uFront + lead - v;
    if (st == 10) alb = vec3(.60, .545, .47);
    if (st == 11) alb = vec3(.36, .345, .33);
    if (st == 12) alb = vec3(.125, .132, .145);
    if (st == 13) {
      alb = asphalt;
      if (top) {
        float mark = line(au, 3.15, .13) + line(au, 15.5, .13) + (line(au, 7.3, .11) + line(au, 11.4, .11)) * dash(v, 9., .34);
        alb = mix(alb, vec3(.86), clamp(mark, 0., 1.) * .92);
        alb *= 1. + .10 * (exp(-pow((au - 5.2) / .9, 2.)) + exp(-pow((au - 9.3) / .9, 2.)) + exp(-pow((au - 13.4) / .9, 2.)));
      }
    }
    green = 1. - smoothstep(0., st == 13 ? 2.2 : .7, near);
  } else if (st == 2 || st == 7) {
    alb = st == 7 ? asphalt * 1.9 : asphalt * 1.15;
    if (top) alb = mix(alb, vec3(.86), clamp(line(u, 0., .13) * dash(v, 8., .4) + line(au, st == 7 ? 4.5 : 7.9, .11), 0., 1.) * (st == 7 ? .55 : .9));
  } else if (st == 3) {
    alb = asphalt * 1.1;
    if (top) alb = mix(alb, vec3(.86), line(au, 3.85, .13) * .9);
  } else if (st == 4) alb = vec3(.30, .31, .325);
  else if (st == 5) alb = vec3(.42, .43, .44) * (.75 + .5 * texture(uNoise, vP.xz / 3.).a);
  else if (st == 6) { alb = vec3(.16, .17, .19); }
  if (st < 8 && vU.w > -1.) green = max(green, 1. - smoothstep(0., .05, uClock - vU.w));
  if (top && st != 9 && uNight > 0. && v > uLampFrom && (st == 13)) {          // pools of lamp light on the carriageway
    float m = mod(v - uLampFrom, 44.) - 22.; m = 22. - abs(m);
    float pool = exp(-m * m / 90.) * exp(-pow((au - 7.5) / 8., 2.));
    em += alb * vec3(1., .72, .42) * pool * uNight * 5. + vec3(1., .72, .42) * pool * uNight * .035;
  }
  if (st == 13 && top && uNight > .02) {
    float way = u < 0. ? 1. : -1.;
    vec3 tint = u < 0. ? vec3(1., .10, .035) : vec3(1., .86, .66);
    for (int i = 0; i < 3; i++) {
      float lane = i == 0 ? 5.2 : i == 1 ? 9.35 : 13.4, run = v - way * uMist.w * (34. - float(i) * 5.);
      float on = smoothstep(.40, .62, texture(uNoise, vec2(run / 1500., lane * .137 + way * .21)).r);
      float wire = line(au, lane - .72, .10) + line(au, lane + .72, .10), spill = exp(-pow((au - lane) / 1.5, 2.));
      em += tint * on * (wire * 1.5 + spill * .16) * uNight; glow += on * (wire * .9 + spill * .05) * uNight;
    }
  }
  vec3 c;
  if (st == 9) { alb *= .97; }
  if (vU.z > 19.) {
    vec4 n1 = texture(uNoise, vP.xz / 120. + uMist.w * vec2(.003, .001)), n2 = texture(uNoise, vP.xz / 31. - uMist.w * vec2(.004, .002));
    vec2 g = (n1.gb + n2.gb - 1.) * .16;
    vec3 n = normalize(vec3(g.x, 1., g.y)), r = reflect(-V, n);
    float fr = .1 + .9 * pow(1. - max(dot(n, V), 0.), 4.);
    c = mix(vec3(.10, .19, .24) * (uAmbT + uSunCol * .25 * sh), skyCol(normalize(vec3(r.x, abs(r.y) + .02, r.z))), fr) + uSunCol * pow(max(dot(r, uSun), 0.), 220.) * 1.4 * sh;
    green = 0.;
  } else {
    c = lit(alb, N, vP, ao, sh);
    if (alb.r < .14 && top) { float fr = pow(1. - max(dot(N, V), 0.), 5.); c += skyCol(reflect(-V, N)) * fr * .35 + uSunCol * pow(max(dot(reflect(-V, N), uSun), 0.), 14.) * .06 * sh; }
  }
  c = mix(c, GREEN * 1.7, green);
  c = tone(c) + em;
  o = vec4(enc(air(c, vP)) + (ign(gl_FragCoord.xy + .5) - .5) / 255., clamp(green * .8 + glow, 0., 1.));
}`],

  /* ---- what moves along the road ---- */
  traffic: [`${HEAD}
layout(location=0) in vec3 aV; layout(location=1) in vec3 aN; layout(location=2) in float aM;
layout(location=3) in vec4 iA;            // offset along, lane, speed, scale
layout(location=4) in vec3 iC;
uniform mat4 uVP; uniform highp sampler2D uPath; uniform vec4 uRoad;  // start, step, count, time
uniform float uFront, uRel; uniform vec2 uLine;                       // uLine: sideways shift and height above the road
out vec3 vP, vN; flat out vec3 vC; out float vM;
vec4 at(float s) { float f = clamp((s - uRoad.x) / uRoad.y, 0., uRoad.z - 1.01); int i = int(f); return mix(texelFetch(uPath, ivec2(i, 0), 0), texelFetch(uPath, ivec2(i + 1, 0), 0), f - float(i)); }
void main() {
  float span = uRoad.y * (uRoad.z - 1.), s = uRel > .5 ? uFront + iA.x : uRoad.x + mod(iA.x + iA.z * uRoad.w, span);
  float k = uRel > .5 ? 1. : smoothstep(uFront - 20., uFront - 70., s);
  vec3 q = aV * iA.w * k; if (iA.z < 0.) q.xz = -q.xz;
  vec3 n = aN; if (iA.z < 0.) n.xz = -n.xz;
  vec4 p = at(s + q.z); vec2 T = vec2(sin(p.w), -cos(p.w)), Rr = vec2(-T.y, T.x);
  float t = iA.y + q.x + uLine.x;
  vP = vec3(p.x + Rr.x * t, p.y + uLine.y + q.y, p.z + Rr.y * t);
  vN = vec3(Rr.x * n.x + T.x * n.z, n.y, Rr.y * n.x + T.y * n.z); vC = iC; vM = aM;
  gl_Position = k < .02 ? vec4(3., 3., 3., 1.) : uVP * vec4(vP, 1.);
}`,
  `${HEAD}${AIR}${LIGHT}
in vec3 vP, vN; flat in vec3 vC; in float vM; out vec4 o;
void main() {
  int m = int(vM + .5); vec3 N = normalize(vN), alb = m == 1 ? vec3(.05, .06, .075) : m == 4 ? vec3(.8) : vC, V = normalize(uCam - vP);
  float sh = sunlight(vP, N), glow = 0.; vec3 em = vec3(0.);
  vec3 c = lit(alb, N, vP, .9, sh) + uSunCol * pow(max(dot(reflect(-V, N), uSun), 0.), 40.) * .25 * sh;
  if (m == 2) { em = vec3(1., .93, .8) * (.25 + 1.3 * uNight); glow = uNight; }
  if (m == 3) { em = vec3(.9, .06, .03) * (.12 + 1.1 * uNight); glow = uNight * .9; }
  if (m == 5) { em = vec3(1., .72, .4) * uNight * 1.1; glow = uNight * .6; }
  o = vec4(enc(air(tone(c) + em, vP)), glow);
}`],

  /* ---- sky, far ridges and the open sea of mist ---- */
  sky: [`${HEAD}out vec2 vQ; void main() { vQ = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.); gl_Position = vec4(vQ, 1., 1.); }`,
  `${HEAD}${AIR}
uniform mat4 uInv; uniform float uRidge; in vec2 vQ; out vec4 o;
float h1(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main() {
  vec4 a = uInv * vec4(vQ, 1., 1.); vec3 rd = normalize(a.xyz / a.w - uCam);
  vec3 c = skyCol(rd);
  float up = rd.y / max(length(rd.xz), 1e-3), az = atan(rd.x, -rd.z) / 6.28318, px = max(fwidth(up), 1e-5);
  float s = max(dot(rd, uSun), 0.);
  c += texture(uNoise, vec2(az * 6., rd.y * 3.4 + .3) + uMist.w * .0004).r * smoothstep(.02, .3, rd.y) * (1. - smoothstep(.3, .8, rd.y)) * (uGlow * .05 + .018) * (1. - uNight);
  if (uNight > 0.) { vec2 g = vec2(az * 900., rd.y * 260.), id = floor(g), f = fract(g) - .5; float r = h1(id); c += vec3(.75, .85, 1.) * step(.988, r) * smoothstep(.22, 0., length(f)) * uNight * smoothstep(.06, .4, rd.y) * .5; }
  for (int i = 0; i < 5; i++) {
    float D = 6200. / pow(1.5, float(i)), row = float(i) * .191 + .07, k = float(3 + i);
    float n = textureLod(uNoise, vec2(az * k, row), 0.).r * .74 + textureLod(uNoise, vec2(az * k * 3., row + .33), 0.).r * .26;
    float tall = pow(smoothstep(.16, .95, n), 1.35) * D * (.118 - float(i) * .012) * uRidge;
    float sheet = 9. + D * .0032; tall = (floor(tall / sheet) + smoothstep(.0, .3, fract(tall / sheet))) * sheet;   // stacked sheets, seen from the side
    float base = (uMist.x - 20. - uCam.y) / D, crest = (uMist.x - 20. + tall - uCam.y) / D;
    float inside = clamp((crest - up) / px + .5, 0., 1.);
    float far = 1. - exp(-D * max(uFog.x, .00016) * 1.05);
    vec3 body = mix(uAmbT * .42 + uAmbB * .2, horizon(rd), far);
    body += uGlow * exp(-max(crest - up, 0.) * D / 9.) * pow(s, 3.) * .4 * (1. - far);                        // the rim the sun catches
    vec3 foot = mix(uMistCol * .98 + uGlow * pow(s, 6.) * .2, horizon(rd), far);
    body = mix(foot, body, smoothstep(0., .8, (up - base) / max(crest - base, 1e-4)));
    c = mix(c, body, inside * step(base, up) * smoothstep(0., max(crest * .62, .036), up));                   // its foot is lost in the mist, and a low ridge altogether
  }
  if (up < 0. || uCam.y < uMist.x) {
    vec3 P = uCam + rd * 9000.;
    c = air(c, vec3(P.x, min(P.y, uMist.x - 60.), P.z));
  }
  o = vec4(enc(c) + (h1(gl_FragCoord.xy) - .5) / 160., pow(s, 700.) * .8 * (1. - uNight));
}`],

  /* ---- words that stand in the landscape ---- */
  title: [`${HEAD}layout(location=0) in vec3 aP; layout(location=1) in vec2 aT; uniform mat4 uVP; uniform float uSink; out vec3 vP; out vec2 vT;
void main() { vT = aT; vP = aP - vec3(0., uSink, 0.); gl_Position = uVP * vec4(vP, 1.); }`,
  `${HEAD}${AIR}
uniform sampler2D uWords; uniform vec3 uInk; uniform float uShow, uSink; in vec3 vP; in vec2 vT; out vec4 o;
void main() {
  float a = texture(uWords, vT).a * uShow; if (a < .004) discard;
  vec3 rd = normalize(vP - uCam), c = uInk + uGlow * pow(max(dot(rd, uSun), 0.), 12.) * .035;
  float under = 0.;
  if (uSink > 0.) { vec4 n = mistField(vP.xz + uCam.xz * .1); under = smoothstep(-26., 14., uMist.x + 22. + (n.r - .5) * 44. - vP.y); }
  o = vec4(enc(mix(c, uMistCol, .006)), a * (1. - under));
}`],

  /* ---- after the scene ---- */
  blur: [`${HEAD}out vec2 vT; void main() { vec2 q = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.); vT = q * .5 + .5; gl_Position = vec4(q, 0., 1.); }`,
  `${HEAD}uniform sampler2D uTex; uniform vec2 uStep; in vec2 vT; out vec4 o;
void main() { o = texture(uTex, vT) * .1964; o += (texture(uTex, vT + uStep * 1.4118) + texture(uTex, vT - uStep * 1.4118)) * .2969; o += (texture(uTex, vT + uStep * 3.2941) + texture(uTex, vT - uStep * 3.2941)) * .0945; o += (texture(uTex, vT + uStep * 5.1765) + texture(uTex, vT - uStep * 5.1765)) * .0104; }`],
  glow: [null, `${HEAD}uniform sampler2D uTex; uniform vec2 uStep; in vec2 vT; out vec4 o;
void main() { vec4 a = texture(uTex, vT + uStep * vec2(-1., -1.)), b = texture(uTex, vT + uStep * vec2(1., -1.)), c = texture(uTex, vT + uStep * vec2(-1., 1.)), d = texture(uTex, vT + uStep); o = vec4((a.rgb * a.a + b.rgb * b.a + c.rgb * c.a + d.rgb * d.a) * .25, 1.); }`],
  finish: [null, `${HEAD}
uniform sampler2D uTex, uSoftTex, uGlowTex, uGlowTex2, uDepth; uniform vec4 uLens;   // focus distance, range, amount, grain seed
uniform vec2 uClip; uniform vec3 uVeil; uniform float uVeilK, uGlowK, uGuard; uniform vec4 uMat, uMatAt; in vec2 vT; out vec4 o;
float h1(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
void main() {
  vec3 c = texture(uTex, vT).rgb;
  float z = texture(uDepth, vT).r, d = uClip.x * uClip.y / (uClip.y - z * (uClip.y - uClip.x));
  float far = smoothstep(uLens.x + uLens.y, uLens.x + uLens.y * 4., d) * step(z, .99999) * .8, near = 1. - smoothstep(uLens.x * .22, uLens.x * .62, d);
  c = mix(c, texture(uSoftTex, vT).rgb, clamp(max(far, near) * uLens.z, 0., 1.));
  vec3 g = texture(uGlowTex, vT).rgb * .9 + texture(uGlowTex2, vT).rgb * 1.1;
  g *= 1. - uGuard * .68 * (1. - smoothstep(.17, .40, dot(c, vec3(.3, .59, .11))));      // the glare may touch the headline, not wash it out
  c = 1. - (1. - c) * (1. - clamp(g * uGlowK, 0., 1.));
  vec2 q = vT - .5; c *= 1. - dot(q, q) * .22;
  c = mix(c, uMat.rgb, smoothstep(1., .12, length((vT - uMatAt.xy) / uMatAt.zw)) * uMat.a);      // haze that settles where the words are
  c = mix(c, uVeil, uVeilK);
  c += (h1(gl_FragCoord.xy + uLens.w * 61.) - .5) * .022;
  o = vec4(c, 1.);
}`],
};
S.glow[0] = S.finish[0] = S.blur[0];
