/* The landscape's shaders. One sun, one sky, one air and one film curve, shared by everything that is drawn. */

const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DShadow; precision highp sampler2DArray;
`;

const AIR = `
uniform vec3 uCam, uSun, uSunCol, uSH[9];
uniform sampler2D uSkyA, uSkyB; uniform vec4 uSkyAt;      // the sun's bearing in each sky, how far one has given way to the other, brightness
uniform vec4 uFog;                                        // density, falloff with height, base height, blueness
uniform vec4 uMist;                                       // surface height, density, relief, time
uniform vec4 uGrade;                                      // exposure, contrast, saturation, warmth
uniform vec3 uTint;                                       // colour of the haze
uniform float uNight; uniform sampler2D uNoise;
const float PI = 3.14159265;

/** The film: a filmic curve after AgX, then the grade. Returns what is written to the screen. */
uniform float uFilm;
vec3 enc(vec3 c) { return mix(c * 12.92, 1.055 * pow(max(c, 1e-5), vec3(1. / 2.4)) - .055, step(.0031308, c)); }
vec3 film(vec3 v) {
  if (uFilm > .5) {
    v = max(v, 0.) * uGrade.x * vec3(1. + uGrade.w * .5, 1., 1. - uGrade.w);
    float l = dot(v, vec3(.2126, .7152, .0722)); v = max(mix(vec3(l), v, uGrade.z), 0.);
    if (uFilm < 1.5) v = (v * (2.51 * v + .03)) / (v * (2.43 * v + .59) + .14);                                  // a firm film curve
    else { float pk = max(v.r, max(v.g, v.b)), k = pk < .62 ? 1. : (1. - .38 * .38 / (pk + .38 - .62)) / pk; v *= k; v = mix(v, vec3(max(v.r, max(v.g, v.b))), 1. - 1. / (.16 * max(pk - .62, 0.) + 1.)); }   // straight, with a soft shoulder
    v = enc(clamp(v, 0., 1.)); vec3 c = v * v * (3. - 2. * v);
    return mix(v, c, uGrade.y - 1.);
  }
  v *= uGrade.x * vec3(1. + uGrade.w * .5, 1., 1. - uGrade.w);
  v = mat3(.842479, .0423282, .0423757, .0784336, .878469, .0784336, .0792237, .0791661, .879143) * max(v, 0.);
  v = (clamp(log2(max(v, 1e-9)), -12.47393, 4.026069) + 12.47393) / 16.5;
  vec3 a = v * v, b = a * a;
  v = 15.5 * b * a - 40.14 * b * v + 31.96 * b - 6.868 * a * v + .4298 * a + .1191 * v - .00232;
  v = pow(max(v, 0.), vec3(uGrade.y));
  v = mix(vec3(dot(v, vec3(.2126, .7152, .0722))), v, uGrade.z);
  v = mat3(1.19688, -.0528969, -.0529716, -.0980209, 1.15190, -.0980434, -.0990297, -.0989612, 1.15107) * v;
  return clamp(v, 0., 1.);
}

vec3 skyIn(sampler2D t, vec3 d, float bearing, float lod) {
  float s = sin(bearing), c = cos(bearing), u = atan(d.x * c + d.z * s, d.x * s - d.z * c) / 6.2831853 + .5, v = pow(asin(clamp(d.y, 0., 1.)) / 1.5707963, .7);
  vec3 q = pow(textureLod(t, vec2(u, 1. - v * .998 - .001), lod).rgb, vec3(2.2));
  q /= max(1. - q, .0164); float l = dot(q, vec3(.3, .5, .2));
  return mix(q, vec3(1., .93, .80) * l, smoothstep(2.5, 16., l) * .85);                 // the sun itself is white-hot, whatever the picture clipped it to
}
uniform vec4 uWashTop; uniform vec3 uWashLow;               // the colour high up and how much of it, the colour at the horizon
vec3 sky(vec3 d, float lod) { vec3 c = mix(skyIn(uSkyA, d, uSkyAt.x, lod), skyIn(uSkyB, d, uSkyAt.y, lod), uSkyAt.z) * uSkyAt.w, w = exp(mix(log(uWashLow), log(uWashTop.rgb), smoothstep(.0, .62, sqrt(max(d.y, 0.))))); return mix(c, w, uWashTop.w * (1. - smoothstep(2., 7., dot(c, vec3(.333))))); }
vec3 horizon(vec3 rd) { return sky(normalize(vec3(rd.x, .035 + max(rd.y, 0.) * .5, rd.z)), 6.) * uTint; }

/** Light from the whole sky on a surface facing N, and what the ground throws back. */
vec3 ambient(vec3 N) {
  float a = N.x, y = N.y, b = -N.z;
  vec3 c = uSH[0] * .282095 + uSH[1] * .488603 * y + uSH[2] * .488603 * b + uSH[3] * .488603 * a + uSH[4] * 1.092548 * a * y + uSH[5] * 1.092548 * y * b + uSH[6] * .315392 * (3. * y * y - 1.) + uSH[7] * 1.092548 * a * b + uSH[8] * .546274 * (a * a - b * b);
  vec3 up = uSH[0] * .282095 + uSH[1] * .488603 + uSH[6] * .63;
  return max(c, vec3(.004)) + vec3(.13, .125, .085) * (uSunCol * max(uSun.y, 0.) + up) * (.5 - .5 * y);
}

vec4 mistField(vec2 p) {
  vec2 q = p / 900.;
  vec4 a = texture(uNoise, q + uMist.w * vec2(.0021, .0013)), b = texture(uNoise, q * 3.1 - uMist.w * vec2(.0034, -.0019));
  return a * .68 + b * .32;
}
/** The air between the camera and a point: mist lying in the low ground, and haze that thickens and turns blue with distance. */
vec3 air(vec3 c, vec3 P) {
  vec3 v = P - uCam; float d = length(v), clear = d; vec3 rd = v / d;
  if (uMist.y > 0.) {
    float tIn = uCam.y > uMist.x && rd.y < -1e-4 ? (uCam.y - uMist.x) / -rd.y : 0.;
    if (tIn > 0.) clear = min(d, tIn);
    vec4 n = mistField((uCam + rd * min(tIn, d)).xz);
    float deep = uMist.x + (n.r - .5) * uMist.z - P.y;
    float run = uCam.y > uMist.x ? max(deep, 0.) / max(-rd.y, .035) : (rd.y > 0. ? min(d, (uMist.x - uCam.y) / max(rd.y, 1e-3)) : d);
    run = clamp(run, 0., d);
    float soft = 38., thick = uCam.y > uMist.x ? (deep < soft ? max(deep, 0.) / (2. * soft) : 1. - soft / (2. * deep)) : 1.;
    run *= thick;
    vec2 g = (n.gb - .5) * 2.;
    float relief = dot(g, normalize(uSun.xz + 1e-4)) * 1.3 + (n.r - .5) * .8, s = max(dot(normalize(vec3(rd.x, 0., rd.z)), normalize(vec3(uSun.x, 0., uSun.z))), 0.);
    vec3 m = (ambient(vec3(0., 1., 0.)) * .84 + uSunCol * (.15 + .26 * max(uSun.y, 0.) + .22 * pow(s, 5.))) * (1. + relief * .30);
    c = mix(c, m, 1. - exp(-run * uMist.y));
  }
  float b = uFog.y, k = rd.y * b;
  float f = uFog.x * exp(-max(uCam.y - uFog.z, 0.) * b) * (abs(k) > 1e-5 ? (1. - exp(-clear * k)) / k : clear);
  vec3 T = exp(-max(f, 0.) * mix(vec3(1.), vec3(.52, .86, 1.42), uFog.w));
  return c * T + horizon(rd) * (1. - T);
}
float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
uniform float uRaw;
vec4 seal(vec3 c, float glow) { return uRaw > .5 ? vec4(pow(c / (1. + c), vec3(1. / 2.2)), 1.) : vec4(film(c) + (ign(gl_FragCoord.xy + .5) - .5) / 255., glow); }
`;

const LIGHT = `
uniform sampler2DShadow uShadeA, uShadeB; uniform mat4 uShadowA, uShadowB; uniform vec4 uShade;     // one texel and softness, near and far
float look(sampler2DShadow t, vec3 p, float r0) {
  float a = ign(gl_FragCoord.xy) * 6.2832, sum = 0.;
  for (int i = 0; i < TAPS; i++) { float r = sqrt((float(i) + .5) / float(TAPS)), w = a + float(i) * 2.39996; sum += texture(t, vec3(p.xy + vec2(cos(w), sin(w)) * r * r0, p.z)); }
  return sum / float(TAPS);
}
float sunlight(vec3 P, vec3 N) {
  vec4 q = uShadowA * vec4(P + N * .22, 1.); vec2 m = abs(q.xy); float e = max(m.x, m.y);
  vec4 q2 = uShadowB * vec4(P + N * .7, 1.); vec2 m2 = abs(q2.xy); float e2 = max(m2.x, m2.y);
  float far = e2 > .995 || q2.z > 1. ? 1. : (e < .86 ? 1. : mix(look(uShadeB, q2.xyz * .5 + .5, uShade.z * uShade.w), 1., smoothstep(.86, .99, e2)));
  if (e > .99) return far;
  float near = look(uShadeA, q.xyz * .5 + .5, uShade.x * uShade.y);
  return mix(near, far, smoothstep(.86, .99, e));
}
vec3 lit(vec3 alb, vec3 N, vec3 P, float ao, float sh) { return alb * (uSunCol * max(dot(N, uSun), 0.) * sh + ambient(N) * ao); }
`;

const GROUND = `
uniform sampler2DArray uGroundC, uGroundN;
vec3 mat(int i, vec2 uv) { return texture(uGroundC, vec3(uv, float(i))).rgb; }
vec3 matN(int i, vec2 uv) { vec3 n = texture(uGroundN, vec3(uv, float(i))).rgb; return vec3(n.xy * 2. - 1., n.z); }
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

