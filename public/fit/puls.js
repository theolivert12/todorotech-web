/* Todorotech Fit – Nachtpuls (#nachtpuls): Langzeit-Pulsmessung mit Bluetooth-Brustgurt.
   Gemessen wird in der Android-App (Ausgabe „fit“, PulsService.kt), weil der Browser bei ausgeschaltetem Bildschirm anhält.
   Eintrag: type hr, meta.context "nacht", v1 = Ruhepuls (ruhigste 30 Minuten), meta.c = Puls je Minute, meta.h = HRV je 5 Minuten (je 2 Zeichen hexadezimal, 00 = Lücke). */
(() => {
  "use strict";
  const F = window.FIT; if (!F) return;
  const { $, $$, esc, fmt, toast, api, dayKey, today, pad } = F;
  const APK = "https://todorotech.de/fit/download/todorotech-fit.apk", ANDROID = /Android/i.test(navigator.userAgent);
  // Ist die App nicht da oder zu alt, lädt Android stattdessen die aktuelle Fassung
  const link = (t) => `intent://puls${t ? "?t=" + encodeURIComponent(t) : ""}#Intent;scheme=todorotechfit;package=de.todorotech.fit;S.browser_fallback_url=${encodeURIComponent(APK)};end`;
  const hex = (s) => { const o = []; for (let i = 0; i + 1 < (s || "").length; i += 2) o.push(parseInt(s.slice(i, i + 2), 16) || 0); return o; };
  const mean = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null);
  const dauer = (m) => (m >= 60 ? `${Math.floor(m / 60)} Std. ${m % 60} Min.` : `${m} Min.`);

  const isNacht = (e) => e.type === "hr" && e.meta?.context === "nacht" && !!e.meta.c;
  const naechte = () => F.state.entries.filter(isNacht).sort((a, b) => new Date(b.meta.start) - new Date(a.meta.start));
  const laeuft = (e) => !!e.meta.run && Date.now() - new Date(e.ts) < 45 * 6e4;
  function werte(e) {
    const c = hex(e.meta.c), t0 = new Date(e.meta.start).getTime(), ok = c.filter((x) => x > 0), hv = hex(e.meta.h), h = hv.filter((x) => x > 0);
    let tief = null; // ruhigste 30 Minuten, gleiche Regel wie Nacht.ruhe() in der Android-App
    for (let a = 0; a + 30 <= c.length; a++) { const w = c.slice(a, a + 30).filter((x) => x > 0); if (w.length >= 24 && (!tief || mean(w) < tief.v)) tief = { v: mean(w), a }; }
    return { c, t0, n: ok.length, avg: mean(ok), min: ok.length ? Math.min(...ok) : null, max: ok.length ? Math.max(...ok) : null, hrv: mean(h), hv, hn: h.length, hmin: h.length ? Math.min(...h) : null, hmax: h.length ? Math.max(...h) : null, tief, ruhe: e.v1 ?? (tief ? Math.round(tief.v) : null), luecke: c.length - ok.length };
  }
  const uhr = (ms) => { const d = new Date(ms); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
  const wann = (e) => { const a = new Date(e.meta.start), b = new Date(e.ts), f = (d) => d.toLocaleDateString("de-DE", { weekday: "short", day: "numeric", month: "numeric" }); return dayKey(F.isoLocal(a)) === dayKey(F.isoLocal(b)) ? f(b) : `${f(a)} auf ${f(b)}`; };

  /* Kurve über die Uhrzeit, Lücken bleiben offen */
  function kurve(w, hrv) { // hrv: ein Wert je 5 Minuten statt je Minute
    const C = hrv ? w.hv.flatMap((v) => Array(5).fill(v)).slice(0, w.c.length) : w.c, col = hrv ? "var(--blue, #3B82F6)" : "var(--accent)";
    const W = 360, H = 200, P = { l: 34, r: 8, t: 12, b: 24 }, step = hrv ? 5 : w.c.length > 240 ? 3 : 1, pts = [];
    for (let i = 0; i < C.length; i += step) { const g = C.slice(i, i + step).filter((x) => x > 0); pts.push(g.length ? [i + (step - 1) / 2, mean(g)] : null); }
    const ys = pts.filter(Boolean).map((p) => p[1]), T = F.niceTicks(Math.max(0, Math.min(...ys) - 3), Math.max(...ys) + 3, 4), y0 = T.t[0], y1 = T.t[T.t.length - 1], len = Math.max(1, w.c.length - 1);
    const X = (i) => P.l + (i / len) * (W - P.l - P.r), Y = (v) => H - P.b - ((v - y0) / (y1 - y0)) * (H - P.t - P.b);
    let g = w.tief && !hrv ? `<rect x="${X(w.tief.a)}" y="${P.t}" width="${X(w.tief.a + 29) - X(w.tief.a)}" height="${H - P.t - P.b}" rx="4" fill="var(--accent)" fill-opacity=".14"/>` : "";
    T.t.forEach((v) => { g += `<line x1="${P.l}" x2="${W - P.r}" y1="${Y(v)}" y2="${Y(v)}" stroke="rgba(148,163,184,.28)"/><text x="${P.l - 6}" y="${Y(v) + 4}" text-anchor="end" font-size="11" class="ct">${fmt(v)}</text>`; });
    const every = [5, 10, 15, 30, 60, 120, 180].find((m) => len / m <= 6) || 240, d = new Date(w.t0); d.setSeconds(0, 0); d.setMinutes(every >= 60 ? 0 : Math.floor(d.getMinutes() / every) * every);
    if (every > 60) d.setHours(Math.floor(d.getHours() / (every / 60)) * (every / 60));
    for (let t = d.getTime(); t <= w.t0 + len * 6e4; t += every * 6e4) { const x = X((t - w.t0) / 6e4); if (x >= P.l + 12 && x <= W - 16) g += `<text x="${x}" y="${H - 6}" text-anchor="middle" font-size="11" class="ct">${uhr(t)}</text>`; }
    let path = "", on = false; pts.forEach((p, i) => { if (p && !on && !pts[i + 1]) g += `<circle cx="${X(p[0])}" cy="${Y(p[1])}" r="2" fill="${col}"/>`; if (!p) { on = false; return; } path += `${on ? "L" : "M"}${X(p[0]).toFixed(1)} ${Y(p[1]).toFixed(1)}`; on = true; });
    return `<div class="chart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${hrv ? "HRV" : "Puls"} von ${uhr(w.t0)} bis ${uhr(w.t0 + len * 6e4)}, zwischen ${hrv ? w.hmin : w.min} und ${hrv ? w.hmax : w.max}">${g}<path d="${path}" fill="none" stroke="${col}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/></svg></div>`;
  }

  function bericht(e) {
    const w = werte(e), live = laeuft(e), kurz = w.ruhe == null, S = [["Durchschnitt", Math.round(w.avg), ""], ["Tiefste Minute", w.min, ""], ["Höchste Minute", w.max, ""]];
    return `<section class="card" id="pNacht"><div class="card-head"><h2>${esc(wann(e))}</h2>${live ? `<span class="pill ok">läuft</span>` : ""}</div>
      ${kurz ? `<p class="small muted">${live ? `Zwischenstand von ${uhr(new Date(e.ts))}.` : "Kurze Messung."} Den Ruhepuls gibt es ab 30 Minuten.</p>`
        : `<div class="d-hero"><span class="v">${fmt(w.ruhe)}<small> Schläge/Min.</small></span><span class="small muted">Ruhepuls: Durchschnitt deiner ruhigsten 30 Minuten${w.tief ? `, ${uhr(w.t0 + w.tief.a * 6e4)} bis ${uhr(w.t0 + (w.tief.a + 30) * 6e4)}` : ""}</span></div>`}
      ${w.c.length > 1 ? kurve(w) : ""}
      <div class="stats inner">${S.map(([l, v, u]) => `<div><span class="l">${l}</span><b>${fmt(v)}${u ? `<small>${u}</small>` : ""}</b></div>`).join("")}</div>
      <p class="small muted">${uhr(w.t0)} bis ${uhr(new Date(e.ts))} · ${dauer(w.n)} gemessen${w.luecke >= 5 ? ` · ${dauer(w.luecke)} ohne Messung (Lücken in der Kurve)` : ""}</p>
      ${live ? "" : `<button class="btn ghost danger" data-pdel="${e.id}">Messung löschen</button>`}</section>`;
  }

  /* HRV (RMSSD): Abstände zwischen den Schlägen. Sprünge über 20 % sortiert schon die Android-App als Messfehler aus (Nacht.java). */
  function hrvBericht(e) {
    const w = werte(e); let inner;
    if (w.hrv != null) {
      const alt = naechte().filter((x) => x !== e && new Date(x.ts) < new Date(e.ts) && !laeuft(x)).map(werte).filter((x) => x.hrv != null && x.n >= 180).slice(0, 7), base = alt.length >= 3 && w.n >= 180 ? mean(alt.map((x) => x.hrv)) : null, ant = Math.min(100, Math.round(w.hn / w.hv.length * 100));
      inner = `<div class="d-hero"><span class="v">${Math.round(w.hrv)}<small> ms</small></span><span class="small muted">Durchschnitt (RMSSD)${base ? ` · deine letzten ${alt.length} Nächte: ${Math.round(base)} ms` : ""}</span></div>
        ${w.hn > 1 ? kurve(w, true) : ""}
        ${w.hn > 1 ? `<div class="stats inner"><div><span class="l">Niedrigste 5 Min.</span><b>${w.hmin}<small>ms</small></b></div><div><span class="l">Höchste 5 Min.</span><b>${w.hmax}<small>ms</small></b></div></div>` : ""}
        <p class="small muted">HRV zeigt, wie stark die Abstände zwischen deinen Herzschlägen schwanken. Höher heißt meist besser erholt. Der Wert ist sehr persönlich, vergleiche ihn nur mit deinen eigenen Nächten.${w.hv.length >= 6 && ant < 80 ? ` Nur ${ant} % der Zeit waren auswertbar, der Wert ist deshalb ungenauer.` : ""}</p>`;
    } else inner = `<p class="small muted">${w.n >= 5 ? "Für diese Messung gibt es keine HRV. Der Gurt hat keine oder zu wenige brauchbare Abstände zwischen den Schlägen gesendet. Feuchte die Kontaktflächen an und trag ihn eng. Kommt der Hinweis wieder, sendet dein Gurt sie vermutlich nicht." : "Die HRV erscheint nach etwa 2 bis 5 Minuten Messung."}</p>`;
    return `<section class="card" id="pHrv"><h2>HRV</h2>${inner}</section>`;
  }

  async function oeffnen(neu) {
    let t = "";
    try { const d = await api("device_info"); if (neu || !d.active) t = (await api("device_token", {})).token; } catch (e) { return toast(e.message, "err"); }
    location.href = link(t);
  }

  F.ROUTES.nachtpuls = { tab: "einstellungen", title: () => "Nachtpuls", render: async (root, arg) => {
    const L = naechte(), sel = L.find((e) => String(e.id) === arg) || L[0], fertig = L.filter((e) => werte(e).ruhe != null && !laeuft(e));
    const start = `<section class="card"><h2>Langzeit-Pulsmessung</h2>
      <p class="small muted">Dein Brustgurt misst die ganze Nacht per Bluetooth, auch bei ausgeschaltetem Bildschirm. Morgens stehen hier dein Ruhepuls und deine HRV.</p>
      ${ANDROID ? "" : `<p class="hint">Die Messung läuft in der Android-App. Öffne diese Seite auf deinem Android-Handy.</p>`}
      <ol class="small muted" style="margin:0;padding-left:18px"><li><a href="${APK}">Android-App laden</a> und über die alte installieren (einmalig nötig).</li><li>Gurt anfeuchten, anlegen und „Messung öffnen“ antippen.</li><li>„Messung starten“, kurz den Live-Puls prüfen, Handy ans Ladekabel.</li><li>Morgens in der App „Beenden und auswerten“.</li></ol>
      <div class="btns"><button class="btn" id="pOpen" ${ANDROID ? "" : "disabled"}>Messung öffnen</button></div></section>
      <section class="sgrp"><div class="sgrp-b"><button class="navrow asbtn" id="pPair" ${ANDROID ? "" : "disabled"}><span class="ico">${F.ic("lock")}</span><span><b>App neu verbinden</b><span class="small muted">Nur nötig, wenn die App „Noch nicht verbunden“ meldet</span></span><span class="chev" aria-hidden="true">›</span></button></div></section>`;
    const liste = L.length > 1 ? `<section class="card"><h2>Alle Messungen</h2>
      ${fertig.length > 1 ? F.chart([{ name: "Ruhepuls nachts", color: "#FB3B63", pts: F.dailyAgg(fertig.map((e) => ({ ts: e.ts, v1: werte(e).ruhe })), "avg") }], { unit: "Ruhepuls nachts" }) : ""}
      ${((H) => (H.length > 1 ? F.chart([{ name: "HRV nachts (ms)", color: "#3B82F6", pts: F.dailyAgg(H.map((e) => ({ ts: e.ts, v1: Math.round(werte(e).hrv) })), "avg") }], { unit: "HRV nachts (ms)" }) : ""))(fertig.filter((e) => werte(e).hrv != null))}
      <div class="list">${L.slice(0, 60).map((e) => { const w = werte(e); return `<a class="li" href="#nachtpuls/${e.id}" style="text-decoration:none;color:inherit"><span><span class="t">${esc(wann(e))}</span><br><span class="s">${dauer(w.n)}${w.avg ? ` · Ø ${Math.round(w.avg)}` : ""}${w.hrv ? ` · HRV ${Math.round(w.hrv)}` : ""}</span></span><b class="mono">${w.ruhe ?? "–"}</b></a>`; }).join("")}</div></section>` : "";
    const info = `<p class="small muted">Nachts liegt der Puls meist niedriger als bei einer Messung am Tag. Vergleiche deshalb Nacht mit Nacht. Kein Medizinprodukt: Bei auffälligen Werten oder Beschwerden frag deine Ärztin oder deinen Arzt.</p>`;
    root.innerHTML = (arg === "verbinden" || !sel ? start + (sel ? bericht(sel) + hrvBericht(sel) : "") : bericht(sel) + hrvBericht(sel) + start) + liste + info;
    $("#pOpen", root).onclick = () => oeffnen(false);
    $("#pPair", root).onclick = () => { if (confirm("App neu verbinden? Ein älterer Schlüssel gilt danach nicht mehr.")) oeffnen(true); };
    $$("[data-pdel]", root).forEach((b) => b.onclick = async () => { if (!confirm("Diese Messung löschen?")) return; try { await api("entries_delete", { id: Number(b.dataset.pdel) }); await F.loadData(); toast("Messung gelöscht", "ok"); if (arg && arg !== "verbinden") location.replace("#nachtpuls"); else F.render(); } catch (e) { toast(e.message, "err"); } });
  } };
  // Zurück aus der Android-App: neue Werte holen
  document.addEventListener("visibilitychange", async () => { if (document.visibilityState !== "visible" || !location.hash.startsWith("#nachtpuls")) return; try { await F.loadData(); if (location.hash.startsWith("#nachtpuls")) F.render(); } catch (e) {} });

  /* Heute: Ergebnis der letzten Nacht */
  F.hook("heute-mid", (el) => {
    const e = naechte().find((x) => dayKey(x.ts) === today() && !laeuft(x) && werte(x).ruhe != null); if (!e) return; const w = werte(e);
    el.insertAdjacentHTML("beforeend", `<a class="card nnext" href="#nachtpuls/${e.id}"><span class="ic">${F.ic("moon")}</span><span><b>Ruhepuls letzte Nacht · ${fmt(w.ruhe)}</b><span class="s">Ø ${Math.round(w.avg)} ${w.hrv ? ` · HRV ${Math.round(w.hrv)} ms` : ""} · ${dauer(w.n)} gemessen</span></span><span class="muted">›</span></a>`);
  });
})();
