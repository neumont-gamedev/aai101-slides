/* Cardboard Automata guide: mechanism viewers, diagrams, cutout templates, chapter navigation.
   Content (text, parts lists, steps, cutout sizes) lives in shell.html; this file holds the geometry and behavior.
   All mechanism geometry is in millimetres, maths coordinates (y up); Pen converts to SVG (y down). */
(() => {
"use strict";

const Y = "#ffc20e", BLUE = "#6ab8ff", GREEN = "#5fd68a", RED = "#ff5a4e", AMBER = "#ff8a1f", PURPLE = "#b18cff";
const $ = id => document.getElementById(id);
const NS = "http://www.w3.org/2000/svg";
const RAD = Math.PI / 180, TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const r2 = v => Math.round(v * 100) / 100;
const fmt = (v, d = 1) => (Math.abs(v) < 0.5 * Math.pow(10, -d) ? 0 : v).toFixed(d);
const mod360 = a => ((a % 360) + 360) % 360;
const REDUCED = matchMedia("(prefers-reduced-motion: reduce)").matches;

function svgEl(tag, attrs = {}, parent) {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) if (attrs[k] != null) e.setAttribute(k, attrs[k]);
  if (parent) parent.appendChild(e);
  return e;
}

/* ================= Pen: drawing in maths coordinates ================= */
class Pen {
  constructor(el) { this.el = el; }
  group(cls, attrs = {}) { return new Pen(svgEl("g", { class: cls || null, ...attrs }, this.el)); }
  line(x1, y1, x2, y2, cls, extra = {}) { svgEl("line", { x1: r2(x1), y1: r2(-y1), x2: r2(x2), y2: r2(-y2), class: cls, ...extra }, this.el); return this; }
  poly(p, cls, closed = true, extra = {}) { svgEl(closed ? "polygon" : "polyline", { points: p.map(q => r2(q[0]) + "," + r2(-q[1])).join(" "), class: cls, ...extra }, this.el); return this; }
  circle(x, y, r, cls, extra = {}) { svgEl("circle", { cx: r2(x), cy: r2(-y), r: r2(r), class: cls, ...extra }, this.el); return this; }
  ellipse(x, y, rx, ry, cls, rot = 0) { svgEl("ellipse", { cx: 0, cy: 0, rx: r2(rx), ry: r2(ry), class: cls, transform: `translate(${r2(x)},${r2(-y)}) rotate(${r2(-rot)})` }, this.el); return this; }
  rect(x, y, w, h, cls, rx) { svgEl("rect", { x: r2(Math.min(x, x + w)), y: r2(-(Math.max(y, y + h))), width: r2(Math.abs(w)), height: r2(Math.abs(h)), rx, class: cls }, this.el); return this; }
  text(x, y, s, cls = "lbl", anchor = "start", extra = {}) { const t = svgEl("text", { x: r2(x), y: r2(-y), class: cls, "text-anchor": anchor, ...extra }, this.el); t.textContent = s; return this; }
  // a cardboard strip with rounded ends between two points (links, rods, levers)
  strip(x1, y1, x2, y2, w, cls = "k") {
    const L = Math.hypot(x2 - x1, y2 - y1), a = Math.atan2(y2 - y1, x2 - x1) / RAD;
    svgEl("rect", { x: r2(-w / 2), y: r2(-w / 2), width: r2(L + w), height: r2(w), rx: r2(w / 2), class: cls, transform: `translate(${r2(x1)},${r2(-y1)}) rotate(${r2(-a)})` }, this.el);
    return this;
  }
  arrow(x1, y1, x2, y2, cls = "mo", both = false) {
    const m = { mo: "ahB", mi: "ahY", mm: "ahM", mg: "ahG" }[cls.split(" ")[0]] || "ahM";
    return this.line(x1, y1, x2, y2, cls + " arr", { "marker-end": `url(#${m})`, "marker-start": both ? `url(#${m}s)` : null });
  }
  // arc arrow around (cx,cy), angles in degrees, counterclockwise from a0 to a1 when a1 > a0
  arc(cx, cy, r, a0, a1, cls = "mi", head = true) {
    const p = a => [cx + r * Math.cos(a * RAD), -(cy + r * Math.sin(a * RAD))];
    const [sx, sy] = p(a0), [ex, ey] = p(a1);
    const large = Math.abs(a1 - a0) > 180 ? 1 : 0, sweep = a1 > a0 ? 0 : 1;
    const m = { mo: "ahB", mi: "ahY", mm: "ahM" }[cls.split(" ")[0]] || "ahM";
    svgEl("path", { d: `M${r2(sx)},${r2(sy)} A${r2(r)},${r2(r)} 0 ${large} ${sweep} ${r2(ex)},${r2(ey)}`, class: cls + " arr", "marker-end": head ? `url(#${m})` : null }, this.el);
    return this;
  }
  path(d, cls) { svgEl("path", { d, class: cls }, this.el); return this; }
  pivot(x, y, r = 2.3) { this.circle(x, y, r, "pv"); this.circle(x, y, r * 0.38, "pvd"); return this; }       // free joint
  glue(x, y, s = 2.6) { svgEl("rect", { x: r2(x - s / 2), y: r2(-y - s / 2), width: s, height: s, class: "gl", transform: `rotate(45 ${r2(x)} ${r2(-y)})` }, this.el); return this; }
  shaft(x, y, ang, r = 3) {                                 // dowel end seen end-on, with a tick so its rotation shows
    this.circle(x, y, r, "dw");
    this.line(x, y, x + r * Math.cos(ang * RAD), y + r * Math.sin(ang * RAD), "dwt");
    return this;
  }
  callout(tx, ty, lx, ly, s, anchor = "start", cls = "lbl") { // leader line from a target to a label
    this.line(tx, ty, lx, ly, "lead"); this.circle(tx, ty, 0.9, "leadDot");
    this.text(lx + (anchor === "start" ? 1.5 : anchor === "end" ? -1.5 : 0), ly - 1.8, s, cls, anchor);
    return this;
  }
  dimV(x, y1, y2, s, side = 1) {                            // vertical dimension line with a label
    this.line(x, y1, x, y2, "dim", { "marker-start": "url(#dimA)", "marker-end": "url(#dimA)" });
    this.text(x + side * 2.5, (y1 + y2) / 2 - 1.6, s, "dimT", side > 0 ? "start" : "end");
    return this;
  }
  dimH(x1, x2, y, s) {
    this.line(x1, y, x2, y, "dim", { "marker-start": "url(#dimA)", "marker-end": "url(#dimA)" });
    this.text((x1 + x2) / 2, y - 5.2, s, "dimT", "middle");
    return this;
  }
}

/* ================= drawing context with parts (for build-step figures and ghosts) ================= */
// o.parts: only draw these parts; o.hl: highlight one part; o.ghost: moving parts only, no labels; o.nolabels
function Ctx(pen, o = {}) {
  return {
    pen, o,
    part(name, fn, moving = true) {
      if (o.parts && !o.parts.includes(name)) return;
      if (o.ghost && !moving) return;
      fn(pen.group((o.hl === name ? "hl " : "") + "pt-" + name));
    },
    has(name) { return !o.parts || o.parts.includes(name); },
    labels(fn) { if (!o.ghost && !o.nolabels) fn(pen.group("labels")); },
  };
}

/* ================= shared pieces ================= */
// side view of the box with the near wall cut away
function boxSide(c, { x0, x1, floor, top, t = 4, holes = [] }) {
  c.part("box", g => {
    g.rect(x0, floor, x1 - x0, top - floor, "inside");
    g.rect(x0 - t, floor - t, t, top - floor + 2 * t, "fxk");
    g.rect(x1, floor - t, t, top - floor + 2 * t, "fxk");
    g.rect(x0, floor - t, x1 - x0, t, "fxk");
    // lid with gaps for guides and rods
    const hs = holes.map(h => [h[0] - h[1] / 2, h[0] + h[1] / 2]).sort((a, b) => a[0] - b[0]);
    let x = x0;
    for (const [a, b] of hs) { if (a > x) g.rect(x, top, a - x, t, "fxk"); x = Math.max(x, b); }
    if (x < x1) g.rect(x, top, x1 - x, t, "fxk");
  }, false);
}
function bearing(c, x, y) { c.part("bearing", g => { g.circle(x, y, 4.6, "straw"); }, false); }
function crankArm(c, x, y, th, r = 32) {
  c.part("crank", g => {
    const hx = x + r * Math.cos(th * RAD), hy = y + r * Math.sin(th * RAD);
    g.strip(x, y, hx, hy, 6, "crk");
    g.circle(hx, hy, 4.4, "crkH");
    g.glue(x + 7 * Math.cos(th * RAD), y + 7 * Math.sin(th * RAD));
  });
}
function inputArrow(c, x, y, r = 40) { c.labels(g => { g.arc(x, y, r, 200, 250, "mi"); }); }
function guideStraw(c, x, y0, y1, w = 7) { c.part("guide", g => { g.rect(x - w / 2, y0, w, y1 - y0, "straw"); }, false); }

// characters (light card stock)
const CH = {
  frog(g, x, y) {
    g.ellipse(x, y + 9, 15, 9.5, "ch");
    g.circle(x - 7, y + 17, 4.4, "ch"); g.circle(x + 7, y + 17, 4.4, "ch");
    g.circle(x - 7, y + 17.4, 1.8, "eye"); g.circle(x + 7, y + 17.4, 1.8, "eye");
    g.path(`M${r2(x - 7)},${r2(-(y + 7))} Q${r2(x)},${r2(-(y + 3))} ${r2(x + 7)},${r2(-(y + 7))}`, "chl");
  },
  bot(g, x, y) {
    g.rect(x - 14, y, 28, 22, "ch", 3);
    g.circle(x - 6, y + 13, 3, "eye"); g.circle(x + 6, y + 13, 3, "eye");
    g.rect(x - 6, y + 4, 12, 3, "eye");
    g.line(x, y + 22, x, y + 29, "chl"); g.circle(x, y + 30.5, 2, "ch");
  },
  hand(g, x, y, ang = 90) {
    const u = [Math.cos(ang * RAD), Math.sin(ang * RAD)];
    g.circle(x, y, 6.5, "ch");
    g.ellipse(x + u[0] * 7 - u[1] * 4, y + u[1] * 7 + u[0] * 4, 2.2, 4.2, "ch", ang + 60);
  },
  head(g, x, y) { g.circle(x, y + 12, 12, "ch"); g.circle(x - 4.5, y + 14, 2, "eye"); g.circle(x + 4.5, y + 14, 2, "eye"); g.line(x - 4, y + 7, x + 4, y + 7, "chl"); },
  foot(g, x, y) { g.rect(x - 7, y, 9, 12, "ch", 2); g.rect(x - 7, y, 16, 5, "ch", 2.5); },
  prop(g, x, y, ang) {
    for (let k = 0; k < 3; k++) { const a = ang + k * 120; g.ellipse(x + 17 * Math.cos(a * RAD), y + 17 * Math.sin(a * RAD), 15, 5, "chP", a); }
    g.circle(x, y, 4.2, "ch");
  },
};

/* ================= geometry helpers ================= */
// intersection of two circles, choosing the solution on the left of a->b (side=+1) or right (side=-1)
function circleX(ax, ay, ra, bx, by, rb, side) {
  const dx = bx - ax, dy = by - ay, d = Math.hypot(dx, dy);
  if (d > ra + rb + 1e-9 || d < Math.abs(ra - rb) - 1e-9) return null;
  const a = (ra * ra - rb * rb + d * d) / (2 * d), h = Math.sqrt(Math.max(0, ra * ra - a * a));
  const mx = ax + a * dx / d, my = ay + a * dy / d;
  return [mx - side * h * dy / d, my + side * h * dx / d];
}
// points along a circle arc from a0 to a1 (radians) going the way that passes through angle mid
function arcThrough(cx, cy, r, a0, a1, mid, n = 48) {
  const norm = a => ((a % TAU) + TAU) % TAU;
  const d = norm(a1 - a0), dm = norm(mid - a0);
  const sweep = dm < d ? d : d - TAU;
  const out = [];
  for (let i = 0; i <= n; i++) { const a = a0 + sweep * i / n; out.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); }
  return out;
}

/* ---------- involute spur gear outline (20° pressure angle, no undercut, as cut from card) ---------- */
const gearCache = {};
function gearOutline(N, m = 4, alpha = 20 * RAD) {
  const key = N + ":" + m;
  if (gearCache[key]) return gearCache[key];
  const r = m * N / 2, rb = r * Math.cos(alpha), ra = r + m, rf = r - 1.25 * m;
  const inv = phi => Math.tan(phi) - phi;
  const half = Math.PI / (2 * N) + inv(alpha);                      // half-angle of the involute base at the base circle
  const flank = rr => half - inv(Math.acos(clamp(rb / rr, -1, 1)));  // polar half-angle of the tooth at radius rr
  const r0 = Math.max(rb, rf), steps = 7, pts = [];
  for (let k = 0; k < N; k++) {
    const c = k * TAU / N;
    const radii = []; for (let i = 0; i <= steps; i++) radii.push(r0 + (ra - r0) * i / steps);
    if (rf < rb) pts.push([rf * Math.cos(c - half), rf * Math.sin(c - half)]);
    for (const rr of radii) { const a = c - flank(rr); pts.push([rr * Math.cos(a), rr * Math.sin(a)]); }
    for (let i = 1; i < 4; i++) { const a = c - flank(ra) + 2 * flank(ra) * i / 4; pts.push([ra * Math.cos(a), ra * Math.sin(a)]); }
    for (const rr of radii.slice().reverse()) { const a = c + flank(rr); pts.push([rr * Math.cos(a), rr * Math.sin(a)]); }
    if (rf < rb) pts.push([rf * Math.cos(c + half), rf * Math.sin(c + half)]);
    const nxt = (k + 1) * TAU / N;                                     // root arc to the next tooth
    for (let i = 1; i < 4; i++) { const a = c + half + (nxt - half - c - half) * i / 4; pts.push([rf * Math.cos(a), rf * Math.sin(a)]); }
  }
  return (gearCache[key] = { pts, r, ra, rf, rb });
}
const rot = (p, a, cx = 0, cy = 0) => { const c = Math.cos(a), s = Math.sin(a); return p.map(q => [cx + q[0] * c - q[1] * s, cy + q[0] * s + q[1] * c]); };
function inPoly(x, y, poly) {
  let ins = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) ins = !ins;
  }
  return ins;
}

/* ================= mechanism models ================= */
const M = {};

/* ---------- motion types: rotary, reciprocating linear, oscillating ---------- */
M.motions = {
  title: "Three kinds of motion", fs: 1.15, view: "SIDE VIEWS · one crank angle drives all three", box: [-20, -128, 300, 150], drag: null,
  readout: th => [["Crank angle θ", `${Math.round(mod360(th))}°`], ["Rotary", "keeps turning"], ["Linear", `${fmt(10 * (1 + Math.sin(th * RAD)))} mm up`], ["Oscillating", `${fmt(M.motions.swing(th))}°`]],
  swing(th) { return M.creature.link(th).armAng; },
  draw(c, th) {
    const { pen } = c, a = th * RAD;
    void pen;
    // rotary
    c.part("rot", g => {
      g.circle(40, 60, 26, "k"); g.line(40, 60, 40 + 26 * Math.cos(a), 60 + 26 * Math.sin(a), "tick"); g.shaft(40, 60, th);
      g.circle(40 + 18 * Math.cos(a), 60 + 18 * Math.sin(a), 3, "dotY");
    });
    c.labels(g => { g.arc(40, 60, 33, 20, 160, "mo"); g.arc(40, 60, 33, 200, 340, "mo"); g.text(40, 4, "Rotary", "lblB", "middle"); g.text(40, -6, "turns all the way round", "lblS", "middle"); });
    // linear (eccentric cam + follower)
    const lift = 10 * (1 + Math.sin(a)), top = 16 + 10 * Math.sin(a);
    c.part("lin", g => {
      g.circle(140 + 10 * Math.cos(a), 40 + 10 * Math.sin(a), 16, "k2"); g.shaft(140, 40, th);
      g.rect(126, 40 + top, 28, 3, "k"); g.strip(140, 40 + top + 3, 140, 40 + top + 55, 4, "dw");
      g.rect(133, 92, 14, 10, "straw");
    });
    c.labels(g => { g.arrow(166, 78, 166, 108, "mo", true); g.text(140, 4, "Reciprocating", "lblB", "middle"); g.text(140, -6, "straight up and down", "lblS", "middle"); });
    // oscillating (crank-rocker)
    const L = M.creature.link(th), s = 0.62, ox = 222, oy = 26;
    const T = (p) => [ox + p[0] * s, oy + p[1] * s];
    c.part("osc", g => {
      const A = T(L.A), B = T(L.B), P = T(L.P), H = T(L.H);
      g.circle(ox, oy, 12 * s + 3, "k2"); g.shaft(ox, oy, th, 2.4);
      g.strip(A[0], A[1], B[0], B[1], 3.2, "k"); g.strip(B[0], B[1], P[0], P[1], 4, "k"); g.strip(P[0], P[1], H[0], H[1], 4, "k");
      g.pivot(A[0], A[1], 1.6); g.pivot(B[0], B[1], 1.6); g.pivot(P[0], P[1], 1.8);
      CH.hand(g, H[0], H[1], L.armAng);
    });
    c.labels(g => { const P = T(L.P); g.arc(P[0], P[1], 40, 22, 70, "mo"); g.arc(P[0], P[1], 40, 70, 22, "mo"); g.text(240, 4, "Oscillating", "lblB", "middle"); g.text(240, -6, "swings back and forth", "lblS", "middle"); });
    pen.line(-15, 14, 295, 14, "sep");
  },
  check: () => 0,
};