/* A tree: one card that always faces the viewer (the camera, or the sun when shadows are drawn). */
const TREE_IN = `
layout(location=0) in vec4 iAt;        // place, height
layout(location=1) in float iS;
layout(location=2) in vec4 iKind;      // picture, view and side, two tints
uniform mat4 uVP; uniform vec3 uEye; uniform vec4 uToSun; uniform vec4 uKinds[12]; uniform float uGrow;
out vec2 vT; flat out vec3 vPic; flat out vec4 vTint; out vec3 vP; flat out vec3 vR, vU, vF; flat out vec3 vC; flat out float vH;
void main() {
  vec2 c = vec2((gl_VertexID & 1) == 0 ? -.5 : .5, gl_VertexID < 2 ? -.5 : .5);
  int layer = int(iKind.x * 255. + .5), view = int(iKind.y * 255. + .5);
  vec4 k = uKinds[layer];              // height of the tree in its picture, height of the picture, its shape, how many views side by side
  float h = iAt.w * (uGrow > -1e5 ? smoothstep(0., 60., uGrow - iS) : 1.), m = h / k.x;
  vec3 mid = iAt.xyz + vec3(0., h * .5, 0.), F = uToSun.w > .5 ? uToSun.xyz : normalize(uEye - mid), R = normalize(vec3(F.z, 0., -F.x)), U = cross(F, R);
  float el = degrees(asin(clamp(F.y, -1., 1.))), e = clamp(el < 30. ? (el - 8.) / 22. : 1. + (el - 30.) / 26., 0., 2.);
  float flip = view > 3 ? -1. : 1.;
  vP = mid + (R * c.x * k.z + U * c.y) * k.y * m;
  vT = vec2(c.x * flip + .5, .5 - c.y); vPic = vec3(mod(float(view), k.w), float(layer), k.w); vTint = vec4(iKind.z * 2., iKind.w * 2., min(floor(e), 1.), e - min(floor(e), 1.));
  vR = R * flip; vU = U; vF = F; vC = mid; vH = h;
  gl_Position = h < .05 ? vec4(3., 3., 3., 1.) : uVP * vec4(vP, 1.);
}`;
const TREE_PIC = `
uniform sampler2DArray uTreeC, uTreeN;
in vec2 vT; flat in vec3 vPic; flat in vec4 vTint; in vec3 vP; flat in vec3 vR, vU, vF; flat in vec3 vC; flat in float vH;
vec3 cell(float row) { vec2 q = clamp(vT, .004, .996); return vec3((vPic.x + q.x) / vPic.z, (row + q.y) / 3., vPic.y); }
`;

