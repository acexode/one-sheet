import * as THREE from 'three';
import { W, H } from './fold.js';
import { LETTER } from './letter.js';

const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const tex = (c, srgb) => { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
export const rng = s => () => (s = (s * 16807) % 2147483647) / 2147483647;

// The handwriting font has no anchor for a tone mark on a dotted vowel (ẹ́), so the mark is penned by hand.
function write(x, text, px, py, size) {
  const parts = [...text.normalize('NFC')]; let base = '';
  for (const ch of parts) {
    if (ch !== '\u0301' && ch !== '\u0300') { base += ch; continue; }
    const end = x.measureText(base).width, w = x.measureText(base.slice(-1)).width, cx = px + end - w / 2, top = py - size * .56, s = ch === '\u0301' ? 1 : -1;
    x.strokeStyle = x.fillStyle; x.lineWidth = size * .065; x.lineCap = 'round';
    x.beginPath(); x.moveTo(cx - s * size * .06, top); x.lineTo(cx + s * size * .08, top - size * .15); x.stroke();
  }
  x.fillText(base, px, py);
}

// Her mother's letter. Before the ending it is smeared, the way writing looks through tears.
export function letterTexture() {
  const w = 1024, h = Math.round(w * H / W), c = canvas(w, h), x = c.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.fillStyle = '#1b2f63';
  const size = 48, lh = 60, m = 74; x.font = `${size}px "Patrick Hand"`; let y = 112;
  for (const para of LETTER) {
    let line = '';
    for (const word of para.split(' ')) { const n = line ? line + ' ' + word : word; if (x.measureText(n).width > w - 2 * m) { write(x, line, m, y, size); y += lh; line = word; } else line = n; }
    write(x, line, m, y, size); y += lh * 1.32;
  }
  const s = canvas(w / 11 | 0, h / 19 | 0), sx = s.getContext('2d'); sx.imageSmoothingQuality = 'high'; sx.drawImage(c, 0, 0, s.width, s.height);
  const b = canvas(w, h), bx = b.getContext('2d'); bx.imageSmoothingQuality = 'high'; bx.drawImage(s, 0, 0, w, h);
  return { clear: tex(c, true), blurred: tex(b, true), overflow: y > h - 30 };
}

export function creaseTexture() {
  const w = 512, h = Math.round(w * H / W), c = canvas(w, h), x = c.getContext('2d');
  x.fillStyle = '#808080'; x.fillRect(0, 0, w, h);
  const t = tex(c), px = v => [(v[0] / W + .5) * w, (.5 - v[1] / H) * h];
  t.userData.draw = segs => {
    x.lineCap = 'round';
    for (const [a, b] of segs) {
      const A = px(a), B = px(b), l = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, n = [-(B[1] - A[1]) / l, (B[0] - A[0]) / l];
      for (const [o, col, lw] of [[2, 'rgba(60,60,60,.35)', 5], [0, 'rgba(40,40,40,.6)', 1.6], [-2, 'rgba(255,255,255,.7)', 2]]) {
        x.strokeStyle = col; x.lineWidth = lw; x.beginPath(); x.moveTo(A[0] + n[0] * o, A[1] + n[1] * o); x.lineTo(B[0] + n[0] * o, B[1] + n[1] * o); x.stroke();
      }
    }
    t.needsUpdate = true;
  };
  return t;
}

// The whale's face, on both flanks. Folded flat: x is distance down from the back, y runs tail to head.
export function whaleInk() {
  const w = 512, h = 716, c = canvas(w, h), x = c.getContext('2d'), r = rng(31);
  const P = (a, b) => [(a + 1) / 2 * w, (1.4 - b) / 2.8 * h], PEN = '#23262e', RED = '#c0271c';
  const line = (pts, col, lw, passes = 2) => { x.strokeStyle = col; x.lineWidth = lw; x.lineCap = x.lineJoin = 'round';
    for (let k = 0; k < passes; k++) { x.beginPath(); pts.forEach((p, i) => { const q = P(...p); q[0] += (r() - .5) * 2.4; q[1] += (r() - .5) * 2.4; i ? x.lineTo(...q) : x.moveTo(...q); }); x.stroke(); } };
  for (const s of [-1, 1]) {
    const q = P(s * .43, .73); x.fillStyle = PEN; x.beginPath(); x.ellipse(q[0], q[1], 13, 12, 0, 0, 7); x.fill();
    x.fillStyle = '#fff'; x.beginPath(); x.arc(q[0] + s * -4, q[1] - 4, 4, 0, 7); x.fill();
    line([[s * .36, .83], [s * .325, .73], [s * .345, .64]], PEN, 4); // a worried brow
    const mouth = []; for (let i = 0; i <= 14; i++) { const t = i / 14; mouth.push([s * (.52 + Math.sin(t * 2.6) * .035 - t * .03), .93 - t * .58]); } line(mouth, PEN, 5);
    for (let i = 0; i < 6; i++) { const pts = [], top = .74 - i * .03; for (let k = 0; k <= 10; k++) { const t = k / 10, y = top - t * (.85 - i * .05); pts.push([s * Math.min(.60 + i * .055, (y + 1.3) * .414 - .03), y]); } if (i < 5) line(pts, PEN, 2.6, 1); }
    x.strokeStyle = RED; x.lineWidth = 4; x.beginPath(); for (let a = 0; a < 15; a += .3) { const p = P(s * .47, .46), R = a * 1.15; const X = p[0] + Math.cos(a) * R, Y = p[1] + Math.sin(a) * R; a ? x.lineTo(X, Y) : x.moveTo(X, Y); } x.stroke(); // biro cheek
    for (let i = 0; i < 3; i++) line([[s * (.12 + i * .07), -.72 + i * .05], [s * (.13 + i * .07), -.62 + i * .05]], RED, 4, 1); // stitches where it tore
  }
  return tex(c, true);
}

// What the girl draws on him: red biro and pencil. Covers x -1..1, y -1.4..1.4 of the folded figure.
export function soldierInk() {
  const w = 512, h = 716, c = canvas(w, h), x = c.getContext('2d'), r = rng(77);
  const P = (a, b) => [(a + 1) / 2 * w, (1.4 - b) / 2.8 * h];
  const RED = '#c0271c', PEN = '#2b2d33';
  const line = (pts, col, lw, wob = 1.6, passes = 2) => {
    x.strokeStyle = col; x.lineWidth = lw; x.lineCap = x.lineJoin = 'round';
    for (let k = 0; k < passes; k++) { x.beginPath(); pts.forEach((p, i) => { const q = P(...p); q[0] += (r() - .5) * wob * 2; q[1] += (r() - .5) * wob * 2; i ? x.lineTo(...q) : x.moveTo(...q); }); x.stroke(); }
  };
  const hatch = (poly, col, lw, gap) => {
    x.save(); x.beginPath(); poly.forEach((p, i) => i ? x.lineTo(...P(...p)) : x.moveTo(...P(...p))); x.closePath(); x.clip();
    const ys = poly.map(p => p[1]), y0 = Math.min(...ys), y1 = Math.max(...ys);
    x.strokeStyle = col; x.lineWidth = lw; x.lineCap = 'round'; x.beginPath(); let s = 1;
    for (let y = y0 - .3; y < y1 + .3; y += gap) { const a = P(-.62 * s, y + .12 * s + (r() - .5) * .02), b = P(.62 * s, y - .02 + (r() - .5) * .02); s > -2 && x.moveTo(...a); x.lineTo(...b); s = -s; }
    x.stroke(); x.restore();
  };
  // helmet
  const hel = [[0, 1.29], [-.33, .955], [.33, .955]];
  hatch(hel, RED, 6.5, .026); line([...hel, hel[0]], RED, 4);
  line([[-.4, .93], [-.2, .915], [0, .91], [.2, .915], [.4, .93]], PEN, 6);
  // face
  line([[-.2, .845], [-.07, .79]], PEN, 6, 1); line([[.2, .845], [.07, .79]], PEN, 6, 1);
  x.fillStyle = PEN; for (const s of [-1, 1]) { const q = P(s * .115, .735); x.beginPath(); x.ellipse(q[0], q[1], 7, 9.5, 0, 0, 7); x.fill(); }
  line([[-.07, .615], [0, .628], [.075, .612]], PEN, 5, .8);
  // epaulettes, buttons, sash, belt, legs
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) line([[s * (.35 + i * .04), .56], [s * (.355 + i * .04), .44]], RED, 4, 1, 1);
  for (let i = 0; i < 3; i++) { const q = P(0.13, .02 - i * .17); x.strokeStyle = RED; x.lineWidth = 4; x.beginPath(); x.arc(q[0], q[1], 9, 0, 6.6); x.stroke(); x.fillStyle = RED; x.beginPath(); x.arc(q[0], q[1], 3.5, 0, 7); x.fill(); }
  line([[-.49, .22], [-.2, -.12], [.02, -.42]], RED, 5); line([[-.49, .12], [-.24, -.18], [-.06, -.42]], RED, 5);
  hatch([[-.5, -.45], [.5, -.45], [.5, -.57], [-.5, -.57]], PEN, 5, .02);
  line([[-.08, -.43], [.08, -.43], [.08, -.59], [-.08, -.59], [-.08, -.43]], RED, 5);
  line([[0, -.66], [.005, -1.28]], PEN, 4); for (const s of [-1, 1]) line([[s * .4, -.62], [s * .4, -1.28]], RED, 5);
  return tex(c, true);
}