/* ---------- intro: a crank-rocker (four-bar) waving creature ---------- */
M.creature = {
  title: "Hand crank driving a waving creature", view: "SIDE VIEW · box wall and body cut away", box: [-62, -150, 212, 190], drag: [0, 0],
  a: 12, b: 72, c: 28, P: [32, 75], arm: 46,
  link(th) {
    const { a, b, c, P, arm } = this, A = [a * Math.cos(th * RAD), a * Math.sin(th * RAD)];
    const B = circleX(A[0], A[1], b, P[0], P[1], c, -1);
    // bell crank: the arm is glued to the rocker at a fixed 80° bend, and both turn on the shoulder pin
    const armAng = Math.atan2(P[1] - B[1], P[0] - B[0]) / RAD - 80;
    return { A, B, P, H: [P[0] + arm * Math.cos(armAng * RAD), P[1] + arm * Math.sin(armAng * RAD)], armAng };
  },
  readout(th) { const L = this.link(th); return [["Crank angle θ", `${Math.round(mod360(th))}°`], ["Arm angle", `${fmt(L.armAng)}° above level`], ["Input", "rotary (crank)"], ["Output", "oscillating (arm)"]]; },
  draw(c, th) {
    const L = this.link(th);
    boxSide(c, { x0: -42, x1: 58, floor: -26, top: 30, holes: [[8, 34]] });
    c.part("body", g => { g.rect(-14, 34, 70, 62, "chCut", 8); g.circle(14, 110, 14, "ch"); g.circle(9, 113, 2, "eye"); g.circle(19, 113, 2, "eye"); g.path(`M9,-104 Q14,-101 19,-104`, "chl"); }, false);
    c.part("shoulder", g => { g.circle(L.P[0], L.P[1], 4.5, "fxk"); }, false);
    bearing(c, 0, 0);
    c.part("cam", g => { g.circle(0, 0, 17, "k2"); g.line(0, 0, 17 * Math.cos(th * RAD), 17 * Math.sin(th * RAD), "tick"); });
    c.part("shaft", g => g.shaft(0, 0, th));
    c.part("rod", g => { g.strip(L.A[0], L.A[1], L.B[0], L.B[1], 5, "k"); });
    c.part("arm", g => {
      g.strip(L.B[0], L.B[1], L.P[0], L.P[1], 6, "k"); g.strip(L.P[0], L.P[1], L.H[0], L.H[1], 6, "k");
      g.glue(L.P[0] + 7 * Math.cos(L.armAng * RAD), L.P[1] + 7 * Math.sin(L.armAng * RAD));
      CH.hand(g, L.H[0], L.H[1], L.armAng);
    });
    c.part("joints", g => { g.pivot(L.A[0], L.A[1]); g.pivot(L.B[0], L.B[1]); g.pivot(L.P[0], L.P[1]); });
    crankArm(c, 0, 0, th, 30);
    inputArrow(c, 0, 0, 40);
    c.labels(g => {
      g.arc(L.P[0], L.P[1], 58, 24, 70, "mo"); g.arc(L.P[0], L.P[1], 58, 70, 24, "mo");
      g.callout(L.P[0], L.P[1], 80, 70, "shoulder pin (fixed)");
      g.callout(L.B[0], L.B[1], 80, 54, "bent arm turns on the pin");
      g.callout(L.A[0], L.A[1], 80, 8, "crank pin");
      g.callout(52, -22, 80, -22, "box (fixed)");
      g.text(-36, 50, "crank", "lblY", "middle"); g.text(-36, 44, "(input)", "lblS", "middle");
      g.text(104, 122, "wave", "lblBl", "middle"); g.text(104, 116, "(output)", "lblS", "middle");
      const mid = [(L.A[0] + L.B[0]) / 2, (L.A[1] + L.B[1]) / 2];
      g.callout(mid[0], mid[1], 80, 30, "push rod");
    });
  },
  check(th) { const L = this.link(th); return Math.abs(Math.hypot(L.B[0] - L.A[0], L.B[1] - L.A[1]) - this.b) + Math.abs(Math.hypot(L.B[0] - L.P[0], L.B[1] - L.P[1]) - this.c); },
};

/* ---------- base: shaft, bearing, crank ---------- */
M.base = {
  title: "Shaft and hand crank", view: "SIDE VIEW · looking at the crank side of the box", box: [-75, -82, 160, 150], drag: [0, 0],
  params: [{ id: "r", type: "range", label: "Crank arm length", min: 20, max: 45, step: 1, value: 32, unit: "mm" }],
  readout: (th, p) => [["Crank angle θ", `${Math.round(mod360(th))}°`], ["Handle circle", `⌀ ${2 * p.r} mm`], ["Hand travel / turn", `${Math.round(TAU * p.r)} mm`], ["Shaft turns", `${fmt(th / 360, 2)}`]],
  draw(c, th, p) {
    c.part("box", g => { g.rect(-50, -50, 100, 100, "fxk"); }, false);
    c.labels(g => g.text(0, -60, "box side wall (fixed)", "lblS", "middle"));
    c.part("bearing", g => g.circle(0, 0, 5.2, "straw"), false);
    c.part("shaft", g => g.shaft(0, 0, th, 3.4));
    crankArm(c, 0, 0, th, p.r);
    c.labels(g => {
      g.arc(0, 0, p.r + 12, 20, 70, "mi"); g.arc(0, 0, p.r + 12, 200, 250, "mi");
      g.callout(3.6, 3.4, 56, 58, "straw bearing");
      const hx = p.r * Math.cos(th * RAD), hy = p.r * Math.sin(th * RAD);
      g.callout(hx, hy, 56, -26, "handle");
      g.circle(0, 0, p.r, "path");
    });
  },
  check: () => 0,
};

/* ---------- cams and followers ---------- */
M.cam = {
  title: "Cam and follower", fs: 1.15, view: "SIDE VIEW · looking along the shaft (near wall cut away)", box: [-92, -150, 230, 210], drag: [0, 0],
  params: [
    { id: "shape", type: "choice", label: "Cam shape", value: "ecc", options: [["ecc", "Eccentric circle"], ["oval", "Centered oval"]] },
    { id: "R", type: "range", label: "Cam radius R", min: 16, max: 26, step: 1, value: 22, unit: "mm" },
    { id: "e", type: "range", label: "Offset e", min: 0, max: 15, step: 1, value: 8, unit: "mm" },
  ],
  fix(p) { p.e = Math.min(p.e, p.R - 6); },
  // flat-foot follower: foot height = highest point of the cam
  top(th, p) {
    const a = th * RAD;
    if (p.shape === "ecc") return p.R + p.e * Math.sin(a);
    const A = p.R, B = p.R - p.e; return Math.sqrt(A * A * Math.sin(a) ** 2 + B * B * Math.cos(a) ** 2);
  },
  low: p => p.R - p.e,
  lift(th, p) { return this.top(th, p) - this.low(p); },
  contactX(th, p) {
    const a = th * RAD;
    if (p.shape === "ecc") return p.e * Math.cos(a);
    const A = p.R, B = p.R - p.e, h = this.top(th, p); return h ? (A * A - B * B) * Math.sin(a) * Math.cos(a) / h : 0;
  },
  camPts(th, p, n = 120) {
    const a = th * RAD, out = [];
    for (let i = 0; i < n; i++) {
      const t = i * TAU / n;
      if (p.shape === "ecc") out.push([p.e * Math.cos(a) + p.R * Math.cos(t), p.e * Math.sin(a) + p.R * Math.sin(t)]);
      else { const x = p.R * Math.cos(t), y = (p.R - p.e) * Math.sin(t); out.push([x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)]); }
    }
    return out;
  },
  readout(th, p) {
    return [["Crank angle θ", `${Math.round(mod360(th))}°`], ["Lift", `${fmt(this.lift(th, p))} mm`],
      ["Total lift", p.shape === "ecc" ? `2e = ${2 * p.e} mm` : `e = ${p.e} mm`], ["Lifts per turn", p.shape === "ecc" ? "1" : "2"]];
  },
  plot: { yLabel: "lift (mm)", range: () => [0, 30], series: [{ name: "lift", color: BLUE }], f(th, p) { return [M.cam.lift(th, p)]; } },
  draw(c, th, p) {
    const top = this.top(th, p), cx = this.contactX(th, p), rodTop = top + 3 + 74;
    boxSide(c, { x0: -50, x1: 50, floor: -48, top: 52, holes: [[0, 7]] });
    bearing(c, 0, 0);
    c.part("cam", g => {
      g.poly(this.camPts(th, p), "k2");
      const a = th * RAD, ex = p.shape === "ecc" ? p.e : 0;
      g.line(0, 0, (ex + p.R * 0.8) * Math.cos(a), (ex + p.R * 0.8) * Math.sin(a), "tick");
      g.glue(5.5 * Math.cos(a + 2.2), 5.5 * Math.sin(a + 2.2));
    });
    c.part("shaft", g => g.shaft(0, 0, th));
    c.part("follower", g => {
      g.strip(0, top + 3, 0, rodTop, 4, "dw");
      g.rect(-20, top, 40, 3, "k");
      if (!c.o.ghost) g.circle(cx, top, 1.3, "dotY");
    });
    guideStraw(c, 0, 46, 66);
    c.part("char", g => CH.frog(g, 0, rodTop));
    crankArm(c, 0, 0, th, 30);
    inputArrow(c, 0, 0, 40);
    c.labels(g => {
      g.line(-24, this.low(p), 24, this.low(p), "lowL");
      if (this.lift(th, p) > 0.8) g.dimV(28, this.low(p), top, `lift ${fmt(this.lift(th, p))}`);
      g.arrow(-30, rodTop - 4, -30, rodTop + 22, "mo", true);
      g.text(-34, rodTop + 26, "up / down", "lblBl", "end");
      g.text(-34, rodTop + 19, "(output)", "lblS", "end");
      g.callout(-14, top + 1.5, -88, top + 14, "follower foot");
      g.callout(3.5, 60, 60, 74, "guide (straw)");
      const ccx = p.shape === "ecc" ? p.e * Math.cos(th * RAD) : 0, ccy = p.shape === "ecc" ? p.e * Math.sin(th * RAD) : 0;
      g.callout(ccx + 0.5 * (p.R - p.e), ccy - 0.6 * (p.R - p.e), 62, -38, "cam (glued)");
      g.callout(0, 0, 62, -12, "shaft");
      g.callout(cx, top, 62, 30, "contact point");
      g.text(-58, -46, "crank", "lblY", "end"); g.text(-58, -53, "(input)", "lblS", "end");
    });
  },
  check(th, p) {
    // foot must sit on the highest cam point, contact must be under the 40 mm foot, foot must clear the lid
    const pts = this.camPts(th, p, 720), hi = Math.max(...pts.map(q => q[1]));
    const err = Math.abs(hi - this.top(th, p));
    if (Math.abs(this.contactX(th, p)) > 20) return 99;
    if (this.top(th, p) + 3 > 46) return 98;
    if (Math.min(...pts.map(q => q[1])) < -48) return 97;
    return err;
  },
};

/* ---------- cranks and connecting rods (inline slider-crank, vertical guide) ---------- */
M.slider = {
  title: "Crank, connecting rod and slider", fs: 1.4, view: "SIDE VIEW · looking along the shaft (near wall cut away)", box: [-80, -230, 200, 272], drag: [0, 0],
  params: [
    { id: "r", type: "range", label: "Crank radius r", min: 8, max: 18, step: 1, value: 14, unit: "mm" },
    { id: "L", type: "range", label: "Rod length L", min: 40, max: 70, step: 1, value: 55, unit: "mm" },
  ],
  fix(p) { p.L = Math.max(p.L, p.r + 20); },
  ys(th, p) { const a = th * RAD; return p.r * Math.sin(a) + Math.sqrt(p.L * p.L - (p.r * Math.cos(a)) ** 2); },
  readout(th, p) { return [["Crank angle θ", `${Math.round(mod360(th))}°`], ["Slider height", `${fmt(this.ys(th, p) - (p.L - p.r))} mm`], ["Stroke", `2r = ${2 * p.r} mm`], ["Rod / crank", `L/r = ${fmt(p.L / p.r, 2)}`]]; },
  plot: {
    yLabel: "slider height (mm)", range: () => [0, 36], series: [{ name: "slider", color: BLUE }, { name: "pure sine", color: "#77756e", dash: true }],
    f(th, p) { return [M.slider.ys(th, p) - (p.L - p.r), p.r * (1 + Math.sin(th * RAD))]; },
  },
  draw(c, th, p) {
    const a = th * RAD, A = [p.r * Math.cos(a), p.r * Math.sin(a)], ys = this.ys(th, p), top = ys + 100;
    boxSide(c, { x0: -50, x1: 50, floor: -32, top: 96, holes: [[0, 7]] });
    bearing(c, 0, 0);
    c.part("disk", g => { g.circle(0, 0, 24, "k2"); g.line(0, 0, -20 * Math.cos(a), -20 * Math.sin(a), "tick"); g.glue(6 * Math.cos(a + 2.4), 6 * Math.sin(a + 2.4)); });
    c.part("shaft", g => g.shaft(0, 0, th));
    c.part("slider", g => { g.strip(0, ys, 0, top, 5, "dw"); });
    guideStraw(c, 0, 92, 112);
    c.part("rod", g => { g.strip(A[0], A[1], 0, ys, 7, "k"); });
    c.part("joints", g => { g.pivot(A[0], A[1]); g.pivot(0, ys); });
    c.part("char", g => CH.bot(g, 0, top));
    crankArm(c, 0, 0, th, 30);
    inputArrow(c, 0, 0, 40);
    c.labels(g => {
      g.arrow(-26, top + 2, -26, top + 26, "mo", true); g.text(-30, top + 20, "up / down", "lblBl", "end"); g.text(-30, top + 13, "(output)", "lblS", "end");
      g.callout(A[0], A[1], 60, -4, "crank pin (free)");
      g.callout(0, ys, 60, ys + 6, "slider joint (free)");
      g.callout(A[0] / 2, (A[1] + ys) / 2, 60, 46, `rod, always ${p.L} mm`);
      g.callout(3.5, 104, 60, 124, "guide (straw)");
      g.callout(14, -18, 60, -26, "crank disk (glued)");
      g.text(-58, 40, "crank", "lblY", "end"); g.text(-58, 34, "(input)", "lblS", "end");
    });
  },
  check(th, p) {
    const a = th * RAD, A = [p.r * Math.cos(a), p.r * Math.sin(a)], ys = this.ys(th, p);
    if (ys > 92 - 3 || ys + 100 < 112) return 99;                 // slider joint stays under the guide, rod stays in it
    return Math.abs(Math.hypot(A[0], A[1] - ys) - p.L);
  },
};

