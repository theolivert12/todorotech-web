/* Immerjung – Schritte und Kilometer: Tag, Woche, Monat, Jahr und anschauliche Vergleiche ab Stuttgart */
"use strict";
(() => {
  const { esc, day, num, dt, when, S, V, me, isKid, stepsOf, ic } = IJ, M = 0.0007; // 70 cm je Schritt, wie beim gemeinsamen Ziel
  // Luftlinie wird aus den Koordinaten berechnet, Start ist der Stuttgarter Hauptbahnhof
  const O = [48.784, 9.1819], rad = Math.PI / 180, luft = (a, b) => { const x = Math.sin(((a - O[0]) * rad) / 2) ** 2 + Math.cos(O[0] * rad) * Math.cos(a * rad) * Math.sin(((b - O[1]) * rad) / 2) ** 2; return 12742 * Math.asin(Math.sqrt(x)); };
  const ORT = [["Bad Cannstatt", 48.8003, 9.217], ["Fellbach", 48.8086, 9.2747], ["Esslingen", 48.7406, 9.3108], ["Ludwigsburg", 48.8975, 9.1922], ["Böblingen", 48.6856, 9.0153], ["Kirchheim unter Teck", 48.6468, 9.4511], ["Tübingen", 48.5216, 9.0576], ["Pforzheim", 48.8922, 8.6946], ["Heilbronn", 49.1427, 9.2109], ["Karlsruhe", 49.0069, 8.4037], ["Ulm", 48.4011, 9.9876], ["Heidelberg", 49.3988, 8.6724], ["Straßburg", 48.5734, 7.7521], ["Konstanz am Bodensee", 47.6603, 9.1758], ["Frankfurt", 50.1109, 8.6821], ["Zürich", 47.3769, 8.5417], ["München", 48.1374, 11.5755], ["Innsbruck", 47.2692, 11.4041], ["Köln", 50.9375, 6.9603], ["Salzburg", 47.8095, 13.055], ["Mailand", 45.4642, 9.19], ["Prag", 50.0755, 14.4378], ["Venedig", 45.4408, 12.3155], ["Paris", 48.8566, 2.3522], ["Berlin", 52.52, 13.405], ["Hamburg", 53.5511, 9.9937], ["Breslau", 51.1079, 17.0385], ["Krakau", 50.0647, 19.945], ["Rom", 41.9028, 12.4964], ["Warschau", 52.2297, 21.0122], ["Barcelona", 41.3874, 2.1686], ["Stockholm", 59.3293, 18.0686], ["Athen", 37.9838, 23.7275], ["Lissabon", 38.7223, -9.1393], ["Reykjavik auf Island", 64.1466, -21.9426]].map(([n, a, b]) => [n, luft(a, b)]).sort((a, b) => a[1] - b[1]);
  const kmOf = (s) => s * M, km = (s) => { const k = kmOf(s); return `${num(k, k < 100 ? 1 : 0)} km`; };
  /** Wie weit ist das? */
  const wieweit = (s) => { const k = kmOf(s), o = ORT.filter((x) => x[1] <= k).pop(); if (o) return `So weit wie von Stuttgart nach ${o[0]}`; const r = Math.round(k / 0.4), f = Math.floor(k / 0.105); return k >= 0.8 ? `So weit wie ${r} Runden im Stadion` : f >= 2 ? `So lang wie ${f} Fußballfelder` : ""; };
  const naechster = (s) => { const k = kmOf(s), i = ORT.findIndex((x) => x[1] > k); if (i < 0) return null; const a = i ? ORT[i - 1][1] : 0; return { n: ORT[i][0], rest: ORT[i][1] - k, q: Math.max(3, Math.round(((k - a) / (ORT[i][1] - a)) * 100)) }; };
  /** Summen; frühere Tage des Jahres zählt der Server, heute kommt aus der App (auch ohne Internet) */
  function sums(p) {
    const t = stepsOf(p), w = (new Date().getDay() + 6) % 7, W = Array.from({ length: w + 1 }, (_, i) => stepsOf(p, day(i - w))), y = day().slice(0, 4), m = day().slice(0, 7), G = p.gang || {}, mo = {}, n = {};
    for (const [k, [s, d]] of Object.entries(G)) { mo[k] = +s; n[k] = +d; } if (t) { mo[m] = (mo[m] || 0) + t; n[m] = (n[m] || 0) + 1; }
    const K = Object.keys(mo).filter((k) => k.startsWith(y)).sort(), add = (o) => K.reduce((a, k) => a + o[k], 0);
    return { tag: [t, 1], woche: [W.reduce((a, x) => a + x, 0), W.filter(Boolean).length], monat: [mo[m] || 0, n[m] || 0], jahr: [add(mo), add(n)], mo, K, y, von: p.gang_von };
  }
  const bar = (q) => `<span class="bar" role="img" aria-label="${q} Prozent vom Ziel"><i style="width:${q}%"></i></span>`, pct = (s, z) => Math.min(100, Math.round((s / z) * 100));
  /** Was fehlt noch, damit die Schritte von allein kommen? "" = alles gut */
  IJ.handyStand = (p) => { const d = p.device || {}; if (!d.active || !d.last) return ""; return !d.app ? "neu" : !d.app.bg ? "bg" : !d.app.akku ? "akku" : ""; };
  const alt = (d) => d?.active && d.last && Date.now() - new Date(d.last) > 3 * 36e5;
  /** Große Karte auf „Heute“ */
  IJ.stepCard = (m) => {
    const X = sums(m), s = X.tag[0], z = m.goals.steps, v = m.device || {}, by = s > 0, w = wieweit(s);
    return `<section class="sk"><a href="#${v.active || by ? "schritte" : "handy"}"><span class="skh">${ic("walk", 34)}Schritte heute</span><span class="skn big"><b>${num(s)}</b>${s ? `<span>${km(s)}</span>` : ""}</span>${bar(pct(s, z))}<span>${s >= z ? `Ziel von ${num(z)} geschafft!` : v.active || by ? `noch ${num(z - s)} bis ${num(z)}` : "Hier tippen und das Handy verbinden"}</span>${w ? `<b class="skw">${w}</b>` : ""}</a>${IJ.partnerSchritte(s)}${X.jahr[0] > s ? `<a href="#schritte"><span class="skn"><span>Dieses Jahr</span><b class="skj">${km(X.jahr[0])}</b></span></a>` : ""}${IJ.handyStand(m) ? `<a href="#handy"><span class="skn"><span>${IJ.handyStand(m) === "neu" ? "Zusatz-App erneuern" : "Automatisch übertragen einschalten"}</span>${ic("next", 26, 2.6)}</span></a>` : ""}</section>`;
  };
  /** Beide Eltern in der Ansicht des Kindes */
  /** Auf „Heute“ der Eltern: die Schritte des anderen, zum Anspornen. Nur wenn er seine Bewegung teilt. */
  IJ.partnerSchritte = (ich) => { const p = IJ.partner(); if (!p || !(p.shares?.bewegung >= 1)) return ""; const s = stepsOf(p), z = p.goals.steps, n = esc(p.name), u = Math.abs(s - ich), min = Math.max(1, Math.round(u / 100));
    const t = !s && !ich ? "Wer geht heute zuerst los?" : !s ? `${n} hat heute noch keine Schritte.` : s === ich ? "Gleichstand! Wer legt nach?" : s > ich ? `${n} liegt ${num(u)} Schritte vorn. ${min <= 90 ? `Das holst du mit etwa ${min} ${min === 1 ? "Minute" : "Minuten"} Gehen auf.` : "Jeder Schritt zählt!"}` : `Du liegst ${num(u)} Schritte vorn!`;
    return `<a href="#zuzweit"><span class="skn"><span>${n} heute</span><b>${num(s)}</b></span>${bar(pct(s, z))}<span>${t}</span></a>`; };
  IJ.stepCards = (L) => (L.length ? `<section class="sk"><span class="skh">${ic("walk", 34)}Schritte heute</span>${L.map((p) => { const s = stepsOf(p), z = p.goals.steps, w = wieweit(s); return `<a href="#schritte/${p.id}"><span class="skn"><span>${esc(p.name)}</span><b>${num(s)}</b></span>${bar(pct(s, z))}<small>${s ? `${km(s)}, ` : ""}${s >= z ? `Ziel von ${num(z)} geschafft!` : `Ziel ${num(z)}`}${w ? `<br>${w}` : ""}${alt(p.device) ? `<br>Zuletzt übertragen: ${when(p.device.last)}` : ""}</small></a>`; }).join("")}</section>` : "");
  IJ.stepLine = (p) => { const X = sums(p); return `Heute ${km(X.tag[0])}, dieses Jahr ${km(X.jahr[0])}`; };
  V.schritte = (id) => {
    const p = isKid() ? S.d.people.find((x) => x.id === +id) : me(); if (!p || (isKid() && p.shares.bewegung !== 2)) return V[isKid() ? "kind_heute" : "heute"]();
    const X = sums(p), N = naechster(X.jahr[0]), W = Array.from({ length: 7 }, (_, i) => day(i - 6)), d = p.device || {}, mn = (k) => dt(k + "-15", { month: "long" });
    const box = (t, [s, n], a) => `<section class="card"><div class="skn"><h2>${t}</h2><b class="n1">${km(s)}</b></div><p>${num(s)} Schritte${a && n > 1 ? `, im Schnitt ${num(Math.round(s / n / 10) * 10)} am Tag` : ""}</p>${wieweit(s) ? `<p><b>${wieweit(s)}</b></p>` : ""}</section>`;
    const hs = IJ.handyStand(p), hilf = isKid() && p.device ? `<section class="card ${hs || alt(d) || !d.active ? "yl" : ""}"><h2>Übertragung vom Handy</h2><p>${!d.active ? `${esc(p.name)} hat die Zusatz-App noch nicht verbunden.` : !d.last ? "Verbunden, aber es kam noch nichts an." : `Zuletzt ${when(d.last)}.`}</p>${hs === "neu" ? "<p><b>Die Zusatz-App ist veraltet.</b> In Immerjung auf „Zusatz-App erneuern“ tippen und die neue Version über die alte installieren.</p>" : hs === "bg" ? "<p><b>Im Hintergrund nicht erlaubt.</b> Die App „Immerjung Schritte“ öffnen und auf „Auch im Hintergrund erlauben“ tippen.</p>" : hs === "akku" ? "<p><b>Android kann die Übertragung anhalten.</b> Die App „Immerjung Schritte“ öffnen und die Akku-Frage zulassen.</p>" : alt(d) ? "<p>Das ist schon länger her. Ist das Handy an und im Internet? Sonst einmal die App „Immerjung Schritte“ öffnen.</p>" : ""}</section>` : "";
    return { tab: isKid() ? "heute" : "bewegen", title: isKid() ? `Schritte ${p.name}` : "Schritte und Kilometer", back: isKid() ? `person/${p.id}` : "bewegen", html: `
      ${hilf}${N ? `<section class="card g"><p>Nächstes Ziel in diesem Jahr</p><h2 style="font-size:1.8rem">${N.n}</h2><div class="bar"><i style="width:${N.q}%"></i></div><p>Noch ${num(N.rest, N.rest < 100 ? 1 : 0)} km.</p></section>` : ""}
      ${[["Heute", X.tag], ["Diese Woche", X.woche, 1], [mn(day().slice(0, 7)), X.monat, 1], [`Jahr ${X.y}`, X.jahr, 1]].filter((b, i, l) => !i || b[1][0] > l[i - 1][1][0]).map((b) => box(...b)).join("")}${X.jahr[0] === X.tag[0] ? '<p class="mut">Woche, Monat und Jahr kommen dazu, sobald mehr Tage gezählt sind.</p>' : ""}
      <section class="card"><h2>Letzte 7 Tage</h2>${B.bars(W.map((x) => dt(x, { weekday: "short" }).slice(0, 2)), [{ c: "#1F5B3F", v: W.map((x) => stepsOf(p, x)) }], "Schritte", 1000, { ziel: p.goals?.steps })}</section>
      ${X.K.length > 1 ? `<section class="card list">${X.K.slice().reverse().map((k) => `<div class="row"><span><b>${mn(k)}</b><small>${num(X.mo[k])} Schritte</small></span><b>${km(X.mo[k])}</b></div>`).join("")}</section>` : ""}
      <p class="mut sm">${X.von ? `Gezählt seit ${dt(X.von, { day: "numeric", month: "long", year: "numeric" })}. ` : ""}Gerechnet mit 70 cm je Schritt. Entfernungen sind Luftlinie ab Stuttgart Hauptbahnhof.${d.last ? ` Letzte Übertragung vom Handy: ${when(d.last)}.` : ""}</p>${isKid() || d.active ? "" : `<a class="btn o" href="#handy">${ic("phone", 28)}Schritte automatisch zählen</a>`}` };
  };
  V.schritte.kid = true;
})();
