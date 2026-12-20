// Old Blue: paper cut-out art (robins, foster tit, biologist, nests, eggs, signs, page art)
import { mulberry, TAU, lerp } from './lib.js';
import { cv, finishCut, sh, blob, smoothOpen, crescent, paperFill, INK, GRAIN, rr } from './paper.js';

const BASE = 5200; // drawing units: px per metre at k = 1

// Hi-res cut-out: draw in BASE units, rendered at BASE*k px per metre
export function cutK(wm, hm, k, draw, o = {}) {
  const pad = (o.pad ?? 24) * k, w = Math.ceil(wm * BASE * k + pad * 2), h = Math.ceil(hm * BASE * k + pad * 2);
  const c = cv(w, h), x = c.getContext('2d'); x.translate(pad, pad); x.scale(k, k);
  draw(x, wm * BASE, hm * BASE);
  const out = finishCut(c, (o.border ?? 12) * k, o);
  const ppm = BASE * k;
  return { c: out, w: w / ppm, h: h / ppm, ax: o.ax ?? .5, ay: o.ay ?? 1 - pad / h };
}

const LW = 7, LW2 = 4;

// ---------- Black robin (faces +x) ----------
// opt: band (blue leg band), old (grey flecks), tit (Chatham tit colours)
export function robin(o = {}) {
  const k = o.k ?? 3, hm = o.tit ? .04 : .045;
  return cutK(hm * 1.15, hm, k, (x, W, H) => {
    const body = o.tit ? '#2b2826' : '#2a2523', shade = '#141110', hi = o.tit ? '#3a3633' : '#4a423d';
    // tail (cocked up and back)
    x.beginPath(); x.moveTo(W * .3, H * .62); x.lineTo(W * .02, H * .3); x.quadraticCurveTo(W * .06, H * .22, W * .13, H * .26); x.lineTo(W * .4, H * .5); x.closePath(); sh(x, body, LW);
    // legs
    const leg = (lx, sp) => { x.beginPath(); x.moveTo(W * lx, H * .74); x.lineTo(W * (lx + sp), H * .985); x.lineTo(W * (lx + sp + .07), H * .985); x.lineWidth = LW2 + 2; x.strokeStyle = INK; x.lineCap = 'round'; x.lineJoin = 'round'; x.stroke(); x.lineWidth = LW2 - 1; x.strokeStyle = '#4a3a2e'; x.stroke(); };
    leg(.44, -.03); leg(.53, .01);
    if (o.band) { rr(x, W * .525, H * .84, W * .07, H * .07, 4); sh(x, '#3d8fe6', 3); x.fillStyle = 'rgba(255,255,255,.6)'; x.fillRect(W * .535, H * .855, W * .045, H * .015); }
    // body (upright, tilted)
    const bod = () => blob(x, W * .5, H * .55, W * .25, H * .23, .03, 3, 28, -.45);
    if (o.tit) {
      crescent(x, bod, shade, -14, -10, body); bod(); sh(x, null, LW);
      // pale yellow breast
      x.save(); bod(); x.clip(); x.beginPath(); x.ellipse(W * .62, H * .66, W * .17, H * .19, -.5, 0, TAU); x.fillStyle = '#f2dc7a'; x.fill(); x.restore(); bod(); sh(x, null, LW);
    } else { crescent(x, bod, shade, -16, -12, body); bod(); sh(x, null, LW); }
    // wing
    x.beginPath(); x.moveTo(W * .36, H * .44); x.bezierCurveTo(W * .5, H * .42, W * .58, H * .55, W * .5, H * .72); x.quadraticCurveTo(W * .38, H * .64, W * .36, H * .44); x.closePath(); sh(x, shade, LW2);
    // head
    const hd = () => { x.beginPath(); x.arc(W * .66, H * .28, H * .17, 0, TAU); };
    crescent(x, hd, shade, -10, -8, body); hd(); sh(x, null, LW);
    if (o.tit) { x.beginPath(); x.ellipse(W * .74, H * .17, H * .045, H * .028, -.3, 0, TAU); x.fillStyle = '#fbf6ea'; x.fill(); }
    // sheen
    x.beginPath(); x.ellipse(W * .6, H * .2, H * .06, H * .03, -.6, 0, TAU); x.fillStyle = hi; x.fill();
    // beak
    x.beginPath(); x.moveTo(W * .79, H * .25); x.lineTo(W * .93, H * .3); x.lineTo(W * .79, H * .33); x.closePath(); sh(x, '#2e2a28', LW2);
    // eye: dark with a white catchlight ring so it reads on black
    x.beginPath(); x.arc(W * .71, H * .26, H * .05, 0, TAU); x.fillStyle = '#fbf6ea'; x.fill();
    x.beginPath(); x.arc(W * .715, H * .262, H * .036, 0, TAU); x.fillStyle = '#120e0c'; x.fill();
    x.beginPath(); x.arc(W * .705, H * .248, H * .013, 0, TAU); x.fillStyle = '#fff'; x.fill();
    if (o.old) { x.strokeStyle = 'rgba(200,196,190,.75)'; x.lineWidth = 2.5; x.lineCap = 'round'; for (const [a, b] of [[.6, .16], [.64, .13], [.57, .22], [.62, .36]]) { x.beginPath(); x.moveTo(W * a, H * b); x.lineTo(W * a + 7, H * b - 3); x.stroke(); } }
  }, { border: 11, ax: .5 });
}