/* ---------- levers and pivots (cam-driven push rod under a lever) ---------- */
M.lever = {
  title: "Lever on a fixed pivot", fs: 1.15, view: "SIDE VIEW · looking along the shaft (near wall cut away)", box: [-100, -128, 285, 175], drag: [0, 0],
  R: 18, e: 8, h: 6, rod: 52,
  params: [
    { id: "ain", type: "range", label: "Input arm (push rod → pivot)", min: 20, max: 60, step: 1, value: 30, unit: "mm" },
    { id: "aout", type: "range", label: "Output arm (pivot → hand)", min: 20, max: 90, step: 1, value: 70, unit: "mm" },
    { id: "side", type: "choice", label: "Hand on", value: "opp", options: [["opp", "Opposite side"], ["same", "Same side"]] },
  ],
  tip(th) { return this.R + this.e * Math.sin(th * RAD) + 3 + this.rod; },
  py() { return this.R + 3 + this.rod + this.h / 2; },
  beta(th, p) {                                                   // lever angle so its underside touches the push-rod tip
    const yt = this.tip(th), py = this.py(), f = b => py - p.ain * Math.tan(b) - (this.h / 2) / Math.cos(b) - yt;
    let lo = -1.2, hi = 1.2;
    for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (f(m) > 0) lo = m; else hi = m; }
    return (lo + hi) / 2;
  },
  out(th, p) { const b = this.beta(th, p), s = p.side === "opp" ? 1 : -1; return [p.ain + s * p.aout * Math.cos(b), this.py() + s * p.aout * Math.sin(b)]; },
  travel(p) { let lo = 1e9, hi = -1e9; for (let t = 0; t < 360; t += 5) { const y = this.out(t, p)[1]; lo = Math.min(lo, y); hi = Math.max(hi, y); } return hi - lo; },
  readout(th, p) {
    const T = this.travel(p);
    return [["Crank angle θ", `${Math.round(mod360(th))}°`], ["Lever angle", `${fmt(this.beta(th, p) / RAD)}°`], ["Push rod travel", `${2 * this.e} mm`], ["Hand travel", `${fmt(T)} mm (×${fmt(T / (2 * this.e), 1)})`]];
  },
  plot: {
    yLabel: "height change (mm)", range: () => [-40, 40], series: [{ name: "push rod", color: Y }, { name: "hand", color: BLUE }],
    f(th, p) { const L = M.lever, mid = L.out(0, { ...p }); return [L.e * Math.sin(th * RAD), L.out(th, p)[1] - L.py()]; },
  },
  draw(c, th, p) {
    const b = this.beta(th, p), py = this.py(), u = [Math.cos(b), Math.sin(b)], s = p.side === "opp" ? 1 : -1;
    const tl = -Math.max(p.ain + 10, s < 0 ? p.aout + 8 : 0), tr = s > 0 ? p.aout + 8 : 10;
    const O = this.out(th, p), foot = this.R + this.e * Math.sin(th * RAD);
    boxSide(c, { x0: -45, x1: 45, floor: -40, top: 40, holes: [[0, 7]] });
    c.part("post", g => { g.rect(p.ain - 4, 44, 8, py - 44, "fxk"); }, false);
    bearing(c, 0, 0);
    c.part("cam", g => { g.circle(this.e * Math.cos(th * RAD), this.e * Math.sin(th * RAD), this.R, "k2"); g.line(0, 0, (this.e + 14) * Math.cos(th * RAD), (this.e + 14) * Math.sin(th * RAD), "tick"); });
    c.part("shaft", g => g.shaft(0, 0, th));
    c.part("pushrod", g => { g.rect(-14, foot, 28, 3, "k"); g.strip(0, foot + 3, 0, this.tip(th), 4, "dw"); });
    guideStraw(c, 0, 34, 52);
    c.part("lever", g => {
      // centreline offset so the underside passes through the push-rod tip
      const n = [-u[1], u[0]];
      g.strip(p.ain + tl * u[0], py + tl * u[1], p.ain + tr * u[0], py + tr * u[1], this.h, "k");
      g.pivot(p.ain, py, 2.6);
      CH.hand(g, O[0], O[1] + 0, 90);
      void n;
    });
    crankArm(c, 0, 0, th, 30);
    inputArrow(c, 0, 0, 40);
    c.labels(g => {
      const pathPts = []; for (let t = 0; t <= 360; t += 6) pathPts.push(this.out(t, p));
      g.poly(pathPts, "path", false);
      g.arrow(O[0] + 12, py - 12, O[0] + 12, py + 12, "mo", true);
      g.text(O[0] + 16, py + 3, "hand", "lblBl"); g.text(O[0] + 16, py - 4, "(output)", "lblS");
      g.callout(p.ain, py, p.ain + 10, py + 32, "fixed pivot", "start");
      g.callout(p.ain + 2, 52, p.ain + 22, 20, "pivot post (glued)", "start");
      g.callout(0, this.tip(th) - 6, -60, 92, "push rod");
      g.callout(-10, -6, -94, -26, "cam", "start");
      g.text(-58, 40, "crank", "lblY", "end"); g.text(-58, 34, "(input)", "lblS", "end");
      g.dimH(0, p.ain, py - 20 > 52 ? py - 26 : 56, `${p.ain}`);
    });
  },
  check(th, p) {
    // underside of the lever must pass through the push-rod tip
    const b = this.beta(th, p), y = this.py() - p.ain * Math.tan(b) - (this.h / 2) / Math.cos(b);
    return Math.abs(y - this.tip(th));
  },
};

/* ---------- pulleys and belts ---------- */
M.pulley = {
  title: "Two pulleys and a belt", view: "SIDE VIEW · looking along both shafts", box: [-58, -82, 222, 150], drag: [0, 0],
  d: 100,
  params: [
    { id: "rin", type: "range", label: "Input pulley radius", min: 10, max: 30, step: 1, value: 15, unit: "mm" },
    { id: "rout", type: "range", label: "Output pulley radius", min: 10, max: 40, step: 1, value: 30, unit: "mm" },
    { id: "belt", type: "choice", label: "Belt", value: "open", options: [["open", "Open"], ["cross", "Crossed"]] },
  ],
  ratio: p => (p.belt === "open" ? 1 : -1) * p.rin / p.rout,
  belt(p) {
    const r1 = p.rin, r2_ = p.rout, d = this.d;
    if (p.belt === "open") {
      const g = Math.acos((r1 - r2_) / d), n1 = g, n2 = -g;
      const P1 = [r1 * Math.cos(n1), r1 * Math.sin(n1)], Q1 = [d + r2_ * Math.cos(n1), r2_ * Math.sin(n1)];
      const Q2 = [d + r2_ * Math.cos(n2), r2_ * Math.sin(n2)], P2 = [r1 * Math.cos(n2), r1 * Math.sin(n2)];
      return { pts: [P1, ...arcThrough(d, 0, r2_, n1, n2, 0), P2, ...arcThrough(0, 0, r1, n2, n1, Math.PI)], tang: [[P1, Q1, n1], [P2, Q2, n2]] };
    }
    const g = Math.acos((r1 + r2_) / d), n1 = g, n2 = -g;
    const P1 = [r1 * Math.cos(n1), r1 * Math.sin(n1)], Q1 = [d - r2_ * Math.cos(n1), -r2_ * Math.sin(n1)];
    const Q2 = [d - r2_ * Math.cos(n2), -r2_ * Math.sin(n2)], P2 = [r1 * Math.cos(n2), r1 * Math.sin(n2)];
    return { pts: [P1, ...arcThrough(d, 0, r2_, n1 + Math.PI, n2 + Math.PI, 0), P2, ...arcThrough(0, 0, r1, n2, n1, Math.PI)], tang: [[P1, Q1, n1], [P2, Q2, n2]], cross: [d * r1 / (r1 + r2_), 0] };
  },
  readout(th, p) { const k = this.ratio(p); return [["Crank angle θ", `${Math.round(mod360(th))}°`], ["Output angle", `${Math.round(mod360(th * k))}°`], ["ω out / ω in", `${k > 0 ? "+" : "−"}${fmt(Math.abs(k), 2)}`], ["Direction", k > 0 ? "same" : "opposite"]]; },
  draw(c, th, p) {
    const k = this.ratio(p), tOut = th * k, d = this.d, B = this.belt(p);
    c.part("box", g => { g.rect(-52, -52, d + 100, 104, "inside"); g.text(d + 44, 44, "box side (fixed)", "lblS", "end"); }, false);
    c.part("pulleys", g => {
      for (const [x, r, t] of [[0, p.rin, th], [d, p.rout, tOut]]) {
        g.circle(x, 0, r + 4, "flange"); g.circle(x, 0, r, "k2");
        for (let s = 0; s < 3; s++) { const a = (t + s * 120) * RAD; g.line(x + 4 * Math.cos(a), 4 * Math.sin(a), x + (r - 2) * Math.cos(a), (r - 2) * Math.sin(a), "tick"); }
        g.glue(x + 6 * Math.cos((t + 60) * RAD), 6 * Math.sin((t + 60) * RAD));
      }
    });
    c.part("belt", g => {
      g.poly(B.pts, "belt");
      const len = (p.rin * th * RAD);
      g.poly(B.pts, "beltDash", true, { "stroke-dashoffset": r2(len) });
    });
    c.part("shaft", g => { g.shaft(0, 0, th); g.shaft(d, 0, tOut); });
    c.part("char", g => CH.prop(g, d, 0, tOut + 30));
    crankArm(c, 0, 0, th, 26);
    c.labels(g => {
      g.arc(0, 0, 36, 200, 250, "mi"); g.text(-30, 44, "crank (input)", "lblY", "middle");
      if (k > 0) g.arc(d, 0, p.rout + 12, 20, 70, "mo"); else g.arc(d, 0, p.rout + 12, 70, 20, "mo");
      g.text(d, -p.rout - 14, k > 0 ? "same direction" : "opposite direction", "lblBl", "middle");
      g.callout(B.tang[0][0][0] * 0.5 + B.tang[0][1][0] * 0.5, B.tang[0][0][1] * 0.5 + B.tang[0][1][1] * 0.5, 50, 58, "belt (rubber band)", "middle");
      g.callout(-p.rin - 3, -3, -54, -60, "flanges keep the belt on", "start");
      if (B.cross) { g.circle(B.cross[0], 0, 4, "warnRing"); g.callout(B.cross[0], -4, B.cross[0] - 6, -40, "strands cross: give them a gap", "middle"); }
    });
  },
  check(th, p) {
    const B = this.belt(p); let err = 0;
    for (const [P, Q] of B.tang) {
      const t = [Q[0] - P[0], Q[1] - P[1]], L = Math.hypot(...t);
      err = Math.max(err, Math.abs((P[0] * t[0] + P[1] * t[1]) / L), Math.abs(((Q[0] - this.d) * t[0] + Q[1] * t[1]) / L)); // tangent ⟂ radius
    }
    return err;
  },
};

/* ---------- gears ---------- */
M.gears = {
  title: "Two meshing spur gears", view: "SIDE VIEW · looking along both shafts", box: [-72, -78, 268, 150], drag: [0, 0],
  m: 4, clr: 0.6,
  params: [
    { id: "N1", type: "range", label: "Input gear teeth", min: 10, max: 30, step: 1, value: 12, unit: "" },
    { id: "N2", type: "range", label: "Output gear teeth", min: 10, max: 30, step: 1, value: 24, unit: "" },
    { id: "pre", type: "preset", label: "Try", options: [["12 : 24", { N1: 12, N2: 24 }], ["24 : 12", { N1: 24, N2: 12 }], ["16 : 16", { N1: 16, N2: 16 }]] },
  ],
  cd(p) { return this.m * (p.N1 + p.N2) / 2 + this.clr; },
  a2(th, p) { return Math.PI + Math.PI / p.N2 - th * RAD * p.N1 / p.N2; },
  readout(th, p) { const k = p.N1 / p.N2; return [["Crank angle θ", `${Math.round(mod360(th))}°`], ["Output angle", `${Math.round(mod360(this.a2(th, p) / RAD - 180 - 180 / p.N2))}°`], ["ω out / ω in", `−${fmt(k, 2)}`], ["Center distance", `${fmt(this.cd(p))} mm`]]; },
  draw(c, th, p) {
    const g1 = gearOutline(p.N1, this.m), g2 = gearOutline(p.N2, this.m), cd = this.cd(p), a1 = th * RAD, a2 = this.a2(th, p);
    c.part("box", g => { g.rect(-68, -70, 260, 140, "inside"); g.text(-64, -65, "box side (fixed)", "lblS"); }, false);
    c.part("gears", g => {
      g.poly(rot(g1.pts, a1), "k2"); g.poly(rot(g2.pts, a2, cd, 0), "k");
      if (!c.o.ghost) { g.circle(0, 0, g1.r, "pitch"); g.circle(cd, 0, g2.r, "pitch"); }
      g.line(0, 0, (g1.r - 6) * Math.cos(a1), (g1.r - 6) * Math.sin(a1), "tickY");
      g.line(cd, 0, cd + (g2.r - 6) * Math.cos(a2 - Math.PI - Math.PI / p.N2), (g2.r - 6) * Math.sin(a2 - Math.PI - Math.PI / p.N2), "tickB");
      g.glue(6 * Math.cos(a1 + 1.6), 6 * Math.sin(a1 + 1.6)); g.glue(cd + 6 * Math.cos(a2 + 1.6), 6 * Math.sin(a2 + 1.6));
    });
    c.part("shaft", g => { g.shaft(0, 0, th); g.shaft(cd, 0, a2 / RAD); });
    crankArm(c, 0, 0, th, Math.min(26, g1.rf - 4));
    c.labels(g => {
      g.arc(0, 0, g1.ra + 6, 200, 250, "mi"); g.text(-g1.ra + 2, g1.ra + 6, "input", "lblY", "middle");
      g.arc(cd, 0, g2.ra + 6, 290, 340, "mo"); g.arc(cd, 0, g2.ra + 6, 110, 160, "mo");
      g.text(cd + g2.ra * 0.7, g2.ra + 6, "output (opposite way)", "lblBl", "middle");
      g.text(-g1.ra * 0.2, -g1.ra - 14, `${p.N1} teeth`, "lblB", "middle"); g.text(cd, -g2.ra - 8, `${p.N2} teeth`, "lblB", "middle");
      g.callout(g1.r, 0, g1.r + 2, -g1.ra - 4 > -64 ? -50 : -50, "pitch circles touch", "middle");
    });
  },
  check(th, p) {
    // no tooth of gear 2 may sit inside gear 1 (allowing card tolerance of 0.05 mm)
    const g1 = gearOutline(p.N1, this.m), g2 = gearOutline(p.N2, this.m), cd = this.cd(p);
    const P1 = rot(g1.pts, th * RAD), P2 = rot(g2.pts, this.a2(th, p), cd, 0);
    let bad = 0;
    for (const q of P2) if (Math.hypot(q[0], q[1]) < g1.ra && inPoly(q[0], q[1], P1)) bad++;
    for (const q of P1) if (Math.hypot(q[0] - cd, q[1]) < g2.ra && inPoly(q[0], q[1], P2)) bad++;
    return bad;
  },
};

/* ---------- cam timing: several cams on one shaft ---------- */
M.timing = {
  title: "Three cams on one shaft", fs: 1.2, view: "FRONT VIEW · shaft runs left–right  +  SIDE VIEWS of each cam below", box: [-38, -160, 236, 296], drag: null,
  R: 22, e: 9,
  params: [
    { id: "n", type: "choice", label: "Cams", value: "3", options: [["2", "Two"], ["3", "Three"]] },
    { id: "ph2", type: "range", label: "Cam 2 phase", min: 0, max: 345, step: 15, value: 180, unit: "°" },
    { id: "ph3", type: "range", label: "Cam 3 phase", min: 0, max: 345, step: 15, value: 90, unit: "°" },
    { id: "pre", type: "preset", label: "Try", options: [["Together", { ph2: 0, ph3: 0 }], ["Alternating", { ph2: 180, ph3: 0 }], ["0° · 90° · 180°", { ph2: 90, ph3: 180 }]] },
  ],
  cams(p) { const xs = p.n === "2" ? [55, 125] : [40, 90, 140]; const ph = [0, p.ph2, p.ph3]; return xs.map((x, i) => ({ x, ph: ph[i], col: [BLUE, GREEN, PURPLE][i], name: ["leg 1", "leg 2", "head"][i] })); },
  lift(th, ph) { return this.e * (1 + Math.sin((th + ph) * RAD)); },
  readout(th, p) {
    const cs = this.cams(p), r = [["Crank angle θ", `${Math.round(mod360(th))}°`]];
    for (let i = 0; i < 3; i++) r.push([`Cam ${i + 1} lift`, cs[i] ? `${fmt(this.lift(th, cs[i].ph))} mm` : "—"]);
    return r;
  },
  plot: {
    yLabel: "lift (mm)", range: () => [0, 20],
    series: [{ name: "cam 1", color: BLUE }, { name: "cam 2", color: GREEN }, { name: "cam 3", color: PURPLE }],
    f(th, p) { return M.timing.cams(p).map(cm => M.timing.lift(th, cm.ph)); },
  },
  draw(c, th, p) {
    const { R, e } = this, cs = this.cams(p);
    // front view box: walls at x=0 and x=180
    c.part("box", g => {
      g.rect(0, -48, 180, 98, "inside");
      g.rect(-4, -52, 4, 106, "fxk"); g.rect(180, -52, 4, 106, "fxk"); g.rect(0, -52, 180, 4, "fxk");
      let x = 0; for (const cm of cs) { g.rect(x, 50, cm.x - 3.5 - x, 4, "fxk"); x = cm.x + 3.5; } g.rect(x, 50, 180 - x, 4, "fxk");
    }, false);
    c.part("shaft", g => { g.rect(-24, -3, 214, 6, "dwF"); });
    c.part("bearing", g => { g.rect(-6, -4.6, 8, 9.2, "straw"); g.rect(178, -4.6, 8, 9.2, "straw"); }, false);
    c.part("crank", g => { const hy = 26 * Math.sin(th * RAD); g.rect(-15, Math.min(0, hy) - 3, 5, Math.abs(hy) + 6, "crk"); g.rect(-30, hy - 3, 16, 6, "crkH"); });
    c.part("cams", g => {
      for (const cm of cs) {
        const cy = e * Math.sin((th + cm.ph) * RAD), top = cy + R, rod = top + 3 + 66;
        g.rect(cm.x - 10, -4.5, 4, 9, "k"); g.rect(cm.x + 6, -4.5, 4, 9, "k");       // spacer collars
        g.rect(cm.x - 3, cy - R, 6, 2 * R, "k2");
        g.rect(cm.x - 11, top, 22, 3, "k"); g.strip(cm.x, top + 3, cm.x, rod, 4, "dw");
        if (cm.name === "head") CH.head(g, cm.x, rod); else CH.foot(g, cm.x, rod);
      }
    });
    c.part("guide", g => { for (const cm of cs) g.rect(cm.x - 3.5, 44, 7, 20, "straw"); }, false);
    // side views of each cam (end-on), same moment
    c.part("ends", g => {
      for (const cm of cs) {
        const ox = cm.x, oy = -98, s = 0.62, a = (th + cm.ph) * RAD;
        g.circle(ox + e * s * Math.cos(a), oy + e * s * Math.sin(a), R * s, "k2");
        g.line(ox, oy, ox + (e + R * 0.8) * s * Math.cos(a), oy + (e + R * 0.8) * s * Math.sin(a), "tick");
        g.shaft(ox, oy, th + cm.ph, 2.2);
        g.rect(ox - 10, oy + (R + e * Math.sin(a)) * s, 20, 2, "k");
      }
    });
    c.labels(g => {
      g.line(-30, -70, 195, -70, "sep");
      for (const cm of cs) {
        g.text(cm.x, -128, `cam ${cs.indexOf(cm) + 1} · ${cm.ph}°`, "lblS", "middle", { style: `fill:${cm.col}` });
        g.arrow(cm.x + 16, 100, cm.x + 16, 122, "mo", true);
        g.text(cm.x, 150, cm.name, "lblS", "middle");
      }
      g.text(-32, 30, "crank", "lblY", "start");
      g.callout(cs[0].x - 8, 0, 20, -34, "spacers (glued)", "middle");
      g.text(90, -66, "side views (looking along the shaft), same moment", "lblS", "middle");
    });
  },
  check(th, p) {
    // followers must stay below the lid and the cams must not touch the floor
    for (const cm of this.cams(p)) { const cy = this.e * Math.sin((th + cm.ph) * RAD); if (cy + this.R + 3 > 44 || cy - this.R < -48) return 99; }
    return 0;
  },
};

