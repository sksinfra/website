/**
 * Pave: a divided highway on its embankment, running away from the viewer. The
 * near carriageway is finished from end to end. The far one is being laid bay by
 * bay: the bays behind the pointer lie in place, each with its length of lane
 * line; the bay under the pointer, the paving front, is on its way down and
 * takes the bright stroke; the ones ahead of it hang over their dashed
 * footprints, a little higher the farther they are. They come down in turn as
 * the pointer travels the road, staggered outwards from it on the 700ms lift
 * curve. At rest two bays are laid and the third is the front. The slider is the
 * stagger, in ms.
 *
 * The pattern: discrete items in one row. Tweens, a stagger by distance, a hit
 * test on the screen x of the resting bays (which never move), and a rest that
 * is a composition.
 */
const {
  Cam, clamp, facing, fit, hull, open, poly, prism, proj, ringAt, rings, rrect, run, seg,
  tdone, tset, tval, tween, disposer, mk, pointer, put, register, solid,
} = HL;

// Along the road (y): ten bays, the near end at y = L. Across it (x): shoulder, far carriageway, median, near carriageway, shoulder.
const N = 10, SL = 30, L = N * SL, GAP = 0.5;
const SH = 5, CW = 28, MED = 8, XA = SH, XM = XA + CW, XB = XM + MED, WT = XB + CW + SH;
// Heights: the pavement, the median kerb, the bank and its side slope; E and END are the bank's run and slope past the road's ends.
const TK = 3, MH = 4.6, H = 9, SLP = 11, E = 4, END = 6;
const HMAX = 26, FALL = 0.62, LOW = 0.35, REST = 2, LANE = XA + CW / 2, EDGE = 2.4;

/** How high a bay hangs when it is d bays ahead of the paving front: on the ground behind it, just off the ground at it, levelling off under HMAX. */
const hang = (d) => (d < 0 ? 0 : HMAX * (1 - Math.pow(FALL, d + LOW)));