// ---------- Biologist (generic field researcher, faces -x) ----------
export function biologist() {
  return cutK(.064, .1, 2, (x, W, H) => {
    const SK = '#f1c9a0', SKS = '#d9a77a', KH = '#c9b27a', KHS = '#a8925a', TR = '#6b5b45', BT = '#5a3a22';
    // legs
    rr(x, W * .36, H * .6, W * .12, H * .34, 10); sh(x, TR, LW); rr(x, W * .52, H * .6, W * .12, H * .34, 10); sh(x, TR, LW);
    blob(x, W * .38, H * .955, W * .11, H * .035, .03, 2); sh(x, BT, LW); blob(x, W * .6, H * .955, W * .11, H * .035, .03, 4); sh(x, BT, LW);
    // shirt
    const shirt = () => { x.beginPath(); x.moveTo(W * .3, H * .3); x.quadraticCurveTo(W * .5, H * .26, W * .7, H * .3); x.lineTo(W * .74, H * .64); x.quadraticCurveTo(W * .5, H * .68, W * .26, H * .64); x.closePath(); };
    crescent(x, shirt, KHS, 18, 0, KH); shirt(); sh(x, null, LW);
    x.beginPath(); x.moveTo(W * .5, H * .3); x.lineTo(W * .5, H * .64); x.lineWidth = LW2; x.strokeStyle = KHS; x.stroke();
    rr(x, W * .55, H * .38, W * .1, H * .06, 4); sh(x, KHS, LW2); // pocket
    // back arm holding a notebook
    x.save(); x.translate(W * .7, H * .33); x.rotate(.35); rr(x, -W * .06, 0, W * .12, H * .26, 12); sh(x, KH, LW); x.beginPath(); x.arc(0, H * .27, W * .06, 0, TAU); sh(x, SK, LW2); x.restore();
    x.save(); x.translate(W * .78, H * .58); x.rotate(-.15); rr(x, -W * .1, -H * .07, W * .18, H * .12, 4); sh(x, '#3f6e8c', LW2); x.restore();
    // front arm reaching forward (to the left)
    x.save(); x.translate(W * .32, H * .33); x.rotate(.9); rr(x, -W * .06, 0, W * .12, H * .25, 12); sh(x, KH, LW); x.beginPath(); x.arc(0, H * .26, W * .065, 0, TAU); sh(x, SK, LW2); x.restore();
    // head
    rr(x, W * .44, H * .22, W * .12, H * .07, 6); sh(x, SK, LW2);
    const hd = () => { x.beginPath(); x.ellipse(W * .48, H * .17, W * .17, H * .085, 0, 0, TAU); };
    crescent(x, hd, SKS, 14, 8, SK); hd(); sh(x, null, LW);
    // beard + ear
    x.beginPath(); x.moveTo(W * .34, H * .19); x.quadraticCurveTo(W * .38, H * .27, W * .5, H * .26); x.quadraticCurveTo(W * .6, H * .25, W * .62, H * .19); x.quadraticCurveTo(W * .5, H * .22, W * .34, H * .19); x.closePath(); sh(x, '#8a6a4a', LW2);
    x.beginPath(); x.arc(W * .6, H * .17, W * .03, 0, TAU); sh(x, SK, LW2);
    // glasses + eye
    x.beginPath(); x.arc(W * .4, H * .155, W * .045, 0, TAU); x.lineWidth = 4; x.strokeStyle = INK; x.stroke();
    x.beginPath(); x.arc(W * .4, H * .157, W * .015, 0, TAU); x.fillStyle = INK; x.fill();
    x.beginPath(); x.moveTo(W * .445, H * .15); x.lineTo(W * .58, H * .145); x.stroke();
    x.beginPath(); x.moveTo(W * .33, H * .17); x.lineTo(W * .315, H * .185); x.lineWidth = 6; x.stroke(); // nose tip
    // bush hat
    const brim = () => { x.beginPath(); x.ellipse(W * .48, H * .105, W * .3, H * .025, -.05, 0, TAU); };
    brim(); sh(x, '#8f7a4e', LW);
    const crown = () => { x.beginPath(); x.moveTo(W * .32, H * .105); x.quadraticCurveTo(W * .32, H * .03, W * .48, H * .028); x.quadraticCurveTo(W * .64, H * .03, W * .64, H * .105); x.closePath(); };
    crescent(x, crown, '#7d6a42', 12, 0, '#a08a5a'); crown(); sh(x, null, LW);
    rr(x, W * .32, H * .085, W * .32, H * .018, 3); sh(x, '#5a4a30', LW2);
  }, { border: 12 });
}

