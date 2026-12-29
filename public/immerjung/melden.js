/* Immerjung – Ansicht des Kindes: welche Meldungen über die Eltern kommen, und der Wochenbericht. Berechnet wird alles auf dem Server (api/melden.php). */
"use strict";
(() => {
  const { $, esc, dt, S, V, A, api, load, render } = IJ, { sw } = IJ.ui;
  const M = [["tabl", "Tabletten nach 3 Stunden", "wenn eine Zeit nicht abgehakt ist", "tabletten"], ["abend", "Tabletten am Abend", "ab 21 Uhr, was heute noch offen ist", "tabletten"], ["schritte", "Kaum Schritte", "ab 13 Uhr, weniger als ein Zehntel vom üblichen Tag", "bewegung"], ["daten", "Keine Daten vom Handy", "nach 24 Stunden ohne Übertragung", "bewegung"],
    ["trend", "Weniger Bewegung", "7 Tage mindestens 30 % unter den 4 Wochen davor", "bewegung"], ["druck", "Blutdruck mehrmals erhöht", "an 3 Tagen einer Woche ab 135 zu 85", "blutdruck"], ["gewicht", "Gewichtsabnahme", "3 % in vier Wochen oder 5 % im halben Jahr", "gewicht"], ["woche", "Wochenbericht", "sonntags ab 18 Uhr, auch was gut lief", ""]];
  const zu = (a) => { const l = a ? S.d.people.filter((p) => p.shares[a] !== 2).map((p) => esc(p.name)) : []; return l.length ? `. Nicht freigegeben von ${l.join(" und ")}` : ""; };
  IJ.meldenCard = () => { const an = S.d.melden || {}; return `<section class="card ${S.d.push ? "" : "yl"}"><h2>Deine Mitteilungen</h2><p>${S.d.push ? "Post, neue Geschichten, Hilferufe und Stürze kommen immer. Den Rest wählst du hier." : "<b>Noch aus.</b> Erst nach dem Einschalten kommen Meldungen auf dieses Handy."}</p><button class="btn ${S.d.push ? "o" : ""}" data-a="push">${S.d.push ? "Probe schicken" : "Einschalten"}</button></section>
    <section class="card list">${M.map(([k, t, s, a]) => sw(t, s + zu(a), an[k] !== false, `data-a="melden" data-k="${k}"`)).join("")}</section><a class="btn o" href="#bericht">Wochenbericht ansehen</a>`; };
  A.melden = async (d) => { await api("melden", { k: d.k, an: (S.d.melden || {})[d.k] === false }); await load(true); render(true); };
  const liste = (t, l) => (l.length ? `<h3>${t}</h3><ul style="margin:0;padding-left:1.2em">${l.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : "");
  const karte = (b) => `<section class="card"><h2>${esc(b.name)}</h2>${b.werte.length ? `<div>${b.werte.map(([t, v, n]) => `<div class="kz"><span>${esc(t)}</span><b>${esc(v)}${n ? `<br><small class="mut" style="font-weight:400">${esc(n)}</small>` : ""}</b></div>`).join("")}</div>` : "<p>In den letzten 7 Tagen gibt es keine freigegebenen Werte.</p>"}${liste("Das lief gut", b.gut)}${liste("Darauf achten", b.acht)}${b.privat.length ? `<p class="mut sm">Nicht freigegeben: ${b.privat.map(esc).join(", ")}.</p>` : ""}<a class="btn o" href="#statistik/${b.id}">Zur Statistik</a></section>`;
  V.bericht = () => ({ tab: "einrichten", title: "Wochenbericht", back: "einrichten", html: '<div id="wb" class="col"><p>Einen Moment …</p></div>', on: async () => {
    let h; try { const l = (await api("bericht")).liste, d = (x) => dt(x, { day: "numeric", month: "long" }); h = `<p class="mut">${d(l[0].von)} bis ${d(l[0].bis)}, verglichen mit den vier Wochen davor</p>${l.map(karte).join("")}<p class="mut sm">Kein Haken heißt nicht, dass die Tablette fehlt. Der Bericht ersetzt keinen Arzt.</p>`; } catch (e) { h = `<p>${esc(e.message)}</p>`; }
    if ($("#wb")) $("#wb").innerHTML = h;
  } }); V.bericht.kid = true;
})();
