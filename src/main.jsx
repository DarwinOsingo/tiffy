import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import './style.css'

function Bouquet() {
  const canvasRef = useRef(null)
  const audioRef = useRef(null)
  const [letterOpen, setLetterOpen] = useState(false)
  const [audioOn, setAudioOn] = useState(false)

  const toggleAudio = async () => {
    const audio = audioRef.current
    if (!audio) return
    if (audioOn) {
      audio.pause()
      setAudioOn(false)
      return
    }
    try {
      if (audio.currentTime >= 105) audio.currentTime = 0
      await audio.play()
      setAudioOn(true)
    } catch {
      setAudioOn(false)
    }
  }

  const loopAudioExcerpt = (event) => {
    const audio = event.currentTarget
    if (audio.currentTime >= Math.min(105, audio.duration || 105)) audio.currentTime = 0
  }

  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return
    let mounted = true
    audio.play().then(() => {
      if (mounted) setAudioOn(true)
    }).catch(() => {
      if (mounted) setAudioOn(false)
    })
    return () => { mounted = false; audio.pause() }
  }, [])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    let running = true
    let rafId = 0

/* =====================================================================
   a bouquet, written in code.  (JS port of the python version)

   keys:  space / click = pause spin | + / - = spin speed | r = reverse

   make it yours: edit the lines below, or use the URL, e.g.
     Bouquet.html?to=Tiffy&intro=0
   ===================================================================== */
const qs = new URLSearchParams(location.search);
const TO_NAME = qs.get('to') ?? 'Tiffy';
const INTRO = qs.get('intro') !== '0';
const SPIN_SPEED = 0.55, TILT = 0.30, CAM_DIST = 4.0;
const NUM_HEARTS = 16, NUM_PETALS = 26, HEART = '\u2665';

