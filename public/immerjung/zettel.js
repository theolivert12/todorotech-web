/* Immerjung – Laborzettel lesen: Bild aufbereiten, Zeilen gerade ziehen, Werte zuordnen. Texterkennung (Tesseract) läuft auf dem Handy, das Foto wird nicht verschickt. */
"use strict";
(() => {
  /* Werte: Namen auf dem Zettel, Nachkommastellen, Einheiten als [Name, Faktor, Zusatz, kleinster, größter]. Gespeichert wird in der ersten Einheit. */
  const LAB = {
    chol: { n: "Cholesterin gesamt", s: "Alle Blutfette mit Cholesterin zusammen", w: ["chol", "cholesterin", "gesamtcholesterin", "cholesterin-gesamt"], d: 0, u: [["mg/dl", 1, 0, 50, 800], ["mmol/l", 38.67, 0, 1.3, 21]] },
    ldl: { n: "LDL-Cholesterin", s: "Das „schlechte“ Cholesterin", w: ["ldl", "ldl-cholesterin", "ldl-chol"], d: 0, u: [["mg/dl", 1, 0, 15, 500], ["mmol/l", 38.67, 0, 0.4, 13]] },
    hdl: { n: "HDL-Cholesterin", s: "Das „gute“ Cholesterin", w: ["hdl", "hdl-cholesterin", "hdl-chol"], d: 0, u: [["mg/dl", 1, 0, 14, 200], ["mmol/l", 38.67, 0, 0.3, 5]] },
    nhdl: { n: "Non-HDL-Cholesterin", s: "Alles Cholesterin außer dem „guten“", w: ["nhdl", "nonhdl-cholesterin", "non-hdl-cholesterin", "nonhdl", "non-hdl"], d: 0, u: [["mg/dl", 1, 0, 20, 700], ["mmol/l", 38.67, 0, 0.5, 18]] },
    tri: { n: "Triglyzeride", s: "Blutfette", w: ["tri", "trig", "triglyzeride", "triglyceride"], d: 0, u: [["mg/dl", 1, 0, 25, 3000], ["mmol/l", 88.57, 0, 0.2, 24]] },
    egfr: { n: "Nierenwert (eGFR, GFR)", s: "Wie gut die Nieren filtern", w: ["ckdepi", "egfr", "gfr", "egfr(ckd-epi)"], d: 0, u: [["ml/min", 1, 0, 3, 200]] },
    krea: { n: "Kreatinin", s: "Auch ein Nierenwert", w: ["krea", "kreatinin", "creatinin"], d: 2, u: [["mg/dl", 1, 0, 0.2, 14], ["µmol/l", 0.01131, 0, 18, 1300]] },
    k: { n: "Kalium", s: "Wichtig für das Herz", w: ["kalium"], d: 1, u: [["mmol/l", 1, 0, 1.5, 9.5]] },
    na: { n: "Natrium", s: "Salz im Blut", w: ["natrium"], d: 0, u: [["mmol/l", 1, 0, 100, 180]] },
    gluk: { n: "Nüchternzucker", s: "Blutzucker ohne Frühstück", w: ["glukose", "glucose", "nüchternglukose"], d: 0, u: [["mg/dl", 1, 0, 31, 800], ["mmol/l", 18.02, 0, 1.5, 30]] },
    hba1c: { n: "Langzeitzucker (HbA1c)", s: "Durchschnitt der letzten 2 bis 3 Monate", w: ["hba1c", "hba1"], d: 1, u: [["%", 1, 0, 3.5, 18], ["mmol/mol", 0.09148, 2.152, 18.1, 175]] },
    gpt: { n: "Leberwert (GPT, ALAT)", s: "", w: ["gpt", "alat", "alat(gpt)", "alt"], d: 0, u: [["U/l", 1, 0, 3, 3000]] },
    hb: { n: "Hämoglobin", s: "Roter Blutfarbstoff", w: ["hämoglobin", "haemoglobin"], d: 1, u: [["g/dl", 1, 0, 4, 24], ["mmol/l", 1.611, 0, 2.5, 15]] },
    b12: { n: "Vitamin B12", s: "", w: ["b12", "vitb12", "vitamin-b12"], d: 0, u: [["pg/ml", 1, 0, 50, 2000], ["pmol/l", 1.355, 0, 37, 1476]] },
    vitd: { n: "Vitamin D", s: "25-OH-Vitamin D", w: ["vitd", "25-oh", "vit-d", "vitamin-d"], d: 1, ganz: true, u: [["µg/l", 1, 0, 3, 200], ["nmol/l", 0.4, 0, 8, 500]] },
    psa: { n: "PSA (Prostata)", s: "Nur für Männer", w: ["psa"], d: 2, u: [["ng/ml", 1, 0, 0.01, 100]], mann: true },
  };
  /* ---------- Bild ---------- */
  /** Schatten entfernen: Helligkeit durch das Papier dahinter teilen */
  function flat(g, w, h) {
    const c = 24, W = Math.ceil(w / c), H = Math.ceil(h / c), m = new Float32Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const hist = new Uint16Array(256); let n = 0; for (let j = y * c; j < Math.min(h, y * c + c); j += 2) for (let i = x * c; i < Math.min(w, x * c + c); i += 2) { hist[g[j * w + i]]++; n++; } let s = 0, v = 255; while (v > 0 && (s += hist[v]) < n * 0.12) v--; m[y * W + x] = v; }
    let b = m; for (let r = 0; r < 2; r++) { const o = new Float32Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let s = 0, n = 0; for (let j = Math.max(0, y - 1); j <= Math.min(H - 1, y + 1); j++) for (let i = Math.max(0, x - 1); i <= Math.min(W - 1, x + 1); i++) { s += b[j * W + i]; n++; } o[y * W + x] = s / n; } b = o; }
    const o = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) { const fy = Math.min(H - 1.001, Math.max(0, y / c - 0.5)), yi = fy | 0, ty = fy - yi; for (let x = 0; x < w; x++) { const fx = Math.min(W - 1.001, Math.max(0, x / c - 0.5)), xi = fx | 0, tx = fx - xi, p = yi * W + xi, q = H > 1 ? p + W : p, bg = (b[p] * (1 - tx) + b[p + 1] * tx) * (1 - ty) + (b[q] * (1 - tx) + b[q + 1] * tx) * ty, v = ((g[y * w + x] / Math.max(20, bg)) * 255 - 120) * 2.2; o[y * w + x] = v < 0 ? 0 : v > 255 ? 255 : v; } }
    return o;
  }
  /** Schräge der Zeilen, in waagerechten Streifen gemessen; Ergebnis: Steigung = a + b * y */
  function slope(g, w, h) {
    const s = 4, W = (w / s) | 0, H = (h / s) | 0, ink = new Float32Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let t = 0; for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) t += 255 - g[(y * s + j) * w + x * s + i]; ink[y * W + x] = t > 900 ? 1 : 0; }
    const B = 9, bh = Math.round(H / 5), P = [];
    for (let k = 0; k < B; k++) { const y0 = Math.round(((H - bh) * k) / (B - 1)), xa = (W * 0.12) | 0, xb = (W * 0.88) | 0; let best = 0, at = 0, sum = 0, n = 0;
      for (let a = -0.16; a <= 0.1601; a += 0.005) { const r = new Float32Array(bh); for (let x = xa; x < xb; x += 1) { const o = Math.round((x - W / 2) * a); for (let y = 0; y < bh; y++) { const yy = y0 + y + o; if (yy >= 0 && yy < H && ink[yy * W + x]) r[y]++; } } let q = 0; for (let y = 1; y < bh; y++) { const d = r[y] - r[y - 1]; q += d * d; } sum += q; n++; if (q > best) { best = q; at = a; } }
      P.push([y0 + bh / 2, at, Math.max(0, best / (sum / n || 1) - 1.25) * Math.sqrt(best)]); }
    // gewichtete Gerade, Ausreißer zählen weniger
    let a = 0, b = 0, wt = P.map((p) => p[2]); for (let r = 0; r < 6; r++) { let S = 0, X = 0, Y = 0, XX = 0, XY = 0; P.forEach(([x, y], i) => { const c = wt[i]; S += c; X += c * x; Y += c * y; XX += c * x * x; XY += c * x * y; }); if (!S) return { a: 0, b: 0, P }; const D = S * XX - X * X; b = Math.abs(D) > 1e-6 * S * S ? (S * XY - X * Y) / D : 0; a = (Y - b * X) / S; wt = P.map((p) => p[2] / (1 + ((p[1] - a - b * p[0]) / 0.012) ** 2)); }
    return { a, b: b / s, P };
  }
  /** Zeilen waagerecht ziehen und die Ziffern dabei wieder aufrichten; das Bild wird dafür seitlich breiter */
  function straight(g, w, h, { a, b }) {
    const off = (y) => a * (y - h / 2) + (b * (y * y - (h * h) / 4)) / 2, pad = Math.ceil(Math.max(Math.abs(off(0)), Math.abs(off(h - 1)), Math.abs(off(h / 4)))), W = w + 2 * pad, o = new Uint8Array(W * h).fill(255);
    for (let y = 0; y < h; y++) { const m = a + b * y, d = off(y) + pad; for (let x = 0; x < W; x++) { const u = x - d, xi = Math.floor(u); if (xi < 0 || xi >= w - 1) continue; const v = y + m * (u - w / 2), yi = Math.floor(v); if (yi < 0 || yi >= h - 1) continue; const t = v - yi, s = u - xi, p = yi * w + xi; o[y * W + x] = (g[p] * (1 - s) + g[p + 1] * s) * (1 - t) + (g[p + w] * (1 - s) + g[p + w + 1] * s) * t; } }
    return { g: o, w: W, h };
  }
  /** Im Zahlenausschnitt nur die Gruppe in der Mitte behalten, Striche und Nachbarn daneben löschen */
  function mitte(c, H) {
    const { g, w, h } = c, on = new Uint8Array(w); for (let x = 0; x < w; x++) { let n = 0; for (let y = 0; y < h; y++) if (g[y * w + x] < 175) n++; on[x] = n > H * 0.05 ? 1 : 0; }
    const G = []; for (let x = 0, s = -1, e = -1; x <= w; x++) { if (x < w && on[x]) { if (s < 0) s = x; e = x; } else if (s >= 0 && (x === w || x - e > H * 0.42)) { G.push([s, e]); s = -1; } }
    const k = G.filter((q) => q[1] - q[0] > H * 0.25).sort((p, q) => Math.abs((p[0] + p[1]) / 2 - w / 2) - Math.abs((q[0] + q[1]) / 2 - w / 2))[0]; if (!k) return c;
    const o = g.slice(), z = Math.round(H * 0.15); for (let x = 0; x < w; x++) if (x < k[0] - z || x > k[1] + z) for (let y = 0; y < h; y++) o[y * w + x] = 255; return { g: o, w, h };
  }
  /** Ausschnitt vergrößern (für das zweite Lesen und für die Kontrolle am Bildschirm) */
  function crop(g, w, h, x0, y0, x1, y1, z) {
    x0 = Math.max(0, x0 | 0); y0 = Math.max(0, y0 | 0); x1 = Math.min(w - 2, x1 | 0); y1 = Math.min(h - 2, y1 | 0); const W = Math.max(8, Math.round((x1 - x0) * z)), H = Math.max(8, Math.round((y1 - y0) * z)), o = new Uint8Array(W * H);
    for (let y = 0; y < H; y++) { const v = Math.min(h - 1.001, y0 + y / z), yi = v | 0, ty = v - yi; for (let x = 0; x < W; x++) { const u = Math.min(w - 1.001, x0 + x / z), xi = u | 0, tx = u - xi, p = yi * w + xi; o[y * W + x] = (g[p] * (1 - tx) + g[p + 1] * tx) * (1 - ty) + (g[p + w] * (1 - tx) + g[p + w + 1] * tx) * ty; } }
    return { g: o, w: W, h: H };
  }
  /** Tabellenlinien und Markierungsstriche entfernen: sehr lange waagerechte, zu hohe senkrechte Läufe */
  function rules(g, w, h, H) {
    const o = g.slice(), dark = (v) => v < 190, V = Math.round(H * 1.3), L = Math.round(H * 3.5), wipe = (x, y) => { o[y * w + x] = 255; };
    for (let x = 0; x < w; x++) for (let y = 0, s = -1; y <= h; y++) { const d = y < h && dark(g[y * w + x]); if (d && s < 0) s = y; if (!d && s >= 0) { if (y - s > V) for (let j = Math.max(0, s - 2); j < Math.min(h, y + 2); j++) for (let i = Math.max(0, x - 1); i <= Math.min(w - 1, x + 1); i++) wipe(i, j); s = -1; } }
    for (let y = 0; y < h; y++) for (let x = 0, s = -1, k = 0; x <= w; x++) { const d = x < w && dark(g[y * w + x]); if (d) { if (s < 0) s = x; k = 0; } else if (s >= 0 && (++k > 2 || x === w)) { if (x - s > L) for (let i = s; i < x && i < w; i++) wipe(i, y); s = -1; } }
    return o;
  }
  const pgm = ({ g, w, h }) => { const t = `P5\n${w} ${h}\n255\n`, o = new Uint8Array(t.length + g.length); for (let i = 0; i < t.length; i++) o[i] = t.charCodeAt(i); o.set(g, t.length); return o; };
  /* ---------- Text ---------- */
  const dist = (a, b) => { let p = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { const c = [i]; for (let j = 1; j <= b.length; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = c; } return p[b.length]; };
  const norm = (s) => s.toLowerCase().replace(/[|_„“"'‚=]/g, "").replace(/[.,:;]+$/, "");
  /** Welcher Wert steht in dieser Zeile? Punktzahl, höher ist sicherer */
  function which(words) {
    const t = words.map((x) => norm(x)).filter(Boolean), all = t.join(" "); let best = null;
    if (/urin|clearance|quotient|ratio|\/hdl|mchc?\b|vldl|kom\s?psa|frei/.test(all)) return null;
    const muss = { hdl: /hdl/, ldl: /ldl/, vitd: /25.{0,2}oh|vit\w*[.\s-]*d(?![a-z])/, b12: /12/, hba1c: /a1/, psa: /psa/ }, nh = /non.?hdl|nhdl/.test(all), fett = /[hl]dl/.test(all);
    for (const [k, l] of Object.entries(LAB)) if (k === "chol" ? !fett && !nh : k === "nhdl" ? nh : !(nh && (k === "hdl" || k === "ldl")) && (!muss[k] || muss[k].test(all))) for (const n of l.w) for (const x of [...t, ...t.map((y, i) => y + "-" + (t[i + 1] || ""))]) {
      const d = dist(x, n), ok = n.length <= 4 ? d === 0 : d <= Math.floor(n.length * 0.25); if (!ok) continue; let s = n.length - d * 1.5; if (k === "egfr") s = /ckd/.test(all) ? 20 : /bis1|mdrd|bis\b/.test(all) ? 4 : 10; if (!best || s > best.s) best = { k, s };
    }
    return best;
  }
  const NUM = /^[<>]?\d{1,5}(?:[.,]\d{1,3})?[*+\-!hl]?$/i, clean = (s) => s.replace(/[|_„“"'‚\\/()\[\]{}!]/g, "").replace(/^[-—–.,:;]+|[-—–.,:;*+]+$/g, "").replace(/(?<=\d)[oO]|[oO](?=\d)/g, "0");
  /** Zahl deuten: fehlt das Komma, wird es nur gesetzt, wenn genau eine Stelle passt */
  function value(k, s, unit = "") {
    s = clean(s); const m = s.match(/\d{1,5}(?:[.,]\d{1,3})?/); if (!m) return null; const raw = m[0].replace(",", "."), l = LAB[k], us = /pmol/i.test(unit) ? "pmol/l" : /nm[o0]l/i.test(unit) ? "nmol/l" : /mmol\/?m[o0]l/i.test(unit) ? "mmol/mol" : /[µuyp]m[o0]l/i.test(unit) ? "µmol/l" : /mm[o0]/i.test(unit) ? "mmol/l" : "", U = l.u.find((u) => u[0] === us) || l.u[0];
    const fit = (v, u) => v >= u[3] && v <= u[4]; const v = +raw;
    if (raw.includes(".") ? fit(v, U) : fit(v, U) && !(l.d && !l.ganz && u0(raw) && U === l.u[0])) return { v, u: U[0], ok: true };
    if (!raw.includes(".") && l.d && U === l.u[0]) { const c = [1, 2].map((d) => v / 10 ** d).filter((x, i) => fit(x, U) && raw.length > i + 1); const w = c.find((x) => Math.abs(x * 10 ** l.d - v) < 1e-9) ?? c[0]; if (w) return { v: w, u: U[0], ok: false }; }
    const o = l.u.find((u) => u !== U && fit(v, u)); if (o) return { v, u: o[0], ok: false };
    return fit(v, U) ? { v, u: U[0], ok: false } : null;
  }
  const u0 = (r) => r.length >= 2; // „50“ bei Kalium oder „152“ bei Hämoglobin: Komma fehlt vermutlich
  const RANGE = /([<>]\s?\d{1,4}(?:[.,]\d{1,2})?|\d{1,4}(?:[.,]\d{1,2})?\s?[-–—]\s?\d{1,4}(?:[.,]\d{1,2})?)/;
  /** Normalbereich nur übernehmen, wenn er zu dem Wert passt */
  function range(k, s, unit) { const m = s.replace(/[|_]/g, " ").replace(/\s+/g, " ").match(RANGE); if (!m) return ""; const U = LAB[k].u.find((u) => u[0] === unit) || LAB[k].u[0], n = m[0].match(/\d+(?:[.,]\d+)?/g).map((x) => +x.replace(",", ".")); if (n.some((x) => x > U[4] || x < U[3] / 4) || (n[1] !== undefined && n[1] <= n[0])) return ""; return m[0].replace(/\s/g, "").replace(/[-–—]/, " bis ").replace(/([<>])/, (c) => (c === "<" ? "unter " : "über ")).replace(/\./g, ","); }
  /** Datum der Blutabnahme: nicht Geburtstag, nicht Druckdatum */
  function dates(lines) { const o = [], now = new Date(); for (const l of lines) { const t = l.words.map((w) => w.t).join(" "); for (const w of l.words) { const m = w.t.match(/(\d{1,2})\.(\d{1,2})\.(20\d\d|\d\d)(?!\d)/); if (!m) continue; const y = m[3].length === 2 ? 2000 + +m[3] : +m[3], d = new Date(y, m[2] - 1, +m[1]); if (d.getMonth() !== m[2] - 1 || d > now || y < 2005) continue; const s = `${y}-${String(m[2]).padStart(2, "0")}-${String(m[1]).padStart(2, "0")}`; o.push({ s, x: (w.x0 + w.x1) / 2, y: w.y0, schlecht: /geb|druck|geboren/i.test(t) }); } } return o; }
  /** Wörter in Zeilen ordnen (die Zeilen von Tesseract zerfallen bei Tabellen) */
  function lines(words) {
    const W = words.filter((w) => w.t.trim() && w.y1 - w.y0 > 5), hs = W.map((w) => w.y1 - w.y0).sort((a, b) => a - b), H = hs[hs.length >> 1] || 20, L = [];
    for (const w of W.filter((w) => w.y1 - w.y0 < H * 2.2).sort((a, b) => a.x0 - b.x0)) { const c = (w.y0 + w.y1) / 2; let b = null, bd = H * 0.62; for (const l of L) { const d = Math.abs(l.c - c); if (d < bd) { bd = d; b = l; } } if (b) { b.words.push(w); if (/[a-z0-9]{2}/i.test(w.t)) b.c = b.c * 0.55 + c * 0.45; } else L.push({ c, words: [w] }); }
    return { L: L.sort((a, b) => a.c - b.c), H };
  }
  /** Kern: bekommt Graubild und eine Lesefunktion ocr(bild, zahlen) -> [{t,x0,y0,x1,y1,c}] */
  async function read(g0, w, h, ocr, say = () => {}) {
    say("Das Foto wird aufbereitet …"); let f = flat(g0, w, h); { const q = straight(f, w, h, slope(f, w, h)); f = q.g; w = q.w; } say("Der Text wird gelesen …");
    let q0 = lines(await ocr({ g: f, w, h }, false)), H = q0.H; const L1 = q0.L; f = rules(f, w, h, H);
    { const z = Math.max(1, Math.min(1.7, 30 / H)), W = await ocr(z > 1.05 ? crop(f, w, h, 0, 0, w, h, z) : { g: f, w, h }, false); if (z > 1.05) W.forEach((x) => { x.x0 /= z; x.x1 /= z; x.y0 /= z; x.y1 /= z; }); q0 = lines(W); }
    const L = q0.L, F = {}; H = q0.H;
    for (const l of L) { const i = l.words.findIndex((x) => /\d/.test(x.t) && NUM.test(clean(x.t)) && !/b.?12|a1c|25.?oh/i.test(x.t)), left = l.words.slice(0, Math.max(3, i < 0 ? 6 : i)).map((x) => x.t), m = which(left); if (!m) continue; if (!F[m.k] || F[m.k].s < m.s) F[m.k] = { s: m.s, l }; }
    const top = Math.min(h, ...Object.values(F).map((x) => x.l.c)), D = [...dates(L), ...dates(L1)].filter((d) => d.y < top + H * 6);
    // Spalte der Werte: rechteste Zahl jeder Tabellenzeile, robuste Gerade
    const cand = []; for (const l of L) { const n = l.words.filter((x) => NUM.test(clean(x.t)) && x.x0 > w * 0.3), t = l.words.map((x) => x.t).join(" "); if (l.words.length < 3 || !RANGE.test(t)) continue; const e = n[n.length - 1]; if (e) cand.push([l.c, (e.x0 + e.x1) / 2]); }
    if (cand.length > 3 && !D.some((d) => !d.schlecht)) { // Datum steht über der Spalte: Kopfbereich vergrößert nachlesen
      const cx = cand.slice(0, 5).reduce((a, c) => a + c[1], 0) / Math.min(5, cand.length), z = Math.min(3, 44 / H); for (const y of [cand[0][0] - H * 0.8, top]) { const y0 = Math.max(0, y - H * 9), x0 = Math.max(0, cx - H * 9), W = await ocr(crop(f, w, h, x0, y0, cx + H * 7, y, z), false); D.push(...dates(lines(W.map((q) => ({ ...q, x0: q.x0 / z + x0, x1: q.x1 / z + x0, y0: q.y0 / z + y0, y1: q.y1 / z + y0 }))).L)); if (D.some((d) => !d.schlecht)) break; }
    }
    const good = D.filter((d) => !d.schlecht), col = good.length ? good[good.length - 1] : null; let m = 0, q = null;
    if (cand.length > 3) { const sl = []; cand.forEach((a, i) => cand.slice(i + 1).forEach((b) => { if (Math.abs(b[0] - a[0]) > h * 0.08) sl.push((b[1] - a[1]) / (b[0] - a[0])); })); sl.sort((a, b) => a - b); m = sl.length ? sl[sl.length >> 1] : 0; const r = cand.map((c) => c[1] - m * c[0]).sort((a, b) => a - b); q = r[r.length >> 1]; }
    const at = (y) => (q === null ? null : q + m * y), out = [], K = Object.keys(F); let i = 0;
    for (const k of Object.keys(LAB).filter((x) => K.includes(x))) {
      say(`Werte werden geprüft: ${++i} von ${K.length}`); const l = F[k].l, x = at(l.c), nums = l.words.filter((z) => NUM.test(clean(z.t)) && z.x0 > w * 0.25), text = l.words.map((z) => z.t).join(" "), name = l.words.slice(0, 5).map((z) => z.t).join(" ").replace(/b\s?12/i, "");
      const pickN = x === null ? nums[nums.length - 1] : nums.filter((z) => Math.abs((z.x0 + z.x1) / 2 - x) < w * 0.05).sort((a, b) => Math.abs((a.x0 + a.x1) / 2 - x) - Math.abs((b.x0 + b.x1) / 2 - x))[0], cx = pickN ? (pickN.x0 + pickN.x1) / 2 : x; if (cx === null || cx === undefined) continue;
      const cy = pickN ? (pickN.y0 + pickN.y1) / 2 : l.c, first = pickN ? value(k, pickN.t, text) : null, reads = [];
      for (const [pad, z] of [[1, 3], [0.85, 4]]) { const c = crop(f, w, h, cx - H * 3, cy - H * pad, cx + H * 3, cy + H * pad, z * (20 / Math.max(12, H)) * 0.9); const r = (await ocr(mitte(c, H * z * (20 / Math.max(12, H)) * 0.9), true)).map((z) => z.t).join(" ").match(/\d{1,5}(?:[.,]\d{1,3})?/g); const v = r && value(k, r.sort((a, b) => b.length - a.length)[0], text); if (v) reads.push(v); }
      const all = [first, ...reads].filter(Boolean); if (!all.length) continue; const n = {}; all.forEach((v) => { const s = v.v + v.u; (n[s] ||= { ...v, c: 0, ok: false }).c += v.ok ? 1.5 : 1; n[s].ok ||= v.ok; }); const b = Object.values(n).sort((a, c) => c.c - a.c)[0];
      const x0 = Math.min(...l.words.slice(0, 2).map((z) => z.x0)); out.push({ k, v: b.v, u: b.u, r: range(k, l.words.filter((z) => z.x1 < cx - H).map((z) => z.t).join(" ").slice(name.length > 3 ? 4 : 0), b.u), sicher: b.ok && b.c >= 3 && Object.keys(n).length === 1, box: [Math.max(0, x0 - H * 0.5), l.c - H * 1.05, Math.max(0, x0 - H * 0.5) + H * 11, l.c + H * 1.05], zahl: [cx - H * 3, cy - H * 1.05, cx + H * 3, cy + H * 1.05] });
    }
    return { werte: out, datum: col ? col.s : "", daten: [...new Set(good.map((d) => d.s))], bild: { g: f, w, h }, H };
  }
  const X = { LAB, read, pgm, crop, flat, slope, straight, value, which, range, lines };
  if (typeof module !== "undefined") module.exports = X; else window.ZET = X;
})();
