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
    hb: { n: "Hämoglobin", s: "Roter Blutfarbstoff", w: ["hämoglobin", "haemoglobin", "hb"], d: 1, u: [["g/dl", 1, 0, 4, 24], ["mmol/l", 1.611, 0, 2.5, 15]] },
    b12: { n: "Vitamin B12", s: "", w: ["b12", "vitb12", "vitamin-b12"], d: 0, u: [["pg/ml", 1, 0, 50, 2000], ["pmol/l", 1.355, 0, 37, 1476]] },
    vitd: { n: "Vitamin D", s: "25-OH-Vitamin D", w: ["vitd", "25-oh", "vit-d", "vitamin-d"], d: 1, ganz: true, u: [["µg/l", 1, 0, 3, 200], ["nmol/l", 0.4, 0, 8, 500]] },
    psa: { n: "PSA (Prostata)", s: "Nur für Männer", w: ["psa"], d: 2, u: [["ng/ml", 1, 0, 0.01, 100]], mann: true },
  };
  /* ---------- Bild ---------- */
  /** Schatten entfernen: Helligkeit durch das Papier dahinter teilen */
  function flat(g, w, h, weich) {
    const c = 24, W = Math.ceil(w / c), H = Math.ceil(h / c), m = new Float32Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const hist = new Uint16Array(256); let n = 0; for (let j = y * c; j < Math.min(h, y * c + c); j += 2) for (let i = x * c; i < Math.min(w, x * c + c); i += 2) { hist[g[j * w + i]]++; n++; } let s = 0, v = 255; while (v > 0 && (s += hist[v]) < n * 0.12) v--; m[y * W + x] = v; }
    let b = m; for (let r = 0; r < 2; r++) { const o = new Float32Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let s = 0, n = 0; for (let j = Math.max(0, y - 1); j <= Math.min(H - 1, y + 1); j++) for (let i = Math.max(0, x - 1); i <= Math.min(W - 1, x + 1); i++) { s += b[j * W + i]; n++; } o[y * W + x] = s / n; } b = o; }
    const o = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) { const fy = Math.min(H - 1.001, Math.max(0, y / c - 0.5)), yi = fy | 0, ty = fy - yi; for (let x = 0; x < w; x++) { const fx = Math.min(W - 1.001, Math.max(0, x / c - 0.5)), xi = fx | 0, tx = fx - xi, p = yi * W + xi, q = H > 1 ? p + W : p, bg = (b[p] * (1 - tx) + b[p + 1] * tx) * (1 - ty) + (b[q] * (1 - tx) + b[q + 1] * tx) * ty, v = ((g[y * w + x] / Math.max(20, bg)) * 255 - (weich ? 60 : 120)) * (weich ? 1.31 : 2.2); o[y * w + x] = v < 0 ? 0 : v > 255 ? 255 : v; } }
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
    const k = G.filter((q) => q[1] - q[0] > H * 0.25).sort((p, q) => Math.abs((p[0] + p[1]) / 2 - w / 2) - Math.abs((q[0] + q[1]) / 2 - w / 2))[0]; if (!k) return { ...c, voll: false }; if (k[0] < 2 || k[1] > w - 3) return { ...c, voll: false }; /* angeschnittene Zahl nicht deuten */
    const o = g.slice(), z = Math.round(H * 0.15); for (let x = 0; x < w; x++) if (x < k[0] - z || x > k[1] + z) for (let y = 0; y < h; y++) o[y * w + x] = 255; return { g: o, w, h, voll: true };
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
  /** blasse Schrift kräftiger machen */
  function kontrast(c) { const n = new Uint32Array(256); for (const v of c.g) n[v]++; let s = 0, a = 0, b = 255; while (a < 254 && (s += n[a]) < c.g.length * 0.008) a++; s = 0; while (b > a + 1 && (s += n[b]) < c.g.length * 0.4) b--; const k = 255 / Math.max(24, b - 6 - a), g = c.g.map((v) => Math.max(0, Math.min(255, (v - a) * k))); return { ...c, g }; }
  const pgm = ({ g, w, h }) => { const t = `P5\n${w} ${h}\n255\n`, o = new Uint8Array(t.length + g.length); for (let i = 0; i < t.length; i++) o[i] = t.charCodeAt(i); o.set(g, t.length); return o; };
  /* ---------- Text ---------- */
  const dist = (a, b) => { let p = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { const c = [i]; for (let j = 1; j <= b.length; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = c; } return p[b.length]; };
  const norm = (s) => s.toLowerCase().replace(/[|_„“"'‚=]/g, "").replace(/[.,:;]+$/, "");
  /** Welcher Wert steht in dieser Zeile? Punktzahl, höher ist sicherer */
  function which(words) {
    const t = words.map((x) => norm(x)).filter(Boolean), all = t.join(" "); let best = null;
    if (/urin|clearance|quotient|ratio|\/hdl|mchc?\b|vldl|kom\s?psa|frei/.test(all)) return null;
    const muss = { hdl: /hdl/, ldl: /ldl/, vitd: /25.{0,2}oh|vit\w*[.\s-]*d(?![a-z])/, b12: /12/, hba1c: /a1/, hb: /^(?!.*(a1|glyk)).*$/, psa: /psa/ }, nh = /non.?hdl|nhdl/.test(all), fett = /[hl]dl/.test(all);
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
  function dates(lines) { const o = [], now = new Date(); for (const l of lines) { const t = l.words.map((w) => w.t).join(" "); for (let i = 0; i < l.words.length; i++) for (let n = 1; n <= 3 && i + n <= l.words.length; n++) { const W = l.words.slice(i, i + n), m = W.map((w) => w.t).join(" ").match(n === 1 ? /(\d{1,2})[.,](\d{1,2})[.,](20\d\d|\d\d)(?!\d)/ : /^\D?(\d\d)[.,\s]{1,2}(\d\d)[.,\s]{1,2}(20\d\d)\D?$/); if (!m) continue; const y = m[3].length === 2 ? 2000 + +m[3] : +m[3], d = new Date(y, m[2] - 1, +m[1]); if (d.getMonth() !== m[2] - 1 || d.getDate() !== +m[1] || d > now || y < 2005) continue; const s = `${y}-${String(m[2]).padStart(2, "0")}-${String(m[1]).padStart(2, "0")}`; o.push({ s, x: (W[0].x0 + W[n - 1].x1) / 2, y: W[0].y0, schlecht: /geb|druck|geboren/i.test(t) }); break; } } return o; }
  /** Wörter in Zeilen ordnen (die Zeilen von Tesseract zerfallen bei Tabellen) */
  function lines(words) {
    const W = words.filter((w) => w.t.trim() && w.y1 - w.y0 > 5), hs = W.map((w) => w.y1 - w.y0).sort((a, b) => a - b), H = hs[hs.length >> 1] || 20, L = [];
    for (const w of W.filter((w) => w.y1 - w.y0 < H * 2.2).sort((a, b) => a.x0 - b.x0)) { const c = (w.y0 + w.y1) / 2; let b = null, bd = H * 0.62; for (const l of L) { const d = Math.abs(l.c - c); if (d < bd) { bd = d; b = l; } } if (b) { b.words.push(w); if (/[a-z0-9]{2}/i.test(w.t)) b.c = b.c * 0.55 + c * 0.45; } else L.push({ c, words: [w] }); }
    return { L: L.sort((a, b) => a.c - b.c), H };
  }
  /** Kern: bekommt Graubild und eine Lesefunktion ocr(bild, zahlen) -> [{t,x0,y0,x1,y1,c}] */
  async function read(g0, w, h, ocr, say = () => {}) {
    say("Das Foto wird aufbereitet …"); let f = flat(g0, w, h), blass; { const n = slope(f, w, h), q = straight(f, w, h, n); blass = straight(flat(g0, w, h, true), w, h, n).g; f = q.g; w = q.w; } say("Der Text wird gelesen …");
    let q0 = lines(await ocr({ g: f, w, h }, false)), H = q0.H; const L1 = q0.L; f = rules(f, w, h, H);
    { const z = Math.max(1, Math.min(1.7, 30 / H)), W = await ocr(z > 1.05 ? crop(f, w, h, 0, 0, w, h, z) : { g: f, w, h }, false); if (z > 1.05) W.forEach((x) => { x.x0 /= z; x.x1 /= z; x.y0 /= z; x.y1 /= z; }); q0 = lines(W); }
    const L = q0.L, F = {}; H = q0.H;
    for (const l of L) { const i = l.words.findIndex((x) => /\d/.test(x.t) && NUM.test(clean(x.t)) && !/b.?12|a1c|25.?oh/i.test(x.t)), left = l.words.slice(0, Math.max(3, i < 0 ? 6 : i)).map((x) => x.t), m = which(left); if (!m) continue; if (!F[m.k] || F[m.k].s < m.s) F[m.k] = { s: m.s, l }; }
    const top = Math.min(h, ...Object.values(F).map((x) => x.l.c)), D = [...dates(L), ...dates(L1)].filter((d) => d.y < top + H * 6);
    /* Spalten: eine je Untersuchungstag. Zahlen rechts vom Normalwert werden von oben nach unten der nächsten Spalte zugeordnet. */
    const mitX = (z) => (z.x0 + z.x1) / 2, rows = []; let re = [];
    for (const l of L) { const t = l.words; let e = null; for (let i = 0; i < t.length && e === null; i++) for (let j = i; j < Math.min(t.length, i + 4); j++) { const q = t.slice(i, j + 1).map((z) => z.t).join(" ").replace(/[|_]/g, ""); if (t[i].x0 > w * 0.25 && RANGE.test(q) && /^\s*[<>\d]/.test(q)) { e = t[j].x1; if (/[-–—]\s*$/.test(q)) continue; const n = t[j + 1]; if (n && /^\d/.test(n.t) && /[-–—]$/.test(t[j].t)) e = n.x1; break; } } if (e !== null) re.push([l.c, e]); rows.push({ l, e }); }
    const ro = re.map((x) => x[0]).sort((a, b) => a - b), kw = L.find((l) => l.words.some((z) => dist(norm(z.t), "normalwert") <= 3 || dist(norm(z.t), "referenzbereich") <= 4 || dist(norm(z.t), "einheit") <= 2)), obn = kw && kw.c < top ? kw.c + H * 0.9 : ro.length ? ro[0] : top, rm = re.map((x) => x[1]).sort((a, b) => a - b), rx = rm.length ? rm[rm.length >> 1] : w * 0.55, T = rows.map(({ l, e }) => ({ c: l.c, n: l.words.filter((z) => /\d/.test(z.t) && NUM.test(clean(z.t)) && z.x0 > (e ?? rx) + H * 0.8 && z.x1 - z.x0 > H * 0.7 && z.y1 - z.y0 < H * 1.6 && /^[<>]?\d/.test(z.t)).filter((z, i, a) => !i || mitX(z) - mitX(a[i - 1]) > H * 2.2) })).filter((x) => x.n.length && l0(x.c));
    function l0(c) { return c >= obn - H * 0.5; }
    const kopf = D.filter((d) => !d.schlecht && d.x > rx).sort((a, b) => a.x - b.x).filter((d, i, l) => !i || d.x - l[i - 1].x > H * 2.5);
    const viele = (n) => T.filter((x) => x.n.length >= n).length >= Math.max(3, T.length * 0.3); let N = Math.max(1, kopf.length); while (N < 6 && viele(N + 1)) N++;
    let sp = null; { const st = T.find((x) => x.n.length >= N && x.c > (kopf[0]?.y ?? 0)) || T[0]; if (st) { sp = kopf.length === N ? kopf.map((d) => d.x + H * 1.5) : st.n.slice(-N).map(mitX); } }
    const lin = []; if (sp) {
      const gap = N > 1 ? Math.min(...sp.slice(1).map((x, i) => x - sp[i])) : H * 9, z0 = sp.map(() => []), lauf = [...sp]; let von = kopf.length === N ? kopf[0].y : (T.find((x) => x.n.length >= N) || T[0]).c;
      const geh = (R) => { const cur = [...lauf]; for (const x of R) for (const n of x.n) { const p = mitX(n); let i = 0; cur.forEach((c, j) => { if (Math.abs(c - p) < Math.abs(cur[i] - p)) i = j; }); const d = p - cur[i]; if (Math.abs(d) > gap * 0.5) continue; z0[i].push([x.c, p]); cur.forEach((c, j) => { cur[j] = c + d * (j === i ? 0.5 : 0.35); }); } };
      geh(T.filter((x) => x.c >= von)); geh(T.filter((x) => x.c < von).reverse());
      const steig = []; z0.forEach((P) => P.forEach((a, i) => P.slice(i + 1).forEach((b) => { if (Math.abs(b[0] - a[0]) > h * 0.06) steig.push((b[1] - a[1]) / (b[0] - a[0])); }))); steig.sort((a, b) => a - b); const mm = steig.length ? steig[steig.length >> 1] : 0;
      z0.forEach((P, i) => { let m = mm; const e = []; P.forEach((a, k) => P.slice(k + 1).forEach((b) => { if (Math.abs(b[0] - a[0]) > h * 0.08) e.push((b[1] - a[1]) / (b[0] - a[0])); })); if (P.length > 5 && e.length) { e.sort((a, b) => a - b); m = e[e.length >> 1]; } const q = P.map((p) => p[1] - m * p[0]).sort((a, b) => a - b); const gr = (y) => q[q.length >> 1] + m * y; lin.push({ n: P.length, at: P.length ? (y) => { let S = 0, W = 2; for (const [py, px] of P) { const t = Math.exp(-(((py - y) / (H * 4)) ** 2)); S += t * (px - gr(py)); W += t; } return gr(y) + S / W; } : /* gewölbtes Papier: örtlich nachführen */ (y) => sp[i] + m * (y - von), datum: "" }); });
      // Datum je Spalte: aus dem ersten Lesen, sonst den Kopf der Spalte vergrößert nachlesen
      const gd = N > 1 ? gap : H * 14, nah = (l, L2) => l.filter((d) => !d.schlecht && Math.abs(d.x + H * 1.2 - L2.at(d.y)) < gd * 0.55).sort((a, b) => Math.abs(a.x + H * 1.2 - L2.at(a.y)) - Math.abs(b.x + H * 1.2 - L2.at(b.y)))[0];
      for (const c of lin) c.datum = nah(D, c)?.s || "";
      if (kw && kw.c < top) for (const c of lin) { if (c.datum) continue; const x = c.at(kw.c) - H * 1.2, hb = Math.min(H * 5, gd * 0.56), S = {}; // Kopfzeile, nur Ziffern, mehrfach
        for (const [z, p] of [[52, 0.9], [66, 0.8], [80, 0.9], [66, 1.1]]) for (const dx of [0, -H * 0.8, H * 0.8]) { const t = (await ocr(kontrast(crop(blass, w, h, x + dx - hb, kw.c - H * p, x + dx + hb, kw.c + H * p, z / H)), true)).map((q) => q.t).join(" "), m = t.replace(/[^\d]/g, "").match(/^\d?([0-3]\d)([01]\d)(20\d\d)\d?$/); if (!m) continue; const e = dates([{ words: [{ t: `${m[1]}.${m[2]}.${m[3]}`, x0: 0, x1: 0, y0: 0 }] }])[0]; if (e) S[e.s] = (S[e.s] || 0) + 1; }
        const q = Object.entries(S).sort((a, b) => b[1] - a[1]); if (q[0] && q[0][1] >= 2 && q[0][1] > 2 * (q[1]?.[1] || 0)) c.datum = q[0][0]; }
      for (const y of [obn + H * 0.5, (ro[0] ?? top) - H * 0.4, (ro[1] ?? top) - H * 0.4, top - H * 0.5]) { if (lin.every((c) => c.datum)) break; const y0 = Math.max(0, y - H * 7), x0 = Math.max(0, lin[0].at(y) - H * 7), x1 = lin[N - 1].at(y) + H * 6; for (const z of [2, 3]) { const W = await ocr(kontrast(crop(blass, w, h, x0, y0, x1, y, (z * 24) / H)), false), k = (z * 24) / H, E = dates(lines(W.map((q) => ({ ...q, x0: q.x0 / k + x0, x1: q.x1 / k + x0, y0: q.y0 / k + y0, y1: q.y1 / k + y0 }))).L); for (const c of lin) c.datum ||= nah(E, c)?.s || ""; if (lin.every((c) => c.datum)) break; } }
    }
    const K = Object.keys(LAB).filter((x) => F[x]), S = lin.map((c) => ({ datum: c.datum, werte: [] })); let i = 0;
    for (const k of K) for (const [si, c] of lin.entries()) {
      say(`Werte werden geprüft: ${++i} von ${K.length * lin.length}`); const l = F[k].l, x = c.at(l.c), text = l.words.map((z) => z.t).join(" "), gd = N > 1 ? Math.min(...lin.filter((o) => o !== c).map((o) => Math.abs(o.at(l.c) - x))) : w * 0.12;
      const nums = l.words.filter((z) => /\d/.test(z.t) && NUM.test(clean(z.t)) && Math.abs(mitX(z) - x) < Math.min(gd * 0.42, w * 0.06)).sort((a, b) => Math.abs(mitX(a) - x) - Math.abs(mitX(b) - x)), pickN = nums[0], cx = pickN ? mitX(pickN) : x, cy = pickN ? (pickN.y0 + pickN.y1) / 2 : l.c, first = pickN ? value(k, pickN.t, text) : null, reads = [], hb = Math.min(H * 3, gd * 0.62);
      for (const [pad, z] of [[1, 3], [0.85, 4]]) { const zz = z * (20 / Math.max(12, H)) * 0.9, b = mitte(crop(f, w, h, cx - hb, cy - H * pad, cx + hb, cy + H * pad, zz), H * zz); if (!b.voll) continue; const r = (await ocr(b, true)).map((q) => q.t).join(" ").match(/\d{1,5}(?:[.,]\d{1,3})?/g), v = r && value(k, r.sort((a, b) => b.length - a.length)[0], text); if (v) reads.push(v); }
      const all = [first, ...reads].filter(Boolean); if (!all.length || (!first && reads.length < 2)) continue; const n = {}; all.forEach((v) => { const s = v.v + v.u; (n[s] ||= { ...v, c: 0, ok: false }).c += v.ok ? 1.5 : 1; n[s].ok ||= v.ok; }); const b = Object.values(n).sort((a, c) => c.c - a.c)[0], x0 = Math.min(...l.words.slice(0, 2).map((z) => z.x0)), nm = l.words.filter((z) => z.x1 < lin[0].at(l.c) - H && z.x0 > w * 0.25).map((z) => z.t).join(" ");
      S[si].werte.push({ k, v: b.v, u: b.u, r: range(k, nm, b.u), sicher: b.ok && b.c >= 3 && Object.keys(n).length === 1, rx: rm.length ? rx : 0, c: l.c, box: [Math.max(0, x0 - H * 0.5), l.c - H * 1.05, Math.max(0, x0 - H * 0.5) + H * 11, l.c + H * 1.05], zahl: [cx - hb, cy - H * 1.05, cx + hb, cy + H * 1.05] });
    }
    for (const k of K) { const W = S.flatMap((s) => s.werte.filter((x) => x.k === k)); if (!W.length || !W[0].rx || W.some((x) => x.r)) continue; const e = W[0], z = 40 / H, t = (await ocr(kontrast(crop(blass, w, h, e.rx - H * 7, e.c - H * 0.95, e.rx + H * 2.5, e.c + H * 0.95, z)), false)).map((q) => q.t).join(" "); for (const x of W) x.r = range(k, t, x.u); }
    return { spalten: S.filter((s) => s.werte.length), bild: { g: f, w, h }, H };
  }
  const X = { LAB, read, pgm, crop, flat, slope, straight, value, which, range, lines };
  if (typeof module !== "undefined") module.exports = X; else window.ZET = X;
})();