/* ---------- tiny helpers ---------- */
const TAU = Math.PI * 2, INV_2PI = 1 / TAU;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const smootherstep = (v) => { v = clamp(v); return v * v * v * (v * (v * 6 - 15) + 10); };
const mod = (a, n) => ((a % n) + n) % n;
const rng = (seed) => { let a = seed | 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const norm = (v) => { const m = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / m, v[1] / m, v[2] / m]; };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const add = (p, d, k) => [p[0] + d[0] * k, p[1] + d[1] * k, p[2] + d[2] * k];
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
function basis(axis) {
  const helper = Math.abs(axis[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  const u = norm(cross(helper, axis));
  return [u, cross(axis, u)];
}
function easeOutBack(x) {
  x = clamp(x); const c1 = 1.70158, c3 = c1 + 1;
  return 1 + c3 * (x - 1) ** 3 + c1 * (x - 1) ** 2;
}
function rot(v, ca, sa, ct, st) {
  const xr = v[0] * ca - v[2] * sa, zr = v[0] * sa + v[2] * ca;
  return [xr, v[1] * ct - zr * st, v[1] * st + zr * ct];
}

/* ---------- colours (xterm-256 indices, exactly like the terminal version) ---------- */
const XT = (() => {
  const base = ['#000000', '#800000', '#008000', '#808000', '#000080', '#800080', '#008080', '#c0c0c0',
    '#808080', '#ff0000', '#00ff00', '#ffff00', '#0000ff', '#ff00ff', '#00ffff', '#ffffff'];
  const lv = [0, 95, 135, 175, 215, 255], out = base.slice();
  for (let i = 16; i < 232; i++) { const n = i - 16; out.push(`rgb(${lv[(n / 36) | 0]},${lv[((n / 6) | 0) % 6]},${lv[n % 6]})`); }
  for (let i = 232; i < 256; i++) { const g = 8 + 10 * (i - 232); out.push(`rgb(${g},${g},${g})`); }
  return out;
})();
const DAISY_WHITE = [244, 248, 251, 254, 255, 231], ASTER = [54, 97, 103, 140, 183, 189];
const ROSE_RED = [52, 88, 125, 161, 197, 204, 211], ROSE_BLUSH = [95, 132, 175, 181, 217, 224, 231];
const ROSE_PEACH = [130, 166, 172, 209, 215, 216, 223], ROSE_LAV = [54, 97, 103, 140, 147, 183, 189];
const ROSE_CORAL = [88, 124, 160, 166, 203, 209, 216];
const SUN_PETAL = [130, 172, 178, 214, 220, 227], SUN_CENTER = [52, 58, 94, 94, 130, 136], GOLD_CENTER = [94, 136, 178, 214, 220];
const SAKURA_PAL = [132, 168, 175, 211, 218, 224, 231], SAKURA_CENTER = [89, 125, 162, 198, 223];
const LILY_PINK = [89, 125, 161, 205, 211, 218, 225], LILY_CENTER = [100, 136, 172, 214, 220];
const SAKURA_DEEP = [125, 161, 168, 204, 211, 218, 225], SAKURA_WHITE = [175, 181, 218, 224, 225, 231, 231];
const SUN_ORANGE = [130, 166, 172, 208, 214, 220], DAISY_PINK = [175, 211, 218, 224, 231, 255];
const LILY_ORANGE = [130, 166, 202, 208, 214, 221];
const TULIP_RED = [52, 88, 124, 160, 196, 203], TULIP_PINK = [132, 168, 205, 211, 218, 225], TULIP_YELLOW = [136, 178, 214, 220, 226, 229];
const BLUE = [61, 68, 69, 75, 111, 117, 153], LAVENDER = [54, 55, 97, 98, 134, 140, 183];
const GREENS = [22, 28, 28, 34, 35, 71, 77, 114], EUCALYPTUS = [22, 28, 29, 35, 65, 72, 107, 108, 114];
const CORE_GREEN = [22, 22, 23, 28, 29, 34];
const PAPER_PINK = [95, 132, 168, 174, 211, 217, 224], PAPER_LAV = [97, 103, 140, 146, 183, 189, 225];
const PAPER_CREAM = [101, 137, 144, 180, 187, 223, 230, 231];
const TISSUE = [138, 175, 181, 218, 224, 225, 231], TISSUE_LAV = [97, 103, 140, 147, 183, 189, 225];
const RIBBON = [52, 88, 124, 160, 197, 204, 217, 231], HEART_PRINT = [89, 125, 161, 197];
const TWINE = [94, 137, 180, 223], TAG_PAL = [137, 180, 187, 223, 230, 231], CUT_END = [151, 187, 230];
const HEART_COLORS = [161, 197, 204, 205, 211, 218], PETAL_COLORS = [175, 211, 217, 218, 224, 225];
const MSG_COLORS = [161, 168, 205, 211, 218, 225, 218, 211, 205, 168];
const SHADE = '.:-=+*%@', PETAL_SHADE = '.:+*#%', CORE_SHADE = '.:-=+*', PETAL_CHARS = ",'`.";

/* ---------- scene constants ---------- */
const PIVOT_Y = 0.22, TOP_Y = 1.14, AMBIENT = 0.34;
const _L = norm([-0.45, 0.6, 0.66]), LX = _L[0], LY = _L[1], LZ = _L[2];
const CEN = [0, 0.14, 0], DOME = 0.76, CORE_R = 0.56, NECK = [0, -0.10, 0], STEM_CUT = 0.24;
const Y0 = -0.30, Y1 = 0.30, R0 = 0.05, R1 = 0.44, KC = (R1 - R0) / (Y1 - Y0), BY = -0.06;
const ROSE = 0, SUN = 1, DAISY = 2, SAKURA = 3, LILY = 4, TULIP = 5, HYDRA = 6;
const RADIAL = [1.0, 0.99, 0.98, 1.0, 1.04, 1.10, 0.96];
// [centre radius, base brightness, slope, cup depth, (unused), centre palette]
const SPEC = {
  [ROSE]: [0, 0.50, 0, 0.45, 0, null], [SUN]: [0.46, 0.50, 0.20, 0.10, 18, SUN_CENTER],
  [DAISY]: [0.30, 0.62, 0.15, 0.10, 13, GOLD_CENTER], [SAKURA]: [0.13, 0.56, 0.35, 0.05, 5, SAKURA_CENTER],
  [LILY]: [0.15, 0.50, 0.50, 0.10, 6, LILY_CENTER],
};
const SHARP = { [ROSE]: 0.85, [DAISY]: 0.80, [SUN]: 0.80, [SAKURA]: 0.85, [LILY]: 0.70, [TULIP]: 0.85 };
const CR_VAR = { [SUN]: [0.75, 1.0], [DAISY]: [0.80, 1.0], [SAKURA]: [0.80, 1.5], [LILY]: [0.80, 1.0] };
const NTAB = 192;
const coneR = (y) => Math.max(R0, R0 + KC * (y - Y0));
function onCone(xo, y, lift) {
  const rad = coneR(y), phi = clamp(xo / rad, -1.5, 1.5), sp = Math.sin(phi), cp = Math.cos(phi);
  return [rad * sp, rad * cp + lift, norm([sp, -KC, cp])];
}
const LEAF_OFFS = [[-0.7, 0], [-0.3, -0.45], [-0.3, 0], [-0.3, 0.45], [0.1, -0.5], [0.1, 0], [0.1, 0.5], [0.5, 0]];

/* ---------- flowers: every flower rolls its own personality ---------- */
const spike = (x, s) => 1 - Math.abs(Math.sin(x)) ** s; // 1 at a sharp tip, 0 in the dip between petals
function makeTables(kind, n, sharp, fr) {
  const lens = Array.from({ length: n }, () => 0.82 + 0.18 * fr());
  const shades = Array.from({ length: n }, () => (fr() - 0.5) * 0.14);
  const reach = [], tone = [];
  for (let i = 0; i < NTAB; i++) {
    const ph = (i + 0.5) / NTAB * TAU, pu = ph * n / TAU, k = mod(Math.round(pu), n), dtip = Math.abs(pu - Math.round(pu));
    const c = spike(n * ph / 2, sharp), ln = lens[k];
    let r = 1, tn = 0;
    if (kind === ROSE) r = 0.72 + 0.28 * c * ln;
    else if (kind === DAISY || kind === SUN) { r = kind === DAISY ? 0.30 + 0.70 * c * ln : 0.46 + 0.54 * c * ln; tn = 0.14 * (c - 0.5); }
    else if (kind === SAKURA) { r = 0.50 + 0.50 * c * ln; tn = -0.20 * Math.exp(-((dtip / 0.09) ** 2)); }
    else if (kind === LILY) { r = 0.20 + 0.80 * (c ** 1.2) * ln; tn = -0.22 * Math.exp(-((dtip / 0.07) ** 2)); }
    reach.push(r); tone.push(tn + shades[k]);
  }
  return [reach, tone];
}
function makeFlower(kind, pos, axis, pal, R, seed, delay) {
  const [u, v] = basis(axis);
  let [cr, base, slope, cup, , cpal] = SPEC[kind] || [0, 0.5, 0, 0, 0, null];
  const fr = rng(Math.floor(seed * 10000)), U = (a, b) => a + (b - a) * fr(), pick = (arr) => arr[(fr() * arr.length) | 0];
  const [lo, hi] = CR_VAR[kind] || [1, 1];
  cr *= U(lo, hi); cup *= U(0.6, 1.4); base += U(-0.05, 0.05);
  const sharp = (SHARP[kind] ?? 0.85) * U(0.8, 1.25);
  const ntip = kind === DAISY ? 10 + ((fr() * 7) | 0) : kind === SUN ? 15 + ((fr() * 6) | 0) : kind === ROSE ? 5 + ((fr() * 3) | 0) : kind === SAKURA ? 5 : 6;
  const f = {
    kind, pos, axis, u, v, pal, cpal, R, seed, delay, cr, base, slope, cup, sharp, petalN: ntip,
    shift: U(-0.07, 0.07), twist: U(1.8, 3.2), spin: pick([1, 1, -1, 2]),
    wid: U(0.55, 0.70), tall: U(1.2, 1.5), tk: pick([1.5, 1.5, 2.0, 2.5]),
    pulse: U(1.0, 2.2), pamp: U(0.015, 0.05), grow: U(0.9, 1.5),
  };
  [f.reach, f.tone] = makeTables(kind, ntip, sharp, fr);
  return f;
}

/* ---------- build the static scene ---------- */
function buildScene(density) {
  const rnd = rng(21), K = clamp(density, 0.6, 1.6), n1 = (n) => Math.max(3, Math.floor(n * K));
  const U = (a, b) => a + (b - a) * rnd();
  const pts = [];
  const P = (x, y, z, n, pal, tone = 0, two = true, ov = null, zb = 0) => pts.push([x, y, z, n[0], n[1], n[2], pal, tone, two, ov, zb]);

  // which flowers go in the bouquet
  let wish = [];
  for (const pal of [ROSE_RED, ROSE_BLUSH, ROSE_PEACH, ROSE_LAV, ROSE_CORAL, ROSE_BLUSH]) wish.push([ROSE, pal, 0.15]);
  wish.push([SUN, SUN_PETAL, 0.18], [SUN, SUN_ORANGE, 0.17]);
  for (const pal of [LILY_PINK, LILY_ORANGE]) wish.push([LILY, pal, 0.16]);
  wish.push([SAKURA, SAKURA_PAL, 0.115], [SAKURA, SAKURA_DEEP, 0.115], [SAKURA, SAKURA_WHITE, 0.115]);
  wish.push([DAISY, DAISY_WHITE, 0.105], [DAISY, DAISY_PINK, 0.105], [DAISY, ASTER, 0.105]);
  for (const pal of [TULIP_RED, TULIP_PINK, TULIP_YELLOW]) wish.push([TULIP, pal, 0.115]);
  wish.push([HYDRA, BLUE, 0.095], [HYDRA, BLUE, 0.095]);
  const jr = rng(5);
  wish = wish.map(([k, p, R]) => [k, p, R * (0.88 + 0.24 * jr())]); // every flower a slightly different size

  // even spacing: each flower takes the spot furthest from the ones already placed
  const placed = [], slots = [], shi = Math.sin(86 * Math.PI / 180);
  const order = wish.map((_, i) => i).sort((a, b) => wish[b][2] - wish[a][2]);
  for (const idx of order) {
    const [kind, pal, R] = wish[idx], slo = Math.sin((kind === TULIP ? 40 : 12) * Math.PI / 180);
    let best = null, bestScore = -1;
    for (let it = 0; it < 500; it++) {
      const s = U(slo, shi), c = Math.sqrt(1 - s * s), az = rnd() * TAU, d = [c * Math.cos(az), s, c * Math.sin(az)];
      const p = add(CEN, d, DOME * RADIAL[kind] * U(0.97, 1.04));
      let score = 9; for (const [q, Rq] of placed) score = Math.min(score, dist(p, q) / (R + Rq + 0.03));
      if (score > bestScore) { bestScore = score; best = [p, d]; }
    }
    placed.push([best[0], R]); slots.push([kind, pal, R, best[0], best[1]]);
  }
  slots.sort((a, b) => a[4][1] - b[4][1]);

  const flowers = [];
  slots.forEach(([kind, pal, R, pos, d], rank) => {
    const axis = norm([d[0] + U(-0.26, 0.26), d[1] + U(-0.10, 0.22), d[2] + U(-0.26, 0.26)]);
    const base = add(pos, axis, -0.03);
    if (base[1] > STEM_CUT) {
      const tcut = (base[1] - STEM_CUT) / (base[1] - NECK[1]), ns = n1(22);
      for (let j = 0; j < ns; j++) {
        const tt = tcut * j / (ns - 1);
        P(base[0] + (NECK[0] - base[0]) * tt, base[1] + (NECK[1] - base[1]) * tt, base[2] + (NECK[2] - base[2]) * tt, [axis[0], 0, axis[2]], GREENS, -0.25);
      }
    }
    if (kind === HYDRA) {
      const g = () => Math.sqrt(-2 * Math.log(rnd() + 1e-9)) * Math.cos(TAU * rnd());
      for (let i = 0; i < n1(70); i++) {
        const v = norm([g(), g(), g()]), q = add(pos, v, R * U(0.78, 1.0));
        P(q[0], q[1], q[2], v, BLUE, U(-0.1, 0.12), false, '*o+*'[(rnd() * 4) | 0]);
      }
      return;
    }
    flowers.push(makeFlower(kind, pos, axis, pal, R, U(0, 6.28), 0.45 + rank * 0.085 + U(0, 0.12)));
  });

  const leaf = (q, e, f, ln, wd, tone) => {
    const n = norm(cross(e, f));
    for (const [a, b] of LEAF_OFFS)
      P(q[0] + e[0] * a * ln + f[0] * b * wd, q[1] + e[1] * a * ln + f[1] * b * wd, q[2] + e[2] * a * ln + f[2] * b * wd, n, EUCALYPTUS, tone - 0.10 + 0.10 * a - 0.05 * Math.abs(b));
  };
  // eucalyptus sprigs
  for (let i = 0; i < 10; i++) {
    const az = (i + U(0, 0.8)) / 10 * TAU, c = Math.cos(az), s = Math.sin(az), d = norm([c, U(0.15, 0.7), s]), side = [-s, 0, c];
    const base = [0.30 * c, 0.27, 0.30 * s], Ls = U(0.42, 0.58), droop = U(0.10, 0.22);
    const sp = (u) => [base[0] + d[0] * Ls * u, base[1] + d[1] * Ls * u - droop * u * u, base[2] + d[2] * Ls * u];
    const nst = n1(12);
    for (let j = 0; j < nst; j++) { const p = sp(j / (nst - 1)); P(p[0], p[1], p[2], [c, 0.3, s], EUCALYPTUS, -0.2); }
    for (let k = 0; k < 6; k++) {
      const u = 0.28 + 0.12 * k, p = sp(u), p2 = sp(Math.min(1, u + 0.05)), tang = norm([p2[0] - p[0], p2[1] - p[1], p2[2] - p[2]]);
      for (const sgn of [-1, 1]) {
        const e = norm([tang[0] + side[0] * sgn * 0.9, tang[1], tang[2] + side[2] * sgn * 0.9]);
        let f = norm(cross(e, [0, 1, 0]));
        if (f[0] === 0 && f[1] === 0 && f[2] === 0) f = basis(e)[0];
        leaf(add(p, e, 0.03), e, f, 0.062 - 0.012 * k / 5, 0.034, U(-0.08, 0.08));
      }
    }
  }
  // big leaves
  for (let i = 0; i < 8; i++) {
    const a = (i + 0.5) / 8 * TAU + U(-0.1, 0.1), c = Math.cos(a), s = Math.sin(a), base = [0.30 * c, 0.27, 0.30 * s];
    const d = norm([c, 0.30 + U(-0.1, 0.15), s]), side = [-s, 0, c], n = norm(cross(side, d)), Ll = U(0.30, 0.40), W = 0.075;
    const nu = n1(24), nv = n1(9) | 1;
    for (let ti = 0; ti < nu; ti++) {
      const t = ti / (nu - 1), wid = W * Math.sin(Math.PI * t ** 0.85) * (1 + 0.10 * Math.sin(26 * t));
      for (let wi = 0; wi < nv; wi++) {
        const w = wi / (nv - 1) * 2 - 1, rib = wi === (nv >> 1) ? 0.22 : 0;
        P(base[0] + d[0] * Ll * t + side[0] * wid * w + n[0] * 0.03 * w * w, base[1] + d[1] * Ll * t - 0.16 * t * t + n[1] * 0.03 * w * w,
          base[2] + d[2] * Ll * t + side[2] * wid * w + n[2] * 0.03 * w * w, n, GREENS, rib - 0.28 - 0.15 * Math.abs(w));
      }
    }
  }
  // lavender
  for (let i = 0; i < 7; i++) {
    const az = i / 7 * TAU + U(-0.3, 0.3), el = U(48, 80) * Math.PI / 180;
    const d = [Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az)], [bu, bv] = basis(d), rEnd = U(0.95, 1.07);
    const nj = n1(14);
    for (let j = 0; j < nj; j++) { const q = add(CEN, d, 0.45 + (rEnd * 0.78 - 0.45) * j / (nj - 1)); P(q[0], q[1], q[2], [d[0], 0, d[2]], GREENS, -0.1); }
    const nb = n1(16);
    for (let j = 0; j < nb; j++) {
      const rr = rEnd * 0.76 + (rEnd - rEnd * 0.76) * j / (nb - 1);
      for (let k = 0; k < 3; k++) {
        const ak = k / 3 * TAU + j * 1.7, off = 0.013 * (1 - 0.5 * j / nb);
        const q = add(add(add(CEN, d, rr), bu, off * Math.cos(ak)), bv, off * Math.sin(ak));
        P(q[0], q[1], q[2], d, LAVENDER, U(-0.1, 0.12), false, k ? ';' : ':', 0.01);
      }
    }
  }
  // paper cone
  const rings = n1(52);
  for (let i = 0; i < rings; i++) {
    const t = i / (rings - 1), r = R0 + (R1 - R0) * t, cnt = Math.max(10, Math.floor(170 * r * K));
    for (let j = 0; j < cnt; j++) {
      const ph = (j + rnd() * 0.9) / cnt * TAU, c = Math.cos(ph), s = Math.sin(ph), cuff = t > 0.9;
      let rr = r * (1 + 0.05 * (0.3 + 0.7 * t) * Math.sin(7 * ph + 1.3 * t));
      if (cuff) rr *= 1 + 0.08 * (t - 0.9) / 0.1;
      const y = Y0 + (Y1 - Y0) * t + 0.045 * (Math.abs(Math.sin(5 * ph + 0.3)) - 0.55) * t ** 4;
      const d = mod(ph - (0.7 + 2.1 * t) + Math.PI, TAU) - Math.PI;
      let tone = 0.30 + 0.17 * Math.cos(7 * ph + 1.3 * t) - 0.14 * (1 - t), pal;
      if (cuff) { pal = PAPER_CREAM; tone += 0.10; }
      else if (Math.abs(d) < 0.55) { pal = PAPER_LAV; if (Math.abs(Math.abs(d) - 0.55) < 0.05) tone += 0.30; }
      else pal = PAPER_PINK;
      P(rr * c, y, rr * s, norm([c, -KC, s]), pal, tone);
    }
  }
  // printed hearts on the paper
  for (let k = 0; k < 7; k++) {
    const t = 0.14 + 0.11 * k, r = R0 + (R1 - R0) * t, cnt = Math.max(5, Math.floor(r * 17 * K));
    for (let j = 0; j < cnt; j++) {
      const ph = (j + 0.5 * (k % 2)) / cnt * TAU, d = mod(ph - (0.7 + 2.1 * t) + Math.PI, TAU) - Math.PI;
      if (Math.abs(d) < 0.68) continue;
      const c = Math.cos(ph), s = Math.sin(ph), rr = r * (1 + 0.05 * (0.3 + 0.7 * t) * Math.sin(7 * ph + 1.3 * t)) * 1.012;
      P(rr * c, Y0 + (Y1 - Y0) * t, rr * s, norm([c, -KC, s]), HEART_PRINT, 0.30, false, HEART, 0.03);
    }
  }
  // tissue collars
  const collar = (ya, yb, ra, rb, nrings, kcnt, pal, crink, rimAmp, phase) => {
    const nr = n1(nrings), slope = (rb - ra) / (yb - ya);
    for (let i = 0; i < nr; i++) {
      const t = i / (nr - 1), r = ra + (rb - ra) * t ** 0.8, cnt = Math.max(10, Math.floor(kcnt * r * K));
      for (let j = 0; j < cnt; j++) {
        const ph = (j + rnd()) / cnt * TAU, c = Math.cos(ph), s = Math.sin(ph);
        const rr = r * (1 + crink * t * (Math.sin(9 * ph + 3 * t + phase) + 0.5 * Math.sin(23 * ph + phase)));
        const y = ya + (yb - ya) * t + rimAmp * t ** 3 * (Math.abs(Math.sin(6.5 * ph + phase)) - 0.5);
        const tone = 0.18 + 0.22 * Math.cos(9 * ph + 3 * t + phase) + 0.10 * Math.sin(23 * ph) - 0.10 * (1 - t);
        P(rr * c, y, rr * s, norm([c, -slope * 0.8, s]), pal, tone);
      }
    }
  };
  collar(0.24, 0.45, 0.34, 0.66, 18, 120, TISSUE, 0.07, 0.07, 0.4);
  collar(0.24, 0.56, 0.32, 0.50, 14, 100, TISSUE_LAV, 0.06, 0.06, 2.0);
  // ribbon band
  const br = coneR(BY) + 0.012, nbR = n1(110);
  for (let j = 0; j < nbR; j++) {
    const ph = j / nbR * TAU, c = Math.cos(ph), s = Math.sin(ph);
    for (const dy of [-0.016, -0.005, 0.005, 0.016]) { const rr = br + KC * dy; P(rr * c, BY + dy, rr * s, [c, -0.1, s], RIBBON, 0.28 + 0.12 * Math.sin(3 * ph) + (dy === 0.005 ? 0.12 : 0)); }
  }
  // bow
  const k0z = coneR(BY) + 0.03, e2 = norm([0, 1, KC]), nB = norm([0, -KC, 1]);
  const bow = (xx, yy, h) => [xx + e2[0] * yy + nB[0] * h, BY + e2[1] * yy + nB[1] * h, k0z + e2[2] * yy + nB[2] * h];
  const L = 0.20, W = 0.075, nu = n1(24), nv = n1(9);
  for (const side of [-1, 1]) {
    const alpha = 0.42, dx2 = side * Math.cos(alpha), dy2 = Math.sin(alpha), px = -dy2, py = dx2;
    for (let iu = 0; iu < nu; iu++) {
      const u = 0.06 + 0.94 * iu / (nu - 1), wv = W * Math.max(0, Math.sin(Math.PI * u ** 0.8)) ** 0.8 * Math.min(1, 0.35 + u * 1.2);
      for (let iv = 0; iv < nv; iv++) {
        const v = iv / (nv - 1) * 2 - 1, tone = 0.26 - 0.34 * (1 - Math.abs(v)) * Math.sin(Math.PI * u) + (Math.abs(v) > 0.8 ? 0.10 : 0);
        const p = bow(dx2 * L * u + px * wv * v, dy2 * L * u + py * wv * v, 0.010);
        P(p[0], p[1], p[2], nB, RIBBON, tone, true, null, 0.01);
      }
    }
  }
  for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) { const p = bow((i / 5 * 2 - 1) * 0.030, (j / 5 * 2 - 1) * 0.026, 0.020); P(p[0], p[1], p[2], nB, RIBBON, 0.40 - 0.08 * j / 5, true, null, 0.02); }
  // stem ends + twine
  for (let i = 0; i < 9; i++) {
    const a = i / 9 * TAU + U(-0.2, 0.2), ca = Math.cos(a), sa = Math.sin(a), spread = U(0.02, 0.07), ey = -0.56 - U(0, 0.03), ns = n1(26);
    for (let j = 0; j < ns; j++) { const t = j / (ns - 1), rad = 0.02 + (spread - 0.02) * t; P(rad * ca, (Y0 + 0.04) + (ey - Y0 - 0.04) * t, rad * sa, [ca, 0, sa], GREENS, 0); }
    P(spread * ca, ey, spread * sa, [ca, -1, sa], CUT_END, 0.2, true, 'o', 0.01);
  }
  for (const yy of [-0.43, -0.445]) for (let j = 0; j < 24; j++) { const ph = j / 24 * TAU; P(0.055 * Math.cos(ph), yy, 0.055 * Math.sin(ph), [Math.cos(ph), 0, Math.sin(ph)], TWINE, 0.25, true, null, 0.02); }

  // baby's breath, sparkles, fireflies, stars
  const babies = [], sparkles = [], flies = [], stars = [];
  for (let i = 0; i < n1(70); i++) { const a = rnd() * TAU, el = U(0.15, 1.45), rr = U(0.62, 0.88); babies.push([rr * Math.cos(a) * Math.cos(el), CEN[1] + rr * Math.sin(el), rr * Math.sin(a) * Math.cos(el), rnd() * 6.28]); }
  for (let i = 0; i < 24; i++) { const a = rnd() * TAU, rr = U(0.80, 1.05); sparkles.push([rr * Math.cos(a), U(-0.3, 1.0), rr * Math.sin(a), rnd() * 6.28, U(1.5, 4.0)]); }
  for (let i = 0; i < 12; i++) flies.push([U(0.85, 1.15), U(-0.2, 0.9), U(0.4, 0.9) * (rnd() < 0.5 ? -1 : 1), rnd() * 6.28]);
  for (let i = 0; i < 70; i++) stars.push([rnd(), rnd(), rnd() * 6.28, U(0.6, 2.2)]);
  return { pts, flowers, babies, sparkles, flies, stars, K };
}