/* ================= viewer component ================= */
const viewers = [];
const ICON = {
  in: `<svg viewBox="0 0 22 12"><path d="M3 9 A7 7 0 0 1 17 6" fill="none" stroke="${Y}" stroke-width="2.2"/><path d="M14 2 L19 6 L14 9 Z" fill="${Y}"/></svg>`,
  out: `<svg viewBox="0 0 22 12"><line x1="2" y1="6" x2="16" y2="6" stroke="${BLUE}" stroke-width="2.2"/><path d="M14 1.5 L21 6 L14 10.5 Z" fill="${BLUE}"/></svg>`,
  fx: `<svg viewBox="0 0 22 12"><rect x="1" y="1" width="20" height="10" fill="url(#hatchK)" stroke="#6b4a24"/></svg>`,
  pv: `<svg viewBox="0 0 22 12"><circle cx="11" cy="6" r="4.6" fill="#121214" stroke="#f3f1ea" stroke-width="1.6"/><circle cx="11" cy="6" r="1.6" fill="#f3f1ea"/></svg>`,
  gl: `<svg viewBox="0 0 22 12"><rect x="7.5" y="2.5" width="7" height="7" fill="${AMBER}" transform="rotate(45 11 6)"/></svg>`,
};
const LEGEND = `<div class="vlegend" aria-label="Diagram key"><span>${ICON.in}input (crank)</span><span>${ICON.out}output motion</span><span>${ICON.fx}fixed to the box</span><span>${ICON.pv}free joint: turns</span><span>${ICON.gl}glued: no turning</span></div>`;

function Viewer(host, model) {
  const st = { th: 0, play: !REDUCED, speed: 1, ghost: REDUCED, p: {} };
  const defaults = () => { (model.params || []).forEach(q => { if (q.type !== "preset") st.p[q.id] = q.value; }); };
  defaults();
  host.classList.add("viewer");
  host.innerHTML = `
    <div class="vz"><div class="vtag">${model.view}</div>
      <svg class="vsvg" viewBox="${model.box.join(" ")}" role="img" aria-label="${model.title}" style="--fs:${model.fs || 1}"></svg>
      <div class="vsim">Idealized simulation: real cardboard bends, slips and rubs. Prototype with your own materials.</div></div>
    <div class="vctl">
      <div class="vrow"><button class="btn vplay" type="button"></button><button class="btn vreset" type="button">↺ Reset</button></div>
      <label class="vfield"><span>Crank angle <output class="vang"></output></span><input class="vangle" type="range" min="0" max="360" step="1" aria-label="Crank angle in degrees"></label>
      <label class="vfield"><span>Speed <output class="vspd"></output></span><input class="vspeed" type="range" min="0.25" max="3" step="0.25" aria-label="Animation speed"></label>
      <div class="vparams"></div>
      <label class="vchk"><input type="checkbox" class="vghost"> Show 4 positions (0°, 90°, 180°, 270°)</label>
      <dl class="vread"></dl>
      ${model.plot ? `<svg class="vplot" viewBox="0 0 340 186" role="img" aria-label="${model.plot.yLabel} against crank angle"></svg>` : ""}
    </div>${LEGEND}`;
  const q = s => host.querySelector(s);
  const svg = q(".vsvg"), plot = q(".vplot"), bPlay = q(".vplay"), ang = q(".vangle"), spd = q(".vspeed"), ghost = q(".vghost");
  const ctrls = {};
  for (const par of model.params || []) {
    const wrap = document.createElement("div"); wrap.className = "vfield";
    if (par.type === "range") {
      wrap.innerHTML = `<label><span>${par.label} <output></output></span><input type="range" min="${par.min}" max="${par.max}" step="${par.step}"></label>`;
      const inp = wrap.querySelector("input"), out = wrap.querySelector("output");
      inp.addEventListener("input", () => { st.p[par.id] = +inp.value; changed(); });
      ctrls[par.id] = { sync() { inp.value = st.p[par.id]; out.textContent = st.p[par.id] + (par.unit ? " " + par.unit : ""); } };
    } else {
      wrap.innerHTML = `<span class="vlab">${par.label}</span><div class="seg" role="group" aria-label="${par.label}"></div>`;
      const seg = wrap.querySelector(".seg");
      const btns = par.options.map(([v, lab]) => {
        const b = document.createElement("button"); b.type = "button"; b.className = "btn sm"; b.textContent = par.type === "preset" ? v : lab;
        b.addEventListener("click", () => { if (par.type === "preset") Object.assign(st.p, lab); else st.p[par.id] = v; changed(); });
        seg.appendChild(b); return [v, b];
      });
      if (par.type !== "preset") ctrls[par.id] = { sync() { btns.forEach(([v, b]) => { b.classList.toggle("on", v === st.p[par.id]); b.setAttribute("aria-pressed", v === st.p[par.id]); }); } };
    }
    q(".vparams").appendChild(wrap);
  }
  function changed() { if (model.fix) model.fix(st.p); syncUI(); render(); }
  function syncUI() {
    bPlay.textContent = st.play ? "❚❚ Pause" : "▶ Play"; bPlay.classList.toggle("on", st.play); bPlay.setAttribute("aria-pressed", st.play);
    ang.value = Math.round(mod360(st.th)); q(".vang").textContent = Math.round(mod360(st.th)) + "°";
    spd.value = st.speed; q(".vspd").textContent = st.speed + "×";
    ghost.checked = st.ghost;
    for (const k in ctrls) ctrls[k].sync();
  }
  function render() {
    svg.textContent = "";
    const pen = new Pen(svg);
    if (st.ghost) { const gp = pen.group("ghost"); for (const a of [0, 90, 180, 270]) model.draw(Ctx(gp.group(), { ghost: true }), a, st.p); }
    model.draw(Ctx(pen.group()), st.th, st.p);
    const rows = model.readout(st.th, st.p);
    q(".vread").innerHTML = rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join("");
    if (plot) drawPlot(plot, model.plot, st.th, st.p);
    ang.value = Math.round(mod360(st.th)); q(".vang").textContent = Math.round(mod360(st.th)) + "°";
    svg.setAttribute("aria-label", `${model.title}, crank at ${Math.round(mod360(st.th))} degrees. ` + rows.slice(1).map(r => r.join(" ")).join(", "));
  }
  bPlay.addEventListener("click", () => { st.play = !st.play; syncUI(); });
  q(".vreset").addEventListener("click", () => { st.th = 0; st.speed = 1; defaults(); changed(); });
  ang.addEventListener("input", () => { st.th = +ang.value; st.play = false; syncUI(); render(); });
  spd.addEventListener("input", () => { st.speed = +spd.value; syncUI(); });
  ghost.addEventListener("change", () => { st.ghost = ghost.checked; render(); });
  // drag the crank directly
  if (model.drag) {
    let drag = false;
    const toAng = ev => { const pt = svg.createSVGPoint(); pt.x = ev.clientX; pt.y = ev.clientY; const m = pt.matrixTransform(svg.getScreenCTM().inverse()); return mod360(Math.atan2(-m.y - model.drag[1], m.x - model.drag[0]) / RAD); };
    svg.addEventListener("pointerdown", ev => { drag = true; svg.setPointerCapture(ev.pointerId); st.play = false; st.th = toAng(ev); syncUI(); render(); });
    svg.addEventListener("pointermove", ev => { if (drag) { st.th = toAng(ev); render(); } });
    svg.addEventListener("pointerup", () => { drag = false; });
    svg.classList.add("draggable");
  }
  const chapter = host.closest("section.chapter")?.id;
  const v = { host, model, st, chapter, render, sync: syncUI, tick(dt) { if (st.play) { st.th = mod360(st.th + dt * 60 * st.speed); render(); } }, pause() { st.play = false; syncUI(); } };
  viewers.push(v);
  syncUI(); render();
  return v;
}

function drawPlot(svg, pl, th, p) {
  svg.textContent = "";
  const W = 340, H = 186, L = 50, R = 12, T = 26, B = 36, [y0, y1] = pl.range(p);
  const X = t => L + t / 360 * (W - L - R), Yv = v => T + (1 - (v - y0) / (y1 - y0)) * (H - T - B);
  const g = (tag, a) => svgEl(tag, a, svg);
  g("rect", { x: L, y: T, width: W - L - R, height: H - T - B, class: "plBg" });
  for (const t of [0, 90, 180, 270, 360]) { g("line", { x1: X(t), y1: T, x2: X(t), y2: H - B, class: "plGrid" }); const tx = g("text", { x: X(t), y: H - B + 15, class: "plT", "text-anchor": "middle" }); tx.textContent = t + "°"; }
  for (const v of [y0, (y0 + y1) / 2, y1]) { g("line", { x1: L, y1: Yv(v), x2: W - R, y2: Yv(v), class: "plGrid" }); const tx = g("text", { x: L - 6, y: Yv(v) + 4, class: "plT", "text-anchor": "end" }); tx.textContent = fmt(v, 0); }
  const xl = g("text", { x: (L + W - R) / 2, y: H - 4, class: "plT", "text-anchor": "middle" }); xl.textContent = "crank angle θ";
  const yl = g("text", { x: 13, y: (T + H - B) / 2, class: "plT", "text-anchor": "middle", transform: `rotate(-90 13 ${(T + H - B) / 2})` }); yl.textContent = pl.yLabel;
  const vals = []; for (let t = 0; t <= 360; t += 3) vals.push([t, pl.f(t, p)]);
  const n = vals[0][1].length;
  for (let s = 0; s < n; s++) {
    const se = pl.series[s];
    g("polyline", { points: vals.map(([t, v]) => `${r2(X(t))},${r2(Yv(v[s]))}`).join(" "), fill: "none", stroke: se.color, "stroke-width": se.dash ? 1.5 : 2.4, "stroke-dasharray": se.dash ? "4 4" : null });
  }
  const tt = mod360(th), now = pl.f(tt, p);
  g("line", { x1: X(tt), y1: T, x2: X(tt), y2: H - B, stroke: Y, "stroke-width": 1.5 });
  for (let s = 0; s < n; s++) if (!pl.series[s].dash) g("circle", { cx: X(tt), cy: Yv(now[s]), r: 4, fill: pl.series[s].color, stroke: "#121214", "stroke-width": 1.5 });
  let lx = L + 4;
  for (let s = 0; s < n; s++) { const se = pl.series[s]; g("rect", { x: lx, y: 8, width: 12, height: 4, fill: se.color }); const tx = g("text", { x: lx + 16, y: 14, class: "plT" }); tx.textContent = se.name; lx += 26 + se.name.length * 6.8; }
}

/* ================= build-step figures (static, drawn from the same model) ================= */
function stepFigures() {
  document.querySelectorAll("ol.steps[data-mech]").forEach(ol => {
    const model = M[ol.dataset.mech], p = {};
    (model.params || []).forEach(q => { if (q.type !== "preset") p[q.id] = q.value; });
    const th = +(ol.dataset.angle || 60);
    ol.querySelectorAll("li[data-parts]").forEach(li => {
      const fig = document.createElement("div"); fig.className = "stepfig";
      const svg = svgEl("svg", { viewBox: model.box.join(" "), role: "img", "aria-label": "Build step illustration" }, fig);
      model.draw(Ctx(new Pen(svg), { parts: li.dataset.parts.split(","), hl: li.dataset.hl, nolabels: true }), th, p);
      li.prepend(fig);
    });
  });
}

