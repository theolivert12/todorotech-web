// Prüft die Kamera-Zähler für Plank, Superman, Schulterbrücke und Beinheben mit einem gerechneten Körper (Seitenansicht).
// Aufruf: node tools/tests/fit/rumpf.js   Bilder oder echte Daten werden nicht gebraucht.
const fs = require("fs"), path = require("path");
const F = { hook() {}, EX: {} }; global.window = { FIT: F }; Object.defineProperty(global, "navigator", { value: { userAgent: "" }, configurable: true }); global.document = {};
eval(fs.readFileSync(path.join(__dirname, "../../../public/fit/pose.js"), "utf8"));
let seed = 7, bad = 0; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5) * 2;
const D = Math.PI / 180, go = (p, deg, l) => ({ x: p.x + Math.cos(deg * D) * l, y: p.y - Math.sin(deg * D) * l }); // Grad gegen den Uhrzeigersinn, 0 = Richtung Füße
const TO = 0.52, TH = 0.43, SH = 0.42, UA = 0.29, FA = 0.26, G = 0; // Körpermaße in m, Boden y = 0
// Haltungen, u = 0 (Ruhe) bis 1 (oben)
const P = {
  superman(u, arms = 1, legs = 1) { const H = { x: 0, y: -0.1 }, S = go(H, 180 - 2 - 14 * u * arms, TO), K = go(H, 0 + 14 * u * legs, TH), A = go(K, 0 + 20 * u * legs, SH), E = go(S, 190 - 32 * u * arms, UA), W = go(E, 185 - 25 * u * arms, FA); return { S, H, K, A, E, W }; },
  bridge(u) { const S = { x: -TO, y: -0.08 }, H = go(S, 2 + 28 * u, TO), A = { x: 0.33, y: -0.08 }, d = Math.hypot(A.x - H.x, A.y - H.y), a = Math.acos(Math.min(1, (TH * TH + d * d - SH * SH) / (2 * TH * d))) / D, b = Math.atan2(-(A.y - H.y), A.x - H.x) / D, K = go(H, b + a, TH), E = go(S, 0, UA), W = go(E, 0, FA); return { S, H, K, A, E, W }; },
  legraise(u, top = 85, knee = 0) { const H = { x: 0, y: -0.1 }, S = go(H, 180, TO), K = go(H, top * u, TH), A = go(K, top * u - knee * u, SH), E = go(S, 0, UA), W = go(E, 0, FA); return { S, H, K, A, E, W }; },
  plank(sag = 0, high = false, knees = false) { const S = { x: 0, y: high ? -0.55 : -0.31 }, L = TO + TH + SH, A = { x: Math.sqrt(L * L - (S.y + 0.08) ** 2), y: -0.08 }, at = (f, o) => ({ x: S.x + (A.x - S.x) * f, y: S.y + (A.y - S.y) * f + o }), H = at(TO / L, sag), K = knees ? { x: H.x + 0.33, y: -0.05 } : at((TO + TH) / L, sag * 0.5), E = high ? { x: 0, y: S.y + UA } : { x: 0, y: -0.03 }, W = high ? { x: 0, y: 0 } : { x: -FA, y: -0.02 }; return { S, H, K, A: knees ? { x: K.x + 0.36, y: -0.2 } : A, E, W }; },
  lie() { const p = P.superman(0); return p; },
  sphinx() { const H = { x: 0, y: -0.1 }, S = go(H, 155, TO); return { S, H, K: go(H, 0, TH), A: go(H, 0, TH + SH), E: { x: S.x, y: -0.03 }, W: { x: S.x - FA, y: -0.02 } }; },
  allfours() { const S = { x: 0, y: -0.55 }, H = { x: 0.5, y: -0.5 }; return { S, H, K: { x: 0.5, y: -0.07 }, A: { x: 0.92, y: -0.05 }, E: { x: 0, y: -0.27 }, W: { x: 0, y: 0 } }; },
  stand() { const A = { x: 0, y: -0.08 }, K = go(A, 90, SH), H = go(K, 90, TH), S = go(H, 90, TO), E = go(S, -90, UA); return { S, H, K, A, E, W: go(E, -90, FA) }; },
  situp(u) { const H = { x: 0, y: -0.1 }, S = go(H, 180 - 75 * u, TO), K = go(H, 55, TH), A = { x: 0.45, y: -0.08 }, E = go(S, 0, UA); return { S, H, K, A, E, W: go(E, 0, FA) }; },
};
// in Bildkoordinaten: 2,4 m breit, dazu Zittern; flip = Kopf rechts; hide = nicht sichtbare Punkte
function lm(p, { flip = false, noise = 0.006, hide = [] } = {}) {
  const L = Array.from({ length: 33 }, () => ({ x: 0, y: 0, visibility: 0 })), IX = { S: [11, 12], E: [13, 14], W: [15, 16], H: [23, 24], K: [25, 26], A: [27, 28] };
  Object.entries(IX).forEach(([k, ii]) => ii.forEach((i, n) => { L[i] = { x: 0.6 + ((flip ? -1 : 1) * p[k].x) / 2 + n * 0.01 + rnd() * noise, y: 0.8 + p[k].y / 2 + n * 0.008 + rnd() * noise, visibility: hide.includes(k) ? 0.1 : n ? 0.7 : 0.95 }; }));
  return L;
}
const ok = (name, got, want) => { const y = JSON.stringify(got) === JSON.stringify(want); if (!y) bad++; console.log(`${y ? "ok    " : "FEHLER"} ${name}${y ? "" : `: ${JSON.stringify(got)} statt ${JSON.stringify(want)}`}`); };
const wave = (t, per) => { const x = (t % per) / per; return x < 0.25 ? 0 : x < 0.45 ? (x - 0.25) / 0.2 : x < 0.7 ? 1 : x < 0.9 ? 1 - (x - 0.7) / 0.2 : 0; };
function reps(key, pose, n, o = {}) {
  const T = F.liftTracker(key), per = o.per || 2500, dt = 1000 / (o.fps || 15); let t = 1e6, r = 0, iss = 0, hints = new Set();
  for (let i = 0; i < 20; i++, t += dt) T.feed(lm(o.pre ? o.pre() : pose(0), o), t, false); T.arm();
  const t0 = t; for (; t < t0 + per * n + 300; t += dt) { const x = T.feed(o.gap && (t - t0) % 1900 < 150 ? null : lm(pose(wave(t - t0, per)), o), t, true); if (x.rep) { r++; if (x.issue) iss++; } if (x.hint) hints.add(x.hint); }
  return { r, iss, hints: [...hints] };
}
for (const flip of [false, true]) for (const fps of [8, 15, 30]) for (const k of ["superman", "bridge", "legraise"]) { const x = reps(k, (u) => P[k](u), 10, { flip, fps }); ok(`${k} 10 Wdh., ${fps} Bilder/s${flip ? ", Kopf rechts" : ""}`, [x.r, x.iss], [10, 0]); }
for (const k of ["superman", "bridge", "legraise"]) {
  ok(`${k} schnell (1,4 s)`, reps(k, P[k], 12, { per: 1400 }).r, 12); ok(`${k} langsam (6 s)`, reps(k, P[k], 4, { per: 6000 }).r, 4);
  ok(`${k} kurze Aussetzer der Erkennung`, reps(k, P[k], 10, { gap: true }).r, 10);
  ok(`${k} nur liegen`, reps(k, () => P[k](0), 12, { noise: 0.012 }).r, 0); ok(`${k} stehen`, reps(k, () => P.stand(), 5).r, 0);
  ok(`${k} beim Start noch im Stehen`, reps(k, P[k], 6, { pre: P.stand }).r, 6);
}
{ const a = reps("superman", (u) => P.superman(u, 1, 0), 8), b = reps("superman", (u) => P.superman(u, 0, 1), 8);
  ok("superman nur Arme zählt nicht", [a.r, a.hints.includes("Beine mit anheben")], [0, true]); ok("superman nur Beine zählt nicht", [b.r, b.hints.includes("Arme mit anheben")], [0, true]); }