// ---------- Nest (front bowl; eggs sit just behind it) ----------
export function nest(wm = .052) {
  return cutK(wm, wm * .42, 2.5, (x, W, H) => {
    const bowl = () => { x.beginPath(); x.moveTo(W * .02, H * .25); x.quadraticCurveTo(W * .5, H * .4, W * .98, H * .25); x.quadraticCurveTo(W * .92, H * .98, W * .5, H * .98); x.quadraticCurveTo(W * .08, H * .98, W * .02, H * .25); x.closePath(); };
    crescent(x, bowl, '#7a5430', 0, -16, '#a8783f'); bowl(); sh(x, null, LW);
    const R = mulberry(11); x.lineCap = 'round';
    for (let i = 0; i < 34; i++) { const px = W * (.08 + R() * .84), py = H * (.32 + R() * .55), l = 14 + R() * 26, a = (R() - .5) * .9; x.beginPath(); x.moveTo(px - Math.cos(a) * l, py - Math.sin(a) * l); x.quadraticCurveTo(px, py + 5, px + Math.cos(a) * l, py + Math.sin(a) * l); x.lineWidth = 3; x.strokeStyle = R() < .5 ? '#6b4626' : '#d8b07a'; x.stroke(); }
    // twigs poking out of the rim
    for (const [a, b, c, d] of [[.05, .26, -.04, .12], [.95, .25, 1.03, .1], [.3, .3, .24, .14], [.7, .31, .78, .16]]) { x.beginPath(); x.moveTo(W * a, H * b); x.lineTo(W * c, H * d); x.lineWidth = 7; x.strokeStyle = INK; x.stroke(); x.lineWidth = 3; x.strokeStyle = '#b8874a'; x.stroke(); }
  }, { border: 10, ay: undefined });
}

export function egg() {
  return cutK(.0115, .015, 4, (x, W, H) => {
    const e = () => { x.beginPath(); x.moveTo(W / 2, 0); x.bezierCurveTo(W * 1.02, H * .05, W * 1.0, H * .98, W / 2, H); x.bezierCurveTo(0, H * .98, -W * .02, H * .05, W / 2, 0); x.closePath(); };
    crescent(x, e, '#e2d3b0', -10, -6, '#f6eedb'); e(); sh(x, null, 5);
    const R = mulberry(5); for (let i = 0; i < 12; i++) { x.beginPath(); x.arc(W * (.25 + R() * .5), H * (.25 + R() * .6), 1.8 + R() * 2.4, 0, TAU); x.fillStyle = R() < .5 ? '#8a5a6a' : '#7a5a3a'; x.fill(); }
    x.beginPath(); x.ellipse(W * .36, H * .3, W * .1, H * .08, -.4, 0, TAU); x.fillStyle = 'rgba(255,255,255,.6)'; x.fill();
  }, { border: 8, ax: .5 });
}