/* ================= exploded front views (static) ================= */
// joint badges: free (turns), glued, slide, fixed
function badge(g, x, y, type) {
  if (type === "free") g.pivot(x, y, 2.6);
  else if (type === "glued") g.glue(x, y, 3.6);
  else if (type === "slide") g.arrow(x, y - 4, x, y + 4, "mo", true);
}
const F = {   // front-view part shapes (shaft runs left–right at y = 0)
  wall(g, x, h = 70, cy = 0) { g.rect(x - 2, cy - h / 2, 4, h, "fxk"); },
  straw(g, x, w = 10) { g.rect(x - w / 2, -4.6, w, 9.2, "straw"); },
  collar(g, x) { g.rect(x - 1.5, -9, 3, 18, "k"); },
  disk(g, x, R, w = 6, cls = "k2", cy = 0) { g.rect(x - w / 2, cy - R, w, 2 * R, cls); },
  dowel(g, x0, x1, y = 0) { g.rect(x0, y - 3, x1 - x0, 6, "dwF"); },
  crank(g, x, r = 32) { g.rect(x - 2, -4, 4, r + 8, "crk"); g.rect(x - 16, r - 3, 14, 6, "crkH"); },
  lead(g, x0, x1, y = 0) { g.line(x0, y, x1, y, "explode"); },
};
const DIAGRAMS = {
  base(pen) {
    const g = pen;
    F.dowel(g, -10, 190, -40);
    g.text(90, -52, "6 mm dowel shaft, about 200 mm long: slides in from the crank side", "lblS", "middle");
    F.crank(g, 0); F.collar(g, 30); F.wall(g, 45); F.straw(g, 45); F.collar(g, 60); F.collar(g, 150); F.wall(g, 165); F.straw(g, 165); F.collar(g, 180);
    F.lead(g, -16, 196);
    g.arrow(90, -34, 90, -10, "mm");
    const L = [[0, "crank + handle", "glued"], [30, "collar", "glued"], [45, "wall + bearing", "free"], [60, "collar", "glued"], [150, "collar", "glued"], [165, "wall + bearing", "free"], [180, "collar", "glued"]];
    L.forEach(([x, s, j], i) => { badge(g, x, 46 + (i % 2) * 14, j); g.text(x, 52 + (i % 2) * 14, s, "lblS", "middle"); g.line(x, 40 + (i % 2) * 14, x, 10, "lead"); });
  },
  cam(pen) {
    const g = pen;
    F.dowel(g, -10, 190);
    F.crank(g, 0); F.wall(g, 30); F.straw(g, 30); F.collar(g, 70); F.disk(g, 90, 22, 9); F.collar(g, 110); F.wall(g, 160); F.straw(g, 160);
    g.rect(78, 30, 24, 3, "k"); g.rect(88, 33, 4, 50, "dw"); g.rect(86, 52, 8, 18, "straw"); g.rect(40, 58, 110, 4, "fxk");
    g.arrow(110, 40, 110, 56, "mo", true);
    const L = [[0, "crank", "glued"], [30, "straw bearing", "free"], [70, "collar", "glued"], [90, "cam: 3 disks glued", "glued"], [110, "collar", "glued"], [160, "straw bearing", "free"]];
    L.forEach(([x, s, j], i) => { badge(g, x, -38 - (i % 2) * 14, j); g.text(x, -48 - (i % 2) * 14, s, "lblS", "middle"); g.line(x, -32 - (i % 2) * 14, x, -24, "lead"); });
    g.callout(94, 61, 125, 82, "guide straw, glued into the lid"); g.callout(92, 40, 125, 30, "follower slides up and down");
  },
  slider(pen) {
    const g = pen;
    F.dowel(g, -10, 190); F.crank(g, 0); F.wall(g, 30); F.straw(g, 30); F.collar(g, 70);
    g.rect(84, -24, 6, 48, "k2"); g.rect(92, 4, 5, 60, "k"); g.circle(94.5, 10, 2.4, "pv"); g.circle(94.5, 58, 2.4, "pv");
    g.rect(93, 60, 4, 50, "dw"); g.rect(91, 88, 8, 18, "straw"); g.rect(40, 94, 110, 4, "fxk");
    F.collar(g, 105); F.wall(g, 160); F.straw(g, 160);
    const L = [[0, "crank", "glued"], [30, "straw bearing", "free"], [70, "collar", "glued"], [87, "crank disk", "glued"], [105, "collar", "glued"], [160, "straw bearing", "free"]];
    L.forEach(([x, s, j], i) => { badge(g, x, -40 - (i % 2) * 14, j); g.text(x, -50 - (i % 2) * 14, s, "lblS", "middle"); g.line(x, -34 - (i % 2) * 14, x, -26, "lead"); });
    g.callout(97, 10, 128, 22, "crank pin: brad, free"); g.callout(97, 58, 128, 64, "rod-to-slider joint: free"); g.callout(99, 100, 128, 108, "slider in straw guide");
  },
  lever(pen) {
    // front view of the pivot: two posts, the lever seen edge-on between them, the skewer pulled out
    const g = pen;
    g.rect(0, -34, 150, 4, "fxk"); g.text(75, -42, "lid (fixed)", "lblS", "middle");
    for (const x of [36, 100]) { g.rect(x, -30, 8, 40, "fxk"); g.circle(x + 4, 0, 2.2, "cutHole"); }
    g.rect(68, -14, 8, 38, "k"); g.circle(72, 0, 2.2, "cutHole");
    F.lead(g, 14, 128);
    g.rect(128, -1.8, 34, 3.6, "dw"); g.arrow(126, 6, 112, 6, "mm");
    g.callout(40, 8, 14, 30, "post (glued)", "start"); g.callout(104, 8, 106, 30, "post (glued)", "start");
    g.callout(72, 24, 80, 40, "lever, edge-on (2 layers)", "start");
    g.callout(150, 1.8, 146, 20, "skewer pivot", "middle");
    badge(g, 72, -20, "free");
  },
  pulley(pen) {
    const g = pen;
    // exploded pulley stack: flange, core, core, flange along the shaft
    F.dowel(g, -10, 120);
    [[20, 26, "flange", "k"], [42, 18, "core", "k2"], [56, 18, "core", "k2"], [78, 26, "flange", "k"]].forEach(([x, R, s, cls], i) => { F.disk(g, x, R, 5, cls); g.text(x, -R - 8 - (i % 2) * 7, s, "lblS", "middle"); });
    F.lead(g, -14, 124);
    g.arrow(6, 34, 26, 34, "mm"); g.arrow(98, 34, 82, 34, "mm"); g.text(49, 38, "push together and glue", "lblS", "middle");
    g.rect(150, -26, 5, 52, "k"); g.rect(155, -18, 9, 36, "k2"); g.rect(164, -26, 5, 52, "k"); g.rect(146, -3, 28, 6, "dwF");
    g.rect(155, 18, 9, 4, "belt");
    g.text(159, -34, "assembled (cut through)", "lblS", "middle"); g.callout(162, 20, 184, 34, "belt in the groove", "end");
  },
  gears(pen) {
    // front view: input shaft below, output shaft above, gears lined up in one plane
    const g = pen;
    F.wall(g, 10, 150, 36); F.wall(g, 140, 150, 36);
    F.dowel(g, -12, 150, 0); F.dowel(g, -12, 150, 72);
    g.rect(-6, -4, 4, 30, "crk"); g.rect(-20, 23, 14, 6, "crkH");
    g.rect(60, -28, 9, 56, "k2"); g.rect(60, 20, 9, 104, "k");
    F.collar(g, 54); F.collar(g, 75); g.rect(52.5, 63, 3, 18, "k"); g.rect(73.5, 63, 3, 18, "k");
    F.straw(g, 10); F.straw(g, 140); g.rect(5, 67.4, 10, 9.2, "straw"); g.rect(135, 67.4, 10, 9.2, "straw");
    g.dimV(100, 0, 72, "72 mm + ≈1", 1);
    g.callout(64, -20, 30, -52, "12-tooth input gear (glued)", "end");
    g.callout(64, 118, 30, 124, "24-tooth output gear (glued)", "end");
    g.callout(140, -4, 150, -52, "straw bearings: shafts turn", "start");
    g.text(64, -64, "both gears in the same plane: line them up before gluing", "lblS", "middle");
  },
  timing(pen) {
    const g = pen;
    F.dowel(g, -10, 190); F.crank(g, 0); F.wall(g, 18); F.straw(g, 18); F.wall(g, 172); F.straw(g, 172);
    [[45, 0], [90, 180], [135, 90]].forEach(([x, ph], i) => {
      F.collar(g, x - 10); F.disk(g, x, 22, 7, "k2", 9 * Math.cos(ph * RAD)); F.collar(g, x + 10);
      g.text(x, -40, `cam ${i + 1}: ${ph}°`, "lblS", "middle");
    });
    g.text(90, 42, "turn each cam to its phase first, then glue it and its two collars", "lblS", "middle");
  },
};
function diagrams() {
  document.querySelectorAll("[data-diagram]").forEach(el => {
    const [x, y, w, h] = el.dataset.box.split(" ").map(Number);
    const svg = svgEl("svg", { viewBox: `${x} ${y} ${w} ${h}`, role: "img", "aria-label": el.dataset.label || "Assembly diagram", style: `--fs:${el.dataset.fs || 1}` }, el);
    DIAGRAMS[el.dataset.diagram](new Pen(svg));
  });
}

/* ================= cutout templates (actual size when printed) ================= */
function cutouts() {
  document.querySelectorAll("[data-cutouts]").forEach(el => {
    const pieces = JSON.parse(el.dataset.cutouts), gap = 16, maxW = 178;
    let x = 0, y = 0, rowH = 0; const placed = [];
    for (const pc of pieces) {
      const bw = pc.t === "disk" ? pc.d : pc.t === "gear" ? pc.m * pc.N + 2 * pc.m : pc.w, bh = pc.t === "rect" ? pc.h : bw;
      if (x + bw > maxW && x > 0) { x = 0; y += rowH + 34; rowH = 0; }
      placed.push({ pc, x, y, bw, bh }); x += bw + gap; rowH = Math.max(rowH, bh);
    }
    const H = y + rowH + 30;
    const svg = svgEl("svg", { viewBox: `-4 -8 ${maxW + 8} ${H + 22}`, role: "img", "aria-label": "Cutout shapes with dimensions in millimetres", "data-mm": maxW + 8 }, el);
    const g = new Pen(svg), top = 0;
    for (const { pc, x, y: py, bw, bh } of placed) {
      const Y0 = -(py + bh);           // pen uses y up: place rows downward
      if (pc.t === "disk") {
        const cx = x + pc.d / 2, cy = Y0 + pc.d / 2;
        g.circle(cx, cy, pc.d / 2, "cut");
        for (const hl of pc.holes || (pc.hole ? [pc.hole] : [])) {
          g.circle(cx + (hl.off || 0), cy, hl.d / 2, "cutHole");
          if (hl.off) { g.line(cx, cy, cx + hl.off, cy, "dim"); g.circle(cx, cy, 0.8, "leadDot"); g.text(cx + hl.off / 2, cy - hl.d / 2 - 5, `${hl.off} off-center`, "dimT", "middle"); }
        }
        if (pc.core) g.circle(cx, cy, pc.core / 2, "cutInner");
        g.dimH(x, x + pc.d, Y0 - 5, `⌀ ${pc.d}`);
      } else if (pc.t === "rect") {
        g.rect(x, Y0, pc.w, pc.h, "cut", Math.min(pc.round || 0, pc.w / 2));
        (pc.holes || []).forEach(hh => g.circle(x + hh[0], Y0 + pc.h - hh[1], hh[2] / 2, "cutHole"));
        if (pc.holes && pc.holes.length >= 2 && pc.span) g.dimV(x + pc.w + 3, Y0 + pc.h - pc.holes[0][1], Y0 + pc.h - pc.holes[1][1], `${pc.span}`);
        g.dimH(x, x + pc.w, Y0 - 5, `${pc.w}`);
        if (!pc.span) g.dimV(x + pc.w + 3, Y0, Y0 + pc.h, `${pc.h}`);
      } else if (pc.t === "gear") {
        const G = gearOutline(pc.N, pc.m), cx = x + bw / 2, cy = Y0 + bw / 2;
        g.poly(G.pts.map(q => [q[0] + cx, q[1] + cy]), "cut"); g.circle(cx, cy, G.r, "pitch"); g.circle(cx, cy, 3, "cutHole");
        g.dimH(x, x + bw, Y0 - 5, `⌀ ${fmt(bw, 0)} tips · ${pc.N} teeth`);
      }
      g.text(x, Y0 - 17, pc.name + (pc.qty > 1 ? `  × ${pc.qty}` : ""), "cutT");
      if (pc.note) g.text(x, Y0 - 22.5, pc.note, "cutN");
    }
    g.rect(0, -(H + 8), 50, 3, "scaleBar"); g.text(54, -(H + 8), "50 mm check bar: print at 100% scale", "cutN");
    void top;
  });
}

/* ================= planner (design challenge) ================= */
function planner() {
  const form = $("plan"); if (!form) return;
  const KEY = "aai101-automata-plan";
  let saved = {}; try { saved = JSON.parse(localStorage.getItem(KEY) || "{}"); } catch {}
  form.querySelectorAll("[name]").forEach(f => {
    if (f.type === "checkbox") f.checked = !!saved[f.name + ":" + f.value]; else if (saved[f.name] != null) f.value = saved[f.name];
    f.addEventListener("input", () => {
      const o = {}; form.querySelectorAll("[name]").forEach(x => { if (x.type === "checkbox") o[x.name + ":" + x.value] = x.checked; else o[x.name] = x.value; });
      try { localStorage.setItem(KEY, JSON.stringify(o)); } catch {}
    });
  });
  $("planPrint")?.addEventListener("click", () => printChapter());
  $("planClear")?.addEventListener("click", () => { form.reset(); try { localStorage.removeItem(KEY); } catch {} });
}

