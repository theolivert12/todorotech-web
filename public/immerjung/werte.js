/* Immerjung – Messwerte in der Ansicht des Kindes: Blutdruck, Puls, Blutwerte. Freigeben können nur die Eltern selbst. */
"use strict";
(() => {
  const { esc, day, num, dt, when, S, V, A, api, load, render, toast, me, partner } = IJ, NAME = { blutdruck: "Blutdruck und Puls", labor: "Blutwerte" }, avg = (l) => Math.round(l.reduce((a, x) => a + +x, 0) / l.length);
  const names = (a) => (a.length > 1 ? "Blutdruck, Puls und Blutwerte" : NAME[a[0]]);
  let alle = 0;
  V.werte = (id) => {
    const p = S.d.people.find((x) => x.id === +id); if (!p) return V.kind_heute();
    const see = (a) => p.shares[a] === 2, zu = Object.keys(NAME).filter((a) => !see(a)), bp = p.entries.filter((e) => e.type === "bp"), hr = p.entries.filter((e) => e.type === "hr"), pu = [...bp.filter((e) => e.v3).map((e) => ({ ts: e.ts, v: +e.v3 })), ...hr.map((e) => ({ ts: e.ts, v: +e.v1 }))].sort((a, b) => (a.ts < b.ts ? -1 : 1)), l7 = pu.filter((e) => e.ts >= day(-6)), L = bp.slice(0, alle === p.id ? bp.length : 7), b = p.bitte, lab = see("labor") ? IJ.labCard(p) : "";
    return { tab: "heute", title: `Werte ${p.name}`, back: `person/${p.id}`, leave: () => { alle = 0; }, html: `
      ${zu.length ? `<section class="card yl"><h2>${names(zu)}: noch privat</h2><p>${esc(p.name)} entscheidet selbst, was du siehst.</p>${b?.offen && b.heute ? "<p><b>Du hast gefragt.</b> Die Frage steht jetzt auf der Startseite. Ruf sonst kurz an.</p>" : b?.heute ? "<p>Heute hast du schon gefragt. Morgen geht es wieder.</p>" : `<button class="btn" data-a="bitte" data-id="${p.id}">Um Freigabe bitten</button>`}</section>` : ""}
      ${zu.length < 2 && (bp.length || pu.length || lab) ? `<a class="btn" href="#tafel/${p.id}">Alle Werte im Zeitverlauf</a>` : ""}
      ${zu.length < 2 && (bp.length || pu.length || lab) ? `<button class="btn o" data-a="wpdf" data-id="${p.id}">Als PDF speichern oder schicken</button>` : ""}
      ${!see("blutdruck") ? "" : !bp.length && !pu.length ? '<section class="card"><h2>Blutdruck und Puls</h2><p>Noch nichts gemessen.</p></section>' : `
      ${bp[0] ? `<section class="card g"><p>Zuletzt: ${when(bp[0].ts)}</p><p style="font-size:2.6rem;font-weight:700;line-height:1.1">${num(bp[0].v1)} zu ${num(bp[0].v2)}</p>${bp[0].v3 ? `<p style="font-size:1.4rem"><b>Puls ${num(bp[0].v3)}</b></p>` : ""}</section>` : ""}
      ${IJ.bpCard(p).replace("Deine letzten", "Letzte").replace("wenn dein Arzt", "wenn der Arzt")}
      ${pu.length ? `<section class="card"><h2>Puls: zuletzt ${num(pu[pu.length - 1].v)}</h2>${pu.length > 1 ? B.line(pu.slice(-14).map((e) => ({ v: e.v, t: dt(e.ts, { day: "numeric", month: "numeric" }), x: Date.parse(e.ts) })), { y: "Schläge pro Minute" }) : ""}${l7.length > 2 ? `<p>Durchschnitt der letzten 7 Tage: <b>${avg(l7.map((e) => e.v))}</b>.</p>` : ""}</section>` : ""}
      ${bp.length ? `<section class="card list"><h2 style="padding-top:12px">Einzelne Messungen</h2>${L.map((e) => `<div class="row"><span><b>${num(e.v1)} zu ${num(e.v2)}</b><small>${when(e.ts)}</small></span><b>${e.v3 ? `Puls ${num(e.v3)}` : ""}</b></div>`).join("")}</section>${bp.length > L.length ? `<button class="btn o" data-a="wmehr" data-id="${p.id}">Alle ${bp.length} Messungen zeigen</button>` : ""}` : ""}`}
      ${!see("labor") ? "" : `<h2>Blutwerte</h2>${lab || '<section class="card"><p>Noch nichts eingetragen.</p></section>'}${p.help ? `<a class="btn" href="#laborblatt/${p.id}">${IJ.ic("cam", 30)}Laborzettel eintragen</a>` : `<p class="mut">Laborzettel kannst du eintragen, sobald ${esc(p.name)} dir in den eigenen Einstellungen das Einrichten erlaubt.</p>`}`}` };
  }; V.werte.kid = true;
  A.wpdf = async (d) => { const p = S.d.people.find((x) => x.id === +d.id), n = await IJ.ask("Welcher Zeitraum?", "Das PDF enthält Blutdruck, Puls, Tabletten und Blutwerte, soweit sie für dich freigegeben sind.", [["30", "1 Monat"], ["90", "3 Monate"], ["365", "1 Jahr"], ["", "Abbrechen", "o"]]); if (n) await IJ.makePdf(p, +n); };
  A.wmehr = async (d) => { alle = +d.id; render(true); };
  A.bitte = async (d) => { await api("bitte", { id: +d.id }); await load(true); toast("Deine Frage ist angekommen"); render(true); };
  /** Karte auf „Heute“ der Eltern */
  IJ.bitteCard = (m) => { const b = m.bitte; if (!b?.offen) return ""; const a = b.a.filter((k) => NAME[k] && m.shares[k] < 2); if (!a.length) return ""; const c = esc(S.d.child?.name || "Dein Kind"), p = partner();
    return `<section class="card yl"><h2>${c} möchte deine Werte sehen</h2><p><b>${names(a)}.</b>${p ? ` Bei Ja kann auch ${esc(p.name)} sie sehen.` : ""} Du kannst es jederzeit in den Einstellungen ändern.</p><button class="btn" data-a="bitteja" data-k="${a.join(",")}">Ja, zeigen</button>${a.length > 1 ? a.map((k) => `<button class="btn o" data-a="bitteja" data-k="${k}">Nur ${NAME[k]}</button>`).join("") : ""}<button class="btn o" data-a="bitteja" data-k="">Nein, privat lassen</button></section>`; };
  A.bitteja = async (d) => { const ja = d.k ? d.k.split(",") : []; await api("bitte_antwort", { ja }); await load(true); toast(ja.length ? "Freigegeben" : "Bleibt privat"); render(true); };
})();