export function stump(wm, hm) {
  return cutK(wm, hm, 2, (x, W, H) => {
    const s = () => { x.beginPath(); x.moveTo(W * .1, H); x.quadraticCurveTo(W * .16, H * .5, W * .14, H * .12); x.lineTo(W * .86, H * .12); x.quadraticCurveTo(W * .84, H * .5, W * .9, H); x.closePath(); };
    crescent(x, s, '#6d4a2a', 20, 0, '#8f6338'); s(); sh(x, null, LW);
    x.beginPath(); x.ellipse(W / 2, H * .12, W * .36, H * .1, 0, 0, TAU); sh(x, '#d9b27a', LW2 + 1);
    x.beginPath(); x.ellipse(W / 2, H * .12, W * .18, H * .05, 0, 0, TAU); x.lineWidth = 3; x.strokeStyle = '#a8804a'; x.stroke();
    x.strokeStyle = '#5a3a20'; x.lineWidth = 3; for (let i = 0; i < 4; i++) { x.beginPath(); x.moveTo(W * (.25 + i * .16), H * .3); x.lineTo(W * (.22 + i * .16), H * .9); x.stroke(); }
  }, { border: 10 });
}

// ---------- Signs ----------
// counter board: big number + small caption (Lilita One / Fredoka)
export function counterBoard(num, cap) {
  return cutK(.078, .05, 3, (x, W, H) => {
    const b = () => rr(x, W * .02, H * .04, W * .96, H * .92, 26);
    crescent(x, b, '#ead9b0', 0, -14, '#fff4dc'); b(); sh(x, null, LW + 1);
    rr(x, W * .07, H * .12, W * .86, H * .76, 18); x.lineWidth = 3; x.strokeStyle = 'rgba(58,36,24,.35)'; x.setLineDash([10, 8]); x.stroke(); x.setLineDash([]);
    x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.fillStyle = '#3a2418';
    let fs = cap ? 150 : 170; x.font = `${fs}px "Lilita One"`; while (x.measureText(num).width > W * .8) { fs -= 6; x.font = `${fs}px "Lilita One"`; }
    x.fillText(num, W / 2, cap ? H * .63 : H * .7);
    if (cap) { x.font = '600 42px Fredoka'; x.fillStyle = '#7a4a2a'; x.fillText(cap, W / 2, H * .84); }
  }, { border: 10, ay: .5, pad: 16 });
}
export function post(hm) {
  return cutK(.008, hm, 2, (x, W, H) => { rr(x, 0, 0, W, H, 6); sh(x, '#8d5a31', LW2 + 1); }, { border: 8 });
}
export function nameSign() {
  return cutK(.072, .022, 3, (x, W, H) => {
    const b = () => { x.beginPath(); x.moveTo(W * .03, H * .1); x.lineTo(W * .97, H * .04); x.lineTo(W * .98, H * .94); x.lineTo(W * .02, H * .98); x.closePath(); };
    crescent(x, b, '#b98150', 0, -14, '#d9a36c'); b(); sh(x, null, LW);
    x.beginPath(); x.arc(W * .1, H * .22, 6, 0, TAU); x.arc(W * .9, H * .2, 6, 0, TAU); x.fillStyle = INK; x.fill();
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '84px "Lilita One"'; x.fillStyle = '#2c5f9e'; x.fillText('OLD BLUE', W / 2, H * .56);
  }, { border: 10, ay: .5, pad: 16 });
}
export function bulb() {
  return cutK(.024, .034, 3, (x, W, H) => {
    rr(x, W * .32, H * .66, W * .36, H * .22, 6); sh(x, '#b9b2a2', LW2 + 1);
    x.strokeStyle = '#8a8272'; x.lineWidth = 3; for (let i = 0; i < 3; i++) { x.beginPath(); x.moveTo(W * .33, H * (.71 + i * .055)); x.lineTo(W * .67, H * (.71 + i * .055)); x.stroke(); }
    const g = () => { x.beginPath(); x.moveTo(W * .34, H * .66); x.bezierCurveTo(W * .3, H * .5, W * .04, H * .44, W * .06, H * .28); x.arc(W / 2, H * .3, W * .44, Math.PI * 1.05, Math.PI * -.05); x.bezierCurveTo(W * .96, H * .44, W * .7, H * .5, W * .66, H * .66); x.closePath(); };
    crescent(x, g, '#ffc83d', -16, 0, '#ffe680'); g(); sh(x, null, LW);
    x.beginPath(); x.moveTo(W * .4, H * .62); x.lineTo(W * .45, H * .38); x.lineTo(W * .5, H * .48); x.lineTo(W * .55, H * .38); x.lineTo(W * .6, H * .62); x.lineWidth = 4; x.strokeStyle = '#c98a2a'; x.stroke();
    x.beginPath(); x.ellipse(W * .32, H * .22, W * .08, H * .05, -.6, 0, TAU); x.fillStyle = 'rgba(255,255,255,.75)'; x.fill();
  }, { border: 10, ay: 0, pad: 16 });
}
export function sparkleCard() {
  return cutK(.012, .012, 3, (x, W, H) => {
    x.beginPath(); for (let i = 0; i < 8; i++) { const a = -Math.PI / 2 + i / 8 * TAU, r = (i % 2 ? .2 : .5) * W; x.lineTo(W / 2 + Math.cos(a) * r, H / 2 + Math.sin(a) * r); } x.closePath(); sh(x, '#bfe3ff', 3);
  }, { border: 6, ay: .5, pad: 10 });
}