/* ================= chapters, table of contents, navigation ================= */
const chapters = [...document.querySelectorAll("section.chapter")];
let current = null;
function addChapterNav() {
  chapters.forEach((ch, i) => {
    const nav = document.createElement("nav"); nav.className = "chapnav"; nav.setAttribute("aria-label", "Chapter navigation");
    const prev = chapters[i - 1], next = chapters[i + 1];
    nav.innerHTML = `${prev ? `<a class="pn prev" href="#${prev.id}"><span>← Previous</span>${prev.dataset.title}</a>` : "<span></span>"}
      ${next ? `<a class="pn next" href="#${next.id}"><span>Next →</span>${next.dataset.title}</a>` : "<span></span>"}`;
    ch.appendChild(nav);
  });
}
function show(hash) {
  let id = hash.replace(/^#/, ""), target = null;
  let ch = chapters.find(c => c.id === id);
  if (!ch && id) { target = document.getElementById(id); ch = target?.closest("section.chapter"); }
  ch = ch || chapters[0];
  const changed = current !== ch;
  chapters.forEach(c => { c.hidden = c !== ch; });
  document.querySelectorAll("#toc a").forEach(a => { const on = a.getAttribute("href") === "#" + ch.id; a.classList.toggle("on", on); if (on) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
  current = ch;
  // step figures can only be measured once their chapter is visible: fit each one to its drawing
  // (one shared frame per step list, so the zoom stays the same from step to step)
  ch.querySelectorAll("ol.steps:not([data-fit])").forEach(ol => {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    const svgs = [...ol.querySelectorAll(".stepfig svg")];
    for (const svg of svgs) { const b = svg.getBBox(); if (!b.width) continue; x0 = Math.min(x0, b.x); y0 = Math.min(y0, b.y); x1 = Math.max(x1, b.x + b.width); y1 = Math.max(y1, b.y + b.height); }
    if (x1 < x0) return;
    const pad = 6, w = x1 - x0 + 2 * pad, h = y1 - y0 + 2 * pad, W = Math.max(w, h * 4 / 3), H = Math.max(h, w * 3 / 4);
    const vb = `${r2((x0 + x1) / 2 - W / 2)} ${r2((y0 + y1) / 2 - H / 2)} ${r2(W)} ${r2(H)}`;
    svgs.forEach(svg => svg.setAttribute("viewBox", vb));
    ol.dataset.fit = "1";
  });
  document.title = `AAI101 · Cardboard Automata · ${ch.dataset.title}`;
  document.body.classList.remove("menu-open"); $("menuBtn")?.setAttribute("aria-expanded", "false");
  if (target) target.scrollIntoView(); else if (changed) { window.scrollTo(0, 0); ch.querySelector("h1, h2")?.focus({ preventScroll: true }); }
}
function printChapter() {
  document.body.classList.add("print-one");
  window.print();
  setTimeout(() => document.body.classList.remove("print-one"), 500);
}
addEventListener("beforeprint", () => { document.querySelectorAll("[data-cutouts] svg").forEach(s => { s.style.width = s.dataset.mm + "mm"; }); });
addEventListener("afterprint", () => { document.querySelectorAll("[data-cutouts] svg").forEach(s => { s.style.width = ""; }); document.body.classList.remove("print-one"); });

/* ================= 3D assembly views (three.js, vendored as global THREE) ================= */
// Axes: the shaft runs along x (crank side at −x), y is up, z points to the front of the box.
// The 2D side views look along +x from the crank side, so a 2D point (x, y) is 3D (z, y)
// and a 2D turn of θ (counter-clockwise) is rotation.x = −θ.
const JOINT = { glued: ["t-glue", "glued"], turns: ["t-free", "turns"], fixed: ["t-fix", "fixed"], slides: ["t-slide", "slides"] };
const KRAFT = 0xc9a26b, KRAFT2 = 0xa97b43, DOWEL = 0xead2a4, STRAW = 0xcfe3ff, CARD = 0xefe6d2, INK = 0x1b1510;

/* shared builders: every spec makes its box, shaft, crank, guides and followers the same way.
   K is the part kit Assembly3D hands to the spec (K.part, K.box, K.cylX, …). */
const B3 = {
  // the card box: floor, back, front, two side walls (holes for the bearings), lid (holes for guides)
  // x0/x1: centers of the two side walls; z0/z1: outside faces of the back and front; floor/top: inside heights
  // cut "front": cutaway hides the front wall and slices the rest at the box's middle;
  // cut "corner": also hides the crank-side wall, for mechanisms seen face-on along the shaft
  box(K, { x0, x1, z0, z1, floor, top, t = 4, bearings = [[0, 0]], lidHoles = [], cut = "front", lid = true, quietBearings = false, bearingOff = 82 }) {
    const W = x1 - x0 + t, cx = (x0 + x1) / 2, D = z1 - z0, cz = (z0 + z1) / 2, H = top - floor;
    const tex = () => K.mat(KRAFT, { tex: 1 }), texX = () => K.mat(KRAFT, { tex: 1 / 64 });
    K.cutZ = cz;
    K.part({ name: "Floor", joint: "fixed", minor: true, info: "The base of the box. Everything else is built on it.", off: [0, -40, 0], label: [cx + W / 3, floor, z1] })
      .add(K.box(W, t, D, tex()), cx, floor - t / 2, cz);
    K.part({ name: "Back wall", joint: "fixed", minor: true, info: "Glued to the floor and the side walls.", off: [0, 0, -45], label: [cx + W / 4, top - 12, z0] })
      .add(K.box(W, H, t, tex()), cx, floor + H / 2, z0 + t / 2);
    K.part({ name: "Front wall", joint: "fixed", minor: true, cutHide: true, info: "Glued to the floor and the side walls. The cutaway removes it so you can see inside.", off: [0, 0, 60], label: [cx + W / 4, floor + 20, z1] })
      .add(K.box(W, H, t, tex()), cx, floor + H / 2, z1 - t / 2);
    const wall = x => K.prismX([[z0 + t, floor], [z1 - t, floor], [z1 - t, top], [z0 + t, top]], bearings.map(([z, y]) => [z, y, 4.6]), t, x - t / 2, texX());
    K.part({ name: "Side wall", joint: "fixed", minor: true, clip: cut === "front", cutHide: cut === "corner", info: "Holds the straw bearings. The shaft passes through the holes.", off: [-55, 0, 0], label: [x0, top - 12, z0 + 20] }).add(wall(x0));
    K.part({ name: "Side wall", joint: "fixed", minor: true, clip: true, info: "Holds the bearings at the far end of the shaft.", off: [55, 0, 0], label: [x1, top - 12, z0 + 20] }).add(wall(x1));
    let lidPart = null;
    if (lid) {
      lidPart = K.part({ name: "Lid", joint: "fixed", minor: true, clip: true, info: "Glued on top. Guide straws are glued into its holes.", off: [0, 42, 0], label: [cx + W / 3, top + 4, z0 + 20] });
      lidPart.build = holes => { lidPart.clear(); lidPart.add(K.prismY([[x0 - t / 2, z0], [x1 + t / 2, z0], [x1 + t / 2, z1], [x0 - t / 2, z1]], holes, t, top, texX())); };
      lidPart.build(lidHoles);
    }
    bearings.forEach(([z, y], i) => {
      for (const [x, s] of [[x0, -1], [x1, 1]])
        K.part({ name: "Straw bearing", joint: "fixed", minor: quietBearings || i > 0 || s > 0, info: "A piece of straw glued into the wall. The shaft turns freely inside it: this is the free joint.", off: [s * bearingOff, 0, 0], label: [x + 3, y - 24, z + 22] })
          .add(K.cylX(4.6, 12, K.mat(STRAW, { glass: 1 })), x, y, z);
    });
    return { lid: lidPart };
  },
  shaft(K, x0, x1, o = {}) {
    return K.part({ name: o.name || "Shaft", joint: "turns", spin: o.spin || true, base: [0, 0, o.z || 0], minor: o.minor,
      info: o.info || "A 6 mm dowel. It turns in the straw bearings; everything glued to it turns with it.", label: o.label || [x1 - 30, -12, 0] })
      .add(K.cylX(3, x1 - x0, K.mat(DOWEL)), (x0 + x1) / 2, 0, 0);
  },
  collar(K, x, o = {}) {
    return K.part({ name: "Collar", joint: "glued", spin: o.spin || true, minor: o.minor, base: [0, 0, o.z || 0], off: o.off || [x < 0 ? -28 : 28, 0, 0],
      info: o.info || "A card disk glued to the shaft. It stops the shaft, or a part on it, sliding sideways.", label: [x - 4, 18, 0] })
      .add(K.cylX(10, 3, K.mat(KRAFT)), x, 0, 0);
  },
  crankMeshes(pt, K, x, r) {
    const yel = K.mat(0xffc20e);
    pt.add(K.box(4, 7, r + 7, yel), x, 0, (r + 7) / 2 - 4);
    pt.add(K.cylX(4.4, 18, yel), x - 11, 0, r);
  },
  crank(K, x, r, o = {}) {
    const pt = K.part({ name: "Crank", joint: "glued", spin: true, off: [o.offX || -75, 0, 0],
      info: "Your input. It is glued to the shaft, so turning the handle turns the shaft and everything on it.", label: [x - 15, 24, 36] });
    pt.setR = rr => { pt.clear(); B3.crankMeshes(pt, K, x, rr); };
    pt.setR(r);
    return pt;
  },
  guide(K, x, z, y0, y1, o = {}) {
    return K.part({ name: "Guide straw", joint: "fixed", minor: o.minor, off: [0, 66, 0], info: "Glued into the lid. It keeps the rod upright while it slides.", label: [x + 14, y1 - 4, z] })
      .add(K.cylY(3.5, y1 - y0, K.mat(STRAW, { glass: 1 })), x, (y0 + y1) / 2, z);
  },
  // flat foot + rod; the part's base y is the bottom of the foot
  follower(K, { x = 0, wx, wz, rod, r = 2, name = "Follower", info, minor, label, off = [0, 22, 0] }) {
    const pt = K.part({ name, joint: "slides", minor, off, label: label || [x + 16, 30, 0],
      info: info || "A flat card foot glued to a skewer rod. It rests on the cam and slides up and down in the guide." });
    pt.add(K.box(wx, 3, wz, K.mat(KRAFT)), x, 1.5, 0);
    pt.add(K.cylY(r, rod, K.mat(DOWEL)), x, 3 + rod / 2, 0);
    pt.foot = pt.meshes[0];
    return pt;
  },
  // laminated cam (2D outline in side-view coordinates, shaft hole at the origin)
  camStack(pt, K, pts, x0, layers = 3, lt = 3) {
    const shades = [KRAFT2, 0xb98a50];
    for (let i = 0; i < layers; i++) { const m = K.prismX(pts, [[0, 0, 3]], lt - 0.1, x0 + lt * i + 0.05, K.mat(shades[i % 2])); m.userData.cam = true; pt.add(m); }
  },
  tick(pt, K, x, len, ang = 0, color = 0xffffff, from = 0) {   // a painted line on a face, pointing along the side-view angle ang (radians)
    const m = K.box(0.8, 1.6, len, K.mat(color, { flat: 1 }), false);
    m.position.set(x, (from + len / 2) * Math.sin(ang), (from + len / 2) * Math.cos(ang)); m.rotation.x = -ang; m.userData.placed = true; m.userData.tick = true;
    pt.add(m);
  },
  // characters, built at the origin of the part (the top of the rod)
  frog(pt, K, faceX = -1) {
    const ch = K.mat(CARD), eye = K.mat(INK);
    pt.add(K.ball(9, 9.5, 15, ch), 0, 9, 0);
    for (const z of [-7, 7]) { pt.add(K.ball(4.4, 4.4, 4.4, ch), faceX, 17, z); pt.add(K.ball(1.9, 1.9, 1.9, eye), 4.6 * faceX, 17.4, z); }
  },
  bot(pt, K) {
    const ch = K.mat(CARD), eye = K.mat(INK);
    pt.add(K.box(14, 22, 28, ch), 0, 11, 0);
    for (const z of [-6, 6]) pt.add(K.ball(1.2, 3, 3, eye), -7, 13, z);
    pt.add(K.box(1, 3, 12, eye, false), -7.2, 5.5, 0);
    pt.add(K.cylY(0.8, 7, ch), 0, 25.5, 0); pt.add(K.ball(2, 2, 2, ch), 0, 30.5, 0);
  },
  head(pt, K) {
    const ch = K.mat(CARD), eye = K.mat(INK);
    pt.add(K.ball(12, 12, 12, ch), 0, 12, 0);
    for (const x of [-4.5, 4.5]) pt.add(K.ball(2, 2, 2, eye), x, 14, 11);
    pt.add(K.box(8, 1, 1, eye, false), 0, 7, 11.6);
  },
  boot(pt, K) {
    const ch = K.mat(CARD);
    pt.add(K.box(9, 12, 10, ch), -2.5, 6, 0);
    pt.add(K.box(16, 5, 10, ch), 1, 2.5, 0);
  },
  prop(pt, K, x, a0 = 30) {
    const ch = K.mat(CARD);
    for (let k = 0; k < 3; k++) {
      const a = (a0 + k * 120) * RAD, b = K.ball(1.6, 5, 15, ch);
      b.position.set(x, 17 * Math.sin(a), 17 * Math.cos(a)); b.rotation.x = -a; b.userData.placed = true; pt.add(b);
    }
    pt.add(K.ball(4.2, 4.2, 4.2, ch), x, 0, 0);
  },
};

const A3D = {
  base: {
    model: () => M.base, title: "Shaft and hand crank",
    note: "the crank angle and crank arm length are shared",
    camera: { pos: [-300, 170, 330], target: [-18, 4, 0] }, explode: 0.45,
    build(K) {
      B3.box(K, { x0: -60, x1: 60, z0: -50, z1: 50, floor: -46, top: 46, bearingOff: 74 });
      B3.shaft(K, -100, 100, { label: [20, -12, 0], info: "A 6 mm dowel, about 200 mm long. It slides in from the crank side and turns freely in the two straw bearings." });
      const inner = "Glued to the shaft just inside the wall. With the outer collar it stops the shaft sliding sideways: leave about 1 mm of play.";
      const outer = "Glued to the shaft just outside the wall, so the shaft can't slide back in.";
      B3.collar(K, -48, { off: [-26, 0, 0], info: inner });
      B3.collar(K, 48, { off: [26, 0, 0], minor: true, info: inner });
      B3.collar(K, -72, { off: [-96, 0, 0], minor: true, info: outer });
      B3.collar(K, 72, { off: [96, 0, 0], minor: true, info: outer });
      this.crank = B3.crank(K, -90, 32, { offX: -110 });
    },
    update(K, th, p, changed) {
      if (changed) {
        this.crank.setR(p.r);
        this.crank.info = `Your input: a card arm ${p.r} mm long glued to the shaft, with a handle at its tip. A longer arm is easier to turn, but your hand travels further.`;
      }
    },
    // the handle must be where the 2D side view draws it
    check(K, th, p) {
      const w = K.worldPoint(this.crank.meshes[1], [0, 0, 0]), a = th * RAD;
      return Math.hypot(w.z - p.r * Math.cos(a), w.y - p.r * Math.sin(a));
    },
    aria: (th, p) => `3D view of the base box, crank at ${Math.round(mod360(th))} degrees.`,
  },

  cam: {
    model: () => M.cam, title: "Cam and follower",
    note: "the crank angle, cam shape, radius and offset are shared",
    camera: { pos: [-290, 183, 345], target: [-14, 42, 0] }, explode: 0.45,
    build(K) {
      B3.box(K, { x0: -65, x1: 65, z0: -50, z1: 50, floor: -48, top: 52, lidHoles: [[0, 0, 4]] });
      B3.shaft(K, -105, 95, { label: [52, -12, 0], info: "A 6 mm dowel. It turns in the straw bearings; the crank, collars and cam are glued to it." });
      B3.collar(K, -20, { info: "Glued to the shaft. Stops the cam sliding along it." });
      B3.collar(K, 20, { minor: true, info: "Glued to the shaft on the other side of the cam." });
      this.camPart = K.part({ name: "Cam", joint: "glued", spin: true, info: "", label: [0, -34, 0] });
      B3.crank(K, -95, 30);
      B3.guide(K, 0, 0, 46, 66);
      this.follower = B3.follower(K, { wx: 20, wz: 40, rod: 74 });
      this.frog = K.part({ name: "Frog", joint: "glued", off: [0, 46, 0], label: [0, 12, -36], info: "Glued to the top of the follower. Keep it light so gravity pulls it back down." });
      B3.frog(this.frog, K);
    },
    update(K, th, p, changed) {
      if (changed) {
        const cp = this.camPart; cp.clear();
        B3.camStack(cp, K, M.cam.camPts(0, p, 96), -4.5);
        B3.tick(cp, K, 4.8, p.R * 0.8, 0, 0xffffff, p.shape === "ecc" ? p.e : 0);
        cp.info = p.shape === "ecc"
          ? `3 disks (⌀ ${2 * p.R} mm) glued into one thick cam. The shaft hole is ${p.e} mm off-center, so it lifts once per turn.`
          : `3 oval disks glued into one thick cam, shaft hole in the center. It lifts twice per turn.`;
        cp.labelAt([0, -p.R - 10, 0]);
      }
      const top = M.cam.top(th, p);
      this.follower.base[1] = top;
      this.frog.base[1] = top + 3 + 74;
    },
    // the cam's highest point must touch the foot, at the contact point the 2D model gives
    check(K, th, p) {
      const hi = K.topOf(this.camPart.meshes.filter(m => m.userData.cam)), foot = K.worldPoint(this.follower.foot, [0, -1.5, 0]);
      return Math.max(Math.abs(hi.y - foot.y), Math.abs(hi.z - M.cam.contactX(th, p)) > 3 ? 99 : 0);
    },
    aria: (th, p) => `3D view of the cam box, crank at ${Math.round(mod360(th))} degrees, follower lifted ${fmt(M.cam.lift(th, p))} mm.`,
  },

  slider: {
    model: () => M.slider, title: "Crank, connecting rod and slider",
    note: "the crank angle, crank radius and rod length are shared",
    camera: { pos: [-370, 270, 455], target: [-10, 84, 0] }, explode: 0.4,
    build(K) {
      B3.box(K, { x0: -50, x1: 50, z0: -50, z1: 50, floor: -32, top: 96, lidHoles: [[3, 0, 4]] });
      B3.shaft(K, -90, 80, { label: [52, -12, 0] });
      B3.collar(K, -10, { info: "Glued to the shaft beside the crank disk, so the disk can't slide." });
      B3.collar(K, 10, { minor: true });
      this.disk = K.part({ name: "Crank disk", joint: "glued", spin: true, off: [-14, 0, 0], label: [-3, -34, 0], info: "" });
      B3.crank(K, -80, 30);
      this.rod = K.part({ name: "Connecting rod", joint: "turns", off: [30, 0, 0], label: [16, 30, 26],
        info: "" });
      this.slider = K.part({ name: "Slider", joint: "slides", off: [0, 22, 0], label: [18, 60, 0],
        info: "A dowel that slides up and down in the guide straw. A brad joins its bottom end to the rod: a free joint." });
      this.slider.add(K.cylY(2.5, 100, K.mat(DOWEL)), 3, 50, 0);
      this.slider.add(K.cylX(1.6, 9, K.mat(0x9aa0a8)), 3, 0, 0);
      B3.guide(K, 3, 0, 92, 112);
      this.bot = K.part({ name: "Robot", joint: "glued", off: [0, 46, 0], label: [0, 18, -34], info: "Glued to the top of the slider. It rises and falls 2r each turn." });
      B3.bot(this.bot, K);
    },
    update(K, th, p, changed) {
      const m = M.slider;
      if (changed) {
        const d = this.disk; d.clear();
        d.add(K.cylX(24, 6, K.mat(KRAFT2)), -3, 0, 0);
        B3.tick(d, K, -6.2, 20, Math.PI);
        d.add(K.cylX(1.6, 9, K.mat(0x9aa0a8)), 3, 0, p.r);   // crank pin: a brad through the rod
        d.info = `A card disk glued to the shaft. The crank pin sits ${p.r} mm from the center, so the slider moves ${2 * p.r} mm each turn.`;
        const r = this.rod; r.clear();
        r.add(K.box(5, 7, p.L + 8, K.mat(KRAFT)), 0, 0, 0);
        r.info = `A card strip with holes ${p.L} mm apart. Brads at both ends are free joints, so the rod tilts as the crank turns.`;
      }
      const a = th * RAD, A = [p.r * Math.cos(a), p.r * Math.sin(a)], ys = m.ys(th, p);
      const phi = Math.atan2(ys - A[1], 0 - A[0]);
      this.rod.body.position.set(3, (A[1] + ys) / 2, A[0] / 2);
      this.rod.body.rotation.x = -phi;
      this.slider.base[1] = ys;
      this.bot.base[1] = ys + 100;
    },
    // both rod ends must sit on their pins: the crank pin (turning with the disk) and the slider joint
    check(K, th, p) {
      const rodM = this.rod.meshes[0], e1 = K.worldPoint(rodM, [0, 0, -p.L / 2]), e2 = K.worldPoint(rodM, [0, 0, p.L / 2]);
      const pin = K.worldPoint(this.disk.meshes[2], [0, 0, 0]), sj = K.worldPoint(this.slider.meshes[1], [0, 0, 0]);
      return Math.max(e1.distanceTo(pin), e2.distanceTo(sj));
    },
    aria: (th, p) => `3D view of the crank and slider box, crank at ${Math.round(mod360(th))} degrees, slider ${fmt(M.slider.ys(th, p) - (p.L - p.r))} mm up.`,
  },

  lever: {
    model: () => M.lever, title: "Lever on a fixed pivot",
    note: "the crank angle, arm lengths and hand side are shared",
    camera: { pos: [-265, 175, 345], target: [-6, 46, 26] }, explode: 0.4,
    build(K) {
      const L = M.lever;
      B3.box(K, { x0: -45, x1: 45, z0: -49, z1: 49, floor: -40, top: 40, lidHoles: [[0, 0, 4]] });
      B3.shaft(K, -85, 75, { label: [48, -12, 0] });
      B3.collar(K, -14, { info: "Glued to the shaft. Stops the cam sliding along it." });
      B3.collar(K, 14, { minor: true });
      this.camPart = K.part({ name: "Cam", joint: "glued", spin: true, label: [0, -L.R - 12, 0],
        info: `An eccentric cam (⌀ ${2 * L.R} mm, hole ${L.e} mm off-center) glued to the shaft. It lifts the push rod ${2 * L.e} mm each turn.` });
      B3.camStack(this.camPart, K, M.cam.camPts(0, { shape: "ecc", R: L.R, e: L.e }, 96), -4.5);
      B3.tick(this.camPart, K, 4.8, 14, 0, 0xffffff, L.e);
      B3.crank(K, -75, 30);
      B3.guide(K, 0, 0, 34, 52);
      this.push = B3.follower(K, { wx: 14, wz: 28, rod: L.rod, name: "Push rod", label: [16, 4, 0],
        info: "A flat foot and a skewer. The cam lifts it; its tip pushes up the short end of the lever." });
      this.post = K.part({ name: "Pivot post", joint: "fixed", off: [0, 42, 0], label: [-8, 20, 0],
        info: "A card post glued to the lid. The pivot pin through its top is the lever's fixed pivot." });
      this.lever = K.part({ name: "Lever", joint: "turns", off: [32, 42, 0], label: [0, 10, 0], info: "" });
    },
    update(K, th, p, changed) {
      const L = M.lever, py = L.py(), s = p.side === "opp" ? 1 : -1;
      if (changed) {
        const po = this.post; po.clear();
        po.add(K.box(6, py - 44, 8, K.mat(KRAFT, { tex: 1 })), -6, 44 + (py - 44) / 2, 0);
        po.add(K.cylX(1.5, 16, K.mat(0x9aa0a8)), -2, py, 0);
        po.base[2] = p.ain;
        const tl = -Math.max(p.ain + 10, s < 0 ? p.aout + 8 : 0), tr = s > 0 ? p.aout + 8 : 10;
        const lv = this.lever; lv.clear();
        lv.add(K.box(4, L.h, tr - tl, K.mat(KRAFT)), 0, 0, (tl + tr) / 2);
        const hand = K.mat(CARD);
        lv.add(K.ball(4, 6.5, 6.5, hand), 0, 0, s * p.aout);
        lv.add(K.ball(2.2, 4.2, 2.2, hand), 0, 6, s * p.aout + 4);
        lv.info = `A card strip. Its pivot is ${p.ain} mm from the push rod and ${p.aout} mm from the hand, so the hand moves about ${fmt(p.aout / p.ain, 1)}× as far, ${s > 0 ? "the opposite way" : "the same way"}.`;
        lv.labelAt([0, 14, s * p.aout * 0.6]);
      }
      const b = L.beta(th, p);
      this.lever.base = [0, py, p.ain];
      this.lever.body.rotation.x = -b;
      this.push.base[1] = L.R + L.e * Math.sin(th * RAD);
    },
    // the cam touches the push-rod foot, and the lever's underside touches the push-rod tip
    check(K, th, p) {
      const L = M.lever, hi = K.topOf(this.camPart.meshes.filter(m => m.userData.cam)), foot = K.worldPoint(this.push.foot, [0, -1.5, 0]);
      const tip = K.worldPoint(this.push.meshes[1], [0, L.rod / 2, 0]), loc = this.lever.meshes[0].worldToLocal(tip.clone());
      return Math.max(Math.abs(hi.y - foot.y), Math.abs(loc.y + L.h / 2));
    },
    aria: (th, p) => `3D view of the lever box, crank at ${Math.round(mod360(th))} degrees, lever at ${fmt(M.lever.beta(th, p) / RAD)} degrees.`,
  },

  pulley: {
    model: () => M.pulley, title: "Two pulleys and a belt",
    note: "the crank angle, pulley sizes and belt type are shared",
    cutLabel: "Cutaway: remove the front and crank-side walls",
    camera: { pos: [-360, 170, 330], target: [0, 0, 50] }, explode: 0.3,
    build(K) {
      const d = M.pulley.d;
      B3.box(K, { x0: -45, x1: 45, z0: -56, z1: d + 56, floor: -52, top: 52, bearings: [[0, 0], [d, 0]], cut: "corner", quietBearings: true });
      const outSpin = (th, p) => th * M.pulley.ratio(p);
      B3.shaft(K, -85, 55, { name: "Input shaft", minor: true, label: [-30, -14, -10] });
      B3.shaft(K, -55, 80, { name: "Output shaft", z: d, spin: outSpin, label: [20, -14, 0], minor: true });
      B3.crank(K, -75, 26);
      this.p1 = K.part({ name: "Input pulley", joint: "glued", spin: true, off: [0, 0, -20], label: [0, -40, 0], info: "" });
      this.p2 = K.part({ name: "Output pulley", joint: "glued", spin: outSpin, base: [0, 0, d], off: [0, 0, 30], label: [0, -52, 0], info: "" });
      this.belt = K.part({ name: "Belt", joint: "turns", off: [0, 50, 0], label: [0, 40, d / 2], info: "" });
      this.prop = K.part({ name: "Propeller", joint: "glued", spin: outSpin, base: [0, 0, d], off: [40, 0, 0], label: [72, 26, 0],
        info: "Glued to the end of the output shaft, outside the box, so you can see the output turn." });
      B3.prop(this.prop, K, 72, 30);
    },
    update(K, th, p, changed) {
      const P = M.pulley, d = P.d, k = P.ratio(p);
      if (changed) {
        for (const [pt, r, name] of [[this.p1, p.rin, "input"], [this.p2, p.rout, "output"]]) {
          pt.clear();
          pt.add(K.cylX(r, 4, K.mat(KRAFT2)), 0, 0, 0);
          for (const x of [-2.75, 2.75]) pt.add(K.cylX(r + 4, 1.5, K.mat(KRAFT)), x, 0, 0);
          for (let s = 0; s < 3; s++) B3.tick(pt, K, -3.7, r - 6, s * 120 * RAD, name === "input" ? 0xffc20e : 0x6ab8ff, 4);
          pt.labelAt([0, -r - 12, 0]);
        }
        this.p1.info = `A card disk (radius ${p.rin} mm) glued between two bigger disks: the flanges keep the belt on. Glued to the crank shaft.`;
        this.p2.info = `Radius ${p.rout} mm. It turns ${fmt(Math.abs(k), 2)} times for every turn of the crank, ${k > 0 ? "the same way" : "the opposite way"}.`;
        const B = P.belt(p), iP2 = B.pts.indexOf(B.tang[1][0]);
        const pts = [];
        const push = (q, x = 0) => { const last = pts[pts.length - 1]; if (!last || Math.hypot(last[0] - q[0], last[1] - q[1]) > 1e-6) pts.push([q[0], q[1], x]); };
        B.pts.forEach((q, i) => {
          push(q);
          // the strands of a crossed belt pass beside each other where they cross
          const strand = i === 0 ? [q, B.pts[1], 1] : i === iP2 - 1 ? [q, B.pts[iP2], -1] : null;
          if (strand && B.cross) for (let j = 1; j < 12; j++) { const t = j / 12; push([strand[0][0] + (strand[1][0] - strand[0][0]) * t, strand[0][1] + (strand[1][1] - strand[0][1]) * t], strand[2] * 2.6 * Math.sin(Math.PI * t)); }
        });
        if (Math.hypot(pts[0][0] - pts[pts.length - 1][0], pts[0][1] - pts[pts.length - 1][1]) < 1e-6) pts.pop();
        const bt = this.belt; bt.clear();
        bt.curve = K.curve(pts.map(([u, v, x]) => [x, v, u]));
        bt.add(K.tube(bt.curve, 1.3, K.mat(0xb5523b)));
        bt.marks = [0, 1, 2, 3].map(() => { const m = K.ball(1.8, 1.8, 1.8, K.mat(0xffffff, { flat: 1 })); bt.add(m); return m; });
        bt.len = bt.curve.getLength();
        bt.info = p.belt === "open" ? "A rubber band around both pulleys. Open belt: both pulleys turn the same way." : "A rubber band crossed into a figure 8. Crossed belt: the output turns the opposite way. Leave a gap where the strands cross.";
      }
      // belt markers travel with the rim of the input pulley (the path runs clockwise round it, so they move backwards along it)
      const bt = this.belt, u0 = -(p.rin * th * RAD) / bt.len;
      bt.marks.forEach((m, i) => { const q = bt.curve.getPointAt((((u0 + i / 4) % 1) + 1) % 1); m.position.copy(q); });
    },
    // the output pulley's marks must point where the 2D view draws them
    check(K, th, p) {
      const k = M.pulley.ratio(p), d = M.pulley.d, pt = this.p2, tick = pt.meshes.find(m => m.userData.tick);
      const w = K.worldPoint(tick, [0, 0, 0]), ang = Math.atan2(w.y, w.z - d) / RAD;
      const diff = Math.abs(((ang - th * k) % 360 + 540) % 360 - 180);
      return diff > 0.5 ? diff : 0;
    },
    aria: (th, p) => `3D view of the pulley box, crank at ${Math.round(mod360(th))} degrees, output at ${Math.round(mod360(th * M.pulley.ratio(p)))} degrees.`,
  },

  gears: {
    model: () => M.gears, title: "Two meshing spur gears",
    note: "the crank angle and the tooth counts are shared",
    cutLabel: "Cutaway: remove the front and crank-side walls",
    camera: { pos: [-400, 190, 380], target: [0, 0, 62] }, explode: 0.3,
    build(K) {
      B3.box(K, { x0: -40, x1: 40, z0: -74, z1: 198, floor: -70, top: 70, bearings: [[0, 0]], cut: "corner", quietBearings: true });
      const outSpin = (th, p) => M.gears.a2(th, p) / RAD;
      B3.shaft(K, -80, 50, { name: "Input shaft", minor: true, label: [-30, -14, -10] });
      this.shaft2 = B3.shaft(K, -50, 50, { name: "Output shaft", spin: outSpin, minor: true, label: [20, -14, 0] });
      this.bear2 = [-1, 1].map(s => K.part({ name: "Straw bearing", joint: "fixed", minor: true, off: [s * 82, 0, 0], label: [s * 40, -24, 22],
        info: "The output shaft's bearing. Glue it where the gears mesh with a little play: test before the glue dries." }).add(K.cylX(4.6, 12, K.mat(STRAW, { glass: 1 })), s * 40, 0, 0));
      this.crank = B3.crank(K, -70, 26);
      this.g1 = K.part({ name: "Input gear", joint: "glued", spin: true, off: [0, 0, -30], label: [0, -40, 0], info: "" });
      this.g2 = K.part({ name: "Output gear", joint: "glued", spin: outSpin, off: [0, 0, 40], label: [0, -60, 0], info: "" });
    },
    update(K, th, p, changed) {
      const G = M.gears, cd = G.cd(p);
      if (changed) {
        const o1 = gearOutline(p.N1, G.m), o2 = gearOutline(p.N2, G.m);
        this.g1.clear(); this.g2.clear();
        this.g1.add(K.prismX(o1.pts, [[0, 0, 3]], 6, -3, K.mat(KRAFT2)));
        B3.tick(this.g1, K, -3.2, o1.r - 9, 0, 0xffc20e, 3);
        this.g2.add(K.prismX(o2.pts, [[0, 0, 3]], 6, -3, K.mat(KRAFT)));
        B3.tick(this.g2, K, -3.2, o2.r - 9, -Math.PI - Math.PI / p.N2, 0x6ab8ff, 3);
        this.g1.labelAt([0, -o1.ra - 10, 0]); this.g2.labelAt([0, -o2.ra - 10, 0]);
        this.g1.info = `${p.N1} teeth, glued to the crank shaft. Cut from thick card or laminated: the teeth must be stiff.`;
        this.g2.info = `${p.N2} teeth. It turns ${fmt(p.N1 / p.N2, 2)} times per crank turn, the opposite way. The centers are ${fmt(cd)} mm apart.`;
        this.crank.setR(Math.min(26, o1.rf - 4));
      }
      for (const pt of [this.g2, this.shaft2, ...this.bear2]) pt.base[2] = cd;
    },
    // the output gear in 3D must sit exactly where the 2D drawing puts it (same tooth, same place)
    check(K, th, p) {
      const G = M.gears, o2 = gearOutline(p.N2, G.m), q = o2.pts[0], want = rot([q], G.a2(th, p), G.cd(p), 0)[0];
      const w = K.worldPoint(this.g2.body, [0, q[1], q[0]]);
      return Math.hypot(w.z - want[0], w.y - want[1]);
    },
    aria: (th, p) => `3D view of the gear box, crank at ${Math.round(mod360(th))} degrees, ${p.N1} teeth driving ${p.N2} teeth.`,
  },

  timing: {
    model: () => M.timing, title: "Three cams on one shaft",
    note: "the crank angle, number of cams and phases are shared",
    camera: { pos: [-150, 215, 420], target: [80, 34, 0] }, explode: 0.4,
    build(K) {
      const T3 = M.timing;
      this.box = B3.box(K, { x0: -2, x1: 182, z0: -42, z1: 42, floor: -48, top: 50 });
      B3.shaft(K, -24, 190, { label: [168, -12, 0] });
      B3.crank(K, -12, 26, { offX: -50 });
      this.cams = [0, 1, 2].map(i => {
        const c = K.part({ name: `Cam ${i + 1}`, joint: "glued", spin: true, minor: i > 0, label: [8, -T3.R - 16, 28], off: [0, -26, 0],
          info: "An eccentric cam glued to the shaft between two spacer collars. Its phase is the angle you glue it at." });
        B3.camStack(c, K, M.cam.camPts(0, { shape: "ecc", R: T3.R, e: T3.e }, 96), -3, 2);
        B3.tick(c, K, -3.2, 16, 0, 0xffffff, T3.e);
        for (const x of [-8, 8]) c.add(K.cylX(4.5, 4, K.mat(KRAFT)), x, 0, 0);
        const f = B3.follower(K, { wx: 22, wz: 20, rod: 66, minor: i > 0, name: `Follower ${i + 1}` });
        const g = K.part({ name: `Guide ${i + 1}`, joint: "fixed", minor: true, off: [0, 66, 0], label: [14, 60, 0], info: "Glued into the lid. Keeps the rod upright." })
          .add(K.cylY(3.5, 20, K.mat(STRAW, { glass: 1 })), 0, 54, 0);
        const ch = K.part({ name: i < 2 ? `Leg ${i + 1}` : "Head", joint: "glued", minor: i > 0, off: [0, 46, 0], label: [0, 34, 0],
          info: i < 2 ? "A card leg glued to the follower rod." : "The head, glued to the third rod." });
        if (i < 2) B3.boot(ch, K); else B3.head(ch, K);
        return { c, f, g, ch, i };
      });
    },
    update(K, th, p, changed) {
      const T3 = M.timing, cs = T3.cams(p);
      if (changed) this.box.lid.build(cs.map(cm => [cm.x, 0, 4]));
      this.cams.forEach(o => {
        const cm = cs[o.i], on = !!cm;
        for (const pt of [o.c, o.f, o.g, o.ch]) { pt.hidden = !on; if (on) pt.base[0] = cm.x; }
        if (!on) return;
        o.c.spin = t => t + cm.ph;
        o.c.info = `Glued to the shaft at ${cm.ph}° (cam 1 is 0°). Between two spacer collars so it stays in line with its follower.`;
        const top = T3.R + T3.e * Math.sin((th + cm.ph) * RAD);
        o.f.base[1] = top; o.ch.base[1] = top + 3 + 66;
      });
    },
    check(K, th, p) {
      let worst = 0;
      for (const o of this.cams) {
        if (o.c.hidden) continue;
        const hi = K.topOf(o.c.meshes.filter(m => m.userData.cam)), foot = K.worldPoint(o.f.foot, [0, -1.5, 0]);
        worst = Math.max(worst, Math.abs(hi.y - foot.y));
      }
      return worst;
    },
    aria: (th, p) => `3D view of the three-cam box, crank at ${Math.round(mod360(th))} degrees.`,
  },
};

function Assembly3D(host, spec) {
  host.classList.add("viewer", "a3d");
  host.innerHTML = `
    <div class="vz"><div class="vtag">3D VIEW · drag to turn it · click, then scroll to zoom</div>
      <div class="a3stage" role="img" aria-label="3D view of the ${spec.title.toLowerCase()} assembly"></div>
      <div class="a3info" aria-live="polite"></div></div>
    <div class="vctl">
      <div class="vrow"><button class="btn vplay" type="button"></button><button class="btn a3reset" type="button">⟲ Reset view</button></div>
      <label class="vfield"><span>Explode <output class="a3eo"></output></span><input class="a3ex" type="range" min="0" max="1" step="0.01" aria-label="Pull the parts apart"></label>
      <label class="vchk"><input type="checkbox" class="a3cut" checked> ${spec.cutLabel || "Cutaway: remove the front wall, slice the box"}</label>
      <label class="vchk"><input type="checkbox" class="a3labs"> Part labels</label>
      <p class="a3note">Linked to the ${spec.model().view.startsWith("FRONT") ? "view" : "side view"} above: ${spec.note}. Hover or tap a part to see how it is joined.</p>
      <div class="key"><span class="tag t-glue">glued</span><span class="tag t-free">turns</span><span class="tag t-fix">fixed</span><span class="tag t-slide">slides</span></div>
    </div>`;
  const q = s => host.querySelector(s);
  const stage = q(".a3stage"), info = q(".a3info"), bPlay = q(".vplay"), ex = q(".a3ex"), cut = q(".a3cut"), labs = q(".a3labs");
  const src = viewers.find(v => v.model === spec.model());   // the 2D viewer this one follows
  const st = { explode: 0, cut: true, labels: false };   // starts assembled; spec.camera is framed for spec.explode and reframed from there
  const idle = `Hover or tap a part to see how it is joined.`;
  info.textContent = idle;
  ex.value = st.explode; q(".a3eo").textContent = Math.round(st.explode * 100) + "%";
  const chapter = host.closest("section.chapter")?.id;
  let T, renderer, labelR, scene, camera, controls, root, failed = false, inited = false, dirty = true, lastKey = "", hover = null, playShown = null;
  const parts = [], pick = [], owner = new WeakMap(), baseGlow = new WeakMap();   // material → part, material → normal emissive
  const cutPlane = () => new T.Plane(new T.Vector3(0, 0, -1), K.cutZ || 0);   // keeps the back half of the box

  function fail(msg) {
    failed = true; host.classList.add("a3fail");
    stage.innerHTML = `<p class="a3msg">${msg} The exploded drawing below shows the same parts.</p>`;
    host.closest("section.chapter")?.querySelectorAll(".a3alt").forEach(el => el.classList.add("show"));   // bring back the 2D drawing
  }
  function init() {
    inited = true;
    if (!window.THREE) return fail("The 3D view could not load.");
    T = window.THREE;
    try { renderer = new T.WebGLRenderer({ antialias: true }); }
    catch { return fail("This browser can't show 3D graphics (WebGL is off or unsupported)."); }
    renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
    renderer.setClearColor(0x0d0d0f);
    renderer.localClippingEnabled = true;
    labelR = new T.CSS2DRenderer(); labelR.domElement.className = "a3labels";
    stage.append(renderer.domElement, labelR.domElement);
    scene = new T.Scene();
    scene.add(new T.HemisphereLight(0xfff3dc, 0x2a2622, 1.7));
    const sun = new T.DirectionalLight(0xffffff, 2.1); sun.position.set(-160, 320, 220); scene.add(sun);
    const fill = new T.DirectionalLight(0xbfd6ff, 0.7); fill.position.set(220, 80, -160); scene.add(fill);
    camera = new T.PerspectiveCamera(34, 1, 5, 4000);
    controls = new T.OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !REDUCED; controls.dampingFactor = 0.12; controls.enableZoom = false; controls.enablePan = true;
    controls.minDistance = 120; controls.maxDistance = 900; controls.maxPolarAngle = Math.PI * 0.6;   // stay above the table
    controls.addEventListener("change", () => { dirty = true; });
    // only zoom on the wheel once the reader has clicked into the view, so the page still scrolls past it
    renderer.domElement.addEventListener("pointerdown", () => { controls.enableZoom = true; });
    renderer.domElement.addEventListener("pointerleave", () => { controls.enableZoom = false; setHover(null); });
    resetView();
    root = new T.Group(); scene.add(root);
    spec.build(K);
    applyCut();
    // hover and tap to identify a part
    const ray = new T.Raycaster(), ndc = new T.Vector2();
    let down = null;
    const hit = ev => {
      const r = renderer.domElement.getBoundingClientRect();
      ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      for (const h of ray.intersectObjects(pick.filter(m => m.visible && m.parent.visible && m.parent.parent.visible), false)) {
        const pt = h.object.userData.part;
        if (st.cut && pt.clip && h.point.z > (K.cutZ || 0)) continue;   // that piece is sliced away
        return pt;
      }
      return null;
    };
    renderer.domElement.addEventListener("pointermove", ev => { if (ev.pointerType === "mouse" && !ev.buttons) setHover(hit(ev)); });
    renderer.domElement.addEventListener("pointerdown", ev => { down = [ev.clientX, ev.clientY]; });
    renderer.domElement.addEventListener("pointerup", ev => { if (down && Math.hypot(ev.clientX - down[0], ev.clientY - down[1]) < 6) setHover(hit(ev)); down = null; });
    new ResizeObserver(() => {
      const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return;
      renderer.setSize(w, h, false); labelR.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); dirty = true;
    }).observe(stage);
  }

  // ----- part kit handed to the spec -----
  let corr = null;
  function corrugation() {
    if (corr) return corr;
    const c = document.createElement("canvas"); c.width = 128; c.height = 8;
    const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, 128, 8);
    for (let x = 0; x < 128; x += 8) { g.fillStyle = "rgba(60,40,10,.10)"; g.fillRect(x, 0, 3, 8); }
    corr = new T.CanvasTexture(c); corr.colorSpace = T.SRGBColorSpace; corr.wrapS = corr.wrapT = T.RepeatWrapping;
    return corr;
  }
  const K = {
    mat(color, o = {}) {
      const m = new T.MeshStandardMaterial({ color, roughness: o.glass ? 0.25 : 0.88, metalness: 0, transparent: !!o.glass, opacity: o.glass ? 0.5 : 1, depthWrite: !o.glass });
      if (o.tex) { const t = corrugation().clone(); t.needsUpdate = true; t.repeat.set(o.tex === 1 ? 6 : o.tex, o.tex === 1 ? 1 : o.tex); m.map = t; }
      if (o.flat) { m.emissive = new T.Color(color); m.emissiveIntensity = 0.6; }
      return m;
    },
    withEdges(geo, mat, edges = true) {
      const mesh = new T.Mesh(geo, mat);
      if (edges) mesh.add(new T.LineSegments(new T.EdgesGeometry(geo, 25), new T.LineBasicMaterial({ color: 0x2a1a08, transparent: true, opacity: 0.55 })));
      return mesh;
    },
    box(w, h, d, mat, edges) { return K.withEdges(new T.BoxGeometry(w, h, d), mat, edges); },
    cylX(r, len, mat) { const m = K.withEdges(new T.CylinderGeometry(r, r, len, 40), mat); m.rotation.z = Math.PI / 2; return m; },
    cylY(r, len, mat) { return K.withEdges(new T.CylinderGeometry(r, r, len, 40), mat); },
    curve(pts) { return new T.CatmullRomCurve3(pts.map(q => new T.Vector3(...q)), true, "centripetal"); },
    tube(curve, r, mat) { return new T.Mesh(new T.TubeGeometry(curve, 480, r, 8, true), mat); },
    worldPoint(obj, q) { return obj.localToWorld(new T.Vector3(...q)); },
    // highest world point of some meshes (and its z), for contact checks
    topOf(meshes) {
      const v3 = new T.Vector3(); let y = -1e9, z = 0;
      for (const m of meshes) { const a = m.geometry.attributes.position; for (let i = 0; i < a.count; i++) { v3.fromBufferAttribute(a, i).applyMatrix4(m.matrixWorld); if (v3.y > y) { y = v3.y; z = v3.z; } } }
      return { y, z };
    },
    ball(rx, ry, rz, mat) { const m = new T.Mesh(new T.SphereGeometry(1, 32, 20), mat); m.scale.set(rx, ry, rz); return m; },
    // a flat outline in the (z, y) side-view plane, extruded along x from x0
    prismX(pts, holes, depth, x0, mat) {
      const s = new T.Shape(pts.map(([u, v]) => new T.Vector2(-u, v)));
      for (const [u, v, r] of holes) { const h = new T.Path(); h.absarc(-u, v, r, 0, TAU, true); s.holes.push(h); }
      const m = K.withEdges(new T.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 32 }), mat);
      m.rotation.y = Math.PI / 2; m.position.x = x0; m.userData.placed = true; return m;
    },
    // a flat outline in the (x, z) plan, extruded up along y from y0
    prismY(pts, holes, depth, y0, mat) {
      const s = new T.Shape(pts.map(([x, z]) => new T.Vector2(x, -z)));
      for (const [x, z, r] of holes) { const h = new T.Path(); h.absarc(x, -z, r, 0, TAU, true); s.holes.push(h); }
      const m = K.withEdges(new T.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 32 }), mat);
      m.rotation.x = -Math.PI / 2; m.position.y = y0; m.userData.placed = true; return m;
    },
    part(o) {
      const node = new T.Group(), body = new T.Group(); node.add(body); root.add(node);
      const pt = { ...o, node, body, base: o.base ? [...o.base] : [0, 0, 0], off: o.off || [0, 0, 0], meshes: [] };
      pt.add = (mesh, x = 0, y = 0, z = 0) => {
        if (!mesh.userData.placed) mesh.position.set(x, y, z);
        // each part gets its own materials, so highlighting one part never lights up another
        for (const m of [mesh, ...mesh.children]) { const o = owner.get(m.material); if (o && o !== pt) m.material = m.material.clone(); owner.set(m.material, pt); }
        body.add(mesh); mesh.userData.part = pt; pick.push(mesh); pt.meshes.push(mesh);
        styleMesh(pt, mesh);
        return pt;
      };
      pt.clear = () => { for (const m of pt.meshes) { body.remove(m); m.geometry.dispose(); pick.splice(pick.indexOf(m), 1); } pt.meshes = []; };
      const el = document.createElement("div"); el.className = "a3lab";
      el.addEventListener("pointerenter", () => setHover(pt)); el.addEventListener("click", () => setHover(pt));
      pt.el = el; pt.label = new T.CSS2DObject(el); node.add(pt.label);
      pt.labelAt = p => pt.label.position.set(...p);
      pt.labelAt(o.label || [0, 0, 0]);
      const fill = () => { const [c, t] = JOINT[pt.joint]; el.innerHTML = `${pt.name}<span class="tag ${c}">${t}</span>`; };
      fill(); parts.push(pt); return pt;
    },
  };
  function styleMesh(pt, mesh) {
    const planes = st.cut && pt.clip ? [cutPlane()] : [];
    for (const m of [mesh, ...mesh.children]) {
      if (!m.material) continue;
      m.material.clippingPlanes = planes;
      if (m.isMesh) { m.material.side = planes.length ? T.DoubleSide : T.FrontSide; if (!baseGlow.has(m.material)) baseGlow.set(m.material, m.material.emissive.getHex()); m.material.emissive.setHex(hover === pt ? 0x4a3500 : baseGlow.get(m.material)); }
      m.material.needsUpdate = true;
    }
  }
  function applyCut() { for (const pt of parts) { pt.node.visible = !pt.hidden && !(st.cut && pt.cutHide); pt.meshes.forEach(m => styleMesh(pt, m)); } applyLabels(); }
  function applyLabels() { for (const pt of parts) pt.label.visible = pt.node.visible && ((st.labels && !pt.minor) || pt === hover); dirty = true; }   // the hovered part is always named
  function setHover(pt) {
    if (pt === hover) return;
    const prev = hover; hover = pt;
    for (const x of [prev, pt]) if (x) { x.meshes.forEach(m => styleMesh(x, m)); x.el.classList.toggle("on", x === hover); }
    applyLabels();
    if (pt) { const [c, t] = JOINT[pt.joint]; info.innerHTML = `<b>${pt.name}</b> <span class="tag ${c}">${t}</span> ${pt.info}`; }
    else info.textContent = idle;
    dirty = true;
  }
  function resetView() {
    camera.position.set(...spec.camera.pos); controls.target.set(...spec.camera.target); controls.update();
    reframe(spec.explode, st.explode); dirty = true;
  }
  function update() {
    const s = src.st, p = s.p, key = `${s.th}|${JSON.stringify(p)}`, shapeKey = JSON.stringify(p);
    if (key === lastKey && !dirty) return false;
    const shapeChanged = shapeKey !== update.shape; update.shape = shapeKey;
    spec.update(K, s.th, p, shapeChanged);
    if (shapeChanged) { applyCut(); if (hover) setHover(hover); }
    for (const pt of parts) {
      pt.node.position.set(pt.base[0] + pt.off[0] * st.explode, pt.base[1] + pt.off[1] * st.explode, pt.base[2] + pt.off[2] * st.explode);
      if (pt.spin) pt.body.rotation.x = -(pt.spin === true ? s.th : pt.spin(s.th, p)) * RAD;
    }
    if (key !== lastKey) stage.setAttribute("aria-label", spec.aria(s.th, p));
    lastKey = key; return true;
  }
  function draw() { renderer.render(scene, camera); labelR.render(scene, camera); dirty = false; }

  bPlay.addEventListener("click", () => { src.st.play = !src.st.play; src.sync(); });
  q(".a3reset").addEventListener("click", () => { if (camera) resetView(); });
  // pulling the parts apart makes the assembly taller: back the camera off and aim higher to keep it all in view
  const frame = k => ({ zoom: 1 + 0.32 * k, lift: 30 * k });
  function reframe(k0, k1) {
    if (!camera) return;
    const a = frame(k0), b = frame(k1), off = camera.position.clone().sub(controls.target).multiplyScalar(b.zoom / a.zoom);
    controls.target.y += b.lift - a.lift; camera.position.copy(controls.target).add(off); controls.update();
  }
  ex.addEventListener("input", () => { const k0 = st.explode; st.explode = +ex.value; reframe(k0, st.explode); q(".a3eo").textContent = Math.round(st.explode * 100) + "%"; dirty = true; });
  cut.addEventListener("change", () => { st.cut = cut.checked; if (T) applyCut(); });
  labs.addEventListener("change", () => { st.labels = labs.checked; if (T) applyLabels(); });

  const v = {
    host, chapter, st, parts, src,
    tick() {
      if (playShown !== src.st.play) { playShown = src.st.play; bPlay.textContent = playShown ? "❚❚ Pause" : "▶ Play"; bPlay.classList.toggle("on", playShown); bPlay.setAttribute("aria-pressed", playShown); }
      if (!inited) init();
      if (failed || !stage.clientWidth) return;
      const moved = controls.update();
      if (update() || moved || dirty) draw();
    },
    pause() {},
    // for automated checks: turn the 3D model through 360° (assembled) and compare it with the 2D model
    check() {
      if (!T || failed) return "not running";
      const s = src.st, keep = [s.th, st.explode]; let worst = 0;
      st.explode = 0;
      for (let th = 0; th < 360; th += 15) { s.th = th; dirty = true; update(); root.updateMatrixWorld(true); worst = Math.max(worst, spec.check(K, th, s.p)); }
      [s.th, st.explode] = keep; dirty = true; update();
      return worst;
    },
  };
  viewers.push(v);
  return v;
}