ok("superman ohne sichtbare Hände", reps("superman", P.superman, 10, { hide: ["W", "E"] }).r, 10);
ok("bridge halb hoch zählt nicht", reps("bridge", (u) => P.bridge(u * 0.35), 8).r, 0);
ok("bridge Sit-ups zählen nicht", reps("bridge", P.situp, 8).r, 0);
ok("legraise Sit-ups zählen nicht", reps("legraise", P.situp, 8).r, 0);
ok("legraise zu niedrig: Hinweis", (({ r, iss }) => [r, iss])(reps("legraise", (u) => P.legraise(u, 58), 8)), [8, 8]);
ok("legraise Knie gebeugt: Hinweis", (({ r, iss }) => [r, iss])(reps("legraise", (u) => P.legraise(u, 85, 75), 8)), [8, 8]);
ok("legraise nur angehoben (30°) zählt nicht", reps("legraise", (u) => P.legraise(u, 30), 8).r, 0);

function hold(steps, o = {}) {
  const T = F.holdTracker(), dt = 1000 / (o.fps || 15); let t = 1e6, log = [], sec = null, warn = []; T.arm();
  for (const [ms, pose] of steps) for (const e = t + ms; t < e; t += dt) { const x = T.feed(pose === "aus" ? null : lm(pose, o), t, true); if (x.stop != null) log.push(x.stop); if (x.warn) warn.push(x.warn); if (x.sec != null) sec = x.sec; }
  return { log, warn, rest: T.finish(t), sec };
}
const near = (n, a, b) => ok(n, a.length === b.length && a.every((x, i) => Math.abs(x - b[i]) <= 1), true) || (a.length === b.length && a.every((x, i) => Math.abs(x - b[i]) <= 1)) || console.log("       ", a, b);
for (const flip of [false, true]) for (const high of [false, true]) { const x = hold([[2000, P.allfours()], [40000, P.plank(0, high)], [4000, P.plank(0.2, high)]], { flip }); near(`plank 40 s, dann Hüfte ab (${high ? "Hände" : "Unterarme"}${flip ? ", Kopf rechts" : ""})`, x.log, [40]); ok("  Hinweis vor dem Stopp", x.warn, ["Hüfte hoch"]); }
near("plank endet mit Ablegen", hold([[30000, P.plank()], [5000, P.lie()]]).log, [30]);
near("plank endet mit Knien am Boden", hold([[25000, P.plank()], [5000, P.plank(0, false, true)]]).log, [25]);
near("plank endet mit Aufstehen", hold([[25000, P.plank()], [5000, P.stand()]]).log, [25]);
near("plank kurz gewackelt läuft weiter", [hold([[20000, P.plank()], [900, P.plank(0.2)], [20000, P.plank()]]).rest], [41]);
near("plank kurz verdeckt läuft weiter", [hold([[20000, P.plank()], [2000, "aus"], [20000, P.plank()]]).rest], [42]);
near("plank Person weg", hold([[20000, P.plank()], [6000, "aus"]]).log, [20]);
near("plank leicht krumm (3 cm) läuft", [hold([[30000, P.plank(0.03)]], { noise: 0.01 }).rest], [30]);
for (const [n, p] of [["Bauchlage", P.lie()], ["Sphinx", P.sphinx()], ["Vierfüßler", P.allfours()], ["Stehen", P.stand()], ["Knie am Boden", P.plank(0, false, true)], ["Po hoch", P.plank(-0.35)], ["Hüfte durch", P.plank(0.2)]]) { const x = hold([[15000, p]]); ok(`plank startet nicht: ${n}`, [x.log, x.rest], [[], 0]); }
{ const T = F.holdTracker(); let t = 0, s = null; T.arm(); for (; t < 20000; t += 66) T.feed(lm(P.plank()), t + 1e6, true); s = T.feed(lm(P.plank()), t + 1e6 + 30000, true).stop; near("plank Kamera 30 s unterbrochen", [s], [20]); }
console.log(bad ? `${bad} Fehler` : "alles in Ordnung"); process.exit(bad ? 1 : 0);