/* ---------- the parts that move every frame ---------- */
function dynamicPoints(t, K) {
  const out = [], nu = Math.max(8, Math.floor(24 * K)), nv = Math.max(3, Math.floor(5 * K));
  for (const side of [-1, 1]) for (let i = 0; i < nu; i++) {
    const u = i / (nu - 1), sway = 0.035 * Math.sin(t * 1.7 + side * 0.9 + u * 2.0) * u, xo = side * (0.040 + 0.065 * u) + sway, y = BY - 0.045 - 0.30 * u;
    for (let j = 0; j < nv; j++) {
      const v = j / (nv - 1) * 2 - 1; if (u > 1 - 0.14 * (1 - Math.abs(v))) continue;
      const [x, z, nn] = onCone(xo + 0.020 * v, y, 0.016);
      out.push([x, y, z, nn[0], nn[1], nn[2], RIBBON, 0.28 + 0.2 * Math.sin(5 * u + side) + 0.08 * (1 - Math.abs(v)), true, null, 0.015]);
    }
  }
  const nc = Math.max(14, Math.floor(28 * K));
  for (let k = 0; k < 4; k++) {
    const side = k % 2 === 0 ? -1 : 1, ph0 = k * 1.3;
    for (let i = 0; i < nc; i++) {
      const u = i / (nc - 1), sway = 0.03 * Math.sin(t * 1.9 + k) * u;
      const xo = side * (0.050 + 0.05 * u + 0.012 * k) + 0.016 * Math.sin(u * Math.PI * 7 + ph0) * (0.3 + u) + sway, y = BY - 0.05 - (0.20 + 0.03 * k) * u;
      const [x, z, nn] = onCone(xo, y, 0.018 + 0.018 * Math.cos(u * Math.PI * 7 + ph0) * u);
      out.push([x, y, z, nn[0], nn[1], nn[2], RIBBON, 0.32 + 0.2 * Math.cos(u * 20 + k), true, null, 0.02]);
    }
  }
  const th = 0.16 * Math.sin(t * 1.25), ax = Math.sin(th), ay = -Math.cos(th), px = Math.cos(th), py = Math.sin(th);
  const p0x = 0, p0y = BY - 0.02, ls = 0.07, tx = p0x + ax * ls, ty = p0y + ay * ls;
  for (let k = 0; k < 6; k++) { const u = k / 5, [x, z, nn] = onCone(p0x + ax * ls * u, p0y + ay * ls * u, 0.040); out.push([x, p0y + ay * ls * u, z, nn[0], nn[1], nn[2], TWINE, 0, true, null, 0.01]); }
  const hw = 0.050, hh = 0.068, gx = Math.max(5, Math.floor(6 * K)), gy = Math.max(7, Math.floor(8 * K));
  for (let i = 0; i < gx; i++) for (let j = 0; j < gy; j++) {
    const qx = (i / (gx - 1) * 2 - 1) * hw, qy = j / (gy - 1) * 2 * hh, edge = i === 0 || i === gx - 1 || j === 0 || j === gy - 1;
    const [x, z, nn] = onCone(tx + px * qx + ax * qy, ty + py * qx + ay * qy, 0.046);
    out.push([x, ty + py * qx + ay * qy, z, nn[0], nn[1], nn[2], TAG_PAL, edge ? 0 : 0.26, true, null, 0.02]);
  }
  const [x, z, nn] = onCone(tx + ax * hh, ty + ay * hh, 0.046);
  out.push([x, ty + ay * hh, z, nn[0], nn[1], nn[2], HEART_PRINT, 0.5, false, HEART, 0.06]);
  return out;
}