/* ================= start ================= */
document.querySelectorAll("[data-mech]:not(ol)").forEach(el => Viewer(el, M[el.dataset.mech]));
const assemblies = [...document.querySelectorAll("[data-a3d]")].map(el => Assembly3D(el, A3D[el.dataset.a3d]));
window.AutomataCheck3D = () => assemblies.map(a => a.check());
window.Automata3D = assemblies;   // for automated checks
stepFigures(); diagrams(); cutouts(); planner(); addChapterNav();
$("menuBtn")?.addEventListener("click", () => { const open = document.body.classList.toggle("menu-open"); $("menuBtn").setAttribute("aria-expanded", open); });
addEventListener("hashchange", () => show(location.hash));
addEventListener("keydown", e => { if (e.key === "Escape" && document.body.classList.contains("menu-open")) { document.body.classList.remove("menu-open"); $("menuBtn").setAttribute("aria-expanded", "false"); $("menuBtn").focus(); } });
show(location.hash);

let last = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (!document.hidden) for (const v of viewers) if (v.chapter === current?.id) v.tick(dt);
  requestAnimationFrame(loop);
}
document.addEventListener("visibilitychange", () => { last = performance.now(); });
requestAnimationFrame(loop);

// for automated checks: run every mechanism through 360° at its parameter extremes
window.AutomataCheck = () => {
  const report = {};
  for (const [name, m] of Object.entries(M)) {
    const sets = [{}];
    (m.params || []).forEach(q => {
      const vals = q.type === "range" ? [q.min, q.value, q.max] : q.type === "choice" ? q.options.map(o => o[0]) : [null];
      const next = []; for (const s of sets) for (const v of vals) next.push(v === null ? s : { ...s, [q.id]: v }); sets.length = 0; sets.push(...next);
    });
    let worst = 0, at = null;
    for (const s0 of sets) {
      const p = { ...s0 }; if (m.fix) m.fix(p);
      for (let t = 0; t < 360; t += 1) { const e = m.check(t, p); if (!(e <= worst)) { worst = e; at = { ...p, th: t }; } }
    }
    report[name] = { cases: sets.length, worst: +worst.toFixed(4), at };
  }
  return report;
};
window.AutomataModels = M;
})();
