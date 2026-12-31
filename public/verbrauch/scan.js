/* Liest Zählerziffern aus einem Kamerabild oder Foto. Läuft ganz auf dem Gerät, kein Bild verlässt das Handy.
   Kleines neuronales Netz (51.000 Gewichte), selbst trainiert auf künstlich erzeugten Ziffern. */
const Scan = (() => {
  const W = 20, H = 32, CH = [1, 16, 32, 48, 64]; let net = null;
  async function load() {
    if (net) return net;
    const buf = await (await fetch("ziffern.bin")).arrayBuffer(); let o = 0;
    const take = (n, m) => { const s = new Float32Array(buf, o, n), b = new Float32Array(buf, o + 4 * n, n), q = new Int8Array(buf, o + 8 * n, n * m), w = new Float32Array(n * m); for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) w[i * m + j] = q[i * m + j] * s[i]; o += 8 * n + n * m; o += (4 - o % 4) % 4; return { w, b }; };
    return net = [...[0, 1, 2, 3].map((i) => take(CH[i + 1], CH[i] * 9)), take(10, 512)];
  }
  /* 20×32 Graustufen → 10 Wahrscheinlichkeiten */
  function digit(px) {
    let n = W * H, m = 0, v = 0; for (const p of px) m += p; m /= n; for (const p of px) v += (p - m) ** 2; const sd = Math.sqrt(v / (n - 1)) + 4;
    let x = Float32Array.from(px, (p) => (p - m) / sd), w = W, h = H;
    for (let l = 0; l < 4; l++) {
      const ci = CH[l], co = CH[l + 1], L = net[l], y = new Float32Array(co * w * h);
      for (let c = 0; c < co; c++) {
        const oo = c * w * h; y.fill(L.b[c], oo, oo + w * h);
        for (let k = 0; k < ci; k++) for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) {
          const g = L.w[(c * ci + k) * 9 + (a + 1) * 3 + b + 1]; if (!g) continue;
          const y0 = Math.max(0, -a), y1 = Math.min(h, h - a), x0 = Math.max(0, -b), x1 = Math.min(w, w - b), io = k * w * h;
          for (let r = y0; r < y1; r++) { let p = oo + r * w + x0, q = io + (r + a) * w + x0 + b; for (let s = x0; s < x1; s++) y[p++] += g * x[q++]; }
        }
        for (let i = oo; i < oo + w * h; i++) if (y[i] < 0) y[i] = 0;
      }
      if (l < 3) {
        const w2 = w >> 1, h2 = h >> 1, z = new Float32Array(co * w2 * h2);
        for (let c = 0; c < co; c++) for (let r = 0; r < h2; r++) for (let s = 0; s < w2; s++) { const i = c * w * h + 2 * r * w + 2 * s; z[c * w2 * h2 + r * w2 + s] = Math.max(y[i], y[i + 1], y[i + w], y[i + w + 1]); }
        x = z; w = w2; h = h2;
      } else x = y;
    }
    const L = net[4], e = new Float32Array(10); let mx = -1e9;
    for (let c = 0; c < 10; c++) { let s = L.b[c]; for (let i = 0; i < 512; i++) s += L.w[c * 512 + i] * x[i]; e[c] = s; mx = Math.max(mx, s); }
    let t = 0; for (let c = 0; c < 10; c++) t += e[c] = Math.exp(e[c] - mx); return e.map((q) => q / t);
  }
  /* Ziffernfeld aus dem Streifen holen (Flächenmittel), dx/dy/s in Feldbreiten */
  function cell(g, w, h, n, i, dx, dy, s) {
    const cw = w / n, bw = cw * s, bh = h * s, x0 = cw * (i + .5 + dx) - bw / 2, y0 = h * (.5 + dy) - bh / 2, out = new Float32Array(W * H);
    for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
      let t = 0; for (const a of [.25, .75]) for (const b of [.25, .75]) { const X = Math.min(w - 1, Math.max(0, Math.floor(x0 + (c + a) / W * bw))), Y = Math.min(h - 1, Math.max(0, Math.floor(y0 + (r + b) / H * bh))); t += g[Y * w + X]; }
      out[r * W + c] = t / 4;
    }
    return out;
  }
  /* Mehrere leichte Verschiebungen mitteln: gleicht wacklige Ausrichtung aus */
  function read(g, w, h, n, fine) {
    const P = [...Array(n)].map(() => new Float32Array(10)), sh = fine ? [[0, 0, 1], [-.07, 0, 1], [.07, 0, 1], [0, -.06, 1], [0, .06, 1], [0, 0, .88], [0, 0, 1.14]] : [[0, 0, 1]];
    for (let i = 0; i < n; i++) { for (const [a, b, s] of sh) { const p = digit(cell(g, w, h, n, i, a, b, s)); for (let k = 0; k < 10; k++) P[i][k] += p[k] / sh.length; } }
    return P;
  }
  /* Beste Zahl; ein Stand unter dem letzten (ref) ist unwahrscheinlich, aber nicht ausgeschlossen */
  function decide(P, dec, ref) {
    let beam = [{ s: "", l: 0 }];
    for (const p of P) beam = beam.flatMap((b) => [...p].map((q, d) => [q, d]).sort((a, b) => b[0] - a[0]).slice(0, 3).map(([q, d]) => ({ s: b.s + d, l: b.l + Math.log(q + 1e-4) }))).sort((a, b) => b.l - a.l).slice(0, 400);
    const val = (s) => +s / 10 ** dec; if (ref !== null) for (const b of beam) { const v = val(b.s); if (v < ref - .5) b.l -= 4; else if (v > ref * 1.5 + 100) b.l -= 2; }
    beam.sort((a, b) => b.l - a.l); const s = beam[0].s; return { text: s, value: val(s), conf: [...s].map((d, i) => P[i][+d]) };
  }
  return { load, read, decide, digit };
})();
if (typeof module !== "undefined") module.exports = Scan;