/* ---------- renderer ---------- */
let cols = 0, rows = 0, zbuf, chars, colors;
function layout(cols, rows, msgRows) {
  const viewRows = Math.max(6, rows - msgRows - 1);
  return [viewRows, Math.max(1, Math.min((viewRows - 2) / 1.92, (cols - 2) / 3.8))];
}
function drawCore(cam, viewRows, opening) {
  if (opening < 0.015) return;
  const [ca, sa, ct, st, cx, cy, sxs, scale] = cam, [x, y, z] = CEN;
  const CR = CORE_R * opening;
  const xr = x * ca - z * sa, zr = x * sa + z * ca, yp = y - PIVOT_Y, yt = yp * ct - zr * st, zt = yp * st + zr * ct;
  const f = CAM_DIST / (CAM_DIST - zt), fx = cx + xr * f * sxs, fy = cy - yt * f * scale, rx = CR * f * sxs, ry = CR * f * scale;
  for (let row = Math.max(0, Math.floor(fy - ry) - 1); row < Math.min(viewRows, Math.floor(fy + ry) + 2); row++) {
    const dy = (row + 0.5 - fy) / ry;
    for (let col = Math.max(0, Math.floor(fx - rx) - 1); col < Math.min(cols, Math.floor(fx + rx) + 2); col++) {
      const dx = (col + 0.5 - fx) / rx, q = dx * dx + dy * dy; if (q >= 1) continue;
      const nzv = Math.sqrt(1 - q), zz = zt + CR * nzv, i = row * cols + col; if (zz <= zbuf[i]) continue;
      const oy = -dy * CR, oz = nzv * CR, yw = CEN[1] + oy * ct + oz * st; if (yw < 0.27 * opening) continue;
      const ox = dx * CR, zr2 = -oy * st + oz * ct, xo = ox * ca + zr2 * sa, zo = -ox * sa + zr2 * ca;
      const h = (Math.imul(Math.floor((xo + 4) * 20), 73856093) ^ Math.imul(Math.floor((yw + 4) * 20), 19349663) ^ Math.imul(Math.floor((zo + 4) * 20), 83492791)) & 7;
      const dot = dx * LX - dy * LY + nzv * LZ, b = clamp(0.30 + 0.35 * Math.max(0, dot) + (h - 3.5) * 0.035, 0, 0.999);
      zbuf[i] = zz; chars[i] = CORE_SHADE[Math.floor(b * CORE_SHADE.length)]; colors[i] = CORE_GREEN[Math.floor(b * CORE_GREEN.length)];
    }
  }
}
function drawPoints(list, cam, viewRows, opening) {
  const [ca, sa, ct, st, cx, cy, sxs, scale] = cam, ns = SHADE.length;
  for (let n = 0; n < list.length; n++) {
    const [px, py, pz, nx, ny, nz, pal, tone, two, ov, zb] = list[n];
    const x = CEN[0] + (px - CEN[0]) * opening, y = CEN[1] + (py - CEN[1]) * opening, z = CEN[2] + (pz - CEN[2]) * opening;
    const xr = x * ca - z * sa, zr = x * sa + z * ca, yp = y - PIVOT_Y, yt = yp * ct - zr * st, zt = yp * st + zr * ct;
    const f = CAM_DIST / (CAM_DIST - zt), col = Math.floor(cx + xr * f * sxs), row = Math.floor(cy - yt * f * scale);
    if (row < 0 || row >= viewRows || col < 0 || col >= cols) continue;
    const zz = zt + zb, i = row * cols + col; if (zz <= zbuf[i]) continue;
    const nxr = nx * ca - nz * sa, nzr = nx * sa + nz * ca, nyt = ny * ct - nzr * st, nzt = ny * st + nzr * ct;
    let dot = nxr * LX + nyt * LY + nzt * LZ; if (two && dot < 0) dot = -dot * 0.55;
    const b = clamp(AMBIENT + 0.70 * Math.max(0, dot) + tone, 0, 0.999);
    zbuf[i] = zz; chars[i] = ov || SHADE[Math.floor(b * ns)]; colors[i] = pal[Math.floor(b * pal.length)];
  }
}
function rasterFlower(fl, g, t, cam, viewRows, opening) {
  const [ca, sa, ct, st, cx, cy, sxs, scale] = cam
  const x = CEN[0] + (fl.pos[0] - CEN[0]) * opening, y = CEN[1] + (fl.pos[1] - CEN[1]) * opening, z = CEN[2] + (fl.pos[2] - CEN[2]) * opening;
  const xr = x * ca - z * sa, zr = x * sa + z * ca, yp = y - PIVOT_Y, yt = yp * ct - zr * st, zt = yp * st + zr * ct;
  const f = CAM_DIST / (CAM_DIST - zt), fx = cx + xr * f * sxs, fy = cy - yt * f * scale;
  const R = fl.R * g * opening * (1 + fl.pamp * Math.sin(t * fl.pulse + fl.seed));
  const dim = -0.4 * (1 - clamp((zt + 0.6) / 1.2)) + fl.shift + 0.42 * clamp(g);
  const pal = fl.pal, npal = pal.length, Rx = R * f * sxs, Ry = R * f * scale, PS = PETAL_SHADE, NP = PS.length;

  if (fl.kind === TULIP) {
    const rx = Rx * 0.8, ry = Ry * fl.tall; if (ry < 0.5) return;
    for (let row = Math.max(0, Math.floor(fy - ry) - 1); row < Math.min(viewRows, Math.floor(fy + ry) + 2); row++) {
      const dy = (row + 0.5 - fy) / ry, v = (1 - dy) / 2; if (v < 0 || v > 1) continue;
      const hw = fl.wid * Math.sin(Math.PI * 0.5 * Math.min(1, v * 1.5 + 0.05)); if (hw <= 0) continue;
      for (let col = Math.max(0, Math.floor(fx - rx) - 1); col < Math.min(cols, Math.floor(fx + rx) + 2); col++) {
        const dx = (col + 0.5 - fx) / rx; if (Math.abs(dx) > hw) continue;
        const xn = dx / hw; if (v > 0.60 + 0.40 * (1 - Math.abs(Math.sin(fl.tk * Math.PI * xn)) ** fl.sharp)) continue;
        const i = row * cols + col; if (zt + 0.03 <= zbuf[i]) continue;
        const seam = Math.abs(Math.abs(xn) - 0.33) < 0.12 && v > 0.3 ? -0.25 : 0, rim = Math.abs(xn) > 0.84 || v < 0.06 ? -0.25 : 0;
        const b = clamp(0.52 - 0.3 * xn + 0.1 * v + seam + rim + dim, 0, 0.999);
        zbuf[i] = zt + 0.03; chars[i] = PS[Math.floor(b * NP)]; colors[i] = pal[Math.floor(b * npal)];
      }
    }
    return;
  }
  const [uxr, uyt, uzt] = rot(fl.u, ca, sa, ct, st), [vxr, vyt, vzt] = rot(fl.v, ca, sa, ct, st), [axr, ayt, azt] = rot(fl.axis, ca, sa, ct, st);
  const m11 = uxr * Rx, m12 = vxr * Rx, m21 = -uyt * Ry, m22 = -vyt * Ry, big = Math.max(Math.abs(m11), Math.abs(m12), Math.abs(m21), Math.abs(m22));
  if (big < 0.55) {
    const c0 = Math.floor(fx), r0 = Math.floor(fy);
    if (r0 >= 0 && r0 < viewRows && c0 >= 0 && c0 < cols && zt > zbuf[r0 * cols + c0] && big > 0.05) { zbuf[r0 * cols + c0] = zt; chars[r0 * cols + c0] = 'o'; colors[r0 * cols + c0] = GREENS[GREENS.length - 1]; }
    return;
  }
  let det = m11 * m22 - m12 * m21; const thr = 0.55 * big; if (Math.abs(det) < thr) det = det >= 0 ? thr : -thr;
  const inv = 1 / det, ex = Math.hypot(m11, m12), ey = Math.hypot(m21, m22), back = azt < -0.08, bl = 0.20 * (axr * LX + ayt * LY + azt * LZ);
  const kz = R * fl.cup * azt, off = (fl.seed + t * 0.3 + (1 - Math.min(g, 1)) * 2.5) * INV_2PI;
  const { kind, cr, base, slope, reach, tone, cpal } = fl, ncp = cpal ? cpal.length : 1;
  for (let row = Math.max(0, Math.floor(fy - ey) - 1); row < Math.min(viewRows, Math.floor(fy + ey) + 2); row++) {
    const sy = row + 0.5 - fy, shy = -0.26 * sy / ey;
    for (let col = Math.max(0, Math.floor(fx - ex) - 1); col < Math.min(cols, Math.floor(fx + ex) + 2); col++) {
      const sx = col + 0.5 - fx, a = (m22 * sx - m12 * sy) * inv, b2 = (m11 * sy - m21 * sx) * inv, s2 = a * a + b2 * b2; if (s2 > 1) continue;
      const i = row * cols + col, zc = zt + R * (a * uzt + b2 * vzt) + kz * (1 - s2); if (zc <= zbuf[i]) continue;
      const s = Math.sqrt(s2), u01 = Math.atan2(b2, a) * INV_2PI + off;
      const ti = Math.min(NTAB - 1, Math.floor(mod(u01, 1) * NTAB)), rch = reach[ti]; if (s > rch) continue;
      const sh = shy - 0.20 * sx / ex; let ch, color, b;
      if (back) {
        if (s < 0.5) { b = clamp(0.30 + sh + dim * 0.5, 0, 0.999); ch = '%'; color = GREENS[Math.floor(b * GREENS.length)]; }
        else { b = clamp(0.30 + sh + dim - (s > rch - 0.10 ? 0.2 : 0), 0, 0.999); ch = PS[Math.floor(b * NP)]; color = pal[Math.floor(b * npal)]; }
      } else if (kind === ROSE) {
        const sw = mod(s * fl.twist - u01 * fl.spin, 1); b = base + sh + bl + dim;
        if (sw < 0.22) b -= 0.30; else if (sw > 0.82) b += 0.16;
        if (s < 0.14) b -= 0.22; else if (s > rch - 0.10) b -= 0.28;
        b = clamp(b, 0, 0.999); ch = PS[Math.floor(b * NP)]; color = pal[Math.floor(b * npal)];
      } else if (s < cr) {
        if (kind === SUN) { const chk = (Math.floor(s * 9) + Math.floor(mod(u01, 1) * 23)) & 1; b = 0.30 + 0.38 * chk + 0.5 * sh + 0.5 * bl + 0.5 * dim; ch = chk ? '@' : 'o'; }
        else { b = 0.55 + 1.5 * sh + dim; ch = s < cr * 0.55 ? '@' : 'o'; }
        b = clamp(b, 0, 0.999); color = cpal[Math.floor(b * ncp)];
      } else {
        b = base + sh + tone[ti] + bl + dim + slope * (s - 0.5); if (s > rch - 0.10) b -= 0.25;
        b = clamp(b, 0, 0.999); ch = PS[Math.floor(b * NP)]; color = pal[Math.floor(b * npal)];
      }
      const vein = Math.abs(Math.sin(u01 * TAU * fl.petalN + s * 4.5 + fl.seed));
      if (!back && s > 0.24 && s < rch - 0.08 && vein < 0.085) {
        color = pal[Math.min(npal - 1, Math.floor(clamp(b + 0.24) * npal))];
        ch = s > 0.56 ? '#' : '+';
      }
      zbuf[i] = zc; chars[i] = ch; colors[i] = color;
    }
  }
}

