/* Immerjung – Hilfe rufen: Knopf für die Eltern, Alarmkarte für das Kind. Der Sturz-Alarm selbst läuft in der Zusatz-App. */
"use strict";
(() => {
  const { $, esc, when, rid, S, V, A, F, api, me, isKid, load, render, toast, go, ic } = IJ; let H = null; // laufender Hilferuf { id, st, t, iv }
  const K = () => S.d.child || {}, tel = () => (K().tel ? `<a class="btn big" href="tel:${esc(K().tel)}">${ic("phone", 32)}${esc(K().name)} anrufen</a>` : ""), n112 = `<a class="btn r big" href="tel:112">${ic("phone", 32)}112 anrufen</a>`;
  const bild = () => {
    const k = esc(K().name || "Dein Kind");
    if (H.st === "zahl") return `<section class="card r c"><h2 style="font-size:1.8rem">${k} wird benachrichtigt</h2><p class="n1" style="font-size:5rem" role="timer">${H.t}</p></section><button class="btn o big" data-a="hstop">Abbrechen</button>${n112}`;
    if (H.st === "sende") return `<section class="card g c"><h2>Nachricht wird gesendet …</h2></section>${n112}`;
    if (H.st === "weg") return `<section class="card g"><h2 style="font-size:1.7rem">${H.ges ? `${k} weiß Bescheid` : `Nachricht an ${k} ist raus`}</h2><p>${H.ges ? "Hilfe ist unterwegs oder ruft gleich an." : "Bleib ruhig. Sobald sie gelesen ist, steht es hier."}</p></section>${tel()}${n112}<button class="btn o" data-a="hgut">Doch alles gut</button>`;
    return `<section class="card r"><h2>Die Nachricht kam nicht an</h2><p>${esc(H.err || "")} Bitte ruf an.</p></section>${tel()}${n112}<button class="btn o" data-a="hneu">Noch einmal versuchen</button>`;
  };
  const neu = () => { const o = $("#hf"); if (o) o.innerHTML = bild(); };
  async function sende() {
    const h = H; h.st = "sende"; neu(); let r;
    try { r = await api("alarm", { id: h.id, art: "hilfe" }); } catch (e) { if (H === h) { h.st = "fehler"; h.err = "Kein Internet."; neu(); } return; }
    if (H !== h) return; if (!r.sent && !r.stumm) { h.st = "fehler"; h.err = `${K().name || "Dein Kind"} hat keine Mitteilungen eingeschaltet.`; return neu(); }
    h.st = "weg"; h.ges = r.gesehen; if (navigator.vibrate) navigator.vibrate([80, 60, 80]); neu();
    let i = 0; h.iv = setInterval(async () => { if (H !== h) return clearInterval(h.iv); i++; try { await load(true); const a = me().alarm; if (a?.id === h.id && a.gesehen && !h.ges) { h.ges = true; neu(); } if (!h.ges && i % 12 === 0) await api("alarm", { id: h.id, art: "hilfe" }); } catch (e) { /* nächster Versuch */ } if (i > 90) clearInterval(h.iv); }, 10000);
  }
  const zahl = () => { H.st = "zahl"; H.t = 5; clearInterval(H.iv); const h = H; h.iv = setInterval(() => { if (H !== h) return clearInterval(h.iv); if (--h.t <= 0) { clearInterval(h.iv); sende(); } else neu(); }, 1000); };
  V.hilfe = () => { const a = me().alarm, lauf = a && ["hilfe", "keine"].includes(a.art) && Date.now() - new Date(a.at) < 6e5; H = { id: "app:" + rid(), st: "zahl", t: 5 }; const my = H; if (lauf) { H.id = a.id; H.st = "weg"; H.ges = !!a.gesehen; } else zahl(); return { bare: true, title: "Hilfe rufen", back: "heute", busy: () => H === my, leave: () => { clearInterval(my.iv); if (H === my) H = null; }, html: `<div class="col" id="hf">${bild()}</div><p class="mut">Bei Lebensgefahr, Brustschmerz, Atemnot oder Lähmung immer zuerst die 112 rufen. Immerjung ist kein Notruf.</p>` }; };
  A.hstop = async () => { clearInterval(H?.iv); go("heute"); };
  A.hneu = async () => sende();
  A.hgut = async () => { const h = H; await api("alarm", { id: h.id, art: "ok" }); clearInterval(h.iv); toast("Schön, dass alles gut ist"); go("heute"); };
  IJ.hilfeBtn = () => (S.d.child ? `<a class="btn r" href="#hilfe">${ic("phone", 30)}Hilfe rufen</a>` : "");

  /* Kind: Alarm ganz oben im Überblick */
  IJ.alarmCard = () => S.d.people.filter((p) => p.alarm && Date.now() - new Date(p.alarm.zuletzt || p.alarm.at) < (["ok", "probe"].includes(p.alarm.art) ? 36e5 : 432e5)).map((p) => { const a = p.alarm, n = esc(p.name), T = { moeglich: ["r", `Möglicher Sturz: ${n}`, "Das Handy hat einen harten Aufprall bemerkt und fragt gerade nach."], keine: ["r", `${n} antwortet nicht`, "Nach einem möglichen Sturz kam keine Antwort. <b>Ruf sofort an.</b> Wenn du niemanden erreichst und dir Sorgen machst: 112."], hilfe: ["r", `${n} braucht Hilfe`, "<b>Ruf sofort an.</b> Wenn du niemanden erreichst: 112."], ok: ["b", `${n} geht es gut`, "Nach dem Alarm auf „Mir geht es gut“ getippt."], probe: ["b", `Probe-Alarm von ${n}`, "Der Alarm kommt bei dir an. Es ist nichts passiert."] }[a.art]; if (!T) return "";
    return `<section class="card ${T[0]}" role="alert"><h2>${T[1]}</h2><p>${T[2]}</p><p class="mut sm">${when(a.at)}</p>${T[0] === "r" ? (a.gesehen ? `<p><b>Du hast dich gemeldet</b> (${when(a.gesehen)}).</p>` : `<button class="btn r" data-a="gesehen" data-id="${p.id}">Ich kümmere mich</button>`) : ""}</section>`; }).join("");
  A.gesehen = async (d) => { await api("alarm_gesehen", { id: +d.id }); await load(true); toast("Bescheid gegeben"); render(true); };
  IJ.sturzCard = () => `<section class="card"><h2>Hilfe und Sturz-Alarm</h2>${S.d.people.map((p) => `<div class="row" style="min-height:52px"><span>${esc(p.name)}</span><b style="text-align:right">${p.sturz ? "Sturz-Alarm an" : "Sturz-Alarm aus"}</b></div>`).join("")}<p>Einschalten können ihn nur deine Eltern selbst, in der App „Immerjung Schritte“. Der Hilfe-Knopf steht auf ihrer Startseite.</p>${S.d.push ? "" : '<p class="card r"><b>Deine Mitteilungen sind aus.</b> So erreicht dich kein Alarm. Bitte unten einschalten.</p>'}<form data-f="tel" class="col"><label class="f">Deine Handynummer<small>für den Knopf „Anrufen“</small><input class="in" type="tel" name="tel" autocomplete="tel" value="${esc(K().tel || "")}" placeholder="0171 …"></label><button class="btn o">Speichern</button></form><p class="mut sm">Verlass dich nicht nur darauf: Liegt das Handy woanders, ist leer oder ohne Internet, kommt kein Alarm.</p></section>`;
  F.tel = async (d) => { await api("tel", { tel: d.tel }); await load(true); toast("Gespeichert"); render(true); };
})();
