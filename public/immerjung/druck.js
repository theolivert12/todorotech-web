/* Immerjung – Diagramme für die PDF-Ausgaben: Verlauf je Tag, Kalenderwoche und Monat, Blutwerte mit Normalbereich */
"use strict";
(() => {
  const { day, num, dt } = IJ, { lat, striche } = B;
  /* Farben auf Unterscheidbarkeit geprüft (auch bei Farbschwäche); zusätzlich hat jede Linie eine eigene Punktform */
  const INK = "#17251D", MUT = "#46574C", GRID = "#D5DED7", GRUEN = "#1F5B3F", BAND = "#DCEDE1", ROT = "#A93220";
  const REIHE = { o: { n: "Oben", c: "#1B7F56", m: "kreis" }, u: { n: "Unten", c: "#E07B39", m: "quadrat" }, p: { n: "Puls", c: "#5A56C8", m: "raute" } };

  /* ---------- Zeichenbefehle ---------- */
  const f = (v) => (+v).toFixed(2), rgb = (c) => [1, 3, 5].map((i) => (parseInt(c.slice(i, i + 2), 16) / 255).toFixed(3)).join(" ");
  /* Zeichenbreiten von Helvetica (Tausendstel der Schriftgröße), Fettschrift ist im Mittel 6 % breiter */
  const BR = { " ": 278, ".": 278, ",": 278, ":": 278, "-": 333, "/": 278, "(": 333, ")": 333, "%": 889, i: 222, j: 222, l: 222, I: 278, t: 278, f: 278, r: 333, m: 833, w: 722, M: 833, W: 944, J: 500, c: 500, k: 500, s: 500, v: 500, x: 500, y: 500, z: 500 };
  const breit = (t, s, b) => [...lat(t)].reduce((a, c) => a + (BR[c] || (/[A-ZÄÖÜ]/.test(c) ? 700 : 556)), 0) * (s / 1000) * (b ? 1.06 : 1);
  /** a: 0 links, 0.5 Mitte, 1 rechts. hof: weißer Rand, damit Zahlen auf Linien lesbar bleiben */
  const T = (x, y, t, { s = 8, b = 0, c = MUT, a = 0, hof = 0 } = {}) => { const q = `/F${b ? 2 : 1} ${s} Tf ${f(x - breit(t, s, b) * a)} ${f(y)} Td (${lat(t).replace(/[\\()]/g, "\\$&")}) Tj ET`; return `${hof ? `BT 1 Tr 1 1 1 RG 1 j 2.4 w ${q}\n` : ""}BT 0 Tr ${rgb(c)} rg ${q} 0 g`; };
  const L = (P, c, w = 0.6, dash = "") => `q ${rgb(c)} RG ${w} w 1 J 1 j [${dash}] 0 d ${P.map(([x, y], i) => `${f(x)} ${f(y)} ${i ? "l" : "m"}`).join(" ")} S Q`;
  const R = (x, y, w, h, c) => `${rgb(c)} rg ${f(x)} ${f(y)} ${f(w)} ${f(h)} re f 0 g`;
  const M = (x, y, r, c, m = "kreis") => {
    const k = r * 0.5523, e = m === "quadrat" ? r * 0.88 : r * 1.25, V = m === "quadrat" ? [[-e, -e], [e, -e], [e, e], [-e, e]] : [[0, -e], [e, 0], [0, e], [-e, 0]];
    const p = m === "kreis" ? `${f(x + r)} ${f(y)} m ${[[r, k, k, r, 0, r], [-k, r, -r, k, -r, 0], [-r, -k, -k, -r, 0, -r], [k, -r, r, -k, r, 0]].map((q) => `${q.map((v, i) => f(v + (i % 2 ? y : x))).join(" ")} c`).join(" ")}` : V.map(([a, b], i) => `${f(x + a)} ${f(y + b)} ${i ? "l" : "m"}`).join(" ");
    return `q ${rgb(c)} rg 1 1 1 RG 1 w ${p} ${r > 2 ? "b" : "f"} Q`;
  };

  /* ---------- Zeiträume ---------- */
  const montag = (d) => day(-((new Date(d + "T12:00:00").getDay() + 6) % 7), d);
  const kw = (mo) => { const j = day(3, mo).slice(0, 4); return 1 + Math.round((Date.parse(mo) - Date.parse(montag(`${j}-01-04`))) / 6048e5); };
  const ART = {
    d: { key: (t) => t.slice(0, 10), next: (k) => day(1, k), l: (k) => [dt(k, { day: "numeric", month: "numeric" })], x: "Tag", t: "nach Tagen" },
    w: { key: (t) => montag(t.slice(0, 10)), next: (k) => day(7, k), l: (k) => [`KW ${kw(k)}`, dt(k, { day: "numeric", month: "numeric" })], x: "Kalenderwoche, darunter der Montag", t: "nach Kalenderwochen, Durchschnitte" },
    m: { key: (t) => t.slice(0, 7), next: (k) => day(32, `${k}-01`).slice(0, 7), l: (k) => [dt(`${k}-15`, { month: "short" }).replace(".", ""), k.slice(0, 4)], x: "Monat", t: "nach Monaten, Durchschnitte" },
  };
  /** Durchschnitte je Tag, Woche oder Monat, lückenlos von der ersten bis zur letzten Messung. l: [{ ts, k: Reihe, v }] */
  const faecher = (l, art, max = 1e3) => {
    const A = ART[art], G = {}; for (const e of l) if (e.v > 0) ((G[A.key(e.ts)] ||= {})[e.k] ||= []).push(+e.v);
    const K = Object.keys(G).sort(), o = []; if (!K.length) return o;
    for (let k = K[0]; k <= K[K.length - 1]; k = A.next(k)) o.push({ k, l: A.l(k), v: Object.fromEntries(Object.entries(G[k] || {}).map(([r, w]) => [r, w.reduce((a, x) => a + x, 0) / w.length])) });
    const z = o.slice(-max); while (z.length && !Object.keys(z[0].v).length) z.shift(); return z;
  };
  /** Blutdruck und Puls aus den Einträgen einer Person */
  const werte = (E) => E.flatMap((e) => (e.type === "bp" ? [{ ts: e.ts, k: "o", v: +e.v1 }, { ts: e.ts, k: "u", v: +e.v2 }, { ts: e.ts, k: "p", v: +e.v3 }] : e.type === "hr" ? [{ ts: e.ts, k: "p", v: +e.v1 }] : []));

  /* ---------- Großes Diagramm: x = Zeit, y = Werte, eine Linie je Messwert ---------- */
  const TAB = 14; // bis so viele Zeitpunkte stehen die Zahlen als kleine Tabelle unter dem Diagramm
  const verlauf = (F, art, W) => {
    const K = ["o", "u", "p"].filter((k) => F.some((s) => s.v[k])), bp = K.includes("o"), tab = F.length <= TAB, x0 = 108, x1 = W - 108, zwei = F[0].l.length > 1, hT = tab ? K.length * 13 + 4 : 0, unten = 16 + (zwei ? 20 : 11) + hT, H = 150, h = 22 + H + unten + 18;
    return { h, zeichne: (y) => {
      const o = [], alle = F.flatMap((s) => K.map((k) => s.v[k]).filter(Boolean)), G = bp ? [135, 85] : [], { o: S } = striche(Math.min(...alle, ...G) - 4, Math.max(...alle, ...G) + 4, 6), a = S[0], b = S[S.length - 1], y0 = y + unten + 18, Y = (v) => y0 + ((v - a) / (b - a)) * H, sp = (x1 - x0) / F.length, X = (i) => x0 + sp * (i + 0.5);
      o.push(T(50, y0 + H + 10, bp ? (K.includes("p") ? "mmHg, Puls pro Minute" : "mmHg") : "Schläge pro Minute", { b: 1 }));
      if (!tab) { let x = x1; for (const k of [...K].reverse()) { x -= breit(REIHE[k].n, 9); o.push(T(x, y0 + H + 10, REIHE[k].n, { s: 9, c: INK }), L([[x - 20, y0 + H + 13], [x - 6, y0 + H + 13]], REIHE[k].c, 1.8), M(x - 13, y0 + H + 13, 3, REIHE[k].c, REIHE[k].m)); x -= 34; } }
      for (const v of S) o.push(L([[x0, Y(v)], [x1, Y(v)]], GRID), T(x0 - 6, Y(v) - 3, num(v), { a: 1 }));
      for (const g of G) o.push(L([[x0, Y(g)], [x1, Y(g)]], MUT, 1, "5 3"));
      const rand = G.map((g) => ({ y: Y(g), t: `Grenze ${g}` }));
      for (const k of K) {
        const P = F.map((s, i) => (s.v[k] ? [X(i), Y(s.v[k]), i] : null)).filter(Boolean); if (!P.length) continue; const { c, m, n } = REIHE[k];
        const pause = { d: 7, w: 2, m: 1 }[art]; for (let i = 1; i < P.length; i++) { const l = P[i][2] - P[i - 1][2] > pause; o.push(L([P[i - 1], P[i]], c, l ? 0.8 : 1.8, l ? "2 3" : "")); }
        for (const p of P) o.push(M(p[0], p[1], F.length > 31 ? 1.5 : 3.4, c, m));
        if (!tab) rand.push({ y: P[P.length - 1][1], t: `${n} ${num(F[P[P.length - 1][2]].v[k])}`, b: 1 });
      }
      /* Beschriftung rechts: auseinanderschieben, damit nichts übereinander steht */
      rand.sort((p, q) => p.y - q.y); for (let i = 1; i < rand.length; i++) rand[i].y = Math.max(rand[i].y, rand[i - 1].y + 10); for (const r of rand) o.push(T(x1 + 7, r.y - 3, r.t, { b: r.b, c: r.b ? INK : MUT, s: 8.5 }));
      const eng = Math.max(...F.map((s) => Math.max(...s.l.map((t) => breit(t, 8))))) + (tab ? 2 : 7), je = Math.max(1, Math.ceil(eng / sp));
      F.forEach((s, i) => { if ((F.length - 1 - i) % je) return; o.push(L([[X(i), y0], [X(i), y0 - 3]], MUT)); s.l.forEach((t, j) => o.push(T(X(i), y0 - 12 - j * 10, t, { a: 0.5, c: j ? MUT : INK }))); });
      let z = y0 - (zwei ? 22 : 12);
      if (tab) for (const k of K) { z -= 13; o.push(L([[50, z + 10], [x1, z + 10]], GRID), L([[52, z + 3], [66, z + 3]], REIHE[k].c, 1.8), M(59, z + 3, 3, REIHE[k].c, REIHE[k].m), T(71, z, REIHE[k].n, { s: 9, c: INK })); F.forEach((s, i) => o.push(T(X(i), z, s.v[k] ? num(s.v[k]) : "-", { s: 9, b: 1, c: INK, a: 0.5 }))); }
      o.push(T((x0 + x1) / 2, z - 15, ART[art].x, { b: 1, a: 0.5 })); return o;
    } };
  };
  /** Überschrift, die nie ohne ihr Diagramm unten auf einer Seite steht */
  const ueber = (t, d) => [{ t, s: 13, b: 1, c: GRUEN, gap: 12, frei: d.h + 32 }, d];
  /** Alle sinnvollen Verläufe: Tage bis etwa 3 Monate, dazu Kalenderwochen und Monate, sobald es zwei davon gibt */
  const verlaeufe = (l, W, arten, max = {}) => arten.flatMap((a) => { const F = faecher(l, a, max[a]); return F.length < 2 || (a === "d" && F.length > 93) ? [] : [ueber(`${F.some((s) => s.v.o) ? (F.some((s) => s.v.p) ? "Blutdruck und Puls" : "Blutdruck") : "Puls"} ${ART[a].t}`, verlauf(F, a, W))].flat(); });

  /* ---------- Kleine Diagramme nebeneinander ---------- */
  const klein = ({ n, u, d = 0, P, lo = null, hi = null, x = "" }, x0, y, w) => {
    const o = [], H = 84, ax = x0 + 32, bx = x0 + w - 8, y0 = y + 30, v = P.map((p) => p.v), g = [lo, hi].filter((q) => q != null), a0 = Math.min(...v, ...g), b0 = Math.max(...v, ...g), pad = (b0 - a0 || Math.abs(b0) * 0.1 || 1) * 0.15, { o: S, d: sd } = striche(Math.max(0, a0 - pad * 1.7), b0 + pad, 4), a = S[0], b = S[S.length - 1], Y = (q) => y0 + ((q - a) / (b - a)) * H;
    const t0 = P[0].x, t1 = P[P.length - 1].x, X = (i) => (t1 > t0 ? ax + 12 + ((P[i].x - t0) / (t1 - t0)) * (bx - ax - 24) : (ax + bx) / 2), N = P.length;
    o.push(T(x0, y0 + H + 20, n, { s: 10.5, b: 1, c: INK }), T(x0, y0 + H + 9, `${u}${hi != null && lo != null ? `, normal ${num(lo, 2)} bis ${num(hi, 2)}` : hi != null ? `, normal unter ${num(hi, 2)}` : lo != null ? `, normal über ${num(lo, 2)}` : ""}`));
    if (g.length) { const q = Y(lo ?? a); o.push(R(ax, q, bx - ax, Y(hi ?? b) - q, BAND)); }
    for (const q of S) o.push(L([[ax, Y(q)], [bx, Y(q)]], GRID), T(ax - 4, Y(q) - 2.5, num(q, sd), { a: 1, s: 7.5 }));
    if (N > 1) o.push(L(P.map((p, i) => [X(i), Y(p.v)]), REIHE.o.c, 1.8)); P.forEach((p, i) => o.push(M(X(i), Y(p.v), N > 20 ? 2 : 3.2, p.aus ? ROT : REIHE.o.c, p.aus ? "raute" : "kreis")));
    /* Zahlen: letzter, erster, höchster, niedrigster Wert, bei wenigen alle; nur wo Platz ist */
    const box = P.map((p, i) => [X(i) - 3.5, Y(p.v) - 3.5, X(i) + 3.5, Y(p.v) + 3.5, i]);
    for (const i of new Set([N - 1, 0, v.indexOf(Math.max(...v)), v.indexOf(Math.min(...v)), ...(N <= 8 ? v.keys() : [])])) { const t = num(v[i], d), b2 = breit(t, 8.5, 1) / 2, cx = Math.min(bx - b2, Math.max(ax + b2 + 1, X(i))), hoch = i > 0 && i < N - 1 ? v[i] >= (v[i - 1] + v[i + 1]) / 2 : i === 0 ? N < 2 || v[0] >= v[1] : v[i] >= v[i - 1];
      for (const cy of hoch ? [Y(v[i]) + 6, Y(v[i]) - 12.5] : [Y(v[i]) - 12.5, Y(v[i]) + 6]) { const q = [cx - b2 - 1, cy - 1, cx + b2 + 1, cy + 7]; if (cy < y0 + 1 || cy > y0 + H - 3 || box.some((r) => r[4] !== i && q[0] < r[2] && q[2] > r[0] && q[1] < r[3] && q[3] > r[1])) continue; box.push(q); o.push(T(cx, cy, t, { s: 8.5, b: 1, c: INK, a: 0.5, hof: 1 })); break; } }
    const bel = []; for (const i of [N - 1, 0, ...P.keys()]) { const t = P[i].t, b2 = breit(t, 7.5) / 2, cx = Math.min(bx + 6 - b2, Math.max(ax + b2 - 6, X(i))); if (bel.some((r) => r[2] === t || (cx - b2 < r[1] + 5 && cx + b2 > r[0] - 5))) continue; bel.push([cx - b2, cx + b2, t]); o.push(L([[X(i), y0], [X(i), y0 - 3]], MUT), T(cx, y0 - 11, t, { a: 0.5, s: 7.5 })); }
    o.push(T((ax + bx) / 2, y0 - 22, x, { a: 0.5, s: 7.5, b: 1 })); return o;
  };
  /** Kleine Diagramme in Reihen zu je n Stück */
  const raster = (C, W, n) => { const w = (W - 100 - (n - 1) * 20) / n, o = []; for (let i = 0; i < C.length; i += n) o.push({ h: 158, zeichne: (y) => C.slice(i, i + n).flatMap((c, j) => klein(c, 50 + j * (w + 20), y, w)) }); return o; };
  /** Blutwerte als kleine Diagramme, nur mit mindestens zwei Untersuchungen */
  const blutwerte = (E) => Object.entries(ZET.LAB).flatMap(([k, l]) => { const Q = E.filter((e) => e.type === "lab" && e.meta?.w === k).sort((a, b) => (a.ts < b.ts ? -1 : 1)); if (Q.length < 2) return []; const r = [...Q].reverse().find((e) => e.meta.r)?.meta.r || "", [lo, hi] = IJ.grenze(r);
    return [{ n: l.n, u: l.u[0][0], d: l.d, lo, hi, x: "Tag der Blutabnahme", P: Q.map((e) => ({ v: +e.v1, x: Date.parse(e.ts.slice(0, 10)), t: dt(e.ts, { day: "numeric", month: "numeric", year: "2-digit" }), aus: !!IJ.raus(e, r) })) }]; });
  /** Eine Messreihe (Gewicht, Schritte) als kleines Diagramm: nach Monaten, bei weniger als drei Monaten nach Kalenderwochen */
  const reihe = (l, o) => { let art = "m", F = faecher(l.map((e) => ({ ...e, k: "x" })), "m", 12); if (F.length < 3) { art = "w"; F = faecher(l.map((e) => ({ ...e, k: "x" })), "w", 14); } const P = F.filter((s) => s.v.x).map((s) => ({ v: s.v.x, x: Date.parse(art === "m" ? `${s.k}-15` : s.k), t: art === "m" ? `${s.l[0]} ${s.l[1].slice(2)}` : s.l[0] })); return P.length < 2 ? [] : [{ ...o, P, x: art === "m" ? "Monat, Durchschnitte" : "Kalenderwoche, Durchschnitte" }]; };

  /** Kopf mit Name und Zeitraum */
  const kopf = (t, u, W) => ({ h: 58, zeichne: (y) => [R(50, y + 8, W - 100, 50, GRUEN), T(64, y + 36, t, { s: 18, b: 1, c: "#FFFFFF" }), T(64, y + 18, u, { s: 10, c: "#FFFFFF" })] });
  /** Kennzahlen als Kacheln. K: [[Name, Wert, Einheit, Zusatz]] */
  const kacheln = (K, W) => { const w = (W - 100 - (K.length - 1) * 10) / K.length; return { h: 78, zeichne: (y) => K.flatMap(([n, v, u, z], i) => { const x = 50 + i * (w + 10); return [R(x, y + 4, w, 66, "#EEF4EF"), R(x, y + 4, 3, 66, GRUEN), T(x + 11, y + 56, n, { s: 9 }), T(x + 11, y + 34, v, { s: 18, b: 1, c: INK }), T(x + 11, y + 22, u, { s: 8 }), T(x + 11, y + 11, z, { s: 8 })]; }) }; };

  window.DRUCK = { GRUEN, werte, verlaeufe, raster, blutwerte, reihe, kopf, kacheln };
})();