/* ---------- frame ---------- */
let scene = null, sceneDensity = null, hearts = [], petals = [], ang = 0, spinMul = 1, spinOn = true;
function updateParticles(dt) {
  while (hearts.length < NUM_HEARTS) hearts.push([Math.random(), Math.random() * 1.25, 0.03 + Math.random() * 0.05, Math.random() * 6.28, HEART_COLORS[(Math.random() * 6) | 0]]);
  while (petals.length < NUM_PETALS) petals.push([Math.random(), Math.random() * 1.25, 0.05 + Math.random() * 0.06, Math.random() * 6.28, PETAL_COLORS[(Math.random() * 6) | 0]]);
  for (const [group, pc] of [[hearts, HEART_COLORS], [petals, PETAL_COLORS]]) for (const h of group) { h[1] -= h[2] * dt; if (h[1] < 0) { h[0] = Math.random(); h[1] = 1; h[4] = pc[(Math.random() * pc.length) | 0]; } }
}
function render(t, viewRows, scale, hint, opening) {
  zbuf.fill(-1e9); chars.fill(' '); colors.fill(0);
  const tilt = TILT + 0.035 * Math.sin(t * 0.5), ca = Math.cos(ang), sa = Math.sin(ang), ct = Math.cos(tilt), st = Math.sin(tilt);
  const sxs = scale * 2, cx = cols / 2, cy = 1 + (TOP_Y - PIVOT_Y) * scale, cam = [ca, sa, ct, st, cx, cy, sxs, scale];
  const plot = (col, row, z, ch, color) => { if (row >= 0 && row < viewRows && col >= 0 && col < cols) { const i = row * cols + col; if (z > zbuf[i]) { zbuf[i] = z; chars[i] = ch; colors[i] = color; } } };
  const project = (px, py, pz) => { const x = CEN[0] + (px - CEN[0]) * opening, y = CEN[1] + (py - CEN[1]) * opening, z = CEN[2] + (pz - CEN[2]) * opening, xr = x * ca - z * sa, zr = x * sa + z * ca, yp = y - PIVOT_Y, yt = yp * ct - zr * st, zt = yp * st + zr * ct, f = CAM_DIST / (CAM_DIST - zt); return [Math.floor(cx + xr * f * sxs), Math.floor(cy - yt * f * scale), zt]; };

  for (const [sx, sy, ph, spd] of scene.stars) { const tw = Math.sin(t * spd + ph), col = Math.floor(sx * cols), row = Math.floor(sy * viewRows); if (tw > 0.93) plot(col, row, -80, '+', 252); else if (tw > 0.5) plot(col, row, -80, '\u00b7', 247); else if (tw > 0) plot(col, row, -80, '\u00b7', 240); }
  for (const [x, y, , ph, color] of hearts) plot(mod(Math.floor((x + 0.015 * Math.sin(t * 1.2 + ph)) * cols), cols), Math.floor(y * viewRows), -50, HEART, color);
  for (const [x, y, , ph, color] of petals) plot(mod(Math.floor((x + 0.04 * Math.sin(t * 0.9 + ph)) * cols), cols), Math.floor(y * viewRows), -50, PETAL_CHARS[Math.floor(t * 2.2 + ph * 3) % 4], color);

  drawCore(cam, viewRows, opening);
  for (const fl of scene.flowers) { const g = INTRO ? easeOutBack((t - fl.delay) / fl.grow) : 1; if (g > 0.02) rasterFlower(fl, g, t, cam, viewRows, opening); }
  drawPoints(scene.pts, cam, viewRows, opening);
  drawPoints(dynamicPoints(t, scene.K), cam, viewRows, opening);

  const show = INTRO ? clamp((t - 2.5) / 2.0) : 1;
  if (show > 0) {
    scene.babies.forEach(([x, y, z, ph], i) => { if (i / scene.babies.length > show) return; const [c, r, zt] = project(x, y, z), star = Math.sin(t * 2 + ph) > 0.6; plot(c, r, zt + 0.02, star ? '*' : '\u00b7', star ? 231 : 255); });
    for (const [x, y, z, ph, sp] of scene.sparkles) { const [c, r, zt] = project(x, y, z), tw = Math.sin(t * sp + ph); if (tw > 0.85) plot(c, r, zt, '*', 231); else if (tw > 0.4) plot(c, r, zt, '+', 225); else if (tw > 0) plot(c, r, zt, '\u00b7', 218); }
    for (const [rad, y0, om, ph] of scene.flies) [['*', 229], ['+', 223], ['\u00b7', 218], ['\u00b7', 175]].forEach(([chh, colr], k) => { const a = ph + t * om - k * 0.10 * (om > 0 ? 1 : -1), yy = y0 + 0.08 * Math.sin(t * 0.9 + ph), [c, r, zt] = project(rad * Math.cos(a), yy, rad * Math.sin(a)); plot(c, r, zt + 0.1, chh, colr); });
  }

  // text
  const shift = Math.floor(t * 8), set = (r, c, ch, col) => { if (r >= 0 && r < rows && c >= 0 && c < cols) { chars[r * cols + c] = ch; colors[r * cols + c] = col; } };
  if (TO_NAME) { const label = 'for ' + TO_NAME, s0 = Math.max(0, Math.floor((cols - label.length) / 2)); [...label].forEach((ch, i) => { if (ch !== ' ') set(0, s0 + i, ch, MSG_COLORS[(i + shift) % MSG_COLORS.length]); }); }
  if (hint > 0 && cols >= 70) { const txt = 'space pause  \u00b7  +/- spin  \u00b7  r reverse', limit = TO_NAME ? Math.floor((cols - TO_NAME.length) / 2) - 8 : cols - 1; [...txt].forEach((ch, i) => { if (ch !== ' ' && i + 1 < limit) set(0, i + 1, ch, hint > 0.5 ? 240 : 238); }); }
}