function mount({ stage, svg, read }, value) {
  const bag = disposer();
  let stag = value;

  // The camera is fitted to the whole bank with the farthest bay at its highest, so nothing leaves the frame in any pose.
  const C = Cam(45, 0.5, 1.25);
  const top = hang(N - 1) + TK;
  fit(C, [[-SLP, -E - END, -H], [WT + SLP, -E - END, -H], [-SLP, L + E + END, -H], [WT + SLP, L + E + END, -H], [XA, 0, top], [XM, 0, top], [XA, SL, top]], 200, 166);
  const P = proj(C), front = facing(C);

  const g = mk("g", {}, svg);

  // The embankment: a bank whose crown is narrower than its foot, so its near side shows as a slope.
  const foot = rrect(-SLP, -E - END, WT + SLP, L + E + END, 5, 6);
  const crown = rrect(0, -E, WT, L + E, 2.4), crownIn = rrect(0.9, -E + 0.9, WT - 0.9, L + E - 0.9, 1.5);
  put(solid(g), { sil: poly(hull(ringAt(P, foot, -H).concat(ringAt(P, crown, 0)))), crease: open(ringAt(P, run(crownIn, front), 0)) });

  // Footprints: where each bay of the far carriageway lands. Guides, so they are painted before any bay.
  const bays = [];
  for (let i = 0; i < N; i++) {
    const y0 = L - (i + 1) * SL + GAP, y1 = L - i * SL - GAP;
    const [ring, inner] = rings(XA, y0, XM, y1, 1.1, 1);
    mk("path", { d: poly(ringAt(P, ring, 0)), class: "nf dash" }, g);
    bays.push({ i, y0, y1, ring, inner, z: tween(hang(i - REST)), drawn: NaN });
  }

  // The bays, far end first, so appending is painting back to front.
  for (let i = N - 1; i >= 0; i--) {
    const s = bays[i];
    s.el = solid(g);
    s.edge = mk("path", { class: "nf lo" }, s.el.g);
    s.line = mk("path", { class: "nf" }, s.el.g);
  }

  function draw(s, z) {
    if (z === s.drawn) return;
    s.drawn = z;
    put(s.el, prism(P, front, s.ring, s.inner, z, z + TK));
    // its length of lane line, and of the two edge lines, riding the top
    const h = z + TK, q = (s.y1 - s.y0) * 0.27;
    s.line.setAttribute("d", seg(P(LANE, s.y0 + q, h), P(LANE, s.y1 - q, h)));
    s.edge.setAttribute("d", seg(P(XA + EDGE, s.y0 + 1.4, h), P(XA + EDGE, s.y1 - 1.4, h)) + seg(P(XM - EDGE, s.y0 + 1.4, h), P(XM - EDGE, s.y1 - 1.4, h)));
  }

  // The median kerb, then the finished carriageway in front of it with its lane line and edge lines.
  const [mr, mi] = rings(XM, -E + 1.5, XB, L + E - 1.5, 2, 1);
  put(solid(g), prism(P, front, mr, mi, 0, MH));
  const [br, bi] = rings(XB, -E + 1, XB + CW, L + E - 1, 1.1, 1);
  const done = solid(g);
  put(done, prism(P, front, br, bi, 0, TK));
  let lane = "";
  for (let i = 0; i < N; i++) lane += seg(P(XB + CW / 2, L - (i + 1) * SL + SL * 0.27, TK), P(XB + CW / 2, L - i * SL - SL * 0.27, TK));
  mk("path", { d: seg(P(XB + EDGE, -E + 2.6, TK), P(XB + EDGE, L + E - 2.6, TK)) + seg(P(XB + CW - EDGE, -E + 2.6, TK), P(XB + CW - EDGE, L + E - 2.6, TK)), class: "nf lo" }, done.g);
  mk("path", { d: lane, class: "nf" }, done.g);

  const B = register(stage, (_dt, now) => {
    let moving = false;
    for (const s of bays) { draw(s, tval(s.z, now)); if (!tdone(s.z, now)) moving = true; }
    return moving;
  });
  bag.add(B.unregister);

  // Hit test: the screen x of each bay's resting centre. They never move, and nothing draws them.
  const cx = bays.map((s) => P(LANE, (s.y0 + s.y1) / 2, TK)[0]);
  function hit([x]) {
    let best = 0;
    for (let i = 1; i < N; i++) if (Math.abs(cx[i] - x) < Math.abs(cx[best] - x)) best = i;
    return best;
  }

  let front0 = -1, held = false;
  /** Lays the far carriageway up to bay a. The stagger spreads out from the paving front. */
  function pave(a, hand) {
    if (a === front0 && hand === held) return;
    const now = performance.now();
    front0 = a; held = hand;
    for (const s of bays) {
      tset(s.z, hang(s.i - a), now, Math.abs(s.i - a) * stag);
      // the front's own lines all take the bright stroke: one thing, one highlight
      const on = s.i === a;
      for (const el of [s.el.sil, s.line]) el.classList.toggle("hi", on);
      for (const el of [s.el.cr, s.edge]) { el.classList.toggle("hi", on); el.classList.toggle("lo", !on); }
    }
    read.textContent = hand ? "bay " + String(a + 1).padStart(2, "0") : "rest";
    B.wake();
  }
  pave(REST, false);

  bag.add(pointer(stage, { move: (p) => pave(hit(p), true), leave: () => pave(REST, false) }));
  bag.add(() => svg.replaceChildren());

  return {
    set: (v) => { stag = clamp(v, 0, 200); },
    destroy: bag.dispose,
  };
}

hairline({
  name: "pave",
  means: "A highway laid bay by bay: the stretch up to the pointer lies in place, and the bays ahead hang over their footprints.",
  rules: [1, 2, 5, 6],
  range: [0, 45, 90],
  tour: [[171, 166], [224, 140], [91, 206], null],
  mount,
});
