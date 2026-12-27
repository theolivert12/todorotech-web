/* Immerjung – liest Blutdruck-Displays direkt auf dem Handy (kleines eigenes Netz, reines JavaScript, läuft als Worker).
   Das Bild verlässt das Gerät nicht. Gewichte: leser.bin, erzeugt mit tools/leser (siehe README). */
"use strict";
const N = 256;
let W = null; // Ebenen in fester Reihenfolge
/** Datei: "IJL1", Anzahl, je Ebene: Art(0 Faltung,1 Tiefe), k, ein, aus, dann Skalen f32[aus], Bias f32[aus], Gewichte i8 */
function weights(buf) {
  const v = new DataView(buf); let p = 8; const n = v.getUint32(4, true), l = [];
  if (v.getUint32(0, true) !== 0x314c4a49) throw new Error("Lesedatei passt nicht");
  for (let i = 0; i < n; i++) {
    const dw = v.getUint16(p, true), k = v.getUint16(p + 2, true), a = v.getUint16(p + 4, true), b = v.getUint16(p + 6, true); p += 8;
    const s = new Float32Array(b), bias = new Float32Array(b); for (let j = 0; j < b; j++) { s[j] = v.getFloat32(p + j * 4, true); bias[j] = v.getFloat32(p + b * 4 + j * 4, true); } p += b * 8;
    const m = dw ? k * k * b : k * k * a * b, q = new Int8Array(buf, p, m), w = new Float32Array(m); p += (m + 3) & ~3;
    if (dw) for (let j = 0; j < m; j++) w[j] = q[j] * s[j % b]; // [k*k][Kanal]
    else for (let o = 0, j = 0; o < b; o++) for (let c = 0; c < k * k * a; c++, j++) w[j] = q[j] * s[o]; // [aus][k*k*ein]
    l.push({ dw, k, a, b, w, bias });
  }
  return l;
}
const T = (n, c, d) => ({ n, c, d: d || new Float32Array(n * n * c) });
function conv(x, L, s, relu = true) { // allgemeine Faltung, Rand mit Nullen wie beim Training
  const { k, a, b, w, bias } = L, n = x.n, m = Math.ceil(n / s), o = T(m, b), X = x.d, O = o.d;
  if (k === 1) {
    const e = a & ~3;
    for (let i = 0, p = 0, q = 0; i < n * n; i++, p += a) for (let f = 0, z = 0; f < b; f++, z += a) {
      let t = bias[f], c = 0; for (; c < e; c += 4) t += X[p + c] * w[z + c] + X[p + c + 1] * w[z + c + 1] + X[p + c + 2] * w[z + c + 2] + X[p + c + 3] * w[z + c + 3];
      for (; c < a; c++) t += X[p + c] * w[z + c]; O[q++] = relu && t < 0 ? 0 : t;
    }
    return o;
  }
  const P = Math.max((m - 1) * s + k - n, 0) >> 1;
  for (let y = 0, q = 0; y < m; y++) for (let xx = 0; xx < m; xx++) for (let f = 0; f < b; f++) {
    let t = bias[f]; const z = f * k * k * a;
    for (let j = 0; j < k; j++) { const yy = y * s + j - P; if (yy < 0 || yy >= n) continue; for (let i = 0; i < k; i++) { const xi = xx * s + i - P; if (xi < 0 || xi >= n) continue; const p = (yy * n + xi) * a, g = z + (j * k + i) * a; for (let c = 0; c < a; c++) t += X[p + c] * w[g + c]; } }
    O[q++] = relu && t < 0 ? 0 : t;
  }
  return o;
}
function depth(x, L, s) {
  const { k, b, w, bias } = L, n = x.n, m = Math.ceil(n / s), o = T(m, b), X = x.d, O = o.d, P = Math.max((m - 1) * s + k - n, 0) >> 1;
  for (let y = 0; y < m; y++) for (let xx = 0; xx < m; xx++) {
    const q = (y * m + xx) * b; for (let c = 0; c < b; c++) O[q + c] = bias[c];
    for (let j = 0; j < k; j++) { const yy = y * s + j - P; if (yy < 0 || yy >= n) continue; for (let i = 0; i < k; i++) { const xi = xx * s + i - P; if (xi < 0 || xi >= n) continue; const p = (yy * n + xi) * b, g = (j * k + i) * b; for (let c = 0; c < b; c++) O[q + c] += X[p + c] * w[g + c]; } }
    for (let c = 0; c < b; c++) if (O[q + c] < 0) O[q + c] = 0;
  }
  return o;
}
function upAdd(x, y) { const m = y.n, c = x.c, o = T(m, c); for (let i = 0, q = 0; i < m; i++) for (let j = 0; j < m; j++) { let p = ((i >> 1) * x.n + (j >> 1)) * c; for (let k = 0; k < c; k++, q++, p++) o.d[q] = x.d[p] + y.d[q]; } return o; }
/** ein 256er Graubild (Float32, normiert) -> 64x64x13 */
function net(d) {
  let i = 0; const cv = (x, s = 1) => conv(x, W[i++], s), sep = (x, s = 1) => { const y = cv(depth(x, W[i++], s)); if (s === 1 && y.c === x.c) for (let j = 0; j < y.d.length; j++) y.d[j] += x.d[j]; return y; };
  let x = cv(cv(T(N, 1, d), 2), 2); const a = sep(sep(x)); x = sep(a, 2); const b = sep(sep(x)); x = sep(b, 2); const c = sep(sep(x)); x = sep(sep(sep(c, 2)));
  x = sep(upAdd(cv(x), c)); x = sep(upAdd(cv(x), b)); x = sep(sep(sep(upAdd(cv(x), a))));
  const h = conv(x, W[i++], 1, false), g = conv(x, W[i++], 1, false); return [h, g];
}
/** Ausschnitt (Mitte cx,cy, Kante w/h) aus dem Graubild flächig verkleinern und normieren */
function view(I, iw, ih, cx, cy, w, h = w) {
  const d = new Float32Array(N * N), sx = w / N, sy = h / N, x0 = cx - w / 2, y0 = cy - h / 2, nx = Math.max(1, Math.min(6, Math.round(sx))), ny = Math.max(1, Math.min(6, Math.round(sy))); let S = 0, Q = 0;
  for (let y = 0, q = 0; y < N; y++) for (let x = 0; x < N; x++, q++) {
    let t = 0;
    for (let j = 0; j < ny; j++) { let v = y0 + (y + (j + 0.5) / ny) * sy - 0.5; v = v < 0 ? 0 : v > ih - 1.001 ? ih - 1.001 : v; const yi = v | 0, fy = v - yi;
      for (let i = 0; i < nx; i++) { let u = x0 + (x + (i + 0.5) / nx) * sx - 0.5; u = u < 0 ? 0 : u > iw - 1.001 ? iw - 1.001 : u; const xi = u | 0, fx = u - xi, p = yi * iw + xi; t += (I[p] * (1 - fx) + I[p + 1] * fx) * (1 - fy) + (I[p + iw] * (1 - fx) + I[p + iw + 1] * fx) * fy; } }
    t /= nx * ny; d[q] = t; S += t; Q += t * t;
  }
  const m = S / d.length, s = Math.sqrt(Math.max(0, Q / d.length - m * m)) + 4; for (let i = 0; i < d.length; i++) d[i] = (d[i] - m) / s; return d;
}
function digits([H, G], th = 0.3) {
  const g = H.n, B = new Float32Array(g * g), R = new Uint8Array(g * g), c = [];
  for (let i = 0; i < g * g; i++) { let b = -99, r = 0; for (let k = 0; k < 3; k++) if (H.d[i * 3 + k] > b) { b = H.d[i * 3 + k]; r = k; } B[i] = 1 / (1 + Math.exp(-b)); R[i] = r; }
  for (let y = 0; y < g; y++) for (let x = 0; x < g; x++) { const v = B[y * g + x]; if (v <= th) continue; let top = true; for (let j = Math.max(0, y - 2); j <= Math.min(g - 1, y + 2) && top; j++) for (let i = Math.max(0, x - 1); i <= Math.min(g - 1, x + 1); i++) if (B[j * g + i] > v) { top = false; break; } if (top) c.push([v, x, y]); }
  c.sort((a, b) => b[0] - a[0]); const D = [];
  for (const [v, x, y] of c) {
    if (D.some((a) => Math.abs(x - a.gx) <= 1 && Math.abs(y - a.gy) <= 2)) continue;
    const p = (y * g + x) * 10; let m = 0, s = 0; for (let k = 1; k < 10; k++) if (G.d[p + k] > G.d[p + m]) m = k; for (let k = 0; k < 10; k++) s += Math.exp(G.d[p + k] - G.d[p + m]);
    D.push({ r: R[y * g + x], x: x * 4 + 2, y: y * 4 + 2, k: m, h: v, p: v / s, gx: x, gy: y });
  }
  return D;
}
/** Doppelte Treffer auf derselben Ziffer entfernen: Zeilenabstand gibt die Zifferngröße vor, der stärkere Treffer gewinnt */
function rows(D) {
  const M = [0, 1, 2].map((r) => { const l = D.filter((d) => d.r === r), w = l.reduce((a, d) => a + d.h * d.h, 0); return w ? [l.reduce((a, d) => a + d.x * d.h * d.h, 0) / w, l.reduce((a, d) => a + d.y * d.h * d.h, 0) / w] : null; });
  const g = []; if (M[0] && M[1]) g.push(Math.abs(M[1][1] - M[0][1])); if (M[1] && M[2]) g.push(Math.abs(M[2][1] - M[1][1])); const H = Math.max(...g, 0); if (H < 16) return D;
  const o = []; for (const d of [...D].sort((a, b) => b.h - a.h)) { if (Math.abs(d.y - M[d.r][1]) > H * 0.45) continue; if (o.some((e) => e.r === d.r && Math.abs(e.x - d.x) < H * (0.12))) continue; o.push(d); }
  return o;
}
/** Ziffern zu oben / unten / Puls ordnen; lieber nichts als etwas Falsches */
function values(D) {
  D = rows(D);
  const R = [0, 1, 2].map((r) => {
    const a = D.filter((d) => d.r === r).sort((p, q) => p.x - q.x), n = a.length; if (n < 2 || n > 3 || a[0].k === 0 || a.some((d) => d.x < 9 || d.x > 247 || d.y < 7 || d.y > 249)) return null;
    if (n === 3) { if (a[0].k > 2) return null; const u = a[1].x - a[0].x, v = a[2].x - a[1].x, t = (p, q) => (q.y - p.y) / Math.max(1, q.x - p.x); if (u < 0.45 * v || u > 2.4 * v || Math.abs(t(a[0], a[1]) - t(a[1], a[2])) > 0.5) return null; }
    return { v: +a.map((d) => d.k).join(""), p: Math.min(...a.map((d) => d.p)), a };
  });
  if (R[0] && R[1] && R[0].v < R[1].v + 10) R[0] = R[1] = null;
  if (R[0] && (R[0].v < 60 || R[0].v > 260)) R[0] = null; if (R[1] && (R[1].v < 30 || R[1].v > 160)) R[1] = null; if (R[2] && (R[2].v < 30 || R[2].v > 220)) R[2] = null;
  return R;
}
/** ganzes Bild lesen: Ausschnitte suchen, dann rund um den Fund mehrfach nachlesen und abstimmen */
function read(I, iw, ih, live) {
  if (!live) { const r = read(I, iw, ih, true); if (r.v[0]) return r; } // erst wie bei der laufenden Kamera, dann gründlich suchen
  const z = Math.min(iw, ih), M = Math.max(iw, ih), cx = iw / 2, cy = ih / 2, look = (x, y, w, h) => { const D = digits(net(view(I, iw, ih, x, y, w, h))), R = values(D); return { x, y, w, h: h || w, D, R, q: R.reduce((a, r) => a + (r ? r.p : 0), 0) }; };
  let V = [], best = null; const tryv = (x, y, w) => { const r = look(x, y, w); if (!best || r.q > best.q) best = r; return r; };
  const plan = live ? [[cx, cy, z], [cx, cy, z * 0.72]] : [[cx, cy, z], [cx, cy, z * 0.7], [cx, cy, M]];
  for (const p of plan) { tryv(...p); if (best.q > 2.5) break; }
  if (!live && best.q < 2) for (const k of [0.5, 0.36]) { const s = z * k, nx = Math.max(2, Math.ceil(iw / s * 1.5) - 1), ny = Math.max(2, Math.ceil(ih / s * 1.5) - 1); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) tryv(s / 2 + ((iw - s) * i) / (nx - 1), s / 2 + ((ih - s) * j) / (ny - 1), s); if (best.q > 1.6) break; }
  const F = best.R.filter(Boolean).flatMap((r) => r.a); if (best.q < 0.6 || F.length < 2) return { v: [null, null, null], p: [0, 0, 0], box: null };
  // Lage der Ziffern im Bild; der Ausschnitt wird darum neu gelegt
  const X = F.map((d) => best.x + (d.x / N - 0.5) * best.w), Y = F.map((d) => best.y + (d.y / N - 0.5) * best.h), x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...Y), y1 = Math.max(...Y), bx = (x0 + x1) / 2, by = (y0 + y1) / 2, e = Math.max((x1 - x0) * 1.75, (y1 - y0) * 1.7, best.w * 0.3);
  V = [best, look(bx, by, e), look(bx - e * 0.03, by + e * 0.02, e * 1.17, e * 1.08), look(bx + e * 0.03, by - e * 0.03, e * 1.38)]; if (!live) V.push(look(bx, by + e * 0.03, e * 1.12, e * 1.3), look(bx + e * 0.02, by, e * 1.55, e * 1.3));
  const v = [], p = []; for (let r = 0; r < 3; r++) { const m = new Map(); let all = 0; for (const s of V) if (s.R[r]) { const o = s.R[r]; all += o.p; const t = m.get(o.v) || [0, 0]; t[0]++; t[1] += o.p; m.set(o.v, t); } const t = [...m].sort((a, b) => b[1][1] - a[1][1])[0]; const ok = t && t[1][0] >= Math.ceil(V.length / 2) && t[1][1] > 0.7 * all; v.push(ok ? t[0] : null); p.push(ok ? (t[1][1] / t[1][0]) * (t[1][1] / all) * (t[1][0] / V.length) : 0); }
  if (!v[0] || !v[1] || v[0] < v[1] + 10) v[0] = v[1] = v[2] = null; // nur zusammen brauchbar
  return { v, p, box: [bx, by, e] };
}
if (typeof module !== "undefined") module.exports = { load: (b) => { W = weights(b); }, net, view, digits, rows, values, read };
else {
  const ready = fetch("leser.bin").then((r) => { if (!r.ok) throw new Error("Lesedatei fehlt"); return r.arrayBuffer(); }).then((b) => { W = weights(b); });
  self.onmessage = async (e) => { const { id, I, w, h, live } = e.data; try { await ready; const t = performance.now(), r = read(I, w, h, live); self.postMessage({ id, ...r, ms: Math.round(performance.now() - t) }); } catch (x) { self.postMessage({ id, err: String(x.message || x) }); } };
}
