/* Immerjung – Aktivität in der Ansicht des Kindes: was zuletzt eingetragen oder vom Handy übertragen wurde */
"use strict";
(() => {
  const { $, esc, day, num, dt, when, S, V, A, api, render, SLOT, ic } = IJ, { LAB } = ZET, MOOD = { 5: "Sehr gut", 4: "Gut", 3: "Geht so", 2: "Nicht so gut", 1: "Schlecht" };
  let wer = 0, art = "alle", mehr = 60; const HAT = {}; // letzter Stand je Person, damit beim Aktualisieren nichts flackert
  const nm = (x) => (Array.isArray(x) ? x[0] : x?.n) || "Übung", ein = (n, a, b) => `${num(n)} ${n === 1 ? a : b}`;
  /** Art => [Name im Überblick, Symbol, Text aus einem oder mehreren zusammengehörigen Einträgen] */
  const T = {
    tabl: ["Tabletten", "pill", (l) => `Tabletten ${SLOT[l[0].m.slot] || ""} abgehakt`], bp: ["Blutdruck", "bp", ([e]) => `Blutdruck ${num(e.v[0])} zu ${num(e.v[1])}${e.v[2] ? `, Puls ${num(e.v[2])}` : ""}`], hr: ["Puls", "bp", ([e]) => `Puls ${num(e.v[0])}`],
    weight: ["Gewicht", "file", ([e]) => `Gewicht ${num(e.v[0], 1)} kg`], steps: ["Schritte", "walk", ([e]) => `${num(e.v[0])} Schritte eingetragen`], walk: ["Spaziergang", "walk", ([e]) => `Spaziergang, ${ein(e.v[0], "Minute", "Minuten")}`], act: ["Sport und Garten", "bike", ([e]) => `Rad, Garten oder Schwimmen, ${ein(e.v[0], "Minute", "Minuten")}`],
    ex: ["Übungen", "users", (l) => (l.length > 1 ? `${l.length} Übungen: ` : "Übung: ") + [...new Set(l.map((e) => nm(B.EX[e.m.ex])))].map(esc).join(", ")], test: ["Stuhl-Test", "users", ([e]) => `Stuhl-Test: ${num(e.v[0])} Mal`], mood: ["Stimmung", "heart", ([e]) => `Stimmung: ${MOOD[e.v[0]] || "–"}`],
    call: ["Anruf", "heart", () => "Anruf abgehakt"], treff: ["Treffen", "cup", () => "Unter Leuten gewesen"], lab: ["Blutwerte", "file", (l) => (l.length > 1 ? `${l.length} Blutwerte` : `${LAB[l[0].m.w]?.n || "Blutwert"} ${num(l[0].v[0], LAB[l[0].m.w]?.d ?? 1)} ${LAB[l[0].m.w]?.u[0][0] || ""}`)],
    hear: ["Hörgerät", "tick", () => "Hörgerät getragen"], prot: ["Eiweiß", "tick", (l) => (l.length > 1 ? `${l.length} Eiweiß-Mahlzeiten` : "Eiweiß-Mahlzeit")], quiz: ["Kopftraining", "tick", (l) => `Kopftraining${l.length > 1 ? `, ${l.length} Runden` : ""}`], frei: ["Eigene Haken", "tick", (l) => (l.length > 1 ? `${l.length} eigene Haken` : "Eigener Haken")],
    sleep: ["Schlaf", "file", ([e]) => `Schlaf ${num(e.v[0], 1)} Stunden`], drink: ["Trinken", "drop", ([e]) => `${ein(e.v[0], "Glas", "Gläser")} getrunken`], pain: ["Schmerzen", "heart", ([e]) => `Schmerzen ${num(e.v[0])} von 10${e.m.ort ? `, ${esc(e.m.ort)}` : ""}`], dizzy: ["Schwindel", "heart", ([e]) => (e.m.art === "sturz" ? "Sturz eingetragen" : "Schwindel eingetragen")], sugar: ["Blutzucker", "drop", ([e]) => `Blutzucker ${num(e.v[0])} mg/dl`],
  };
  const WEG = { healthconnect: "automatisch vom Handy", foto: "per Foto", bluetooth: "vom Messgerät", push: "über die Erinnerung", mitteilung: "über die Erinnerung", kind: "von dir eingetragen", nachtrag: "nachgetragen" }, zusammen = new Set(["tabl", "ex", "lab", "prot", "quiz", "frei"]), uhr = (t) => t.slice(11, 16);
  const min = (a, b) => Math.abs(new Date(a) - new Date(b)) / 6e4;
  IJ.akT = T; IJ.akWeg = WEG; // auch für statistik.js
  /** Liste (neueste zuerst) zu Zeilen: { at, i: Symbol, t: Text, s: Zusatz, auto } */
  function zeilen(L) {
    const O = [];
    for (let i = 0; i < L.length; i++) {
      const e = L[i];
      if (e.k === "sync") { // gleiche Schrittzahl am Stück zusammenfassen
        let j = i; while (L[j + 1]?.k === "sync" && L[j + 1].s === e.s && L[j + 1].at.slice(0, 10) === e.at.slice(0, 10)) j++;
        const v = L.slice(j + 1).find((x) => x.k === "sync"), plus = v ? (v.at.slice(0, 10) === e.at.slice(0, 10) ? e.s - v.s : e.s) : 0, n = j - i + 1;
        O.push({ at: e.at, i: "sync", auto: true, t: plus > 0 ? `${num(plus)} Schritte dazu, jetzt ${num(e.s)}` : v ? `${num(e.s)} Schritte, nichts Neues` : `${num(e.s)} Schritte`, s: n > 1 ? `Google Fit, ${n} Mal übertragen seit ${uhr(L[j].at)} Uhr` : "Google Fit, automatisch übertragen" }); i = j; continue;
      }
      if (e.k === "weg") { O.push({ at: e.at, i: "pen", t: `${T[e.t]?.[0] || "Eintrag"} gelöscht`, s: e.ts ? `Eintrag vom ${dt(e.ts, { day: "numeric", month: "long" })}` : "" }); continue; }
      if (e.k === "gruss") { O.push({ at: e.at, i: "pen", t: e.foto ? "Foto an dich geschickt" : "Gruß an dich geschickt", s: "" }); continue; }
      if (e.k === "story") { O.push({ at: e.at, i: "mic", t: "Geschichte erzählt", s: "" }); continue; }
      if (e.k !== "neu" || !T[e.t]) continue;
      const g = [e]; if (zusammen.has(e.t)) while (L[i + 1]?.k === "neu" && L[i + 1].t === e.t && L[i + 1].q === e.q && L[i + 1].m.slot === e.m.slot && L[i + 1].ts?.slice(0, 10) === e.ts?.slice(0, 10) && min(L[i + 1].at, g[g.length - 1].at) < 15) g.push(L[++i]);
      const fuer = e.ts && (e.ts.slice(0, 10) !== e.at.slice(0, 10) ? `für ${dt(e.ts, { day: "numeric", month: "long", ...(e.ts.slice(0, 4) !== e.at.slice(0, 4) ? { year: "numeric" } : {}) })}` : ["bp", "hr", "weight"].includes(e.t) && min(e.ts, e.at) > 10 ? `gemessen um ${uhr(e.ts)} Uhr` : "");
      O.push({ at: e.at, i: T[e.t][1], auto: e.q === "healthconnect", t: T[e.t][2](g), s: [e.t === "tabl" && e.q === "kind" ? "von dir nachgetragen" : WEG[e.q] || "eingetragen", fuer].filter(Boolean).join(", ") });
    }
    return O;
  }
  const tag = (d) => (d === day() ? "Heute" : d === day(-1) ? "Gestern" : dt(d, { weekday: "long", day: "numeric", month: "long" }));
  function inhalt(p) {
    const H = HAT[p.id]; if (!H) return '<section class="card"><p>Einen Moment …</p></section>'; if (H.err) return `<section class="card yl"><p>${esc(H.err)}</p><button class="btn o" data-a="aknoch">Noch einmal versuchen</button></section>`;
    const d = p.device, z = (a, b, w) => `<div class="kz${w ? " w" : ""}"><span>${a}</span><b>${b}</b></div>`, neu = {}; for (const e of H.liste) { const k = e.k === "neu" ? T[e.t]?.[0] : e.k === "sync" ? "Schritte" : ""; if (k && !neu[k]) neu[k] = e.at; }
    const alt = d?.last && Date.now() - new Date(d.last) > 2 * 36e5, R = zeilen(H.liste).filter((r) => art === "alle" || (art === "auto") === !!r.auto), Z = R.slice(0, mehr); let l = "";
    return `<section class="card"><h2>Stand</h2><div>${z("App zuletzt benutzt", p.seen ? when(p.seen) : "noch nie")}${d ? z("Google Fit übertragen", !d.active ? "nicht verbunden" : d.last ? when(d.last) : "noch nie", !d.active || alt) + (d.active && d.app ? z("Überträgt im Hintergrund", d.app.bg && d.app.akku ? "ja" : "eingeschränkt", !(d.app.bg && d.app.akku)) + z("Zusatz-App", +d.app.v >= 13 ? "aktuell" : "ältere Version") : "") : ""}${z("Sturz-Alarm", p.sturz ? "an" : "aus")}</div></section>
      ${Object.keys(neu).length ? `<section class="card"><h2>Zuletzt je Bereich</h2><div>${Object.entries(neu).sort((a, b) => (a[1] < b[1] ? 1 : -1)).map(([k, t]) => z(k, when(t))).join("")}</div></section>` : ""}
      <div class="seg">${[["alle", "Alles"], ["hand", "Eingaben"], ["auto", "Automatisch"]].map(([k, t]) => `<button data-a="akart" data-k="${k}" aria-pressed="${art === k}">${t}</button>`).join("")}</div>
      ${Z.length ? Z.map((r, i) => { const t = r.at.slice(0, 10), a = t !== l ? `${i ? "</section>" : ""}<h3 class="akt"><a href="#tag/${p.id}/${t}">${tag(t)}</a></h3><section class="card list">` : ""; l = t; return `${a}<div class="ak"><time>${uhr(r.at)}</time>${ic(r.i, 22, 2.2)}<span><b>${r.t}</b>${r.s ? `<small>${r.s}</small>` : ""}</span></div>`; }).join("") + "</section>" : `<section class="card"><p>${art === "auto" ? "Noch keine Übertragung aufgezeichnet." : "In den letzten 14 Tagen nichts."}</p></section>`}
      ${R.length > Z.length ? '<button class="btn o" data-a="akmehr">Ältere zeigen</button>' : ""}<p class="mut sm">Letzte 14 Tage. Übertragungen werden seit dem 28. Dezember aufgezeichnet.${H.privat.length ? ` Privat und deshalb nicht dabei: ${esc(H.privat.join(", "))}.` : ""}</p>`;
  }
  const zeig = (id) => { const o = $("#akt"), p = S.d?.people.find((x) => x.id === id); if (o && p && wer === id) o.innerHTML = inhalt(p); };
  async function hol(id) { try { HAT[id] = await api(`protokoll&id=${id}`); } catch (e) { if (!HAT[id] || HAT[id].err) HAT[id] = { err: e.message }; } zeig(id); }
  V.aktivitaet = (id) => { const P = S.d.people, p = P.find((x) => x.id === +id) || P.find((x) => x.id === wer) || P[0]; if (wer !== p.id) mehr = 60; wer = p.id;
    return { tab: "aktivitaet", title: "Aktivität", on: () => { hol(p.id); }, html: `<div class="seg">${P.map((x) => `<button data-a="akwer" data-id="${x.id}" aria-pressed="${x.id === p.id}">${esc(x.name)}</button>`).join("")}</div><a class="btn" href="#statistik/${p.id}">${ic("file", 26)}Statistik und Zeitverlauf</a><div class="col" id="akt">${inhalt(p)}</div>` }; }; V.aktivitaet.kid = true;
  A.akwer = async (d) => { IJ.go(`aktivitaet/${d.id}`); }; A.akart = async (d) => { art = d.k; mehr = 60; zeig(wer); }; A.akmehr = async () => { mehr += 100; zeig(wer); }; A.aknoch = async () => { delete HAT[wer]; zeig(wer); await hol(wer); };
})();
