/*
 * Presence map: a line drawing of India showing where SKS Infra Projects is at work.
 * Geometry comes from map-data.js; everything below is plain latitude / longitude.
 *
 * The map carries no project names and no sector colours. Every project is one
 * mark in one colour: a corridor project is a line with a small dot at each
 * end, a single-site project is one dot. The two offices are labelled.
 *
 * To add a single-site project:  add [lat, lon, state] to SITES
 * To add a corridor project:     add [[states it runs through], [[lat, lon], ...]] to CORRIDORS
 *                                (a project with more than one leg lists each leg in turn)
 * `state` is one of the constants below (the 1-based index into MAP.states).
 * The number shown beside each state lives in index.html, in the "Where we work" section.
 */
import { MAP } from './map-data.js';

const UP = 1, PB = 2, MP = 3, HR = 4, RJ = 5, GJ = 6, MH = 7, BR = 8, WB = 9, OD = 10;

/* name, lat, lon, role, where its label sits on the map (map units, in the empty ground north-east of the outline) */
export const OFFICES = [
  ['Agra', 27.18, 78.01, 'Head office', [540, 262]],
  ['Noida', 28.57, 77.33, 'Corporate office', [540, 168]],
];

export const SITES = [
  [31.63, 74.87, PB], [31.45, 74.93, PB], [31.38, 75.38, PB], [30.47, 74.52, PB],
  [27.09, 78.60, UP], [26.23, 81.24, UP], [25.45, 78.57, UP], [25.50, 78.69, UP],
  [26.56, 78.79, MP],
];

export const CORRIDORS = [
  [[RJ, GJ], [[26.00, 73.00], [25.82, 72.58], [25.35, 72.62], [25.00, 72.27], [24.75, 72.21], [24.19, 72.03]]],
  [[UP, BR], [[25.28, 83.12], [24.95, 84.03], [24.91, 84.18], [24.80, 85.03]]],
  [[UP], [[26.93, 81.19], [27.13, 81.96], [26.80, 82.74], [26.74, 83.40]]],
  [[UP, BR], [[26.74, 83.40], [26.50, 83.78], [26.22, 84.36], [25.79, 84.71]]],
  [[UP], [[27.83, 79.92], [27.40, 80.13], [26.83, 80.92]]],
  [[UP, HR], [[27.48, 77.67], [27.80, 77.43], [28.14, 77.33]]],
  [[UP], [[25.53, 81.87], [25.55, 82.31]]],
  [[HR], [[28.70, 76.24], [28.79, 76.14], [28.95, 76.03]], [[28.79, 76.14], [28.86, 76.42]]],
  [[MP, GJ], [[23.34, 75.05], [22.84, 74.25], [22.78, 73.62]]],
  [[MH], [[21.17, 73.80], [21.37, 74.24], [21.32, 74.57], [21.27, 74.66]]],
  [[MH, MP], [[21.05, 75.79], [21.31, 76.23], [21.82, 76.35]]],
  [[MP], [[22.61, 77.77], [22.76, 78.35], [22.95, 79.19], [23.04, 79.48]]],
  [[MH], [[20.67, 75.35], [21.01, 75.56], [21.05, 75.79], [20.89, 76.20], [20.79, 76.69], [20.71, 77.00], [20.86, 77.73]]],
  [[MH], [[20.55, 78.84], [20.25, 79.01], [19.95, 79.30], [19.85, 79.35]]],
  [[GJ], [[21.79, 71.52], [21.60, 71.22], [21.75, 70.62], [21.72, 70.57]]],
  [[OD], [[20.83, 83.92], [20.70, 84.20], [20.63, 84.45]]],
  [[WB], [[22.58, 88.34], [22.92, 88.38], [23.21, 87.97]]],
];

const NS = 'http://www.w3.org/2000/svg';
const D2R = Math.PI / 180;
/* the drawing's frame, in map units: the outline with a margin around it */
const VIEW = { x: -40, y: -24, w: MAP.w + 80, h: MAP.h + 48 };

export function project(lat, lon) {
  const { n, F, rho0, lam0, minx, maxy, scale } = MAP.proj;
  const rho = F / Math.pow(Math.tan(Math.PI / 4 + (lat * D2R) / 2), n);
  const th = n * (lon * D2R - lam0);
  return [(rho * Math.sin(th) - minx) * scale, (maxy - (rho0 - rho * Math.cos(th))) * scale];
}

const el = (tag, attrs, parent) => {
  const node = document.createElementNS(NS, tag);
  for (const k in attrs) node.setAttribute(k, attrs[k]);
  if (parent) parent.appendChild(node);
  return node;
};
const at = (p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`;
/* a zero-length stroke: with a round or square cap it draws a dot that keeps its size at any scale */
const dot = (p) => `M${at(p)}h0`;

/* smooth path through points (Catmull-Rom -> cubic Bezier) */
function curve(pts) {
  if (pts.length < 3) return 'M' + pts.map(at).join('L');
  let d = `M${at(pts[0])}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += `C${at(c1)} ${at(c2)} ${at(p2)}`;
  }
  return d;
}

export function mountMap(root) {
  const svg = el('svg', { viewBox: `${VIEW.x} ${VIEW.y} ${VIEW.w} ${VIEW.h}`, 'aria-hidden': 'true', focusable: 'false' });

  /* the ten states, then the national outline over them */
  const stateEls = MAP.stateOutlines.map((d) => el('path', { class: 'map-state', d }, svg));
  el('path', { class: 'map-outline', d: MAP.outline }, svg);

  /* projects */
  const marks = [];
  for (const [states, ...legs] of CORRIDORS) {
    const g = el('g', { class: 'map-project' }, svg);
    let ends = '';
    for (const leg of legs) {
      const pts = leg.map(([lat, lon]) => project(lat, lon));
      el('path', { class: 'map-corridor', d: curve(pts) }, g);
      ends += dot(pts[0]) + dot(pts[pts.length - 1]);
    }
    el('path', { class: 'map-node', d: ends }, g);
    marks.push({ node: g, states });
  }
  for (const [lat, lon, state] of SITES) {
    marks.push({ node: el('path', { class: 'map-node map-node--site', d: dot(project(lat, lon)) }, svg), states: [state] });
  }

  /* offices: a square marker, and a label at the end of a leader line */
  const labels = [];
  for (const [name, lat, lon, role, [lx, ly]] of OFFICES) {
    const p = project(lat, lon);
    el('path', { class: 'map-leader', d: `M${at(p)}L${at([lx - 30, ly])}L${at([lx, ly])}` }, svg);
    el('path', { class: 'map-office map-office--halo', d: dot(p) }, svg);
    el('path', { class: 'map-office', d: dot(p) }, svg);
    const label = document.createElement('span');
    label.className = 'map__label';
    label.style.left = `${(((lx - VIEW.x) / VIEW.w) * 100).toFixed(2)}%`;
    label.style.top = `${(((ly - VIEW.y) / VIEW.h) * 100).toFixed(2)}%`;
    label.append(name, ' ');
    const sub = document.createElement('span');
    sub.textContent = role;
    label.append(sub);
    labels.push(label);
  }

  root.append(svg, ...labels);

  let active = 0;
  /* picks one state out (1-based, as in MAP.states); 0 shows them all alike */
  function setActive(i) {
    if (i === active) return;
    active = i;
    stateEls.forEach((s, k) => s.classList.toggle('is-on', k + 1 === i));
    marks.forEach((m) => m.node.classList.toggle('is-off', i > 0 && !m.states.includes(i)));
  }
  return { setActive, get active() { return active; } };
}