// ---------- Page art ----------
export const PW = 2048;
export function pageArt(BW, BD) {
  const PH = Math.round(PW * BD / BW);
  const gx = xm => (xm / BW + .5) * PW, gz = zm => zm / BD * PH;
  const page = fn => { const c = cv(PW, PH), x = c.getContext('2d'); fn(x); x.save(); x.globalAlpha = .7; x.fillStyle = x.createPattern(GRAIN, 'repeat'); x.fillRect(0, 0, PW, PH); x.restore(); return c; };
  const grad = (x, stops) => { const g = x.createLinearGradient(0, 0, 0, PH); stops.forEach(([o, c]) => g.addColorStop(o, c)); x.fillStyle = g; x.fillRect(0, 0, PW, PH); };
  const clouds = (x, seed, col, n, y0, y1) => { const R = mulberry(seed); for (let i = 0; i < n; i++) { const cx = R() * PW, cy = PH * (y0 + R() * (y1 - y0)), w = 180 + R() * 260; x.fillStyle = col; for (let k = 0; k < 5; k++) { x.beginPath(); x.ellipse(cx + (k - 2) * w * .22, cy - Math.sin(k / 4 * Math.PI) * w * .12, w * .2, w * .13, 0, 0, TAU); x.fill(); } } };
  const seaLines = (x, seed, n, y0, y1, a = .35) => { const R = mulberry(seed); x.strokeStyle = `rgba(255,255,255,${a})`; x.lineWidth = 6; x.lineCap = 'round'; for (let i = 0; i < n; i++) { const px = R() * PW, py = y0 + R() * (y1 - y0); x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + 30, py - 14, px + 60, py); x.stroke(); } };
  const P = {};
  // island backdrop: sky + sea band + distant islands
  P.skyA = page(x => {
    grad(x, [[0, '#6fb6df'], [.62, '#cfe9f2'], [.76, '#eef3e2'], [.761, '#3f86b8'], [1, '#2f6fa3']]);
    clouds(x, 3, 'rgba(255,255,255,.6)', 7, .08, .45);
    x.fillStyle = '#7fa3b8'; x.beginPath(); x.moveTo(PW * .05, PH * .762); x.quadraticCurveTo(PW * .16, PH * .62, PW * .3, PH * .7); x.quadraticCurveTo(PW * .36, PH * .66, PW * .42, PH * .762); x.fill();
    x.fillStyle = '#93b2c2'; x.beginPath(); x.moveTo(PW * .66, PH * .762); x.quadraticCurveTo(PW * .78, PH * .67, PW * .95, PH * .762); x.fill();
    seaLines(x, 4, 40, PH * .79, PH * .98, .3);
    // birds far away
    x.strokeStyle = 'rgba(60,70,90,.5)'; x.lineWidth = 5; const R = mulberry(9); for (let i = 0; i < 4; i++) { const px = PW * (.3 + R() * .5), py = PH * (.15 + R() * .2), s = 14 + R() * 8; x.beginPath(); x.moveTo(px - s, py); x.quadraticCurveTo(px - s * .4, py - s * .6, px, py); x.quadraticCurveTo(px + s * .4, py - s * .6, px + s, py); x.stroke(); }
  });
  // dusk overlay (drawn over skyA with opacity)
  P.duskA = page(x => {
    grad(x, [[0, '#4a4a8a'], [.45, '#d9846a'], [.7, '#f4c07a'], [.76, '#f7d79a'], [.761, '#3a4f86'], [1, '#2a3a6a']]);
    x.beginPath(); x.arc(PW * .7, PH * .74, 90, 0, TAU); x.fillStyle = '#ffd27a'; x.fill();
    seaLines(x, 5, 30, PH * .79, PH * .98, .25);
  });
  // island ground: sea around an island of grass and sand
  P.groundA = page(x => {
    grad(x, [[0, '#3a7fb3'], [1, '#2f6ea5']]); seaLines(x, 6, 90, 0, PH, .3);
    const isl = (sx, sz, rx, rz, col, seed) => { blob(x, gx(sx), gz(sz), rx / BW * PW, rz / BD * PH, .09, seed, 36); x.fillStyle = col; x.fill(); };
    isl(0, .14, .215, .13, '#e6c98a', 2); isl(0, .14, .2, .118, '#93bd63', 2);
    const R = mulberry(8); for (let i = 0; i < 220; i++) { const a = R() * TAU, r = Math.sqrt(R()), px = gx(Math.cos(a) * r * .18), pz = gz(.14 + Math.sin(a) * r * .1); x.beginPath(); x.arc(px, pz, 4 + R() * 8, 0, TAU); x.fillStyle = ['#7aa84e', '#a8cc72', '#f2e7b8', '#6f9e45'][(R() * 4) | 0]; x.fill(); }
    x.strokeStyle = 'rgba(255,255,255,.7)'; x.lineWidth = 8; blob(x, gx(0), gz(.14), .222 / BW * PW, .137 / BD * PH, .09, 2, 36); x.stroke();
  });
  // biologist spread: green hills
  P.skyB = page(x => {
    grad(x, [[0, '#9fd3e6'], [.7, '#e4f2e4'], [1, '#f2efd8']]); clouds(x, 12, 'rgba(255,255,255,.65)', 6, .08, .4);
    const hillz = (y, col, seed) => { const R = mulberry(seed); x.fillStyle = col; x.beginPath(); x.moveTo(0, PH); for (let i = 0; i <= 8; i++) x.lineTo(PW * i / 8, PH * (y - R() * .12)); x.lineTo(PW, PH); x.closePath(); x.fill(); };
    hillz(.66, '#b4d6a8', 3); hillz(.78, '#9cc78f', 5); hillz(.9, '#86b878', 7);
    x.beginPath(); x.arc(PW * .2, PH * .22, 80, 0, TAU); x.fillStyle = '#fff3c4'; x.fill();
  });
  P.groundB = page(x => {
    grad(x, [[0, '#6fae55'], [1, '#86c063']]);
    for (let i = 0; i < 9; i++) { x.fillStyle = i % 2 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.03)'; x.fillRect(0, PH * i / 9, PW, PH / 9); }
    const R = mulberry(9); for (let i = 0; i < 200; i++) { x.beginPath(); x.arc(R() * PW, R() * PH, 4 + R() * 7, 0, TAU); x.fillStyle = ['#ffffff', '#ffe066', '#cfe8a0'][(R() * 3) | 0]; x.fill(); }
    // dotted path of the egg (printed on the page)
    x.setLineDash([2, 34]); x.lineCap = 'round'; x.lineWidth = 16; x.strokeStyle = 'rgba(255,248,220,.85)';
    x.beginPath(); x.moveTo(gx(-.075), gz(.12)); x.bezierCurveTo(gx(-.03), gz(.16), gx(.03), gz(.2), gx(.075), gz(.235)); x.stroke(); x.setLineDash([]);
  });
  // title leaf (front of the opening curl)
  P.title = page(x => {
    paperFill(x, PW, PH, '#f5eedc', 41, .05);
    x.textAlign = 'center'; x.fillStyle = '#3a2a24';
    x.font = 'italic 120px "IM Fell English"'; x.fillText('Islas Chatham', PW / 2, PH * .45);
    x.font = '220px "Lilita One"'; x.fillText('1980', PW / 2, PH * .7);
  });
  return P;
}

export function coverArt(BW, BD) {
  const w = 2048, h = Math.round(2048 * BD / BW), c = cv(w, h), x = c.getContext('2d');
  paperFill(x, w, h, '#1f5566', 3, .05);
  x.textAlign = 'center'; x.fillStyle = '#e0b456'; x.font = '230px "Lilita One"'; x.fillText('Old Blue', w / 2, h * .55);
  const m = cv(w, h); m.getContext('2d').fillStyle = 'rgb(0,230,0)'; m.getContext('2d').fillRect(0, 0, w, h);
  return { c, m };
}