export const S = {
  /* ---- what the sun sees ---- */
  landDepth: [`${HEAD}layout(location=0) in vec3 aP; uniform mat4 uVP; void main() { gl_Position = uVP * vec4(aP, 1.); }`, `${HEAD}void main() {}`],
  partDepth: [`${HEAD}${INST_IN} void main() { float k = progress(); gl_Position = k <= 0. ? vec4(3., 3., 3., 1.) : uVP * vec4(place(k), 1.); }`, `${HEAD}void main() {}`],
  treeDepth: [`${HEAD}${TREE_IN}`, `${HEAD}${TREE_PIC} void main() { if (mix(texture(uTreeC, cell(vTint.z)).a, texture(uTreeC, cell(vTint.z + 1.)).a, vTint.w) < .36) discard; }`],

  /* ---- the land ---- */
  land: [`${HEAD}
layout(location=0) in vec3 aP; layout(location=1) in vec4 aN; layout(location=2) in vec4 aC; layout(location=3) in vec2 aS;
uniform mat4 uVP; out vec3 vP; out vec4 vN; out vec4 vK; out vec2 vS;
void main() { vP = aP; vN = aN; vK = aC; vS = aS; gl_Position = uVP * vec4(aP, 1.); }`,
  `${HEAD}${AIR}${LIGHT}${GROUND}
in vec3 vP; in vec4 vN; in vec4 vK; in vec2 vS; out vec4 o;
uniform sampler2D uFarm; uniform vec4 uTurn; uniform vec3 uVeg, uDry; uniform float uFront;
void main() {
  vec3 N = normalize(vN.xyz); float ao = vN.w, dist = length(uCam - vP), at = abs(vS.y);
  vec2 p = vP.xz;
  vec4 n1 = texture(uNoise, p / 760.), n2 = texture(uNoise, p / 171. + .3), n3 = texture(uNoise, p / 37.);
  float mixA = smoothstep(.36, .64, n2.r), fine = 1. - smoothstep(260., 900., dist);

  // rough grass: green where it is damp, straw where it is dry
  float arid = mix(.62, 1., smoothstep(1250., 1900., vS.x));
  vec3 meadow = mix(mat(0, p / 24.), mat(0, p.yx / 61.), mixA) * vec3(.50, .84, 1.25), turf = mix(mat(1, p / 9.), mat(1, p.yx / 27.), .45) * mix(vec3(.27, .41, .32), vec3(.40, .41, .27), arid), straw = mix(mat(2, p / 8.), mat(2, p.yx / 23.), .4) * mix(vec3(.50, .49, .47), vec3(.66, .56, .43), arid);
  meadow *= mix(vec3(1.), vec3(1.22, .98, .78), arid);
  float dry = smoothstep(.50, .72, n1.r * .55 + n2.r * .3 + n3.r * .15 + uDry.x + arid * .16);
  vec3 wild = mix(mix(turf, meadow, smoothstep(.3, .7, n2.g + (n3.r - .5) * .4)), straw, dry * .72) * uVeg;

  { float t1 = texture(uNoise, p / 11.).r, t2 = texture(uNoise, p.yx / 4.3 + .4).r, near = 1. - smoothstep(120., 700., dist); wild *= mix(1., mix(.70, 1.24, smoothstep(.30, .70, t1 * .4 + t2 * .6)), .80 * near + .06); wild = mix(wild, wild * vec3(1.14, 1.0, .84), smoothstep(.50, .72, t1) * .4); wild = mix(vec3(dot(wild, vec3(.3, .6, .1))), wild, .84); }

  // tilled land: the drawn holdings, with the grain of real soil and leaves over them
  vec2 fq = vec2(uTurn.x * p.x + uTurn.y * p.y, -uTurn.y * p.x + uTurn.x * p.y) / uTurn.z;
  vec3 farm = texture(uFarm, fq).rgb; float g = dot(farm, vec3(.3, .6, .1));
  float leafy = smoothstep(.0, .035, farm.g - farm.r * .92), grain = mix(dot(mat(4, p / 5.5), vec3(.3, .6, .1)) / .136, dot(mix(mat(1, p / 5.), mat(1, p.yx / 13.), .5), vec3(.3, .6, .1)) / .253, leafy);
  farm *= mix(1., grain, .85 * fine) * mix(.80, 1.20, n2.r) * mix(vec3(1.), uVeg, leafy) * mix(.9, 1.1, n3.r);
  farm = mix(farm, farm * vec3(1.25, 1.05, .8), (n1.g - .5) * .9 + uDry.y);

  // under trees; bare earth; the river's sand; rock where it is steep
  vec3 woods = mix(meadow, turf, .4) * vec3(.52, .58, .55) * uVeg;
  vec3 dirt = mix(mat(3, p / 26.), mat(3, p.yx / 71.), mixA * .7) * vec3(.94, 1.12, 1.46), sand = mix(mat(7, p / 34.), mat(7, p.yx / 90.), .5) * vec3(1.04, 1.02, .96) * mix(.86, 1.1, n2.r);
  float slope = 1. - N.y, steep = smoothstep(.16, .32, slope + (n3.r - .5) * .12);
  vec3 rock = mix(mat(5, p / 46.), mat(5, p.yx / 121.), .35) * vec3(.86, 1.02, 1.75);
  vec3 blend = abs(N); blend /= blend.x + blend.z + 1e-4;
  vec2 wx = vec2(p.y, vP.y), wz = vec2(p.x, vP.y);
  vec3 f1 = mat(6, wx / 17.) * blend.x + mat(6, wz / 17.) * blend.z, f2 = mat(6, wx.yx / vec2(43., 61.) + .3) * blend.x + mat(6, wz.yx / vec2(43., 61.) + .3) * blend.z, f3 = mat(5, wx / 29.) * blend.x + mat(5, wz / 29.) * blend.z;
  float crack = texture(uNoise, wx / vec2(37., 90.) + .2).r * blend.x + texture(uNoise, wz / vec2(37., 90.) + .2).r * blend.z, bed = texture(uNoise, vec2((p.x + p.y) / 420., vP.y / 31.)).r;
  vec3 face = mix(sqrt(f1 * f2), f3 * vec3(.62, .60, .56), .42) * vec3(.98, 1.34, 2.15) * mix(.80, 1.10, smoothstep(.28, .62, crack));
  float yb = vP.y + (texture(uNoise, p / 330.).r - .5) * 16. + p.x * .013 - p.y * .008; vec4 b1 = texture(uNoise, vec2(.37, yb / 74.)), b2 = texture(uNoise, vec2(.71 + p.x / 2600., yb / 21.)), b3 = texture(uNoise, vec2((p.x + p.y) / 160., yb / 6.4));
  float beds = b1.r * .5 + b2.r * .5; face *= mix(vec3(.66, .55, .47), vec3(1.30, 1.22, 1.10), smoothstep(.36, .60, beds)); face *= mix(vec3(1.), vec3(1.03, .84, .72), smoothstep(.56, .70, b2.g) * .8) * mix(.80, 1.10, smoothstep(.40, .52, b3.r)) * mix(.92, 1.06, bed);
  face = mix(face, turf * vec3(1.05, .95, .9), smoothstep(.56, .72, n3.r * .5 + crack * .5) * smoothstep(.72, .5, slope) * .8);

  vec4 k = vK; float edge = (n3.r - .5) * .5 + (n2.a - .5) * .2;
  k = clamp((k - .5 + edge * vec4(.7, .8, .6, .6)) * 2.2 + .5, 0., 1.);
  dirt = mix(dirt, vec3(.36, .235, .135) * mix(.85, 1.15, n2.r), .72 * smoothstep(250., 1100., dist));
  vec3 alb = mix(wild, farm, k.x);
  alb = mix(alb, woods, k.y * .85);
  alb = mix(alb, rock, steep * (1. - k.x) * .8);
  alb = mix(alb, sand, k.w);
  alb = mix(alb, dirt, k.z * (1. - smoothstep(.2, .36, slope) * .6));
  float cutFace = smoothstep(.17, .30, slope) * (1. - smoothstep(95., 150., at)) * smoothstep(.2, .5, vK.z + step(at, 90.) * .6) * step(at, 500.), crag = max(cutFace, smoothstep(.20, .40, slope + (n3.r - .5) * .10) * (1. - k.x));
  alb = mix(alb, face, crag);
  // grass takes the verge back behind the finished road
  float verge = smoothstep(20., 27., at + (n3.r - .5) * 9.) * (1. - smoothstep(40., 60., at)) * smoothstep(0., 260., uFront - vS.x) * (1. - cutFace);
  alb = mix(alb, mix(turf, straw, .35 + .4 * n3.g) * uVeg, verge * .85 * step(at, 100.));
  // damp ground by the water
  float above = vS.x < 1500. ? vP.y + 57. : vP.y + 2.2; alb *= 1. - .45 * (1. - smoothstep(-.2, 3.4, above + (n3.r - .5) * .8)) * step(above, 6.) * step(-9., above);

  // the ground's own relief
  vec3 d1 = matN(0, p / 24.), d2 = k.x > .5 ? matN(4, p / 5.5) : matN(5, p / 46.);
  vec2 bump = d1.xy * .35 + d2.xy * mix(.35, .9, steep) + (n2.gb - .5) * .5;
  vec3 M = normalize(N + vec3(bump.x, 0., bump.y) * fine * .8);
  { vec4 a1 = texture(uNoise, vec2(p.y / 260., vP.y / 760. + .1)) * blend.x + texture(uNoise, vec2(p.x / 260., vP.y / 760. + .1)) * blend.z, a2 = texture(uNoise, vec2(p.y / 83., vP.y / 340.)) * blend.x + texture(uNoise, vec2(p.x / 83., vP.y / 340.)) * blend.z;
    float fl = (a1.g - .5) * 1.5 + (a2.g - .5) * 1.0, le = (texture(uNoise, vec2((p.x + p.y) / 620., vP.y / 96.)).b - .5) * .8 + ((b2.b - .5) * 1.1 + (b3.b - .5) * .7 * fine);
    M = normalize(M + (normalize(vec3(-N.z, 0., N.x) + 1e-4) * fl + vec3(0., le, 0.)) * crag * 1.25); ao *= 1. - crag * .45 * smoothstep(.0, .35, abs(fl)); }
  ao *= mix(1., d2.z, .55 * fine);
  float sh = sunlight(vP, N);
  vec3 V = (uCam - vP) / dist, c = lit(alb, M, vP, ao, sh);
  c += alb * uSunCol * pow(max(dot(-V, uSun), 0.), 5.) * .30 * sh * (1. - k.z) * vec3(1.1, 1.05, .5);          // leaves and grass let light through
  o = seal(air(c, vP), 0.);
}`],

  /* ---- trees ---- */
  tree: [`${HEAD}${TREE_IN}`, `${HEAD}${AIR}${LIGHT}${TREE_PIC}
uniform vec3 uVeg; out vec4 o;
void main() {
  vec4 a = texture(uTreeC, cell(vTint.z)), b = texture(uTreeC, cell(vTint.z + 1.)), t = mix(a, b, vTint.w);
  float near = 1. - smoothstep(.0, 3., log2(max(fwidth(vT.y) * 256., 1.)));
  float cov = clamp((t.a - mix(.26, .42, near)) / max(fwidth(t.a), .08) + .5, 0., 1.);
  if (cov < (uRaw > .5 ? .5 : .06)) discard;
  vec3 col = (a.rgb * a.a * (1. - vTint.w) + b.rgb * b.a * vTint.w) / max(a.a * (1. - vTint.w) + b.a * vTint.w, .02);
  vec3 q = mix(texture(uTreeN, cell(vTint.z)).rgb, texture(uTreeN, cell(vTint.z + 1.)).rgb, vTint.w);
  vec2 n = q.xy * 2. - 1.; vec3 N = normalize(vR * n.x + vU * n.y + vF * sqrt(max(1. - dot(n, n), .05)));
  float open = smoothstep(.04, .86, q.z * 1.12), up = 1. - vT.y;
  vec3 flower = vec3(1.9, .42, .95);
  col *= vec3(.72, .86, .62) * mix(vec3(1.16, 1.0, .74), vec3(.76, .98, .92), clamp((vTint.y - .87) * 3.2, 0., 1.)) * (.55 + .6 * vTint.x) * uVeg;
  { float l = dot(col, vec3(.3, .6, .1)), one = fract(sin(dot(floor(vC.xz * .5), vec2(12.9898, 78.233))) * 43758.5453), turn = smoothstep(.40, .66, texture(uNoise, vC.xz / 340.).r * .62 + one * .38);
    col = mix(col, l * vec3(1.02, .98, .52), .34); col = mix(col, l * mix(vec3(1.55, 1.10, .42), vec3(1.72, .86, .34), step(.72, one)), turn * .62); }
  if (vTint.x > 1.4) col = mix(col, vec3(.42, .045, .16), smoothstep(.45, .62, texture(uNoise, vT * .9 + vC.xz * .13).a) * smoothstep(.35, .6, up));   // bougainvillea in the median
  float sh = sunlight(vC + uSun * vH * .55 + vec3(0., (up - .5) * vH * .6, 0.), vec3(0.));
  float nl = max(dot(N, uSun) * .78 + .22, 0.); vec3 V = normalize(uCam - vP);
  float through = pow(max(dot(-V, uSun), 0.), 3.) * .85 + .10;
  vec3 c = col * (uSunCol * sh * (nl * mix(.16, 1.16, open) + through * vec3(1.15, 1.1, .45) * open) + ambient(normalize(N + vec3(0., .5, 0.))) * mix(.30, 1.22, open) * mix(.62, 1., up));
  o = seal(air(c, vP), cov);
}`],

  /* ---- parts ---- */
  part: [`${HEAD}${INST_IN}
out vec3 vP, vN, vL, vM0; flat out vec3 vS; flat out vec3 vC; flat out int vM; out float vK, vAo; flat out float vR;
void main() {
  float k = progress();
  vec3 w = place(k);
  vP = w; vN = rot(iQuat, aN); vM0 = aN; vL = aV * iSize; vS = iSize; vC = pow(iCol.rgb, vec3(2.2)); vM = int(iCol.a * 255. + .5); vK = k;
  vAo = mix(1., smoothstep(-.6, .1, aV.y), iBld.w);
  vR = fract(sin(dot(iPos.xz, vec2(12.9898, 78.233))) * 43758.5453);
  gl_Position = k <= 0. ? vec4(3., 3., 3., 1.) : uVP * vec4(w, 1.);
}`,
  `${HEAD}${AIR}${LIGHT}${GROUND}
in vec3 vP, vN, vL, vM0; flat in vec3 vS; flat in vec3 vC; flat in int vM; in float vK, vAo; flat in float vR; out vec4 o;
uniform float uBoxy;
float h1(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main() {
  vec3 N = normalize(vN), alb = vC, V = normalize(uCam - vP), l0 = abs(vM0), em = vec3(0.);
  vec2 face = l0.x > l0.y && l0.x > l0.z ? vL.zy : l0.y > l0.z ? vL.xz : vL.xy, wide = l0.x > l0.y && l0.x > l0.z ? vS.zy : l0.y > l0.z ? vS.xz : vS.xy;
  float ao = vAo, glow = 0., gloss = 0., rough = 5., f0 = .06, side = step(abs(N.y), .5);
  if (vM == 0 || vM == 3) {                                   // concrete and plaster: real grain, stains that run down from the top
    vec2 uv = face / 5.2 + vR * 7.; vec3 m = mix(mat(10, uv), mat(10, uv * .31 + .4), .4) / vec3(.092, .083, .074), b = matN(10, uv);
    float streak = texture(uNoise, vec2((abs(N.x) > .5 ? vP.z : vP.x) / 11., vP.y / 90. + vR)).a, top = exp(-max(wide.y * .5 - face.y, 0.) / 3.5);
    float amount = vM == 3 ? .30 : .62;
    alb *= mix(vec3(1.), clamp(m, .45, 1.6), amount) * (1. - side * (streak * .22 + top * smoothstep(.5, .8, streak) * .30));
    alb *= mix(.86, 1.04, texture(uNoise, vP.xz / 60. + vP.y / 80.).r + .2);
    N = normalize(N + (abs(vM0.y) > .5 ? vec3(b.x, 0., b.y) : vec3(b.x * .7 * step(.5, abs(N.z)), b.y, b.x * .7 * step(.5, abs(N.x)))) * .10);
    if (vM == 0 && side > .5) { vec2 j = abs(fract(vec2(face.x / 3.6, (face.y + wide.y * .5) / 2.7)) - .5) * vec2(3.6, 2.7), w = fwidth(face) * 1.2 + .02; alb *= 1. - .20 * max(1. - smoothstep(0., w.x + .03, .5 * 3.6 - j.x), 1. - smoothstep(0., w.y + .03, .5 * 2.7 - j.y)) * (1. - smoothstep(.2, .8, w.x)); }
  }
  if ((vM == 3 || vM == 10) && vM0.y > .5) {                               // a flat roof: whitewash and grime, darker along the parapet
    vec2 e = wide * .5 - abs(face); alb = mix(vec3(.30, .28, .25), vec3(.44, .42, .38), step(.45, vR)) * mix(.62, 1.15, texture(uNoise, vP.xz / 13. + vR).r); ao *= 1. - .35 * exp(-min(e.x, e.y) / .8);
  }
  if (vM == 3 && side > .5) {                                 // a wall with windows, shades over them, balconies on some floors
    vec2 u = vec2(face.x + wide.x * .5, face.y + wide.y * .5), cell = vec2(wide.x / max(floor(wide.x / 3.3 + .5), 1.), 3.25), q = u / cell, id = floor(q), f = fract(q) * cell; float w = fwidth(u.x) + fwidth(u.y);
    float r = h1(id + vR * 91.), kind = h1(vec2(id.x, vR * 37.)), ground = 1. - step(1., id.y), roof = step(wide.y - 1.1, u.y);
    vec2 lo = ground > .5 ? vec2(.35, .1) : kind > .74 ? vec2(.45, .15) : vec2(.95, 1.0), hi = ground > .5 ? vec2(cell.x - .35, 2.6) : vec2(cell.x - lo.x, 2.45);
    float inside = smoothstep(lo.x - w * .5, lo.x + w * .5, f.x) * (1. - smoothstep(hi.x - w * .5, hi.x + w * .5, f.x)) * smoothstep(lo.y - w * .5, lo.y + w * .5, f.y) * (1. - smoothstep(hi.y - w * .5, hi.y + w * .5, f.y)) * (1. - roof);
    float shade = smoothstep(hi.y - .1, hi.y + .05, f.y) * (1. - smoothstep(hi.y + .3, hi.y + .5, f.y)) * step(lo.x - .25, f.x) * step(f.x, hi.x + .25) * (1. - roof);
    vec3 glass = ground > .5 ? mix(vec3(.10, .09, .08), h1(id + 3.1) > .5 ? vec3(.16, .17, .19) : vec3(.10, .16, .22), step(.35, r)) : vec3(.020, .026, .032);
    float under = inside * smoothstep(hi.y - .9, hi.y, f.y);
    alb = mix(alb * (1. + shade * .12), glass, inside * .95); ao *= 1. - under * .45 - .25 * (1. - inside) * smoothstep(lo.y, lo.y - .35, f.y) * step(kind, .74);
    gloss = inside * (1. - ground) * .9; rough = 1.5;
    float on = inside * step(r, ground > .5 ? .6 : .34) * smoothstep(.35, .9, uNight); em += mix(vec3(1., .52, .20), vec3(.95, .80, .58), h1(id + vR * 7.)) * on * (.18 + .5 * r) * (.55 + .45 * smoothstep(lo.y, hi.y, f.y)); glow += on * .22;
  }
  if (vM == 10 && side > .5) {                                // a glass front: panes between thin bars, a solid band at each floor, every pane a hair out of true
    vec2 u = vec2(face.x + wide.x * .5, face.y + wide.y * .5), cell = vec2(wide.x / max(floor(wide.x / 1.55 + .5), 1.), 3.9), q = u / cell, id = floor(q), f = fract(q) * cell; float w = fwidth(u.x) + fwidth(u.y), far = smoothstep(.3, 1.3, w), roof = step(wide.y - .9, u.y);
    float bar = (1. - smoothstep(.05, .05 + w, min(f.x, cell.x - f.x))) * (1. - far), band = 1. - smoothstep(.85 - w * .5, .85 + w * .5, f.y), r = h1(id + vR * 53.);
    alb = mix(mix(vec3(.016, .026, .031), vec3(.055, .060, .058), step(.72, r) * (1. - far)), vec3(.075, .098, .105), band * .85); alb = mix(alb, vec3(.36, .37, .37), max(bar * .9, roof));
    N = normalize(N + (vec3(h1(id + 2.), h1(id + 5.), h1(id + 9.)) - .5) * .045 * (1. - far)); gloss = (1. - max(bar, roof)) * mix(1., .55, band); rough = 1.2; f0 = .34;
    float on = (1. - band) * (1. - bar) * step(r, .3) * smoothstep(.35, .9, uNight); em += mix(vec3(1., .66, .34), vec3(.92, .90, .80), h1(id + vR * 7.)) * on * (.16 + .5 * r); glow += on * .2;
  }
  if (vM == 1) { em += vec3(1., .70, .36) * uNight * 6.; glow += uNight; }
  if (vM == 4) { gloss = .35; rough = 4.; alb *= .85 + .3 * texture(uNoise, vL.xy / 6. + vR).a; }
  if (vM == 7) { gloss = .1; }
  if (vM == 9) {                                              // a road sign: sheeting in panels, a bright edge, a little dust from below
    vec2 e = wide * .5 - abs(face); float w = fwidth(face.x) + .004, seam = min(abs(fract(face.y / 1.22 + .5) - .5) * 1.22, 9.);
    alb *= mix(.94, 1.05, texture(uNoise, face / 9. + .3).r) * (1. - .10 * (1. - smoothstep(0., w * 1.4, seam)));
    alb = mix(alb, vec3(.20, .19, .16), .10 * exp(-(face.y + wide.y * .5) / 1.6) * texture(uNoise, vec2(face.x / 5., .3)).a);
    alb = mix(vec3(.55, .57, .58), alb, smoothstep(.02, .05, min(e.x, e.y))); gloss = .16; rough = 5.;
  }
  if (vM == 8) { gloss = .5; rough = 2.5; float rib = abs(fract(face.x / .9) - .5); if (abs(N.y) < .95) { alb *= .9 + .2 * smoothstep(.1, .4, rib); } alb *= mix(.82, 1.05, texture(uNoise, vP.xz / 14.).a); if (N.y > .5 && wide.y > 30.) { float k = fract(face.y / 9.) * 9.; alb = mix(alb, vec3(.42, .45, .45), smoothstep(.0, .1, k) * (1. - smoothstep(1.1, 1.2, k)) * smoothstep(.12, .2, abs(face.x) / wide.x) * (1. - smoothstep(.36, .42, abs(face.x) / wide.x))); } if (side > .5) alb *= 1. - .22 * exp(-(face.y + wide.y * .5) / 1.2) - .12 * smoothstep(.5, .8, texture(uNoise, vec2((abs(N.x) > .5 ? vP.z : vP.x) / 9., vP.y / 70. + vR)).a); }     // profiled sheet, with clear strips in the roof and dirt off the yard
  float fresh = 1. - smoothstep(.45, 1., vK);
  float sh = sunlight(vP, normalize(vN));
  vec3 c = lit(alb, N, vP, ao, sh), r = reflect(-V, N);
  if (vM == 2 && N.y > .5) {
    vec2 g = ((texture(uNoise, vP.xz / 60. + uMist.w * .004).gb - .5) + (texture(uNoise, vP.zx / 13. - uMist.w * .006).gb - .5) * .6) * .035;
    vec3 n = normalize(vec3(g.x, 1., g.y)); r = reflect(-V, n);
    float fr = .035 + .965 * pow(1. - max(dot(n, V), 0.), 5.);
    c = mix(vec3(.030, .078, .074) * (ambient(vec3(0., 1., 0.)) + uSunCol * .35 * sh), sky(vec3(r.x, abs(r.y), r.z), 2.), fr) + uSunCol * pow(max(dot(r, uSun), 0.), 340.) * 1.6 * sh;
  } else if (gloss > 0.) {
    float fr = gloss * (f0 + (1. - f0) * pow(1. - max(dot(N, V), 0.), 5.));
    c += (sky(vec3(r.x, abs(r.y) * .9 + .06, r.z), rough) * mix(.35, 1., step(0., r.y))) * fr * ao + uSunCol * pow(max(dot(r, uSun), 0.), mix(300., 18., rough / 5.)) * gloss * 1.2 * sh;
  }
  c = mix(c, vec3(.02, .40, .14) * (uSunCol * .5 + ambient(N)) * 1.2, fresh * .02);
  o = seal(air(c, vP) + em, clamp(glow, 0., 1.));
}`],

  /* ---- what is not built yet: the design itself, standing in the valley as lines of light ---- */
  ghost: [`${HEAD}${INST_IN}
uniform float uTaper;
out vec3 vL; flat out vec3 vS; flat out vec3 vM0; flat out float vOrder, vLeft; out float vTall;
void main() {
  vec3 w = rot(iQuat, aV * iSize) + iPos;
  vL = aV * iSize; vS = iSize; vM0 = aN; vTall = mix(1., uTaper, aV.y + .5); vOrder = clamp((-iPos.z - 300.) / 940., 0., 1.); vLeft = 1. - smoothstep(.0, .55, progress());
  gl_Position = iBld.x > -2.0 || iBld.x < -5. || max(iSize.x, iSize.z) < .2 ? vec4(3., 3., 3., 1.) : uVP * vec4(w, 1.);
}`,
  `${HEAD}
in vec3 vL; flat in vec3 vS; flat in vec3 vM0; flat in float vOrder, vLeft; in float vTall; out vec4 o; uniform vec4 uInk; uniform float uDraw, uBoxy;
void main() {
  vec3 l0 = abs(vM0); vec2 face = l0.x > l0.y && l0.x > l0.z ? vL.zy : l0.y > l0.z ? vL.xz : vL.xy, wide = l0.x > l0.y && l0.x > l0.z ? vec2(vS.z * vTall, vS.y) : l0.y > l0.z ? vS.xz * vTall : vec2(vS.x * vTall, vS.y);
  vec2 e = wide * .5 - abs(face), w = fwidth(face) + 1e-4; float ln = max(1. - smoothstep(w.x * .5, w.x * 1.5, e.x), 1. - smoothstep(w.y * .5, w.y * 1.5, e.y));
  if (uBoxy < .5) ln = .72;
  float seen = smoothstep(0., .05, uDraw * 1.06 - vOrder), pen = exp(-abs(uDraw * 1.06 - vOrder) * 34.) * step(uDraw, .999);
  float a = (ln * (.85 + pen) + .035) * seen * vLeft * uInk.a; if (a < .004) discard;
  o = vec4(uInk.rgb, clamp(a, 0., 1.));
}`],

  /* ---- ribbons: carriageways, ramps, banks, rails ---- */
  ribbon: [`${HEAD}
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aU;
uniform mat4 uVP; out vec3 vP, vN; out vec4 vU;
void main() { vP = aP; vN = aN; vU = aU; gl_Position = uVP * vec4(aP, 1.); }`,
  `${HEAD}${AIR}${LIGHT}${GROUND}
in vec3 vP, vN; in vec4 vU; out vec4 o;
uniform float uClock, uFront, uLampFrom, uWet; uniform vec3 uVeg;
float line(float x, float c, float w) { float f = fwidth(x); return clamp((w - abs(x - c)) / max(f, 1e-4) + .5, 0., 1.) * min(1., 2. * w / max(f, 1e-4)); }
float dash(float v, float a, float b) { float f = fract(v / a); float w = fwidth(v) / a; return smoothstep(0., w, f) * (1. - smoothstep(b, b + w, f)); }
void main() {
  int st = int(vU.z + .5);
  if (vU.w > uClock || (st == 9 && vU.x > 27.4 && abs(vU.y - 3008.) < 8.9)) discard;       // (the second: the way in to the underpass)
  vec3 N = normalize(vN), V = normalize(uCam - vP), alb;
  float u = vU.x, v = vU.y, ao = 1., glow = 0., green = 0., sh = sunlight(vP, N), au = abs(u), gloss = 0.;
  vec3 em = vec3(0.); vec2 p = vP.xz;
  vec4 n2 = texture(uNoise, p / 90.), n3 = texture(uNoise, vec2(u / 7., v / 130.));
  vec3 conc = mix(mat(10, vec2(v, vP.y + u) / 5.), mat(10, vec2(v, vP.y + u) / 17.), .4) / vec3(.092, .083, .074);
  float grit = dot(mix(mat(9, vec2(u, v) / 9.), mat(9, vec2(v, u) / 23.), .4), vec3(.333)); vec3 tar = vec3(.088, .089, .092) * clamp(grit / .125, .55, 1.5) * mix(.84, 1.14, n2.r);
  bool top = N.y > .5;
  alb = vec3(.33, .32, .295) * mix(vec3(1.), clamp(conc, .5, 1.5), .7) * mix(.80, 1.10, n2.r) * (1. - .16 * smoothstep(.45, .75, n3.a));
  if (st >= 10 && st < 14) {
    float lead = st == 10 ? 84. : st == 11 ? 52. : st == 12 ? 26. : 0.;
    if (v > uFront + lead) discard;
    float near = uFront + lead - v;
    if (st == 10) alb = mat(3, vec2(u, v) / 14.) * vec3(1.25, 1.42, 1.65);
    if (st == 11) alb = mix(mat(8, vec2(u, v) / 3.), mat(8, vec2(v, u) / 9.), .5) * vec3(2.5, 2.35, 2.1);
    if (st == 12) alb = tar * .72;
    if (st == 13) {
      alb = tar * 1.05; gloss = 1.;
      if (top) {
        float wheel = exp(-pow((abs(au - 5.2) - .82) / .34, 2.)) + exp(-pow((abs(au - 9.3) - .82) / .34, 2.)) + exp(-pow((abs(au - 13.4) - .82) / .34, 2.)), oil = exp(-pow((au - 5.2) / .4, 2.)) + exp(-pow((au - 9.3) / .4, 2.)) + exp(-pow((au - 13.4) / .4, 2.));
        alb *= 1. + .13 * wheel - .14 * oil * (.5 + n3.r); alb *= .94 + .12 * smoothstep(14.9, 15.6, au) * n3.a + .06 * n3.r;
        float off = abs(v - 1700.), way = max(1. - step(59., off), step(268., off) * step(off, 380.));                    // broken where a lane runs beside it, at the interchange
        float mark = line(au, 3.15, .10) + line(au, 15.5, .10) * mix(1., dash(v, 6., .5), way) + (line(au, 7.3, .085) + line(au, 11.4, .085)) * dash(v, 9., .34);
        alb = mix(alb, vec3(.60, .60, .57) * (.86 + .2 * n3.a), clamp(mark, 0., 1.) * .9);
      }
      em += vec3(1., .56, .14) * (1. - smoothstep(0., .5, near)) * .9;
    }
    green = 1. - smoothstep(0., .5, near);
    if (st == 12) gloss = .7;
  } else if (st == 2 || st == 7 || st == 3 || st == 4) {
    alb = tar * (st == 7 ? 1.5 : st == 4 ? 1.7 : 1.15); gloss = .8;
    if (top && st == 2) alb = mix(alb, vec3(.58), clamp(line(u, 0., .10) * dash(v, 8., .4) + line(au, 7.9, .09) * mix(1., dash(v, 6., .5), mix(1. - step(50., v), max(1. - step(66., abs(v - 270.)), step(258., abs(v - 270.))), step(-1., vU.w))), 0., 1.) * .85);
    if (top && st == 7) alb = mix(alb, vec3(.5), clamp(line(u, 0., .08) * dash(v, 8., .4), 0., 1.) * .6);
    if (top && st == 3) alb = mix(alb, vec3(.58), line(au, 3.85, .10) * .85);
    if (!top) { alb = vec3(.40, .385, .355) * clamp(conc, .5, 1.5); gloss = 0.; }
  } else if (st == 5) alb = mix(mat(8, p / 2.4), mat(8, p.yx / 7.), .4) * vec3(2.3, 2.15, 1.95) * mix(.8, 1.1, n2.r);
  else if (st == 17) { alb = mix(tar * 1.2, vec3(.56), dash(v - au * 1.3 + 40., 4.6, .34) * .82); gloss = .8; }          // the painted nose between two roads that part
  else if (st == 6) { alb = vec3(.20, .17, .15); gloss = 1.; }
  else if (st == 9) {                                        // the bank: raw earth ahead of the works, grass behind them
    vec3 raw = mix(mat(3, p / 21.), mat(3, p.yx / 57.), .5) * vec3(1.08, 1.20, 1.42), turf = mix(mat(1, p / 8.) * vec3(.27, .41, .32), mat(2, p / 7.) * .5, .35 + .4 * n2.g) * uVeg;
    alb = mix(raw, turf, smoothstep(40., 330., uFront - v + (n2.r - .5) * 120.) * smoothstep(17.2, 19.5, au + (n2.a - .5) * 1.5)); ao = .92;
    if (au < 3.) alb = mix(alb, turf * .8, smoothstep(30., 160., uFront - v));
  } else if (st == 15) { alb = mix(vec3(.27, .255, .235) * clamp(conc, .5, 1.5), mat(3, p / 12.) * vec3(1.25, 1.45, 1.8), .30 + .4 * n2.r); }
  else if (st == 16) { alb = mix(mat(1, p / 5.) * vec3(.27, .41, .32) * uVeg, mat(4, p / 4.) * vec3(.9, 1.05, 1.3), smoothstep(.35, .65, n2.r)); alb = mix(mat(3, p / 14.) * vec3(1.08, 1.2, 1.42), alb, smoothstep(10., 90., uFront - v)); }
  else if (st == 14) { alb = vec3(.36, .375, .385) * (.85 + .3 * n3.a); gloss = .5; if (v > uFront - 30.) discard; }
  if (st < 8 && vU.w > -1.) { float lead = uClock - vU.w; green = max(green, (1. - smoothstep(0., .006, lead)) * .9); em += vec3(1., .56, .14) * (1. - smoothstep(0., .0035, lead)) * .7 * step(vU.w, 90.); }
  float wet = uWet * gloss * smoothstep(.35, .75, n2.r + n3.r * .4);
  alb *= 1. - .45 * wet;
  if (top && uNight > 0. && (v > uLampFrom || (v > 338. && v < 1222.)) && st == 13) {      // pools of lamp light on the carriageway
    float m = mod(v - uLampFrom, 44.) - 22.; m = 22. - abs(m);
    em += alb * vec3(1., .66, .34) * exp(-m * m / 130.) * exp(-pow((au - 7.5) / 9., 2.)) * uNight * 2.6;
  }
  vec3 c = lit(alb, N, vP, ao, sh);
  if (gloss > 0. && top) {
    vec2 g = (texture(uNoise, vec2(u / 3., v / 9.)).gb - .5) * mix(.05, .015, wet); vec3 n = normalize(N + vec3(g.x, 0., g.y)), r = reflect(-V, n);
    float fr = (.03 + .97 * pow(1. - max(dot(n, V), 0.), 5.)) * mix(.15, 1., wet) * gloss;
    c += sky(vec3(r.x, abs(r.y) + .01, r.z), mix(5.5, 2.5, wet)) * fr + uSunCol * pow(max(dot(r, uSun), 0.), mix(22., 180., wet)) * mix(.035, .7, wet) * sh * gloss;
  }
  c = mix(c, vec3(.62, .30, .05) * (uSunCol + ambient(N)), green * .85);
  o = seal(air(c, vP) + em, clamp(green * .25 + glow, 0., 1.));
}`],

  /* ---- the river ---- */
  water: [`${HEAD}layout(location=0) in vec4 aP; uniform mat4 uVP; uniform float uLevel; out vec3 vP; out vec2 vU; void main() { vP = vec3(aP.x, uLevel, aP.y); vU = aP.zw; gl_Position = uVP * vec4(vP, 1.); }`,
  `${HEAD}${AIR}${LIGHT}
in vec3 vP; in vec2 vU; out vec4 o; uniform float uLevel2; uniform sampler2D uMirror; uniform float uMirrorK; uniform vec2 uSize;
void main() {
  vec3 v = uCam - vP; float d = length(v); vec3 V = v / d; vec2 p = vP.xz; float t = uMist.w;
  vec2 flow = vec2(vU.x, vU.y - t * 1.1);
  vec4 a = texture(uNoise, flow / 74.), b = texture(uNoise, flow.yx / 23. + t * .008), e = texture(uNoise, flow / 7.3 - t * .02);
  float calm = smoothstep(.35, .7, texture(uNoise, p / 300. + t * .001).r), far = 1. - smoothstep(200., 1500., d);
  vec2 g = ((a.gb - .5) * .5 + (b.gb - .5) * .7 + (e.gb - .5) * .5 * far) * mix(.055, .13, calm);
  vec3 n = normalize(vec3(g.x, 1., g.y)), r = reflect(-V, n);
  float fr = .02 + .98 * pow(1. - max(dot(n, V), 0.), 5.), sh = sunlight(vP, vec3(0., 1., 0.));
  float silt = texture(uNoise, vec2(vU.x / 260., vU.y / 1300.)).r;
  float deep = step(uLevel2, -30.);
  vec3 body = mix(mix(vec3(.030, .058, .052), vec3(.085, .088, .060), silt), mix(vec3(.012, .050, .052), vec3(.030, .078, .070), silt), deep) * (ambient(vec3(0., 1., 0.)) + uSunCol * max(uSun.y, 0.) * .8 * sh);
  vec3 up = sky(normalize(vec3(r.x, abs(r.y) + .02, r.z)), 1.5);
  if (uMirrorK > 0.) { vec4 m = texture(uMirror, gl_FragCoord.xy / uSize + g * vec2(.25, .9)); vec3 q = pow(m.rgb / max(m.a, .02), vec3(2.2)); up = mix(up, q / max(1. - q, .02), m.a * uMirrorK); }
  vec3 c = mix(body, up, fr) + uSunCol * pow(max(dot(r, uSun), 0.), 420.) * 14. * sh * fr;
  o = seal(air(c, vP), 0.);
}`],

  /* ---- what moves along the road ---- */
  traffic: [`${HEAD}
layout(location=0) in vec3 aV; layout(location=1) in vec3 aN; layout(location=2) in float aM;
layout(location=3) in vec4 iA;            // offset along, lane, speed, scale
layout(location=4) in vec3 iC;
uniform mat4 uVP; uniform highp sampler2D uPath; uniform vec4 uRoad;  // start, step, count, time
uniform float uFront, uRel, uDrop, uStop, uSwing; uniform vec2 uLine;               // uLine: sideways shift and height above the road
out vec3 vP, vN, vL; flat out vec3 vC; flat out float vM;
vec4 at(float s) { float f = clamp((s - uRoad.x) / uRoad.y, 0., uRoad.z - 1.01); int i = int(f); return mix(texelFetch(uPath, ivec2(i, 0), 0), texelFetch(uPath, ivec2(i + 1, 0), 0), f - float(i)); }
void main() {
  float span = uRoad.y * (uRoad.z - 1.), s = uRel > .5 ? uFront + iA.x : uRoad.x + mod(iA.x + iA.z * uRoad.w, span);
  float k = uRel > .5 ? step(s, uStop) : smoothstep(uFront - 40., uFront - 90., s);
  vec3 q = aV * iA.w * k; if (aM > 11.5 && aM < 12.5 && aV.y < 0.) q.y = -uDrop - .5; if (iA.z < 0.) q.xz = -q.xz;
  vec3 n = aN; if (iA.z < 0.) n.xz = -n.xz;
  if (uSwing != 0.) { mat2 R = mat2(cos(uSwing), sin(uSwing), -sin(uSwing), cos(uSwing)); q.xz = R * q.xz; n.xz = R * n.xz; }
  vec4 p = at(s + q.z); vec2 T = vec2(sin(p.w), -cos(p.w)), Rr = vec2(-T.y, T.x);
  float t = iA.y + q.x + uLine.x;
  vP = vec3(p.x + Rr.x * t, p.y + uLine.y + q.y, p.z + Rr.y * t);
  vN = vec3(Rr.x * n.x + T.x * n.z, n.y, Rr.y * n.x + T.y * n.z); vC = iC; vM = aM; vL = aV;
  gl_Position = k < .02 ? vec4(3., 3., 3., 1.) : uVP * vec4(vP, 1.);
}`,
  `${HEAD}${AIR}${LIGHT}
in vec3 vP, vN, vL; flat in vec3 vC; flat in float vM; out vec4 o;
//                        paint     glass                  head lamp            tail lamp             light grey           window                black               canvas               yellow
const vec3 HUE[21] = vec3[21](vec3(0.), vec3(.010, .013, .015), vec3(.62, .63, .62), vec3(.30, .010, .008), vec3(.36, .36, .34), vec3(.012, .015, .018), vec3(.022, .022, .024), vec3(.13, .105, .070), vec3(.56, .300, .016),
//  vest                 green steel          bright metal         rope        dark steel           tape                 skin                  navy                  white                amber               stone                 ribbed
  vec3(.80, .135, .012), vec3(.010, .140, .050), vec3(.50, .51, .52), vec3(.05), vec3(.115, .115, .12), vec3(.60, .63, .58), vec3(.235, .118, .066), vec3(.018, .026, .052), vec3(.54, .54, .52), vec3(.72, .24, .01), vec3(.050, .048, .046), vec3(0.));
//                        how much of the sky each throws back, and how blurred
const vec2 SHEEN[21] = vec2[21](vec2(.95, 2.2), vec2(1.15, 1.6), vec2(1., 2.), vec2(.9, 2.), vec2(.35, 4.), vec2(1.05, 1.6), vec2(.22, 5.), vec2(.05, 6.), vec2(.75, 3.), vec2(0., 6.), vec2(.5, 3.5), vec2(3.2, 3.), vec2(0., 6.), vec2(1.3, 4.5), vec2(.2, 5.), vec2(.25, 5.), vec2(0., 6.), vec2(.5, 3.5), vec2(.8, 2.), vec2(0., 6.), vec2(.40, 4.));
void main() {
  int m = int(vM + .5); vec3 N = normalize(vN), V = normalize(uCam - vP), alb = m == 0 || m == 20 ? vC : HUE[m]; if (dot(N, V) < 0. && m == 7) N = -N;
  float ao = mix(.38, 1., smoothstep(.0, 1.1, vL.y)), grime = texture(uNoise, vL.zy * .31 + vP.xz * .002).r;
  if (m == 20) {                                              // the pressed steel wall of a container
    float k = vL.z / .278, w = fwidth(k), f = fract(k), up = smoothstep(.02, .16, f) - smoothstep(.50, .64, f), slope = (step(.02, f) * step(f, .16) - step(.50, f) * step(f, .64)) * (1. - smoothstep(.07, .24, w));
    if (abs(N.x) > .5 * length(N)) { vec3 T = normalize(cross(vec3(0., 1., 0.), N)); N = normalize(N + T * slope * .75 * sign(dot(T, dFdx(vP) * dFdx(vL.z) + dFdy(vP) * dFdy(vL.z)))); ao *= mix(1., mix(.74, 1., up), 1. - smoothstep(.07, .24, w)); }
  }
  if (m == 0 || m == 20 || m == 8 || m == 17 || m == 4) alb = mix(alb, vec3(.17, .145, .11), clamp((.62 - vL.y * .55) * .5 + (grime - .5) * .5, 0., .34) * (m == 0 ? .7 : 1.));        // road dust, thickest low down
  if (m == 13) alb *= .7 + .7 * grime;
  if (m == 7) alb *= .75 + .5 * grime;
  if (m == 19) alb *= .4 + 1.3 * texture(uNoise, vL.xz * 1.7).a;
  float sh = sunlight(vP, N), glow = 0.; vec3 em = vec3(0.), r = reflect(-V, N), c = lit(alb, N, vP, ao, sh);
  vec2 q = SHEEN[m];
  if (q.x > 0.) {
    float nv = max(dot(N, V), 0.), f0 = m == 11 ? .20 : m == 13 ? .075 : .042, fr = q.x * (f0 + (1. - f0) * .82 * pow(1. - nv, 5.));
    vec3 e = sky(vec3(r.x, abs(r.y) + .02, r.z), q.y + 1.5); float up = smoothstep(-.10, .06, r.y);
    e = mix(ambient(vec3(0., -1., 0.)) * .55, e, up);                                                                    // below the horizon it mirrors the road, not the sky
    c = c * (1. - min(fr, .8) * .7) + min(e, vec3(2.4)) * fr * mix(.55, 1., ao);
    c += uSunCol * pow(max(dot(r, uSun), 0.), m == 1 || m == 0 || m == 5 ? 420. : 60.) * (m == 1 || m == 0 || m == 5 ? 2.6 : .5) * q.x * sh;
  }
  if (m == 14) c += alb * uSunCol * pow(max(dot(V, uSun), 0.), 6.) * .6 * sh;
  if (m == 2) { em = vec3(1., .90, .72) * (.05 + 9. * uNight); glow = uNight; }
  if (m == 3) { em = vec3(.75, .03, .015) * (.10 + 2.6 * uNight); glow = uNight * .8; }
  if (m == 18) em = vec3(.9, .32, .02) * (.06 + .5 * uNight);
  if (m == 5) { em = vec3(1., .72, .42) * uNight * 1.5; glow = uNight * .5; }
  o = seal(air(c, vP) + em, glow);
}`],

  /* ---- the sky ---- */
  sky: [`${HEAD}out vec2 vQ; void main() { vQ = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.); gl_Position = vec4(vQ, 1., 1.); }`,
  `${HEAD}${AIR}
uniform mat4 uInv; in vec2 vQ; out vec4 o;
float h1(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main() {
  vec4 a = uInv * vec4(vQ, 1., 1.); vec3 rd = normalize(a.xyz / a.w - uCam);
  vec3 c = sky(normalize(vec3(rd.x, max(rd.y, .001), rd.z)), 0.);
  c = mix(c, horizon(rd), exp(-max(rd.y, 0.) * 26.) * clamp(uFog.x * 5200., 0., 1.));           // the haze stands higher the further you look
  if (uNight > .3) { float az = atan(rd.x, -rd.z) / 6.28318; vec2 g = vec2(az * 900., rd.y * 260.), id = floor(g), f = fract(g) - .5; float r = h1(id); c += vec3(.75, .85, 1.) * step(.988, r) * smoothstep(.22, 0., length(f)) * uNight * smoothstep(.10, .5, rd.y) * .35; }
  o = seal(c, pow(max(dot(rd, uSun), 0.), 900.) * .8 * (1. - uNight));
}`],

  /* ---- after the scene ---- */
  blur: [`${HEAD}out vec2 vT; void main() { vec2 q = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.); vT = q * .5 + .5; gl_Position = vec4(q, 0., 1.); }`,
  `${HEAD}uniform sampler2D uTex; uniform vec2 uStep; in vec2 vT; out vec4 o;
void main() { o = texture(uTex, vT) * .1964; o += (texture(uTex, vT + uStep * 1.4118) + texture(uTex, vT - uStep * 1.4118)) * .2969; o += (texture(uTex, vT + uStep * 3.2941) + texture(uTex, vT - uStep * 3.2941)) * .0945; o += (texture(uTex, vT + uStep * 5.1765) + texture(uTex, vT - uStep * 5.1765)) * .0104; }`],
  curtain: [null, `${HEAD}uniform vec3 uCol; uniform float uK; in vec2 vT; out vec4 o; void main() { o = vec4(uCol, uK); }`],
  glow: [null, `${HEAD}uniform sampler2D uTex; uniform vec2 uStep; in vec2 vT; out vec4 o;
void main() { vec4 a = texture(uTex, vT + uStep * vec2(-1., -1.)), b = texture(uTex, vT + uStep * vec2(1., -1.)), c = texture(uTex, vT + uStep * vec2(-1., 1.)), d = texture(uTex, vT + uStep); o = vec4((a.rgb * a.a + b.rgb * b.a + c.rgb * c.a + d.rgb * d.a) * .25, 1.); }`],
  /* how much of the sky each point can see, from the depth picture */
  shade: [null, `${HEAD}
uniform sampler2D uDepth; uniform vec2 uClip; uniform vec4 uProj; in vec2 vT; out vec4 o;      // uProj: half width and half height of the view at distance one, lens shift
float far(vec2 t) { float z = textureLod(uDepth, t, 0.).r; return uClip.x * uClip.y / (uClip.y - z * (uClip.y - uClip.x)); }
vec3 at(vec2 t) { float d = far(t); return vec3(((t * 2. - 1.) + uProj.zw) * uProj.xy * d, -d); }
float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
void main() {
  vec3 P = at(vT); vec2 px = 1. / vec2(textureSize(uDepth, 0));
  if (-P.z > 2200.) { o = vec4(1.); return; }
  vec3 dx = at(vT + vec2(px.x, 0.)) - P, dx2 = P - at(vT - vec2(px.x, 0.)), dy = at(vT + vec2(0., px.y)) - P, dy2 = P - at(vT - vec2(0., px.y));
  vec3 N = normalize(cross(abs(dx.z) < abs(dx2.z) ? dx : dx2, abs(dy.z) < abs(dy2.z) ? dy : dy2));
  float R = clamp(-P.z * .020, 1.1, 9.), a = ign(gl_FragCoord.xy) * 6.2832, sum = 0.;
  for (int i = 0; i < 14; i++) {
    float r = (float(i) + .6) / 14., w = a + float(i) * 2.39996; vec2 q = vT + vec2(cos(w), sin(w)) * r * R / (-P.z * uProj.xy * 2.);
    vec3 v = at(q) - P; float l = length(v); sum += max(dot(v, N) / l - .10, 0.) * (1. - smoothstep(R * .7, R * 1.6, l));
  }
  o = vec4(clamp(1. - sum / 14. * 2.6, 0., 1.));
}`],
  finish: [null, `${HEAD}
uniform sampler2D uTex, uSoftTex, uGlowTex, uGlowTex2, uDepth, uShadeTex; uniform vec4 uLens;   // focus distance, range, amount, grain seed
uniform vec2 uClip; uniform vec3 uVeil; uniform float uVeilK, uGlowK, uShadeK, uTone; in vec2 vT; out vec4 o;
float h1(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
void main() {
  vec3 c = texture(uTex, vT).rgb; vec2 px = 1. / vec2(textureSize(uTex, 0));
  vec3 nb = (texture(uTex, vT + vec2(px.x, 0.)).rgb + texture(uTex, vT - vec2(px.x, 0.)).rgb + texture(uTex, vT + vec2(0., px.y)).rgb + texture(uTex, vT - vec2(0., px.y)).rgb) * .25;
  c = clamp(c + (c - nb) * .28, 0., 1.);
  float z = texture(uDepth, vT).r, d = uClip.x * uClip.y / (uClip.y - z * (uClip.y - uClip.x));
  float s = texture(uShadeTex, vT).r; c *= mix(1., mix(.30, 1., s), uShadeK * (1. - smoothstep(700., 2200., d)));
  float far = smoothstep(uLens.x + uLens.y * 2., uLens.x + uLens.y * 9., d) * step(z, .99999) * .45, near = 1. - smoothstep(uLens.x * .10, uLens.x * .34, d);
  c = mix(c, texture(uSoftTex, vT).rgb, clamp(max(far, near) * uLens.z, 0., 1.));
  vec3 g = texture(uGlowTex, vT).rgb * .8 + texture(uGlowTex2, vT).rgb * .9;
  c = 1. - (1. - c) * (1. - clamp(g * uGlowK, 0., 1.));
  { float l = dot(c, vec3(.3, .6, .1)); c = mix(c, c * vec3(.86, 1.02, 1.07) + vec3(.000, .010, .014), uTone * (1. - smoothstep(.0, .46, l))); c = mix(c, c * vec3(1.035, 1.0, .945), uTone * smoothstep(.42, .95, l)); }
  vec2 q = vT - .5; c *= 1. - dot(q, q) * .30;
  c = mix(c, uVeil, uVeilK);
  c += (h1(gl_FragCoord.xy + uLens.w * 61.) - .5) * .020;
  o = vec4(c, 1.);
}`],
};
S.trafficDepth = [S.traffic[0], `${HEAD}void main() {}`];
S.curtain[0] = S.glow[0] = S.finish[0] = S.shade[0] = S.blur[0];