/* ---------- canvas + loop ---------- */
const cv = canvas, ctx = cv.getContext('2d');
let W, H, dpr, font, cw, chh, bgCanvas;
function setup() {
  dpr = Math.min(devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight; cv.width = W * dpr; cv.height = H * dpr;
  font = clamp(Math.min(H / 66, W / 54), 8, 16);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.font = `${font}px "Courier New", monospace`; cw = ctx.measureText('M').width; chh = cw * 2; // 2:1 cells, like a terminal
  cols = Math.max(20, Math.floor(W / cw)); rows = Math.max(12, Math.floor(H / chh));
  zbuf = new Float32Array(cols * rows); chars = new Array(cols * rows).fill(' '); colors = new Uint8Array(cols * rows);
  bgCanvas = document.createElement('canvas'); bgCanvas.width = W * dpr; bgCanvas.height = H * dpr;
  const b = bgCanvas.getContext('2d'); b.setTransform(dpr, 0, 0, dpr, 0, 0);
  const g = b.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#120d16'); g.addColorStop(1, '#1d1020'); b.fillStyle = g; b.fillRect(0, 0, W, H);
  const g2 = b.createRadialGradient(W / 2, H * 0.45, 10, W / 2, H * 0.45, Math.max(W, H) * 0.6); g2.addColorStop(0, 'rgba(220,110,160,.10)'); g2.addColorStop(1, 'rgba(220,110,160,0)'); b.fillStyle = g2; b.fillRect(0, 0, W, H);
  scene = null;
}
let lastNow = performance.now(), startNow = lastNow;
function frame(now) {
  if (!running) return;
  const dt = Math.min(0.1, Math.max(0, (now - lastNow) / 1000)); lastNow = now; const t = (now - startNow) / 1000;
  const [viewRows, scale] = layout(cols, rows, 0), density = Math.round(clamp(scale / 24, 0.6, 1.6) * 4) / 4;
  if (!scene || density !== sceneDensity) { scene = buildScene(density); sceneDensity = density; }
  if (spinOn) ang += SPIN_SPEED * spinMul * dt;
  updateParticles(dt);
  const opening = INTRO ? smootherstep(t / 10) : 1;
  render(t, viewRows, scale, clamp((11 - t) / 2), opening);

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.drawImage(bgCanvas, 0, 0, W, H);
  ctx.font = `${font}px "Courier New", monospace`; ctx.textBaseline = 'top';
  const ox = (W - cols * cw) / 2, oy = (chh - font) * 0.35;
  for (let r = 0; r < rows; r++) {
    let lastC = -1;
    for (let c = 0; c < cols; c++) {
      const i = r * cols + c, ch = chars[i]; if (ch === ' ') continue;
      if (colors[i] !== lastC) { ctx.fillStyle = XT[colors[i]]; lastC = colors[i]; }
      ctx.fillText(ch, ox + c * cw, r * chh + oy);
    }
  }
  rafId = requestAnimationFrame(frame);
}
const onKey = (e) => {
  const k = e.key;
  if (k === ' ') { spinOn = !spinOn; e.preventDefault(); }
  else if (k === '+' || k === '=') spinMul = Math.min(6, spinMul * 1.25);
  else if (k === '-' || k === '_') spinMul = Math.max(0.1, spinMul / 1.25);
  else if (k === 'r' || k === 'R') spinMul = -spinMul;
};
const onCanvasPointerDown = () => { spinOn = !spinOn; };
window.addEventListener('keydown', onKey);
cv.addEventListener('pointerdown', onCanvasPointerDown);
window.addEventListener('resize', setup);
setup(); rafId = requestAnimationFrame(frame);

    return () => {
      running = false
      cancelAnimationFrame(rafId)
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('resize', setup)
      cv.removeEventListener('pointerdown', onCanvasPointerDown)
    }
  }, [])

  return <main className="bouquet-page">
    <section className="bouquet-stage" aria-label="Bouquet">
      <canvas ref={canvasRef} id="c" aria-label="A spinning bouquet of flowers wrapped in pink paper, drawn in colored ASCII characters" />
      <audio ref={audioRef} src="/ambient.mp3" preload="metadata" onTimeUpdate={loopAudioExcerpt} />
      <button className={`sound-button ${audioOn ? 'is-on' : ''}`} type="button" onClick={toggleAudio} aria-pressed={audioOn}>
        <span className="sound-icon" aria-hidden="true"><i /><i /><i /><i /></span>
        {audioOn ? 'SOUND ON' : 'SOUND OFF'}
      </button>
    </section>
    <section className="letter-section" aria-labelledby="letter-title">
      <div className={`envelope ${letterOpen ? 'is-open' : ''}`}>
        <article className={`letter ${letterOpen ? 'is-revealed' : ''}`} aria-hidden={!letterOpen}>
          <div className="letter-copy">
            <div className="letter-kicker reveal-line" style={{ '--line': 0 }}>A NOTE FOR YOU</div>
            <p className="letter-poem reveal-line" style={{ '--line': 1 }}>Roses are red,<br />Violets are blue,<br />You're as tall as a tree,<br />Can I climb you too?</p>
            <h1 id="letter-title" className="reveal-line" style={{ '--line': 2 }}>The most statuesque beauty in the land</h1>
            <div className="letter-rule reveal-line" style={{ '--line': 3 }}><span>✳</span></div>
            <p className="reveal-line" style={{ '--line': 4 }}>Holla mi tefitiiii,</p>
            <p className="reveal-line" style={{ '--line': 5 }}>I was bored and wanted to make you something. This was the first thing that came to mind—I think you showed me something similar a while back. Welp, I made it, and I like how it turned out. I hope you do too.</p>
            <p className="letter-signoff reveal-line" style={{ '--line': 6 }}>Much love,<br />your osteennn ❤️❤️</p>
          </div>
        </article>
        <button className="envelope-trigger" type="button" onClick={() => setLetterOpen(!letterOpen)} aria-expanded={letterOpen} aria-label={letterOpen ? 'Close the letter' : 'Open the letter'}>
          <span className="envelope-flap" />
          <span className="envelope-pocket" />
          <span className="envelope-stamp">*</span>
          <span className="envelope-prompt">{letterOpen ? 'CLOSE THE LETTER' : 'A LETTER FOR TIFFY · CLICK TO OPEN'}</span>
        </button>
      </div>
    </section>
  </main>
}

createRoot(document.getElementById('root')).render(<Bouquet />)
