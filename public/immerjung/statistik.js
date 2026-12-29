/* Immerjung – Statistik in der Ansicht des Kindes: Kennzahlen, Zeitverlauf, übliche Uhrzeiten und jeder Tag im Detail.
   Gerechnet wird auf dem Handy aus dem, was der Server liefert, also nur mit Freigegebenem. */
"use strict";
(() => {
  const { $, esc, day, num, dt, S, V, A, api, render, stepsOf, slots, slotsAm, pills, SLOT, ic, isKid } = IJ, p2 = (n) => String(n).padStart(2, "0"), uhr = (t) => t.slice(11, 16), hm = (m) => `${Math.floor(m / 60) % 24}:${p2(Math.round(m) % 60)}`;
  const GR = "#1F5B3F", MUT = 'fill="#46574C"', see = (p, a) => p.shares[a] === 2, mittel = (l) => (l.length ? l.reduce((a, x) => a + x, 0) / l.length : null), kurz = (d) => dt(d, { day: "numeric", month: "numeric" });
  const NAMEN = { tabletten: "Tabletten", bewegung: "Bewegung", uebungen: "Übungen", stimmung: "Stimmung", blutdruck: "Blutdruck und Puls", gewicht: "Gewicht", schlaf: "Schlaf", trinken: "Trinken", beschwerden: "Beschwerden", blutzucker: "Blutzucker", labor: "Blutwerte", alltag: "Alltag", frei: "Eigene Haken" };
  const SP = { merken: "Wörter merken", rechnen: "Kopfrechnen", wort: "Wortsalat" }, MAHL = { frueh: "Frühstück", mittag: "Mittagessen", abend: "Abendessen" }, FREI = { rauch: "Rauchfrei", alk: "Alkoholfrei" }, exn = (k) => B.EX[k]?.[0] || "Übung";
  const st = { wer: 0, n: 30, was: "steps", tage: 14 };

  /* ---------- Daten je Tag ---------- */
  const minuten = (d, ts) => (Date.parse(ts.slice(0, 10) + "T12:00:00Z") - Date.parse(d + "T12:00:00Z")) / 6e4 + +ts.slice(11, 13) * 60 + +ts.slice(14, 16);
  const tagVon = (e) => (e.type === "tabl" && /^tabl:(\d{4}-\d\d-\d\d):/.exec(e.ext_id || "")?.[1]) || e.ts.slice(0, 10); // Haken nach Mitternacht gehören zum Vortag
  let merk = {};
  /** Einträge nach Tagen sortiert, damit ein ganzes Jahr schnell gerechnet ist */
  function daten(p) {
    if (merk.e === p.entries) return merk; const T = {}, ab = {};
    for (const e of p.entries) { const d = tagVon(e); (T[d] ||= []).push(e); if (!ab[e.type] || d < ab[e.type]) ab[e.type] = d; }
    return (merk = { e: p.entries, p, T, ab, tag: (d) => T[d] || [], von: (t, d) => (T[d] || []).filter((e) => e.type === t) });
  }
  const eng = (X, d) => ({ ...X.p, entries: X.tag(d) }); // Person mit nur einem Tag, für die vorhandenen Rechenwege
  /** Tabletten eines Tages: [abgehakt, geplant]. Heute zählen nur Zeiten, die schon vorbei sind. */
  const tabl = (X, d) => { if (!X.ab.tabl || d < X.ab.tabl) return null; const q = eng(X, d), jetzt = new Date().toTimeString().slice(0, 5); let a = 0, g = 0; for (const s of slotsAm(q, d)) { const P = pills(s.k, d, q); if (d === day() && s.time > jetzt && !P.n) continue; a += P.n; g += P.total; } return g ? [a, g] : null; };
  /** Nachgetragene Haken: zählen als genommen, werden aber genannt */
  const nachz = (X, D) => D.reduce((a, d) => a + X.von("tabl", d).filter(IJ.nachg).length, 0);
  const m1 = (t, k = "v1") => (X, d) => mittel(X.von(t, d).map((e) => +e[k]).filter((v) => v > 0)), anz = (t, f = (e) => e.ext_id) => (X, d) => (X.ab[t] && d >= X.ab[t] ? new Set(X.von(t, d).map(f)).size : null);
  /** Kennung => [Name, Bereich, Wert eines Tages oder null, { u: Einheit, d: Nachkommastellen, linie, voll: heute ist noch nicht fertig, ziel }] */
  const M = {
    steps: ["Schritte", "bewegung", (X, d) => stepsOf(eng(X, d), d) || null, { u: "Schritte", voll: 1, ziel: (p) => p.goals.steps }],
    min: ["Bewegung", "bewegung", (X, d) => (["steps", "walk", "act"].some((t) => X.von(t, d).length) ? IJ.dayMin(eng(X, d), d) : null), { u: "Minuten", voll: 1, ziel: (p) => p.goals.tag || 45 }],
    tabl: ["Tabletten", "tabletten", (X, d) => { const t = tabl(X, d); return t && (t[0] / t[1]) * 100; }, { u: "Prozent abgehakt", voll: 1, max: 100 }],
    ex: ["Übungen", "uebungen", anz("ex", (e) => e.meta?.ex), { u: "Übungen am Tag", d: 1, voll: 1, ziel: () => 3 }],
    bp: ["Blutdruck", "blutdruck", m1("bp"), { u: "mmHg" }],
    puls: ["Puls", "blutdruck", (X, d) => mittel([...X.von("bp", d).map((e) => +e.v3), ...X.von("hr", d).map((e) => +e.v1)].filter((v) => v > 0)), { u: "Schläge pro Minute", linie: 1 }],
    weight: ["Gewicht", "gewicht", m1("weight"), { u: "Kilogramm", d: 1, linie: 1 }], sleep: ["Schlaf", "schlaf", m1("sleep"), { u: "Stunden", d: 1 }], mood: ["Stimmung", "stimmung", m1("mood"), { u: "1 schlecht bis 5 sehr gut", d: 1, max: 5 }],
    drink: ["Trinken", "trinken", m1("drink"), { u: "Gläser", d: 1, voll: 1, ziel: (p) => p.goals.drink }], pain: ["Schmerzen", "beschwerden", (X, d) => { const l = X.von("pain", d).map((e) => +e.v1); return l.length ? Math.max(...l) : null; }, { u: "0 bis 10", d: 1, max: 10 }],
    sugar: ["Blutzucker", "blutzucker", m1("sugar"), { u: "mg/dl", linie: 1 }], quiz: ["Kopftraining", "alltag", anz("quiz"), { u: "Runden am Tag", d: 1, voll: 1 }], prot: ["Eiweiß", "alltag", anz("prot"), { u: "Mahlzeiten am Tag", d: 1, voll: 1 }],
  };
  const typ = { min: ["steps", "walk", "act"], puls: ["bp", "hr"] }, da = (X, k) => see(X.p, M[k][1]) && (typ[k] || [k]).some((t) => X.ab[t]) && (k !== "tabl" || slots(X.p).length > 0);
  const spanne = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => day(a + i)), werte = (X, k, D) => D.map((d) => M[k][2](X, d)).filter((v) => v !== null);

  /* ---------- Kennzahlen: letzte 7 volle Tage gegen die 28 Tage davor ---------- */
  function kennzahlen(X) {
    const p = X.p, W = spanne(-7, -1), VOR = spanne(-35, -8), R = [], z = (n, w, s) => R.push(`<div class="kz"><span>${n}</span><div><b>${w}</b>${s ? `<small>${s}</small>` : ""}</div></div>`);
    const vgl = (a, k, f, pt) => { const v = werte(X, k, VOR); if (v.length < 3 || a === null) return ""; const b = mittel(v), q = pt ? a - b : ((a - b) / (b || 1)) * 100, r = Math.round(Math.abs(q)); return `${r < (pt ? 3 : 5) ? "etwa wie sonst" : `${num(r)} ${pt ? (r === 1 ? "Punkt" : "Punkte") : "%"} ${q > 0 ? "mehr" : "weniger"} als sonst`} (${f(b)})`; };
    const schnitt = (n, k, f, pt) => { if (!da(X, k)) return; const a = mittel(werte(X, k, W)), na = k === "tabl" ? nachz(X, W) : 0; z(n, a === null ? "keine Daten" : f(a), [vgl(a, k, f, pt), na ? `${num(na)} nachgetragen` : ""].filter(Boolean).join(", ")); };
    schnitt("Schritte am Tag", "steps", (v) => num(Math.round(v))); schnitt("Bewegung am Tag", "min", (v) => `${num(Math.round(v))} Min.`); schnitt("Tabletten abgehakt", "tabl", (v) => `${num(Math.round(v))} %`, 1);
    if (da(X, "bp")) { const f = (D) => D.flatMap((d) => X.von("bp", d)), a = f(W), b = f(VOR), t = (l) => `${num(mittel(l.map((e) => +e.v1)))} zu ${num(mittel(l.map((e) => +e.v2)))}`; z("Blutdruck", a.length ? t(a) : "nicht gemessen", [a.length ? `${a.length} ${a.length === 1 ? "Messung" : "Messungen"}` : "", b.length > 2 ? `4 Wochen davor ${t(b)}` : ""].filter(Boolean).join(", ")); }
    if (see(p, "uebungen") && X.ab.ex) { const t = (L) => W.filter((d) => X.von("ex", d).some((e) => L.includes(e.meta?.ex))).length, f = (n, g) => `an ${n} ${n === 1 ? "Tag" : "Tagen"}, Ziel ${g}${n >= g ? " ✓" : ""}`; z("Gleichgewicht geübt", f(t(IJ.BAL), 3)); z("Kraft geübt", f(t(IJ.KRAFT), 2)); }
    if (see(p, "gewicht") && X.ab.weight) { const l = p.entries.filter((e) => e.type === "weight"), a = l[0], b = l.filter((e) => e.ts >= day(-35) && Date.parse(a.ts) - Date.parse(e.ts) >= 6 * 864e5).pop(), q = b && +a.v1 - +b.v1; z("Gewicht", `${num(a.v1, 1)} kg`, b ? `${Math.abs(q) < 0.05 ? "unverändert" : `${num(Math.abs(q), 1)} kg ${q > 0 ? "mehr" : "weniger"}`} seit ${dt(b.ts, { day: "numeric", month: "long" })}` : `gemessen am ${dt(a.ts, { day: "numeric", month: "long" })}`); }
    schnitt("Schlaf", "sleep", (v) => `${num(v, 1)} Std.`);
    return R.length ? `<section class="card"><h2>Letzte 7 Tage</h2><div class="kpi">${R.join("")}</div><p class="mut sm">Ohne heute. „Sonst“ ist der Schnitt der 4 Wochen davor, sobald genug Tage da sind.${da(X, "tabl") ? " Kein Haken heißt nicht, dass die Tablette fehlt." : ""}</p></section>` : "";
  }

  /* ---------- Zeitverlauf ---------- */
  /** Abschnitte des Zeitraums: Tage, Wochen oder Monate */
  function teile(n) {
    if (n <= 30) return spanne(1 - n, 0).map((d) => ({ t: n === 7 ? dt(d, { weekday: "short" }).slice(0, 2) : kurz(d), l: dt(d, { weekday: "long", day: "numeric", month: "long" }), D: [d], h: d }));
    if (n === 90) return Array.from({ length: 13 }, (_, i) => { const D = spanne(-6 - 7 * (12 - i), -7 * (12 - i)); return { t: kurz(D[0]), l: `${kurz(D[0])} bis ${kurz(D[6])}`, D }; });
    const y = +day().slice(0, 4), m = +day().slice(5, 7) - 1; return Array.from({ length: 12 }, (_, i) => { const a = new Date(y, m - 11 + i, 1, 12), k = `${a.getFullYear()}-${p2(a.getMonth() + 1)}`, z = new Date(a.getFullYear(), a.getMonth() + 1, 0).getDate(); return { t: a.toLocaleDateString("de-DE", { month: "short" }).slice(0, 3), l: a.toLocaleDateString("de-DE", { month: "long", year: "numeric" }), D: Array.from({ length: z }, (_, j) => `${k}-${p2(j + 1)}`).filter((d) => d <= day()) }; });
  }
  /** Säulen, auch für viele Tage: Zahlen nur, wo Platz ist. L: [{ t, l, v, h: Tag zum Antippen }] */
  function saeulen(id, L, o) {
    const max = Math.max(o.max || 0, o.ziel || 0, ...L.map((x) => x.v || 0)) || 1, r = max / 4, z = 10 ** Math.floor(Math.log10(r)), s = o.max === 100 ? 25 : [1, 2, 2.5, 5, 10].map((x) => x * z).find((x) => x >= r - 1e-9), top = Math.ceil(max / s - 1e-6) * s, Y = (v) => 170 - (v / top) * 135, w = 272 / L.length, bw = Math.min(26, w * 0.74), je = Math.ceil(L.length / 7), hoch = L.reduce((a, x, i) => ((x.v || 0) > (L[a].v || 0) ? i : a), 0);
    let g = ""; for (let v = 0; v <= top + s / 9; v += s) g += `<path d="M52 ${Y(v).toFixed(1)}H326" stroke="#D5DED7" stroke-width="1.5"></path><text x="47" y="${(Y(v) + 5).toFixed(1)}" text-anchor="end" font-size="14" ${MUT}>${num(v, s % 1 ? 1 : 0)}</text>`;
    const b = L.map((x, i) => { const m = 54 + i * w + w / 2, y = Y(x.v || 0), txt = x.v && (L.length <= 7 || i === hoch) ? `<text x="${Math.min(306, Math.max(L.length > 7 ? 70 : 0, m)).toFixed(1)}" y="${(y - 5).toFixed(1)}" text-anchor="middle" font-size="${top >= 1000 ? 11.5 : 13}" font-weight="700" fill="#17251D" stroke="#fff" stroke-width="3" paint-order="stroke">${num(x.v, o.d || 0)}</text>` : "", k = `<title>${x.l}: ${x.v === null ? "keine Daten" : num(x.v, o.d || 0)}</title><rect x="${(m - w / 2).toFixed(1)}" y="30" width="${w.toFixed(1)}" height="142" fill="transparent"></rect>${x.v ? `<rect x="${(m - bw / 2).toFixed(1)}" y="${y.toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(2, 170 - y).toFixed(1)}" rx="${Math.min(4, bw / 3).toFixed(1)}" fill="${GR}"></rect>` : ""}`; return `${x.h ? `<a href="#tag/${id}/${x.h}" tabindex="-1">${k}</a>` : `<g>${k}</g>`}${txt}${(L.length - 1 - i) % je === 0 ? `<text x="${Math.min(328 - String(x.t).length * 3.7, m).toFixed(1)}" y="189" text-anchor="middle" font-size="14" ${MUT}>${x.t}</text>` : ""}`; }).join("");
    return `<svg class="svgw" viewBox="0 0 330 212" role="img" aria-label="${esc(o.u)}: ${L.map((x) => `${x.l} ${x.v === null ? "keine Daten" : num(x.v, o.d || 0)}`).join(", ")}"><text x="2" y="14" font-size="14" font-weight="700" ${MUT}>${o.u}</text>${g}${o.ziel ? `<path d="M52 ${Y(o.ziel).toFixed(1)}H326" stroke="#A44A28" stroke-width="2" stroke-dasharray="6 5"></path>` : ""}${b}<text x="189" y="208" text-anchor="middle" font-size="14" font-weight="700" ${MUT}>${o.x}</text></svg>${o.ziel ? `<p class="leg"><span><i class="ld"></i>Ziel ${num(o.ziel)}</span></p>` : ""}`;
  }
  function verlauf(X, k) {
    const [name, , f, o] = M[k], p = X.p, Z = teile(st.n), ok = (d) => !(o.voll && d === day() && st.n > 30), x = st.n <= 30 ? "Tag" : st.n === 90 ? "Woche ab" : "Monat", ziel = o.ziel?.(p);
    const L = Z.map((z) => ({ ...z, v: mittel(z.D.filter(ok).map((d) => f(X, d)).filter((v) => v !== null)) })), D = Z.flatMap((z) => z.D), E = D.filter((d) => !(o.voll && d === day())).map((d) => [d, f(X, d)]).filter((q) => q[1] !== null), mit = L.filter((q) => q.v !== null);
    if (!mit.length) return `<section class="card"><h2>${name}</h2><p>In diesem Zeitraum gibt es keine Daten.</p></section>`;
    const zeile = (a, b) => `<div class="kz"><span>${a}</span><b>${b}</b></div>`, w = (v) => num(v, o.d || 0) + (k === "tabl" ? " %" : ""); let g, t = "";
    if (k === "bp") { const l = D.flatMap((d) => X.von("bp", d)); g = B.bpChart(Z.map((z) => { const e = z.D.flatMap((d) => X.von("bp", d)); return e.length && { t: z.t, s: mittel(e.map((q) => +q.v1)), d: mittel(e.map((q) => +q.v2)) }; }).filter(Boolean)); if (st.n > 30) g = g.replace(">Tag</text>", `>${x}</text>`); t = zeile("Durchschnitt", `${num(mittel(l.map((e) => +e.v1)))} zu ${num(mittel(l.map((e) => +e.v2)))}`) + zeile("Gemessen", `${l.length} Mal an ${E.length} ${E.length === 1 ? "Tag" : "Tagen"}`) + zeile("Ab 135 oder 85", `${l.filter((e) => +e.v1 >= 135 || +e.v2 >= 85).length} von ${l.length}`); }
    else {
      g = o.linie ? B.line(mit.map((q) => ({ v: q.v, t: q.t, x: Date.parse(q.D[0]) })), { y: o.u, x, d: o.d }) : saeulen(p.id, L, { ...o, ziel, x });
      if (E.length) { const s = E.map((q) => q[1]), a = E.reduce((m, q) => (q[1] > m[1] ? q : m)), b = E.reduce((m, q) => (q[1] < m[1] ? q : m)); t = zeile("Durchschnitt am Tag", w(mittel(s))) + (E.length > 1 && a[1] !== b[1] ? zeile("Höchster Wert", `${w(a[1])} am ${kurz(a[0])}`) + zeile("Niedrigster Wert", `${w(b[1])} am ${kurz(b[0])}`) : "") + (ziel ? zeile("Ziel erreicht", `an ${s.filter((v) => v >= ziel).length} von ${E.length} Tagen`) : k === "tabl" ? zeile("Alles abgehakt", `an ${s.filter((v) => v >= 100).length} von ${E.length} Tagen`) + ((n) => (n ? zeile("Davon nachgetragen", `${num(n)} Haken`) : ""))(nachz(X, E.map((q) => q[0]))) : ""); }
    }
    return `<section class="card"><h2>${name}</h2>${g}${t ? `<div>${t}</div>` : ""}<p class="mut sm">${st.n > 30 ? `Jede${k === "bp" ? "r Balken" : o.linie ? "r Punkt" : " Säule"} ist der Durchschnitt ${st.n === 90 ? "einer Woche" : "eines Monats"}. ` : !o.linie && k !== "bp" ? "Tippe auf eine Säule, um den Tag zu öffnen. " : ""}${o.voll ? "Im Durchschnitt zählt heute noch nicht mit." : ""}</p></section>`;
  }

  /* ---------- Übliche Uhrzeiten und Übungen ---------- */
  function wann(X, D) {
    const p = X.p, R = [], q = (l, a) => l[Math.round((l.length - 1) * a)];
    const zeit = (n, L, plan) => { if (!L.length) return; L.sort((a, b) => a - b); R.push(`<div class="kz"><span>${n}${plan ? `<small>geplant ${esc(plan)}</small>` : ""}</span><div><b>${L.length > 1 ? "meist " : ""}${hm(q(L, 0.5))} Uhr</b><small>${L.length > 3 && q(L, 0.75) - q(L, 0.25) >= 5 ? `oft ${hm(q(L, 0.25))} bis ${hm(q(L, 0.75))}, ` : ""}an ${L.length} ${L.length === 1 ? "Tag" : "Tagen"}</small></div></div>`); };
    const erste = (t, f = () => true) => D.map((d) => { const l = X.von(t, d).filter(f).map((e) => minuten(d, e.ts)); return l.length ? Math.min(...l) : null; }).filter((v) => v !== null), hand = (e) => e.source !== "healthconnect";
    if (see(p, "tabletten")) for (const s of slots(p)) zeit(`Tabletten ${SLOT[s.k]}`, D.map((d) => { const l = X.von("tabl", d).filter((e) => !IJ.nachg(e) && (e.meta?.slot || e.ext_id.split(":")[2]) === s.k).map((e) => minuten(d, e.ts)); return l.length ? Math.max(...l) : null; }).filter((v) => v !== null), s.time);
    zeit("Blutdruck, erste Messung", erste("bp")); zeit("Übungen", erste("ex")); zeit("Spaziergang", erste("walk")); zeit("Rad, Garten, Schwimmen", erste("act")); zeit("Kopftraining", erste("quiz")); zeit("Stimmung eingetragen", erste("mood")); zeit("Gewogen", erste("weight", hand));
    return R.length ? `<section class="card"><h2>Übliche Uhrzeiten</h2><div class="kpi">${R.join("")}</div><p class="mut sm">Es zählt, wann etwas eingetragen oder abgehakt wurde. Nachgetragene Tabletten zählen hier nicht mit.</p></section>` : "";
  }
  function uebungen(X, D) {
    if (!see(X.p, "uebungen")) return ""; const n = {}; for (const d of D) for (const k of new Set(X.von("ex", d).map((e) => e.meta?.ex))) n[k] = (n[k] || 0) + 1; const l = Object.entries(n).sort((a, b) => b[1] - a[1]), m = l[0]?.[1];
    return l.length ? `<section class="card"><h2>Welche Übungen</h2>${l.map(([k, v]) => `<div class="du"><p class="dun"><span>${esc(exn(k))}</span><b>${v} ${v === 1 ? "Tag" : "Tage"}</b></p><div class="bar"><i style="width:${(v / m) * 100}%;background:${GR}"></i></div></div>`).join("")}</section>` : "";
  }
  /** Kurzfassung eines Tages für die Liste */
  function kurzTag(X, d) {
    const p = X.p, l = [], s = see(p, "bewegung") && M.steps[2](X, d), t = see(p, "tabletten") && slots(p).length && tabl(X, d), n = (k) => X.von(k, d).length, bp = X.von("bp", d), ex = new Set(X.von("ex", d).map((e) => e.meta?.ex)).size;
    if (s) l.push(`${num(s)} Schritte`); const mi = see(p, "bewegung") && M.min[2](X, d); if (mi) l.push(`${num(mi)} Min. Bewegung`); if (t) l.push(`Tabletten ${t[0]} von ${t[1]}`); if (ex) l.push(`${ex} ${ex === 1 ? "Übung" : "Übungen"}`); if (bp.length) l.push(`Blutdruck ${num(bp[0].v1)} zu ${num(bp[0].v2)}`); if (n("quiz")) l.push("Kopftraining"); if (n("treff")) l.push("Treffen"); if (n("dizzy")) l.push(X.von("dizzy", d).some((e) => e.meta?.art === "sturz") ? "Sturz" : "Schwindel"); if (n("pain")) l.push("Schmerzen");
    return l.join(", ");
  }
  const person = (id) => S.d.people.find((x) => x.id === +id) || S.d.people.find((x) => x.id === st.wer) || S.d.people[0];
  const privat = (p) => { const l = Object.keys(NAMEN).filter((a) => !see(p, a)); return l.length ? `<p class="mut sm">Privat und deshalb nicht dabei: ${esc(l.map((a) => NAMEN[a]).join(", "))}. Freigeben kann das nur ${esc(p.name)}.</p>` : ""; };
  V.statistik = (id) => {
    if (!isKid()) return V.heute(); // nur für das Kind
    const p = person(id); if (st.wer !== p.id) st.tage = 14; st.wer = p.id; const X = daten(p), K = Object.keys(M).filter((k) => da(X, k)), k = K.includes(st.was) ? st.was : K[0], D = teile(st.n).flatMap((z) => z.D), T = D.slice().reverse(), alle = Object.keys(X.T).length, w = (l, akt, a) => l.map(([v, t]) => `<button data-a="${a}" data-v="${v}" aria-pressed="${v === akt}">${t}</button>`).join("");
    return { tab: "aktivitaet", title: "Statistik", back: `aktivitaet/${p.id}`, html: `<div class="seg">${S.d.people.map((x) => `<button data-a="stwer" data-id="${x.id}" aria-pressed="${x.id === p.id}">${esc(x.name)}</button>`).join("")}</div>
      ${!alle ? `<section class="card"><p>Von ${esc(p.name)} gibt es noch keine Daten, die du sehen darfst.</p></section>` : `${kennzahlen(X)}<h2>Im Zeitverlauf</h2><div class="seg">${w([[7, "Woche"], [30, "Monat"], [90, "3 Monate"], [365, "Jahr"]], st.n, "stzeit")}</div>${K.length ? `<div class="chips stw">${w(K.map((q) => [q, M[q][0]]), k, "stwas")}</div>${verlauf(X, k)}` : ""}
      ${wann(X, D)}${uebungen(X, D)}<h2>Tag für Tag</h2><section class="card list">${T.slice(0, st.tage).map((d) => `<a class="row" href="#tag/${p.id}/${d}"><span><b>${d === day() ? "Heute" : d === day(-1) ? "Gestern" : dt(d, { weekday: "long", day: "numeric", month: "long" })}</b><small>${kurzTag(X, d) || "nichts eingetragen"}</small></span>${ic("next", 22, 2.6)}</a>`).join("")}</section>${T.length > st.tage ? '<button class="btn o" data-a="stmehr">Mehr Tage zeigen</button>' : ""}`}${see(p, "labor") || see(p, "blutdruck") ? `<a class="btn o" href="#tafel/${p.id}">Blutwerte und Messwerte als Tabelle</a>` : ""}${privat(p)}` };
  }; V.statistik.kid = true;
  A.stwer = async (d) => { IJ.go(`statistik/${d.id}`); }; A.stzeit = async (d) => { st.n = +d.v; st.tage = 14; render(true); }; A.stwas = async (d) => { st.was = d.v; render(true); }; A.stmehr = async () => { st.tage += 30; render(true); };

  /* ---------- Ein Tag im Detail ---------- */
  const GANG = {};
  /** Schritte je Stunde aus den Übertragungen des Handys. Jede Übertragung enthält die Tagessumme; der Zuwachs zählt zur Stunde der Übertragung. */
  function gang(l) { if (!l.length) return ""; const H = Array(24).fill(0); let v = 0; for (const [at, s] of l) if (s > v) { H[+at.slice(11, 13)] += s - v; v = s; } if (!v) return ""; const a = Math.min(6, H.findIndex(Boolean)), b = Math.max(21, 23 - [...H].reverse().findIndex(Boolean));
    return `<section class="card"><h2>Schritte über den Tag</h2>${saeulen(0, H.slice(a, b + 1).map((n, i) => ({ t: a + i, l: `${a + i} bis ${a + i + 1} Uhr`, v: n })), { u: "Schritte je Stunde", x: "Uhrzeit" })}<p class="mut sm">Ungefähr: Das Handy überträgt etwa alle 15 Minuten. War es länger ohne Verbindung, stehen die Schritte in der Stunde, in der sie ankamen.</p></section>`; }
  const zeigGang = (k, h) => { const o = $("#gang"); if (o?.dataset.k === k) o.innerHTML = h; };
  async function holGang(id, d) { const k = `${id}/${d}`; try { GANG[k] = gang((await api(`tagesgang&id=${id}&tag=${d}`)).liste); zeigGang(k, GANG[k]); } catch (e) { if (GANG[k] === undefined) zeigGang(k, `<section class="card yl"><p>Der Tagesverlauf der Schritte lässt sich gerade nicht laden. ${esc(e.message)}</p></section>`); } }
  const mz = (n, a, b) => `${num(n)} ${n === 1 ? a : b}`;
  /** Genauere Texte als in „Aktivität“, wo es mehr zu sagen gibt */
  const GENAU = {
    ex: (e) => `Übung: ${esc(B.EX[e.meta?.ex]?.[1] || "Übung")}${+e.v1 ? `, ${num(e.v1)} Sekunden` : ""}`, quiz: (e) => `Kopftraining: ${esc(SP[e.meta?.g] || "Runde")}${e.meta?.max ? `, ${num(e.v1)} von ${num(e.meta.max)} richtig` : ""}`, prot: (e) => `Eiweiß: ${esc(MAHL[e.meta?.m] || "Mahlzeit")}`,
    treff: (e) => `Unter Leuten: ${esc(e.meta?.wer || "Treffen")}`, frei: (e) => esc(FREI[e.meta?.w] || "Eigener Haken"), act: (e) => `${esc(e.meta?.art || "Rad, Garten oder Schwimmen")}, ${mz(+e.v1, "Minute", "Minuten")}`,
  };
  const ohneZeit = (e) => e.type === "lab" || /^(hc:(sleep|rest):|man:steps:|drink:|sleep:)/.test(e.ext_id || ""); // Tageswerte ohne echte Uhrzeit
  function ablauf(X, d) {
    const p = X.p, O = [], T = IJ.akT, add = (e, t, i, s = "") => O.push({ o: ohneZeit(e), at: e.ts, t, i, s });
    for (const e of X.tag(d)) { if (e.type === "tabl" || !T[e.type] || (e.type === "steps" && e.source === "healthconnect")) continue; add(e, GENAU[e.type]?.(e) || T[e.type][2]([{ v: [e.v1, e.v2, e.v3], m: e.meta || {} }]), T[e.type][1], IJ.akWeg[e.source] || "eingetragen"); }
    const q = eng(X, d); if (see(p, "tabletten")) for (const e of X.von("tabl", d)) { const [, , s, id] = e.ext_id.split(":"), n = id && pills(s, d, q).l.find((x) => x.id === id)?.name, nach = e.ts.slice(0, 10) > d; const na = IJ.nachg(e); O.push({ o: na, at: e.ts, i: "pill", t: `${n ? `${esc(n)} ` : "Tabletten "}${SLOT[s] || ""} abgehakt`, s: [na ? (e.source === "kind" ? "von dir nachgetragen" : "nachgetragen") : IJ.akWeg[e.source] || "eingetragen", nach ? "nach Mitternacht" : ""].filter(Boolean).join(", ") }); }
    for (const m of S.d.messages || []) if (m.from_uid === p.id && m.created.startsWith(d)) O.push({ at: m.created, i: "pen", t: m.photo ? "Foto an dich geschickt" : "Gruß an dich geschickt", s: "" });
    for (const s of S.d.stories || []) if (s.uid === p.id && s.created.startsWith(d)) O.push({ at: s.created, i: "mic", t: "Geschichte erzählt", s: "" });
    return O.sort((a, b) => (!!a.o !== !!b.o ? (a.o ? 1 : -1) : a.at < b.at ? -1 : 1)); // gleiche Tabletten-Zeilen zur selben Zeit bleiben einzeln, damit nichts fehlt
  }
  V.tag = (arg) => {
    if (!isKid()) return V.heute();
    const [id, x] = String(arg).split("/"), p = person(id), alt = day(-399), d = /^\d{4}-\d\d-\d\d$/.test(x || "") && !isNaN(Date.parse(x)) ? (x > day() ? day() : x < alt ? alt : x) : day(); st.wer = p.id;
    const X = daten(p), q = eng(X, d), z = (a, b, s) => `<div class="kz"><span>${a}</span><div><b>${b}</b>${s ? `<small>${s}</small>` : ""}</div></div>`, R = [], bew = see(p, "bewegung"), s = bew && M.steps[2](X, d), mi = bew ? M.min[2](X, d) : null, lang = Math.max(0, ...X.tag(d).map((e) => (e.type === "walk" ? +e.v1 : e.type === "steps" ? +e.meta?.langMin || 0 : 0))), t = see(p, "tabletten") && slots(p).length ? tabl(X, d) : null, jetzt = new Date().toTimeString().slice(0, 5);
    if (s) R.push(z("Schritte", num(s), `${num(s * 0.0007, 1)} km, ${s >= p.goals.steps ? "Ziel geschafft" : `Ziel ${num(p.goals.steps)}`}`)); if (mi !== null) R.push(z("Bewegung", mz(mi, "Minute", "Minuten"), mi >= (p.goals.tag || 45) ? "Tagesziel geschafft" : `Tagesziel ${num(p.goals.tag || 45)}`)); if (bew && lang) R.push(z("Längster Spaziergang", mz(lang, "Minute", "Minuten"))); if (t) R.push(z("Tabletten", `${t[0]} von ${t[1]} abgehakt`, ((n) => (n ? `davon ${n} nachgetragen` : ""))(nachz(X, [d]))));
    const offen = t ? slotsAm(q, d).flatMap((s) => { const P = pills(s.k, d, q); if (P.all || (d === day() && s.time > jetzt)) return []; const n = P.l.filter((y) => !y.e && y.name).map((y) => esc(y.name)); return [`${SLOT[s.k]}${n.length ? `: ${n.join(", ")}` : P.n ? `: ${P.total - P.n} von ${P.total}` : ""}`]; }) : [];
    const O = ablauf(X, d), k = `${p.id}/${d}`;
    return { tab: "aktivitaet", title: p.name, back: `statistik/${p.id}`, on: () => { const i = $("#tagd"); i.onchange = () => { if (i.value) IJ.go(`tag/${p.id}/${i.value}`); }; if (bew) holGang(p.id, d); }, html: `<h2>${d === day() ? "Heute, " : d === day(-1) ? "Gestern, " : ""}${dt(d, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</h2>
      <div class="tagn">${d > alt ? `<a class="btn o" href="#tag/${p.id}/${day(-1, d)}" aria-label="Tag davor">${ic("back", 22, 2.6)}</a>` : "<span></span>"}<input class="in" type="date" id="tagd" value="${d}" min="${alt}" max="${day()}" aria-label="Tag wählen">${d < day() ? `<a class="btn o" href="#tag/${p.id}/${day(1, d)}" aria-label="Tag danach">${ic("next", 22, 2.6)}</a>` : "<span></span>"}</div>
      ${R.length ? `<section class="card"><div class="kpi">${R.join("")}</div></section>` : ""}${offen.length ? `<section class="card yl"><p><b>Nicht abgehakt:</b> ${offen.join("; ")}</p></section>` : ""}
      <h2>Ablauf</h2>${O.length ? `<section class="card list">${O.map((r) => `<div class="ak"><time>${r.o ? "–" : uhr(r.at)}</time>${ic(r.i, 22, 2.2)}<span><b>${r.t}</b>${r.s ? `<small>${r.s}</small>` : ""}</span></div>`).join("")}</section>${O.some((r) => r.o) ? '<p class="mut sm">Ein Strich heißt: ohne echte Uhrzeit, zum Beispiel nachgetragen oder ein Wert für den ganzen Tag.</p>' : ""}` : '<section class="card"><p>Nichts eingetragen.</p></section>'}
      <div class="col" id="gang" data-k="${k}">${GANG[k] || ""}</div>${privat(p)}` };
  }; V.tag.kid = true;
})();
