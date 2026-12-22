/* Todorotech Fit – Pro-Module
   Tagesform · Lauf-Analyse · Rekorde & Serien · Wochenbericht · Trainingspläne · Erinnerungen (Push)
   Blutdruck-Protokoll · Passkey · Android-Gerät · verschlüsselte Sicherung */
(() => {
  "use strict";
  const F = window.FIT; if (!F) return;
  const { $, $$, esc, fmt, pad, api, toast, dayKey, today, addDays, dateDE, chart, dailyAgg, ema, tsNum, EX, exKey, isRun, isoLocal, byType, say } = F;
  const E = () => F.state.entries;

  /* ============ gemeinsamer Speicher (Pläne, Profil, Erinnerungen …) ============ */
  let KV = null;
  let KVP = null; // gleichzeitige Aufrufe teilen sich eine Anfrage
  async function kv() { if (KV) return KV; if (!KVP) KVP = api("kv").then((r) => (KV = r)).finally(() => { KVP = null; }); return KVP; }
  async function kvSet(k, v) { (await kv())[k] = v; await api("kv", { k, v }); }
  F.kv = kv; F.kvSet = kvSet;

  /* ============ Profil & Herzfrequenz-Grundlagen ============ */
  const median = (a) => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
  function restHr(onDay = today()) {
    const from = addDays(onDay, -6);
    const v = E().filter((e) => e.type === "hr" && e.v1 != null && (e.meta?.context || "ruhe") === "ruhe" && dayKey(e.ts) >= from && dayKey(e.ts) <= onDay).map((e) => e.v1);
    return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : null;
  }
  function hrProfile(p) {
    const yearAgo = addDays(today(), -365);
    const seen = E().filter((e) => e.type === "activity" && dayKey(e.ts) >= yearAgo).map((e) => e.meta?.max_hr || 0);
    const obs = seen.length ? Math.max(...seen) : 0;
    const age = p?.birthYear ? new Date().getFullYear() - Number(p.birthYear) : null;
    const max = Number(p?.maxHr) || (obs >= 150 ? Math.round(obs) : age ? Math.round(208 - 0.7 * age) : null);
    const rest = Number(p?.restHr) || restHr() || null;
    return { max, rest, age, src: p?.maxHr ? "eingetragen" : obs >= 150 ? "höchster gemessener Wert (Strava)" : age ? "geschätzt (208 − 0,7 × Alter)" : null };
  }

  /* ============ Belastung (TRIMP) & ACWR ============ */
  function dayLoads(prof) {
    const m = new Map(), add = (k, v) => m.set(k, (m.get(k) || 0) + v);
    E().forEach((e) => {
      const k = dayKey(e.ts);
      if (e.type === "activity") {
        const min = e.v2 || 0;
        if (e.v3 && prof.max && prof.rest && prof.max > prof.rest) {
          const r = Math.max(0, Math.min(1, (e.v3 - prof.rest) / (prof.max - prof.rest)));
          add(k, min * r * 0.64 * Math.exp(1.92 * r));          // Banister-TRIMP
        } else add(k, min * 0.9);
      } else if (e.type === "strength" || e.type === "pushups") add(k, (e.v1 || 0) * (e.v3 || 1) * 0.25 + (e.v2 ? 2 : 0));
      else if (e.type === "hold") add(k, (e.v1 || 0) / 8);
    });
    return m;
  }
  function acwr(loads, onDay = today()) {
    let a = 0, c = 0;
    for (let i = 0; i < 28; i++) { const v = loads.get(addDays(onDay, -i)) || 0; if (i < 7) a += v; c += v; }
    const acute = a / 7, chronic = c / 28;
    const first = [...loads.keys()].filter((k) => (loads.get(k) || 0) > 0).sort()[0];
    const enough = first && first <= addDays(onDay, -21); // erst ab 3 Wochen Verlauf aussagekräftig
    return { acute, chronic, ratio: enough && chronic > 1 ? acute / chronic : null };
  }

  /* ============ Tagesform ============ */
  function stats(arr) { if (arr.length < 3) return null; const m = arr.reduce((a, b) => a + b, 0) / arr.length; const sd = Math.sqrt(arr.reduce((a, b) => a + (b - m) ** 2, 0) / arr.length) || 1; return { m, sd }; }
  function readiness(day, prof, loads) {
    const prior = (f) => E().filter((e) => f(e) && dayKey(e.ts) < day && dayKey(e.ts) >= addDays(day, -28));
    const on = (f) => E().filter((e) => f(e) && dayKey(e.ts) === day);
    const isRest = (e) => e.type === "hr" && (e.meta?.context || "ruhe") === "ruhe";
    const hrvT = on((e) => isRest(e) && e.meta?.rmssd != null).map((e) => e.meta.rmssd);
    const rhrT = on((e) => isRest(e) && e.v1 != null).map((e) => e.v1);
    const slT = on((e) => e.type === "sleep").map((e) => e.v1);
    const hrvB = stats(prior((e) => isRest(e) && e.meta?.rmssd != null).map((e) => e.meta.rmssd));
    const rhrB = stats(prior((e) => isRest(e) && e.v1 != null).map((e) => e.v1));
    const slB = stats(prior((e) => e.type === "sleep").map((e) => e.v1));
    const parts = []; let score = 65, have = 0;
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    if (hrvT.length && hrvB) { const z = clamp((median(hrvT) - hrvB.m) / hrvB.sd, -2, 2); score += 12 * z; have++; parts.push(["HRV", `${fmt(median(hrvT))} ms (Ø ${fmt(hrvB.m)})`, z]); }
    if (rhrT.length && rhrB) { const z = clamp((median(rhrT) - rhrB.m) / rhrB.sd, -2, 2); score -= 10 * z; have++; parts.push(["Ruhepuls", `${fmt(median(rhrT))} bpm (Ø ${fmt(rhrB.m)})`, -z]); }
    if (slT.length && slB) { const d = clamp(slT.reduce((a, b) => a + b, 0) - slB.m, -2, 2); score += 6 * d; have++; parts.push(["Schlaf", `${fmt(slT.reduce((a, b) => a + b, 0), 1)} h (Ø ${fmt(slB.m, 1)})`, d]); }
    const w = acwr(loads, addDays(day, -1));
    if (w.ratio != null) { const adj = w.ratio > 1.5 ? -15 : w.ratio > 1.3 ? -8 : w.ratio < 0.8 ? 4 : 2; score += adj; parts.push(["Belastung", `Verhältnis 7/28 Tage ${fmt(w.ratio, 2)}`, adj / 8]); }
    return { score: Math.round(clamp(score, 0, 100)), parts, have, measured: hrvT.length + rhrT.length > 0 };
  }
  const band = (s) => s >= 75 ? ["Grünes Licht", "Harte Einheit oder Intervalle möglich.", "#34D399"] : s >= 50 ? ["Normal", "Normales Training, auf das Körpergefühl hören.", "#FBBF24"] : ["Erholung", "Heute locker bewegen oder Pause einlegen.", "#FB3B63"];
  function ring(score, color, size = 92) {
    const r = size / 2 - 7, c = 2 * Math.PI * r;
    return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-label="Tagesform ${score}"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" stroke="rgba(148,163,184,.22)" stroke-width="8" fill="none"/>
      <circle cx="${size / 2}" cy="${size / 2}" r="${r}" stroke="${color}" stroke-width="8" fill="none" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - score / 100)}" transform="rotate(-90 ${size / 2} ${size / 2})"/>
      <text x="50%" y="54%" text-anchor="middle" font-family="Space Grotesk" font-weight="700" font-size="${size / 3.4}" fill="currentColor">${score}</text></svg>`;
  }

  F.hook("heute-top", async (el) => {
    if (F.LEAN) return; // schlanke Startseite: Tagesform steckt in der Ring-Karte
    const p = (await kv()).profile || {}, prof = hrProfile(p), loads = dayLoads(prof), r = readiness(today(), prof, loads), [b, txt, col] = band(r.score);
    const st = streak();
    el.innerHTML = `<section class="card ready"><div class="ready-row">${ring(r.score, col)}<div><span class="mono muted">TAGESFORM</span><h2 style="color:${col}">${b}</h2><p class="small" style="margin:4px 0 0">${txt}</p></div></div>
      ${r.measured ? "" : `<a class="hint" href="#erfassen" data-open="hr" style="text-decoration:none">Noch keine Morgenmessung: <b>Ruhepuls/HRV messen</b> macht den Wert genauer →</a>`}
      <div class="btns small muted">${st.current ? `<span class="pill ok">${F.ic("flame", "inl")} ${st.current} Tag${st.current > 1 ? "e" : ""} in Folge</span>` : ""}<a class="pill" href="#verlauf" data-view="tagesform">Details</a></div></section>`;
    $$("[data-open]", el).forEach((a) => a.onclick = () => { F.state.openCard = a.dataset.open; });
    $$("[data-view]", el).forEach((a) => a.onclick = () => { F.state.aview = a.dataset.view; });
  });

  F.VIEWS.tagesform = { label: "Tagesform", render: async (root) => {
    const p = (await kv()).profile || {}, prof = hrProfile(p), loads = dayLoads(prof), r = readiness(today(), prof, loads), [b, txt, col] = band(r.score);
    const hist = []; for (let i = 41; i >= 0; i--) { const d = addDays(today(), -i), x = readiness(d, prof, loads); if (x.have) hist.push([tsNum(d), x.score]); }
    const w = acwr(loads);
    root.innerHTML = `<section class="card"><div class="ready-row">${ring(r.score, col, 110)}<div><h2 style="color:${col}">${b}</h2><p class="small">${txt}</p></div></div>
      <div class="list">${r.parts.map(([n, v, z]) => `<div class="li"><span><span class="t">${n}</span><br><span class="s">${esc(v)}</span></span><span class="pill ${z > 0.3 ? "ok" : z < -0.3 ? "warn" : ""}">${z > 0.3 ? "besser" : z < -0.3 ? "schlechter" : "normal"}</span></div>`).join("") || `<div class="empty">Für die Tagesform braucht es einige Morgenmessungen (Ruhepuls/HRV) und Schlafdaten. Nach etwa einer Woche wird der Wert aussagekräftig.</div>`}</div></section>
      <section class="card"><h2>Verlauf (6 Wochen)</h2>${chart([{ name: "Tagesform", color: "#FB3B63", area: true, pts: hist }], { target: 75 })}</section>
      <section class="card"><h2>Trainingsbelastung</h2>
        ${chart([{ name: "Belastung pro Tag", color: "#FB3B63", bars: true, zero: true, pts: [...loads].filter(([k]) => k >= addDays(today(), -41)).map(([k, v]) => [tsNum(k), Math.round(v)]) }])}
        <p class="small muted">Akut (7 Tage): ${fmt(w.acute, 0)} · Chronisch (28 Tage): ${fmt(w.chronic, 0)} · Verhältnis ${w.ratio != null ? fmt(w.ratio, 2) : "–"}. ${w.ratio != null ? acwrText(w.ratio) : "Für das Verhältnis braucht es mindestens 3 Wochen Trainingsdaten."}</p></section>
      <p class="hint">So entsteht der Wert: deine HRV und dein Ruhepuls vom Morgen im Vergleich zu deinen eigenen letzten 4 Wochen, Schlafdauer gegenüber deinem Schnitt und das Verhältnis deiner Belastung der letzten 7 zu 28 Tagen. Er ist ein Orientierungswert, keine medizinische Bewertung.</p>`;
  } };
  const acwrText = (r) => r == null ? "" : r > 1.5 ? "Deutlich mehr als gewohnt – Verletzungsrisiko erhöht, Umfang nicht weiter steigern." : r > 1.3 ? "Etwas mehr als gewohnt – Steigerung im Blick behalten." : r < 0.8 ? "Weniger als gewohnt – Raum für mehr Training." : "Im optimalen Bereich.";

  /* ============ Lauf-Analyse ============ */
  const fmtDur = (min) => { const s = Math.round(min * 60), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60; return h ? `${h}:${pad(m)}:${pad(x)}` : `${m}:${pad(x)}`; };
  const pace = (min, km) => km ? fmtDur(min / km).replace(/^0:/, "") + " /km" : "–";
  function weekStart(key) { const d = new Date(key + "T12:00:00"); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return isoLocal(d).slice(0, 10); }
  function runWeeks(n = 16) {
    const runs = E().filter(isRun), m = new Map();
    for (let i = n - 1; i >= 0; i--) m.set(weekStart(addDays(today(), -7 * i)), 0);
    runs.forEach((e) => { const w = weekStart(dayKey(e.ts)); if (m.has(w)) m.set(w, m.get(w) + (e.v1 || 0)); });
    return [...m];
  }
  F.VIEWS.laufen = { label: "Laufen", render: async (root) => {
    const store = await kv(), p = store.profile || {}, prof = hrProfile(p);
    const runs = E().filter(isRun).filter((e) => e.v1 > 0 && e.v2 > 0);
    const weeks = runWeeks(16), wk = weeks.map(([k, v]) => [tsNum(k), Math.round(v * 10) / 10]);
    const last = weeks[weeks.length - 2]?.[1] || 0, prev = weeks[weeks.length - 3]?.[1] || 0, cur = weeks[weeks.length - 1][1];
    const inc = prev > 0 ? (last - prev) / prev : null;
    const acute = cur + 0, chronic = weeks.slice(-5, -1).reduce((a, [, v]) => a + v, 0) / 4;
    // Prognosen (Riegel): t2 = t1 · (d2/d1)^1.06 aus Läufen der letzten 120 Tage ab 3 km
    const recent = runs.filter((e) => dayKey(e.ts) >= addDays(today(), -120) && e.v1 >= 3);
    const targets = [[5, "5 km"], [10, "10 km"], [21.0975, "Halbmarathon"], [42.195, "Marathon"]];
    const preds = targets.map(([d, l]) => { let best = null; recent.forEach((e) => { if (e.v1 < d * 0.3) return; const t = e.v2 * Math.pow(d / e.v1, 1.06); if (!best || t < best.t) best = { t, e }; }); return [l, d, best]; });
    // Zonen (Karvonen)
    const zones = prof.max && prof.rest ? [[1, 0.5, 0.6, "Regeneration"], [2, 0.6, 0.7, "Grundlage"], [3, 0.7, 0.8, "Tempo"], [4, 0.8, 0.9, "Schwelle"], [5, 0.9, 1, "Maximal"]]
      .map(([z, a, b, n]) => [z, n, Math.round(prof.rest + a * (prof.max - prof.rest)), Math.round(prof.rest + b * (prof.max - prof.rest))]) : null;
    const zoneOf = (hr) => zones ? (zones.find((z) => hr <= z[3]) || zones[4])[0] : null;
    const last90 = runs.filter((e) => dayKey(e.ts) >= addDays(today(), -90) && e.v3);
    const zt = [0, 0, 0, 0, 0, 0]; last90.forEach((e) => { const z = zoneOf(e.v3); if (z) zt[z] += e.v2; });
    const ztSum = zt.reduce((a, b) => a + b, 0), easyShare = ztSum ? (zt[1] + zt[2]) / ztSum : null;
    const vo2 = prof.max && prof.rest ? 15.3 * (prof.max / prof.rest) : null;
    const eff = ema(runs.filter((e) => e.v3).map((e) => [tsNum(dayKey(e.ts)), Math.round(((e.v1 * 1000) / e.v2 / e.v3) * 100) / 100]).sort((a, b) => a[0] - b[0]), 21);
    const longRuns = runs.filter((e) => e.v1 >= 18 && dayKey(e.ts) >= addDays(today(), -90));
    root.innerHTML = `
      <section class="card"><div class="card-head"><h2>Wochenkilometer</h2><span class="mono muted">16 Wochen</span></div>
        ${chart([{ name: "km", color: "#FB3B63", bars: true, zero: true, pts: wk }])}
        <div class="list">
          <div class="li"><span>Diese Woche</span><span class="mono">${fmt(cur, 1)} km</span></div>
          <div class="li"><span>Letzte Woche</span><span class="mono">${fmt(last, 1)} km ${inc != null ? `<span class="pill ${inc > 0.1 ? "warn" : "ok"}">${inc >= 0 ? "+" : ""}${Math.round(inc * 100)} %</span>` : ""}</span></div>
          <div class="li"><span>Ø der 4 Wochen davor</span><span class="mono">${fmt(chronic, 1)} km</span></div>
        </div>
        ${inc != null && inc > 0.1 ? `<p class="hint"><b>Steigerung über 10 %.</b> Zu schnelle Umfangssteigerung ist der häufigste Grund für Laufverletzungen. Nächste Woche lieber halten.</p>` : ""}
        ${chronic > 0 && acute / chronic > 1.3 && new Date().getDay() !== 1 ? `<p class="hint">Diese Woche liegt bereits ${Math.round((acute / chronic - 1) * 100)} % über deinem 4-Wochen-Schnitt.</p>` : ""}
      </section>
      <section class="card"><h2>Prognose</h2><p class="small muted">Aus deinen besten Läufen der letzten 120 Tage (Riegel-Formel). Gilt bei passendem Training für die Distanz.</p>
        <div class="list">${preds.map(([l, d, b]) => `<div class="li"><span><span class="t">${l}</span><br><span class="s">${b ? `aus ${fmt(b.e.v1, 1)} km am ${dateDE(b.e.ts)}` : "zu wenig Daten"}</span></span><span class="mono">${b ? `${fmtDur(b.t)} · ${pace(b.t, d)}` : "–"}</span></div>`).join("")}</div></section>
      <section class="card"><h2>Pulszonen</h2>
        ${zones ? `<div class="list">${zones.map(([z, n, a, b]) => `<div class="li"><span><span class="t">Zone ${z} · ${n}</span></span><span class="mono">${a}–${b} bpm</span></div>`).join("")}</div>
        <p class="small muted">Max. ${prof.max} bpm (${esc(prof.src || "")}) · Ruhe ${prof.rest} bpm.</p>
        ${easyShare != null ? `<p class="hint">Letzte 90 Tage: <b>${Math.round(easyShare * 100)} %</b> deiner Laufzeit lockerer (Zone 1–2, nach Ø-Puls je Lauf). Viele Trainingskonzepte empfehlen rund 80 %.</p>` : ""}`
        : `<p class="small muted">Für Pulszonen brauche ich deinen Maximalpuls und einen Ruhepuls. Trag beides unten ein oder miss den Ruhepuls morgens.</p>`}
        <form id="profForm" class="row" style="margin-top:6px"><label>Max. Puls<input name="maxHr" type="number" inputmode="numeric" value="${esc(p.maxHr || "")}" placeholder="${prof.max || "z. B. 185"}"></label>
          <label>Ruhepuls<input name="restHr" type="number" inputmode="numeric" value="${esc(p.restHr || "")}" placeholder="${prof.rest || "aus Messungen"}"></label>
          <label>Geburtsjahr<input name="birthYear" type="number" inputmode="numeric" value="${esc(p.birthYear || "")}"></label><button class="btn ghost small">Speichern</button></form></section>
      <section class="grid2">
        <div class="stat"><span class="l">VO₂max (Schätzung)</span><span class="v">${vo2 ? fmt(vo2, 0) : "–"}<small>ml/kg/min</small></span><span class="d">aus Max- und Ruhepuls</span></div>
        <div class="stat"><span class="l">Lange Läufe ≥ 18 km</span><span class="v">${longRuns.length}</span><span class="d">letzte 90 Tage</span></div>
      </section>
      <section class="card"><h2>Laufökonomie</h2><p class="small muted">Meter pro Herzschlag (geglättet). Steigt der Wert, läufst du bei gleichem Puls schneller – deine Ausdauer verbessert sich.</p>
        ${chart([{ name: "m pro Schlag", color: "#FB3B63", area: true, pts: eff.filter((x) => x[0] >= tsNum(addDays(today(), -365))) }])}</section>`;
    $("#profForm").onsubmit = async (ev) => { ev.preventDefault(); const d = Object.fromEntries(new FormData(ev.target)); await kvSet("profile", { ...(store.profile || {}), ...d }); toast("Gespeichert ✓"); F.render(); };
  } };

  /* ============ Rekorde, Serien, Abzeichen ============ */
  function streak() {
    const days = new Set(E().filter((e) => ["pushups", "strength", "hold", "activity"].includes(e.type)).map((e) => dayKey(e.ts)));
    let cur = 0, d = today(); if (!days.has(d)) d = addDays(d, -1);
    while (days.has(d)) { cur++; d = addDays(d, -1); }
    const sorted = [...days].sort(); let best = 0, run = 0, prev = null;
    sorted.forEach((k) => { run = prev && addDays(prev, 1) === k ? run + 1 : 1; best = Math.max(best, run); prev = k; });
    return { current: cur, best };
  }
  function records() {
    const R = [];
    Object.entries(EX).forEach(([k, x]) => {
      const L = E().filter((e) => exKey(e) === k && (x.test ? e.type === "test" : ["strength", "pushups", "hold"].includes(e.type)));
      if (!L.length) return;
      const best = L.reduce((a, b) => (b.v1 > a.v1 ? b : a));
      R.push([x.name, x.hold ? `${Math.floor(best.v1 / 60)}:${pad(best.v1 % 60)} min` : x.test ? `${fmt(best.v1, 1)} cm` : `${fmt(best.v1)} Wdh. am Stück`, best.ts]);
    });
    const runs = E().filter(isRun).filter((e) => e.v1 > 0);
    if (runs.length) {
      const longest = runs.reduce((a, b) => (b.v1 > a.v1 ? b : a)); R.push(["Längster Lauf", `${fmt(longest.v1, 1)} km`, longest.ts]);
      [[5, "Schnellster Lauf ≥ 5 km (Pace)"], [10, "Schnellster Lauf ≥ 10 km (Pace)"]].forEach(([d, l]) => { const c = runs.filter((e) => e.v1 >= d && e.v2); if (c.length) { const b = c.reduce((a, x) => (x.v2 / x.v1 < a.v2 / a.v1 ? x : a)); R.push([l, pace(b.v2, b.v1), b.ts]); } });
      const wk = new Map(); runs.forEach((e) => { const w = weekStart(dayKey(e.ts)); wk.set(w, (wk.get(w) || 0) + e.v1); });
      const bw = [...wk].reduce((a, b) => (b[1] > a[1] ? b : a)); R.push(["Meiste Wochenkilometer", `${fmt(bw[1], 1)} km`, bw[0]]);
    }
    const pd = dailyAgg(byType("pushups")); if (pd.length) { const b = pd.reduce((a, x) => (x[1] > a[1] ? x : a)); R.push(["Meiste Liegestütze an einem Tag", fmt(b[1]), isoLocal(new Date(b[0]))]); }
    return R;
  }
  function badges() {
    const s = streak(), push = byType("pushups").reduce((a, e) => a + (e.v1 || 0), 0), km = E().filter(isRun).reduce((a, e) => a + (e.v1 || 0), 0);
    const maxSet = (k) => Math.max(0, ...E().filter((e) => exKey(e) === k).map((e) => e.v1 || 0));
    return [
      ["Erster Satz", E().some((e) => ["pushups", "strength"].includes(e.type))], ["7 Tage am Stück", s.best >= 7], ["30 Tage am Stück", s.best >= 30],
      ["1.000 Liegestütze gesamt", push >= 1000], ["10.000 Liegestütze gesamt", push >= 10000], ["50 Liegestütze am Stück", maxSet("pushups") >= 50],
      ["100 Kniebeugen am Stück", maxSet("squats") >= 100], ["10 Klimmzüge am Stück", maxSet("pullups") >= 10], ["Plank 3 Minuten", maxSet("plank") >= 180],
      ["Halbmarathon-Distanz", E().some((e) => isRun(e) && e.v1 >= 21.1)], ["Marathon-Distanz", E().some((e) => isRun(e) && e.v1 >= 42.2)],
      ["500 km gelaufen", km >= 500], ["2.000 km gelaufen", km >= 2000], ["Erstes Ziel erreicht", F.state.goals.some((g) => (F.goalProgress(g)?.pct || 0) >= 1)],
      ["Blutdruck-Protokoll abgeschlossen", !!KV?.bp_protocol?.done],
    ];
  }
  F.VIEWS.rekorde = { label: "Rekorde", render: async (root) => {
    await kv(); const s = streak(), R = records(), B = badges();
    root.innerHTML = `<section class="grid2"><div class="stat"><span class="l">Aktuelle Serie</span><span class="v">${s.current}<small>Tage</small></span><span class="d">trainiert in Folge</span></div>
      <div class="stat"><span class="l">Längste Serie</span><span class="v">${s.best}<small>Tage</small></span><span class="d">bisher</span></div></section>
      <section class="card"><h2>Persönliche Rekorde</h2><div class="list">${R.map(([n, v, ts]) => `<div class="li"><span><span class="t">${esc(n)}</span><br><span class="s">${dateDE(ts)}</span></span><span class="mono">${esc(v)}</span></div>`).join("") || `<div class="empty">Noch keine Rekorde – leg los!</div>`}</div></section>
      <section class="card"><h2>Abzeichen</h2><div class="badges">${B.map(([n, ok]) => `<span class="badge ${ok ? "on" : ""}">${ok ? "★" : "☆"} ${esc(n)}</span>`).join("")}</div></section>`;
  } };
  // Neuer Rekord -> Feier
  F.onAdded((items) => {
    items.forEach((it) => {
      if (it.source === "workout" || !["pushups", "strength", "hold", "test"].includes(it.type)) return; // Kraft-Logger feiert selbst (über 1RM)
      const k = it.meta?.ex || it.meta?.test || (it.type === "pushups" ? "pushups" : null); if (!k || it.v1 == null) return;
      const prev = E().filter((e) => (e.meta?.ex || e.meta?.test || (e.type === "pushups" ? "pushups" : null)) === k && !(e.ts === it.ts && e.v1 === it.v1));
      if (prev.length && it.v1 > Math.max(...prev.map((e) => e.v1 || 0))) celebrate(`Neuer Rekord: ${EX[k]?.name || k} – ${EX[k]?.hold ? it.v1 + " s" : EX[k]?.test ? fmt(it.v1, 1) + " cm" : it.v1}`);
    });
  });
  function celebrate(msg) {
    const c = document.createElement("div"); c.className = "confetti";
    c.innerHTML = Array.from({ length: 60 }, (_, i) => `<i style="left:${Math.random() * 100}%;background:${["#FB3B63", "#F1F5F9", "#FBBF24", "#34D399"][i % 4]};animation-delay:${Math.random() * 0.6}s;transform:rotate(${Math.random() * 360}deg)"></i>`).join("");
    document.body.appendChild(c); setTimeout(() => c.remove(), 3200);
    F.vibrate([80, 60, 80, 60, 160]); F.beep(1320, 120); setTimeout(() => F.beep(1760, 200), 150); say(msg); toast("🏆 " + msg);
  }

  /* ============ Wochenbericht ============ */
  F.VIEWS.woche = { label: "Woche", render: async (root) => {
    const store = await kv(); const off = F.state.weekOff || 0;
    const ws = addDays(weekStart(today()), -7 * off), we = addDays(ws, 6), ps = addDays(ws, -7), pe = addDays(ws, -1);
    const inW = (e, a, b) => dayKey(e.ts) >= a && dayKey(e.ts) <= b;
    const sum = (a, b) => {
      const L = E().filter((e) => inW(e, a, b));
      const reps = {}; L.filter((e) => ["pushups", "strength"].includes(e.type)).forEach((e) => { const n = EX[exKey(e)]?.name || e.note || "Liegestütze"; reps[n] = (reps[n] || 0) + (e.v1 || 0) * (e.v3 || 1); });
      const days = new Set(L.filter((e) => ["pushups", "strength", "hold", "activity"].includes(e.type)).map((e) => dayKey(e.ts))).size;
      const km = L.filter(isRun).reduce((s, e) => s + (e.v1 || 0), 0);
      const rhr = L.filter((e) => e.type === "hr" && e.v1 != null && (e.meta?.context || "ruhe") === "ruhe").map((e) => e.v1);
      const hrv = L.filter((e) => e.meta?.rmssd != null).map((e) => e.meta.rmssd);
      const w = L.filter((e) => e.type === "weight").map((e) => e.v1);
      const sl = L.filter((e) => e.type === "sleep").map((e) => e.v1);
      const avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
      return { reps, days, km, rhr: avg(rhr), hrv: avg(hrv), w: avg(w), sl: avg(sl) };
    };
    const A = sum(ws, we), P = sum(ps, pe);
    const diff = (a, b, dec = 0, unit = "", better = 1) => a == null ? "–" : `${fmt(a, dec)}${unit}${b != null ? ` <span class="pill ${(a - b) * better > 0 ? "ok" : (a - b) * better < 0 ? "warn" : ""}">${a - b >= 0 ? "+" : ""}${fmt(a - b, dec)}</span>` : ""}`;
    const prs = records().filter(([, , ts]) => dayKey(ts) >= ws && dayKey(ts) <= we);
    const loads = dayLoads(hrProfile(store.profile || {})), w = acwr(loads, we);
    const tips = [];
    if (w.ratio != null && w.ratio > 1.3) tips.push("Belastung lag über deinem Schnitt – nächste Woche den Umfang halten und eine Ruhetag-Pause einplanen.");
    if (A.hrv != null && P.hrv != null && A.hrv < P.hrv * 0.9) tips.push("HRV ist gesunken – Schlaf und Erholung priorisieren.");
    if (A.km && P.km && A.km > P.km * 1.1) tips.push(`Laufumfang +${Math.round((A.km / P.km - 1) * 100)} %: nächste Woche nicht weiter steigern.`);
    if (A.days < 3) tips.push("Weniger als 3 Trainingstage – kurze Einheiten (10 Minuten Sensor-Training) helfen, dranzubleiben.");
    if (!tips.length) tips.push("Gute, ausgewogene Woche. Weiter so – und bei den Plänen die nächste Stufe angehen.");
    root.innerHTML = `<section class="card"><div class="card-head"><h2>${off === 0 ? "Diese Woche" : off === 1 ? "Letzte Woche" : `Vor ${off} Wochen`}</h2>
      <span class="btns"><button class="btn ghost small" data-w="1">←</button>${off ? `<button class="btn ghost small" data-w="-1">→</button>` : ""}</span></div>
      <p class="small muted">${dateDE(ws)} – ${dateDE(we)} · Vergleich zur Vorwoche</p>
      <div class="list">
        <div class="li"><span>Trainingstage</span><span class="mono">${diff(A.days, P.days)}</span></div>
        <div class="li"><span>Laufkilometer</span><span class="mono">${diff(A.km, P.km, 1, " km")}</span></div>
        ${Object.entries(A.reps).map(([n, v]) => `<div class="li"><span>${esc(n)}</span><span class="mono">${diff(v, P.reps[n] || 0, 0, " Wdh.")}</span></div>`).join("")}
        <div class="li"><span>Ruhepuls Ø</span><span class="mono">${diff(A.rhr, P.rhr, 0, " bpm", -1)}</span></div>
        <div class="li"><span>HRV Ø</span><span class="mono">${diff(A.hrv, P.hrv, 0, " ms")}</span></div>
        <div class="li"><span>Schlaf Ø</span><span class="mono">${diff(A.sl, P.sl, 1, " h")}</span></div>
        <div class="li"><span>Gewicht Ø</span><span class="mono">${diff(A.w, P.w, 1, " kg", 0)}</span></div>
      </div></section>
      ${prs.length ? `<section class="card"><h2>Rekorde der Woche</h2><div class="list">${prs.map(([n, v]) => `<div class="li"><span>${esc(n)}</span><span class="mono">${esc(v)}</span></div>`).join("")}</div></section>` : ""}
      <section class="card"><h2>Ziele</h2>${F.state.goals.filter((g) => g.end >= ws).map((g) => { const p = F.goalProgress(g); return `<div class="li"><span>${esc(g.title)}</span><span class="pill ${p.status[1]}">${Math.round(p.pct * 100)} %</span></div>`; }).join("") || `<div class="empty">Keine aktiven Ziele.</div>`}</section>
      <section class="card"><h2>Für nächste Woche</h2><ul class="small" style="margin:0;padding-left:18px">${tips.map((t) => `<li>${esc(t)}</li>`).join("")}</ul></section>`;
    $$("[data-w]", root).forEach((b) => b.onclick = () => { F.state.weekOff = Math.max(0, off + Number(b.dataset.w)); F.render(); });
  } };

  /* ============ Trainingspläne mit automatischer Steigerung ============ */
  const DAYS = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"];
  const weekday = (key = today()) => ((new Date(key + "T12:00:00").getDay() + 6) % 7) + 1; // 1=Mo
  const setsFor = (pl) => EX[pl.ex]?.hold ? [0.6, 0.75, 0.9].map((f) => Math.max(10, Math.round(pl.level * f))) : [0.5, 0.6, 0.5, 0.5, 0.7].map((f) => Math.max(1, Math.round(pl.level * f)));
  function bestSet(k, days = 45) { const L = E().filter((e) => exKey(e) === k && dayKey(e.ts) >= addDays(today(), -days)); return L.length ? Math.max(...L.map((e) => e.v1 || 0)) : 0; }
  function evaluatePlan(pl, achieved) {
    const t = setsFor(pl), total = achieved.reduce((a, b) => a + b, 0), need = t.reduce((a, b) => a + b, 0);
    const allOk = t.every((x, i) => (achieved[i] || 0) >= x);
    const old = pl.level;
    if (allOk) pl.level = Math.round(Math.max(pl.level + (EX[pl.ex]?.hold ? 5 : 1), pl.level * 1.07));
    else if (total < need * 0.85) pl.level = Math.max(EX[pl.ex]?.hold ? 15 : 3, Math.round(pl.level * 0.95));
    pl.history = [...(pl.history || []), { date: today(), targets: t, achieved, from: old, to: pl.level }].slice(-60);
    pl.lastDone = today();
    return { up: pl.level > old, down: pl.level < old, level: pl.level };
  }
  function runPlanWeeks(pl) {
    // Nominalumfang steigt um 8 %, wenn die Vorwoche zu mind. 90 % geschafft wurde; jede 4. Woche −20 %
    const out = []; let nominal = pl.base;
    runWeeks(30).filter(([k]) => k >= weekStart(pl.start)).forEach(([k, km], i) => {
      if (i > 0) { const prev = out[i - 1]; if (prev[1] >= prev[2] * 0.9) nominal = Math.min(pl.goal, nominal * 1.08); }
      const deload = (i + 1) % 4 === 0;
      out.push([k, km, Math.round((deload ? nominal * 0.8 : nominal) * 10) / 10, deload]);
    });
    return out;
  }
  async function plansCard(el) {
    const store = await kv(); const plans = store.plans || [];
    const exPlans = plans.filter((p) => p.kind === "ex"), runPlans = plans.filter((p) => p.kind === "run");
    el.innerHTML = `<section class="card"><div class="card-head"><h2>Trainingspläne</h2><button class="btn ghost small" id="newPlan">+ Plan</button></div>
      ${exPlans.map((pl) => { const x = EX[pl.ex], t = setsFor(pl), due = pl.days.includes(weekday()) && pl.lastDone !== today();
        const hist = (pl.history || []).map((h) => [tsNum(h.date), h.to]);
        return `<div class="plan"><div class="goal-top"><span class="goal-title">${esc(x?.name)}: Ziel ${x?.hold ? pl.goal + " s" : pl.goal + " am Stück"}</span><span class="pill ${due ? "warn" : pl.lastDone === today() ? "ok" : ""}">${due ? "Heute dran" : pl.lastDone === today() ? "Erledigt ✓" : pl.days.map((d) => DAYS[d - 1]).join(" ")}</span></div>
          <div class="bar"><i style="width:${Math.min(100, (pl.level / pl.goal) * 100)}%"></i></div>
          <div class="goal-meta"><span>Stufe ${pl.level} → Ziel ${pl.goal}</span><span>Sätze: ${t.join(" · ")}</span></div>
          ${hist.length > 1 ? chart([{ name: "Stufe", color: "#FB3B63", pts: hist }], { target: pl.goal, height: 120 }) : ""}
          <div class="btns"><button class="btn small" data-start="${pl.id}">Plan-Training starten</button><button class="x small" data-pdel="${pl.id}">Löschen</button></div></div>`; }).join("")}
      ${runPlans.map((pl) => { const w = runPlanWeeks(pl), cur = w[w.length - 1] || [null, 0, pl.base, false];
        return `<div class="plan"><div class="goal-top"><span class="goal-title">Laufumfang: ${fmt(pl.base)} → ${fmt(pl.goal)} km/Woche</span><span class="pill ${cur[3] ? "" : "ok"}">${cur[3] ? "Entlastungswoche" : "Aufbau"}</span></div>
          <div class="bar"><i style="width:${Math.min(100, (cur[1] / cur[2]) * 100)}%"></i></div>
          <div class="goal-meta"><span>Diese Woche ${fmt(cur[1], 1)} von ${fmt(cur[2], 1)} km</span><span>langer Lauf ≈ ${fmt(cur[2] * 0.3, 1)} km</span></div>
          ${chart([{ name: "gelaufen", color: "#FB3B63", bars: true, zero: true, pts: w.map(([k, km]) => [tsNum(k), Math.round(km * 10) / 10]) }, { name: "Plan", color: "#8A94A6", pts: w.map(([k, , t]) => [tsNum(k), t]) }], { height: 130 })}
          <div class="btns"><button class="x small" data-pdel="${pl.id}">Löschen</button></div></div>`; }).join("")}
      ${plans.length ? "" : `<div class="empty">Noch kein Plan. Ein Plan gibt dir für jede Einheit konkrete Sätze vor und steigert sie automatisch, sobald du sie schaffst.</div>`}
      <form id="planForm" hidden>
        <div class="seg" id="pk"><button type="button" data-k="ex" class="on">Übung</button><button type="button" data-k="run">Laufumfang</button></div>
        <div data-pk="ex"><label>Übung<select name="ex">${Object.entries(EX).filter(([, x]) => !x.test).map(([k, x]) => `<option value="${k}">${esc(x.name)}</option>`).join("")}</select></label>
          <div class="row"><label>Aktuell am Stück<input name="level" type="number" inputmode="numeric" min="1"></label><label>Ziel am Stück<input name="goal" type="number" inputmode="numeric" min="2"></label></div>
          <div class="seg" id="pdays">${DAYS.map((d, i) => `<button type="button" data-d="${i + 1}" class="${[1, 3, 5].includes(i + 1) ? "on" : ""}">${d}</button>`).join("")}</div></div>
        <div data-pk="run" hidden><div class="row"><label>Aktuell km/Woche<input name="base" type="number" inputmode="decimal" value="${Math.round(runWeeks(5).slice(0, 4).reduce((a, [, v]) => a + v, 0) / 4)}"></label><label>Ziel km/Woche<input name="rgoal" type="number" inputmode="decimal"></label></div>
          <p class="small muted">Steigerung max. 8 % pro Woche, nur wenn die Vorwoche geschafft wurde. Jede 4. Woche Entlastung (−20 %).</p></div>
        <label>Erinnerung um<input name="time" type="time" value="18:00"></label>
        <button class="btn">Plan anlegen</button></form></section>`;
    const f = $("#planForm", el); let kind = "ex";
    $("#newPlan", el).onclick = () => { f.hidden = !f.hidden; const k = f.ex.value; f.level.value = bestSet(k) || ""; };
    f.ex.onchange = () => { f.level.value = bestSet(f.ex.value) || ""; };
    $$("#pk button", el).forEach((b) => b.onclick = () => { kind = b.dataset.k; $$("#pk button", el).forEach((x) => x.classList.toggle("on", x === b)); $$("[data-pk]", el).forEach((d) => d.hidden = d.dataset.pk !== kind); });
    $$("#pdays button", el).forEach((b) => b.onclick = () => b.classList.toggle("on"));
    f.onsubmit = async (ev) => {
      ev.preventDefault(); const d = Object.fromEntries(new FormData(f));
      const pl = kind === "ex"
        ? { id: Date.now(), kind, ex: d.ex, level: Number(d.level) || 5, goal: Number(d.goal) || 20, days: $$("#pdays button.on", el).map((b) => Number(b.dataset.d)), start: today(), time: d.time, history: [] }
        : { id: Date.now(), kind, base: Number(d.base) || 20, goal: Number(d.rgoal) || 40, start: today(), time: d.time };
      if (kind === "ex" && (!pl.days.length || pl.goal <= pl.level)) return toast("Bitte Trainingstage wählen und ein Ziel über dem aktuellen Stand");
      await kvSet("plans", [...plans, pl]); await syncReminders(); toast("Plan angelegt ✓"); F.render();
    };
    $$("[data-pdel]", el).forEach((b) => b.onclick = async () => { if (!confirm("Plan löschen?")) return; await kvSet("plans", plans.filter((p) => String(p.id) !== b.dataset.pdel)); await syncReminders(); F.render(); });
    $$("[data-start]", el).forEach((b) => b.onclick = () => startPlan(plans.find((p) => String(p.id) === b.dataset.start), plans));
  }
  function startPlan(pl, plans) {
    F.openTrainer(pl.ex, null, { targets: setsFor(pl), label: "Plan", onDone: async (achieved) => {
      const r = evaluatePlan(pl, achieved); await kvSet("plans", plans); await syncReminders();
      toast(r.up ? `Alle Sätze geschafft – nächste Stufe: ${r.level} 💪` : r.down ? `Stufe angepasst auf ${r.level}` : "Plan-Einheit gespeichert");
      if (r.up) say(`Stark. Nächstes Mal Stufe ${r.level}.`);
      if (pl.level >= pl.goal) celebrate(`Planziel erreicht: ${EX[pl.ex].name} ${pl.goal}`);
    } });
  }
  F.hook("ziele-top", plansCard);
  F.hook("heute-bottom", async (el) => {
    const plans = ((await kv()).plans || []).filter((p) => p.kind === "ex" && p.days.includes(weekday()) && p.lastDone !== today());
    if (!plans.length) return;
    el.innerHTML = `<section class="card"><h2>Heute im Plan</h2>${plans.map((pl) => `<div class="li"><span><span class="t">${esc(EX[pl.ex]?.name)}</span><br><span class="s">Sätze ${setsFor(pl).join(" · ")}</span></span><button class="btn small" data-start="${pl.id}">Start</button></div>`).join("")}</section>`;
    const all = (await kv()).plans;
    $$("[data-start]", el).forEach((b) => b.onclick = () => startPlan(all.find((p) => String(p.id) === b.dataset.start), all));
  });

  /* ============ Erinnerungen (Push) ============ */
  async function syncReminders() {
    const store = await kv(); const cfg = store.profile?.notify || {}; const R = [];
    if (cfg.morning) R.push({ id: "morning", enabled: true, time: cfg.morningTime || "07:00", title: "Guten Morgen 🌅", body: "Ruhepuls & HRV messen – dauert 2 Minuten.", url: "/fit/#erfassen" });
    if (cfg.plans !== false) (store.plans || []).filter((p) => p.kind === "ex").forEach((p) => R.push({ id: "plan" + p.id, enabled: true, time: p.time || "18:00", days: p.days, title: `Heute: ${EX[p.ex]?.name}-Plan`, body: `${setsFor(p).length} Sätze · ${setsFor(p).join(" / ")}`, url: "/fit/#heute" }));
    if (cfg.weekly !== false) R.push({ id: "weekly", enabled: true, time: "19:00", days: [7], title: "Dein Wochenbericht ist da 📊", body: "Schau, wie deine Woche lief.", url: "/fit/#verlauf" });
    if (cfg.weigh) R.push({ id: "weigh", enabled: true, time: cfg.morningTime || "07:00", days: [1], title: "Wiegen", body: "Montags-Gewicht eintragen.", url: "/fit/#erfassen" });
    const bp = store.bp_protocol;
    if (bp && !bp.done) for (let i = 0; i < 7; i++) { const d = addDays(bp.start, i); if (d < today()) continue; R.push({ id: "bpm" + i, enabled: true, date: d, time: bp.morning || "07:15", title: "Blutdruck morgens", body: `Protokoll Tag ${i + 1}/7: 2 Messungen im Abstand von 1 Minute.`, url: "/fit/#erfassen" }, { id: "bpe" + i, enabled: true, date: d, time: bp.evening || "19:30", title: "Blutdruck abends", body: `Protokoll Tag ${i + 1}/7: 2 Messungen im Abstand von 1 Minute.`, url: "/fit/#erfassen" }); }
    await kvSet("reminders", R);
  }
  F.enablePush = (...a) => enablePush(...a);
  async function enablePush() {
    if (!("serviceWorker" in navigator) || !("PushManager" in window)) throw new Error("Push wird hier nicht unterstützt");
    if ((await Notification.requestPermission()) !== "granted") throw new Error("Benachrichtigungen wurden nicht erlaubt");
    const reg = await navigator.serviceWorker.ready; const { key } = await api("push_key");
    const raw = Uint8Array.from(atob(key.replace(/-/g, "+").replace(/_/g, "/") + "==".slice(0, (4 - key.length % 4) % 4)), (c) => c.charCodeAt(0));
    const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: raw });
    await api("push_sub", { sub: sub.toJSON() });
  }

  /* ============ Blutdruck-Protokoll & Bericht ============ */
  F.hook("erfassen", async (el) => {
    const store = await kv(); const bp = store.bp_protocol;
    const days = bp ? Array.from({ length: 7 }, (_, i) => addDays(bp.start, i)) : [];
    const L = byType("bp");
    const cell = (d, am) => { const n = L.filter((e) => dayKey(e.ts) === d && (Number(String(e.ts).slice(11, 13)) < 12) === am).length; return n >= 2 ? "✓✓" : n ? "✓" : d < today() ? "–" : "·"; };
    el.innerHTML = `<details class="card" ${bp && !bp.done ? "open" : ""}><summary><span class="sum-l"><span class="ico">${F.icon("bp")}</span><span><h3>Blutdruck-Protokoll (7 Tage)</h3><span class="small muted">${bp && !bp.done ? `läuft seit ${dateDE(bp.start)}` : "für das Arztgespräch"}</span></span></span></summary>
      <p class="small muted">Standard-Vorgehen für die Heimmessung: 7 Tage lang morgens und abends je 2 Messungen im Abstand von einer Minute, im Sitzen nach 5 Minuten Ruhe. Für den Durchschnitt wird der erste Tag nicht mitgezählt.</p>
      ${bp && !bp.done ? `<div class="bpgrid"><span></span>${days.map((d) => `<span class="mono muted">${["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"][((new Date(d + "T12:00:00").getDay() + 6) % 7)]}<br>${d.slice(8, 10)}.</span>`).join("")}<span class="small">Morgens</span>${days.map((d) => `<span>${cell(d, true)}</span>`).join("")}<span class="small">Abends</span>${days.map((d) => `<span>${cell(d, false)}</span>`).join("")}</div>
        <div class="btns"><button class="btn small" id="bpReport">Bericht / PDF</button><button class="btn ghost small" id="bpEnd">Protokoll beenden</button></div>`
      : `<div class="row"><label>Start<input type="date" id="bpStart" value="${today()}"></label><label>Morgens<input type="time" id="bpM" value="07:15"></label><label>Abends<input type="time" id="bpE" value="19:30"></label></div>
        <div class="btns"><button class="btn small" id="bpGo">Protokoll starten</button><button class="btn ghost small" id="bpReport">Bericht der letzten 30 Tage</button></div>`}</details>`;
    $("#bpGo", el) && ($("#bpGo", el).onclick = async () => { await kvSet("bp_protocol", { start: $("#bpStart", el).value, morning: $("#bpM", el).value, evening: $("#bpE", el).value, done: false }); await syncReminders(); toast("Protokoll gestartet – Erinnerungen sind eingeplant ✓"); F.render(); });
    $("#bpEnd", el) && ($("#bpEnd", el).onclick = async () => { await kvSet("bp_protocol", { ...bp, done: true, end: today() }); await syncReminders(); F.render(); });
    $("#bpReport", el).onclick = () => bpReport(bp && !bp.done ? bp.start : addDays(today(), -29), bp && !bp.done ? addDays(bp.start, 6) : today(), !!(bp && !bp.done));
  });
  function bpReport(from, to, protocol) {
    const L = byType("bp").filter((e) => dayKey(e.ts) >= from && dayKey(e.ts) <= to).sort((a, b) => (a.ts < b.ts ? -1 : 1));
    const use = protocol ? L.filter((e) => dayKey(e.ts) > from) : L;
    const avg = (a, f) => a.length ? Math.round(a.reduce((s, e) => s + f(e), 0) / a.length) : "–";
    const am = use.filter((e) => Number(String(e.ts).slice(11, 13)) < 12), pm = use.filter((e) => Number(String(e.ts).slice(11, 13)) >= 12);
    const row = (n, a) => `<tr><td>${n}</td><td>${a.length}</td><td><b>${avg(a, (e) => e.v1)}/${avg(a, (e) => e.v2)}</b></td><td>${avg(a.filter((e) => e.v3), (e) => e.v3)}</td></tr>`;
    const w = window.open("", "_blank");
    if (!w) return toast("Bitte Pop-ups für diese Seite erlauben");
    w.document.write(`<!DOCTYPE html><html lang="de"><head><meta charset="utf-8"><title>Blutdruckprotokoll ${dateDE(from)}–${dateDE(to)}</title><meta name="viewport" content="width=device-width,initial-scale=1">
      <style>body{font-family:Arial,sans-serif;color:#0F172A;margin:24px;max-width:780px}h1{font-size:22px;margin:0 0 4px}table{border-collapse:collapse;width:100%;margin:12px 0 20px;font-size:13px}th,td{border-bottom:1px solid #E2E8F0;padding:6px 8px;text-align:left}th{background:#0F172A;color:#fff}.m{color:#64748B;font-size:12px}button{padding:10px 16px;border:0;border-radius:8px;background:#E11D48;color:#fff;font-weight:700}@media print{button{display:none}}</style></head><body>
      <h1>Blutdruck-${protocol ? "Protokoll (7 Tage)" : "Messungen"}</h1><p class="m">Zeitraum ${dateDE(from)} – ${dateDE(to)} · erstellt ${new Date().toLocaleString("de-DE")} · Todorotech Fit</p>
      <button onclick="print()">Als PDF speichern / drucken</button>
      <h2 style="font-size:16px">Durchschnittswerte${protocol ? " (ohne Tag 1)" : ""}</h2>
      <table><tr><th>Zeitraum</th><th>Messungen</th><th>Ø Blutdruck (mmHg)</th><th>Ø Puls</th></tr>${row("Gesamt", use)}${row("Morgens", am)}${row("Abends", pm)}</table>
      <h2 style="font-size:16px">Alle Messungen</h2>
      <table><tr><th>Datum</th><th>Uhrzeit</th><th>Systolisch</th><th>Diastolisch</th><th>Puls</th><th>Quelle</th></tr>${L.map((e) => `<tr><td>${dateDE(e.ts)}</td><td>${String(e.ts).slice(11, 16)}</td><td>${e.v1}</td><td>${e.v2}</td><td>${e.v3 ?? ""}</td><td>${e.source === "bluetooth" ? "Messgerät (Bluetooth)" : e.source === "healthconnect" ? "Health Connect" : "manuell"}</td></tr>`).join("")}</table>
      <p class="m">Selbst gemessene Werte zur Besprechung mit der Ärztin / dem Arzt. Keine Diagnose.</p></body></html>`);
    w.document.close();
  }

  /* ============ Mehr: Erinnerungen, Android-App, Passkey, Sicherung ============ */
  const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const fromB64u = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice(0, (4 - s.length % 4) % 4)), (c) => c.charCodeAt(0));
  F.hook("mehr", async (el) => {
    const store = await kv(); const cfg = store.profile?.notify || {};
    const [pk, cron, dev, wa, bk] = await Promise.all([api("push_key").catch(() => ({})), api("cron_info").catch(() => ({})), api("device_info").catch(() => ({})), api("webauthn_list").catch(() => ({ creds: [] })), api("backups").catch(() => ({ backups: [] }))]);
    const perm = "Notification" in window ? Notification.permission : "nicht verfügbar";
    el.innerHTML = `
      <details class="card"><summary><span class="sum-l"><span class="ico">${F.icon("target")}</span><span><h3>Erinnerungen</h3><span class="small muted">${perm === "granted" ? `aktiv auf ${pk.count || 0} Gerät(en)` : "aus"}</span></span></span></summary>
        ${perm !== "granted" || !pk.count ? `<button class="btn" id="pushOn">Benachrichtigungen aktivieren</button>` : `<button class="btn ghost small" id="pushTest">Test senden</button>`}
        <div class="list">
          <label class="li"><span>Morgenmessung (Puls/HRV)</span><span><input type="time" id="nMorningT" value="${esc(cfg.morningTime || "07:00")}" style="width:auto;padding:6px"> <input type="checkbox" id="nMorning" ${cfg.morning ? "checked" : ""} style="width:auto"></span></label>
          <label class="li"><span>Trainingsplan-Tage</span><input type="checkbox" id="nPlans" ${cfg.plans !== false ? "checked" : ""} style="width:auto"></label>
          <label class="li"><span>Wochenbericht (So 19:00)</span><input type="checkbox" id="nWeekly" ${cfg.weekly !== false ? "checked" : ""} style="width:auto"></label>
          <label class="li"><span>Wiegen (Mo morgens)</span><input type="checkbox" id="nWeigh" ${cfg.weigh ? "checked" : ""} style="width:auto"></label>
        </div>
        ${cron.shared ? `<p class="small muted">Erinnerungen werden zentral vom Server verschickt – du musst nichts einrichten.</p>` : `<p class="hint"><b>Einmalig in Plesk einrichten</b>, damit Erinnerungen pünktlich kommen: Websites & Domains → <b>Geplante Aufgaben</b> → Aufgabe hinzufügen → „URL abrufen“ → diese Adresse eintragen → Ausführen: <b>Cron-Stil */5 * * * *</b>.<br>
        <input readonly id="cronUrl" value="${esc(cron.url || "")}" style="margin-top:6px;font-family:var(--mono);font-size:.72rem"><span class="small">Letzter Lauf: ${cron.last ? new Date(cron.last).toLocaleString("de-DE") : "noch nie"}. Der Aufruf sichert außerdem täglich die Datenbank (für alle Konten).</span></p>`}
      </details>
      <details class="card" id="c-dev"><summary><span class="sum-l"><span class="ico">${F.icon("steps")}</span><span><h3>Android-App (Health Connect)</h3><span class="small muted">${dev.active ? `verbunden${dev.last_sync ? " · zuletzt " + new Date(dev.last_sync).toLocaleString("de-DE") : ""}` : "nicht verbunden"}</span></span></span></summary>
        <p class="small muted">Die Begleit-App überträgt automatisch Schritte, Schlaf, Ruhepuls, HRV, Gewicht und Blutdruck aus Health Connect.</p>
        <ol class="small muted" style="margin:0;padding-left:18px"><li><a href="/fit/download/todorotech-fit.apk">App herunterladen (APK)</a> und installieren (Installation aus dieser Quelle einmalig erlauben).</li><li>Hier einen Zugangsschlüssel erzeugen und in der App einfügen.</li><li>In der App „Berechtigungen“ → „Synchronisieren“.</li></ol>
        <div class="btns"><button class="btn small" id="devTok">${dev.active ? "Neuen Schlüssel erzeugen" : "Zugangsschlüssel erzeugen"}</button>${dev.active ? `<button class="btn ghost small" id="devRev">Zugang sperren</button>` : ""}</div><div id="devOut"></div></details>
      <details class="card"><summary><span class="sum-l"><span class="ico">${F.icon("heart")}</span><span><h3>Anmeldung per Fingerabdruck</h3><span class="small muted">${wa.creds.length ? wa.creds.length + " Passkey(s)" : "nicht eingerichtet"}</span></span></span></summary>
        <div class="list">${wa.creds.map((c) => `<div class="li"><span><span class="t">${esc(c.name)}</span><br><span class="s">seit ${dateDE(c.created)}</span></span><button class="x" data-wadel="${esc(c.id)}">✕</button></div>`).join("")}</div>
        <button class="btn small" id="waReg">Fingerabdruck / Passkey einrichten</button></details>
      <details class="card"><summary><span class="sum-l"><span class="ico">${F.icon("cog")}</span><span><h3>Sicherung</h3><span class="small muted">${bk.backups.length ? `${bk.backups.length} Server-Sicherungen` : "verschlüsselt herunterladen"}</span></span></span></summary>
        <p class="small muted">Lädt alle Daten verschlüsselt (AES-256) mit einem Passwort deiner Wahl herunter. Ohne dieses Passwort ist die Datei unlesbar.</p>
        <div class="btns"><button class="btn small" id="bkDown">Verschlüsselte Sicherung herunterladen</button></div>
        <label>Sicherung wiederherstellen<input type="file" id="bkUp" accept=".fitbackup,application/json"></label>
        <p class="small muted">Server-Sicherungen (täglich, 14 Tage): ${bk.backups.map((b) => esc(b.name.replace("fit-", "").replace(".sqlite", ""))).join(", ") || "noch keine – entstehen durch die geplante Aufgabe oben"}.</p></details>`;
    const saveCfg = async () => { const p = { ...(store.profile || {}), notify: { morning: $("#nMorning", el).checked, morningTime: $("#nMorningT", el).value, plans: $("#nPlans", el).checked, weekly: $("#nWeekly", el).checked, weigh: $("#nWeigh", el).checked } }; await kvSet("profile", p); await syncReminders(); toast("Erinnerungen gespeichert ✓"); };
    ["#nMorning", "#nMorningT", "#nPlans", "#nWeekly", "#nWeigh"].forEach((s) => $(s, el).onchange = saveCfg);
    $("#pushOn", el) && ($("#pushOn", el).onclick = async () => { try { await enablePush(); await syncReminders(); toast("Benachrichtigungen aktiv ✓"); await api("push_test", {}); F.render(); } catch (e) { toast(e.message); } });
    $("#pushTest", el) && ($("#pushTest", el).onclick = async () => { const r = await api("push_test", {}); toast(r.results.every((c) => c >= 200 && c < 300) ? "Test gesendet ✓" : "Fehler: " + r.results.join(", ")); });
    $("#cronUrl", el) && ($("#cronUrl", el).onclick = (e) => { e.target.select(); navigator.clipboard?.writeText(e.target.value).then(() => toast("Adresse kopiert")); });
    $("#devTok", el).onclick = async () => { if (dev.active && !confirm("Neuer Schlüssel – der alte funktioniert dann nicht mehr. Fortfahren?")) return; const r = await api("device_token", {});
      $("#devOut", el).innerHTML = `<p class="hint">Dein Zugangsschlüssel (wird nur jetzt angezeigt):<br><input readonly value="${esc(r.token)}" style="font-family:var(--mono);font-size:.78rem;margin-top:6px" id="tokF"></p>`;
      $("#tokF", el).onclick = (e) => { e.target.select(); navigator.clipboard?.writeText(e.target.value).then(() => toast("Kopiert – jetzt in der App einfügen")); }; };
    $("#devRev", el) && ($("#devRev", el).onclick = async () => { if (!confirm("Zugang der Android-App sperren?")) return; await api("device_revoke", {}); F.render(); });
    $("#waReg", el).onclick = async () => {
      try {
        const o = await api("webauthn_reg_options");
        const c = await navigator.credentials.create({ publicKey: { challenge: fromB64u(o.challenge), rp: o.rp, user: { id: fromB64u(o.user.id), name: o.user.name, displayName: o.user.displayName },
          pubKeyCredParams: [{ type: "public-key", alg: -7 }], authenticatorSelection: { userVerification: "required", residentKey: "preferred" }, timeout: 60000, attestation: "none",
          excludeCredentials: o.exclude.map((id) => ({ type: "public-key", id: fromB64u(id) })) } });
        await api("webauthn_reg", { clientDataJSON: b64u(c.response.clientDataJSON), attestationObject: b64u(c.response.attestationObject), name: /Android/.test(navigator.userAgent) ? "Android-Handy" : "Gerät" });
        toast("Fingerabdruck-Anmeldung eingerichtet ✓"); F.render();
      } catch (e) { toast(e.name === "NotAllowedError" ? "Abgebrochen" : e.message); }
    };
    $$("[data-wadel]", el).forEach((b) => b.onclick = async () => { if (!confirm("Passkey entfernen?")) return; await api("webauthn_delete", { id: b.dataset.wadel }); F.render(); });
    $("#bkDown", el).onclick = async () => {
      const pw = prompt("Passwort für die Sicherung (mind. 10 Zeichen). Gut merken – ohne geht es nicht."); if (!pw) return; if (pw.length < 10) return toast("Mindestens 10 Zeichen");
      const data = await fetch("api/?r=export", { credentials: "same-origin" }).then((r) => r.text());
      const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
      const key = await deriveKey(pw, salt);
      const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(data));
      const blob = new Blob([JSON.stringify({ app: "todorotech-fit", v: 1, kdf: "PBKDF2-SHA256-310000", salt: b64u(salt), iv: b64u(iv), data: b64u(ct) })], { type: "application/json" });
      const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `todorotech-fit-${today()}.fitbackup`; a.click();
    };
    $("#bkUp", el).onchange = async (ev) => {
      const file = ev.target.files[0]; if (!file) return;
      try {
        const j = JSON.parse(await file.text()); const pw = prompt("Passwort der Sicherung:"); if (!pw) return;
        const key = await deriveKey(pw, fromB64u(j.salt));
        const plain = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: fromB64u(j.iv) }, key, fromB64u(j.data))));
        if (!confirm(`${plain.entries.length} Einträge und ${plain.goals.length} Ziele wiederherstellen? Bereits vorhandene Einträge werden übersprungen.`)) return;
        const items = plain.entries.map((e) => ({ ...e, meta: typeof e.meta === "string" ? JSON.parse(e.meta) : e.meta, ext_id: e.ext_id || `bk:${e.type}:${e.ts}:${e.v1}:${e.v2 ?? ""}:${e.v3 ?? ""}` }));
        for (let i = 0; i < items.length; i += 1000) await api("entries", { items: items.slice(i, i + 1000) });
        if (!F.state.goals.length) for (const g of plain.goals) await api("goals", g);
        for (const [k, v] of Object.entries(plain.kv || {})) if (v != null && !(await kv())[k]) await kvSet(k, v);
        await F.loadData(); toast("Wiederhergestellt ✓"); F.render();
      } catch (e) { toast(e.name === "OperationError" ? "Falsches Passwort oder beschädigte Datei" : e.message); }
    };
  });
  async function deriveKey(pw, salt) {
    const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(pw), "PBKDF2", false, ["deriveKey"]);
    return crypto.subtle.deriveKey({ name: "PBKDF2", salt, iterations: 310000, hash: "SHA-256" }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
  }

  /* ============ Login per Passkey ============ */
  F.hook("auth", async (el) => {
    if (!window.PublicKeyCredential) return;
    const s = await api("webauthn_status").catch(() => ({})); if (!s.available) return;
    el.innerHTML = `<button class="btn ghost block" id="waLogin">Mit Fingerabdruck anmelden</button>`;
    const go = async () => {
      try {
        const o = await api("webauthn_login_options");
        const c = await navigator.credentials.get({ publicKey: { challenge: fromB64u(o.challenge), rpId: o.rpId, userVerification: "required", timeout: 60000, allowCredentials: o.allow.map((id) => ({ type: "public-key", id: fromB64u(id) })) } });
        await api("webauthn_login", { id: b64u(c.rawId), clientDataJSON: b64u(c.response.clientDataJSON), authenticatorData: b64u(c.response.authenticatorData), signature: b64u(c.response.signature) });
        location.reload();
      } catch (e) { if (e.name !== "NotAllowedError") toast(e.message); }
    };
    $("#waLogin", el).onclick = go;
  });


  /* ============ Cockpit: alles Wichtige ohne Klick ============ */
  const fmtPace = (minPerKm) => minPerKm ? `${Math.floor(minPerKm)}:${pad(Math.round((minPerKm % 1) * 60) % 60)}` : "–";
  const arrow = (d, dec = 0, unit = "", better = 1) => d == null || !isFinite(d) ? "" : Math.abs(d) < Math.pow(10, -dec) / 2 ? `<span class="delta">±0</span>`
    : `<span class="delta ${d * better > 0 ? "up" : "down"}">${d > 0 ? "▲ +" : "▼ −"}${fmt(Math.abs(d), dec)}${unit}</span>`;
  function bars(vals, labels, hi) {
    const W = 300, H = 64, n = vals.length, bw = W / n, mx = Math.max(1, ...vals);
    return `<svg class="spark" viewBox="0 0 ${W} ${H + 14}" preserveAspectRatio="none" aria-label="Kilometer der letzten ${n} Wochen">${vals.map((v, i) => {
      const h = Math.max(v ? 3 : 1, (v / mx) * H);
      return `<rect x="${i * bw + 3}" y="${H - h}" width="${bw - 6}" height="${h}" rx="3" fill="${i === hi ? "#FB3B63" : "rgba(148,163,184,.4)"}"><title>${labels[i]}: ${fmt(v, 1)} km</title></rect>`;
    }).join("")}<text x="2" y="${H + 12}" font-size="9" fill="#8A94A6" font-family="JetBrains Mono">${labels[0]}</text><text x="${W - 2}" y="${H + 12}" text-anchor="end" font-size="9" fill="#8A94A6" font-family="JetBrains Mono">diese Woche</text></svg>`;
  }
  F.hook("heute-top", async (el) => {
    if (F.LEAN) return; // Laufen/Challenge/Woche: über Kacheln, Analyse und Menü erreichbar
    const t = today(), ws = weekStart(t), runs = E().filter(isRun);
    const kmIn = (a, b) => runs.filter((e) => dayKey(e.ts) >= a && dayKey(e.ts) <= b).reduce((s, e) => s + (e.v1 || 0), 0);
    // gleicher Wochenabschnitt der Vorwoche (fairer Vergleich unter der Woche)
    const dow = (new Date(t + "T12:00:00").getDay() + 6) % 7;
    const wk = kmIn(ws, t), lastSame = kmIn(addDays(ws, -7), addDays(ws, -7 + dow)), lastFull = kmIn(addDays(ws, -7), addDays(ws, -1));
    const mStart = t.slice(0, 8) + "01", yStart = t.slice(0, 5) + "01-01";
    const month = kmIn(mStart, t), year = kmIn(yStart, t);
    const weeks = [...Array(12)].map((_, i) => { const a = addDays(ws, -7 * (11 - i)); return [kmIn(a, addDays(a, 6)), dateDE(a).slice(0, 6)]; });
    const avg4 = weeks.slice(7, 11).reduce((s, w) => s + w[0], 0) / 4;
    const lastRun = runs[0];
    const r4 = runs.filter((e) => dayKey(e.ts) >= addDays(t, -28) && e.v1 > 0), pace4 = r4.length ? r4.reduce((s, e) => s + e.v2, 0) / r4.reduce((s, e) => s + e.v1, 0) : null;
    const rPrev = runs.filter((e) => dayKey(e.ts) < addDays(t, -28) && dayKey(e.ts) >= addDays(t, -56) && e.v1 > 0), pacePrev = rPrev.length ? rPrev.reduce((s, e) => s + e.v2, 0) / rPrev.reduce((s, e) => s + e.v1, 0) : null;
    const daysAgo = lastRun ? Math.round((new Date(t) - new Date(dayKey(lastRun.ts))) / 864e5) : null;

    // Trainingstage dieser Woche (Mo–So)
    const trained = new Set(E().filter((e) => ["pushups", "strength", "hold", "activity"].includes(e.type) && dayKey(e.ts) >= ws).map((e) => dayKey(e.ts)));
    const dots = DAYS.map((d, i) => { const k = addDays(ws, i); return `<span class="dot ${trained.has(k) ? "on" : ""} ${k === t ? "today" : ""} ${k > t ? "future" : ""}"><b></b>${d}</span>`; }).join("");

    // Liegestütz-Challenge
    const pg = F.state.goals.filter((g) => g.end >= t && g.start <= t && ["pushups_sum", "pushups_max"].includes(g.metric));
    const pushToday = byType("pushups").filter((e) => dayKey(e.ts) === t).reduce((s, e) => s + (e.v1 || 0), 0);
    const chall = pg.map((g) => {
      const p = F.goalProgress(g);
      if (g.metric === "pushups_sum") {
        const total = (new Date(g.end) - new Date(g.start)) / 864e5 + 1, el = (new Date(t) - new Date(g.start)) / 864e5 + 1;
        const soll = Math.round(g.target * el / total), perDay = g.target / total, diff = (p.value || 0) - soll;
        return `<div class="kpi-goal"><div class="row-b"><span>${esc(g.title)}</span><b>${fmt(p.value)} / ${fmt(g.target)}</b></div>
          <div class="bar"><i style="width:${Math.min(100, p.pct * 100)}%"></i><b style="left:${Math.min(100, el / total * 100)}%" title="Soll heute"></b></div>
          <div class="row-b small"><span class="${diff >= 0 ? "okc" : "warnc"}">${diff >= 0 ? `Vorsprung +${fmt(diff)}` : `Rückstand ${fmt(-diff)} – heute ${fmt(Math.ceil(-diff + perDay))} machen`}</span><span class="muted">≈ ${fmt(Math.ceil(perDay))}/Tag</span></div></div>`;
      }
      return `<div class="kpi-goal"><div class="row-b"><span>${esc(g.title)}</span><b>${fmt(p.value)} / ${fmt(g.target)}</b></div>
        <div class="bar"><i style="width:${Math.min(100, p.pct * 100)}%"></i></div><div class="row-b small"><span class="muted">bester Satz · noch ${fmt(Math.max(0, g.target - (p.value || 0)))} Wdh.</span><span class="muted">${p.daysLeft} Tage</span></div></div>`;
    }).join("");

    // Hinweis, wenn Ziele erst später starten
    const later = F.state.goals.filter((g) => g.start > t && ["pushups_sum", "pushups_max"].includes(g.metric));

    // Wochenbericht-Vorschau (letzte Woche)
    let rep = null; try { rep = await api("report"); } catch (e) {}

    el.innerHTML = `
      <section class="card cockpit">
        <div class="card-head"><h2>Laufen</h2><a class="small" href="#verlauf" data-view="laufen">Analyse →</a></div>
        <div class="kpi-row">
          <div class="kpi big"><span class="l">Diese Woche</span><span class="v">${fmt(wk, 1)}<small>km</small></span>${arrow(wk - lastSame, 1, " km")}<span class="s">bis ${["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"][dow]} letzter Woche: ${fmt(lastSame, 1)} km</span></div>
          <div class="kpi"><span class="l">${new Date().toLocaleDateString("de-DE", { month: "long" })}</span><span class="v">${fmt(month, 1)}<small>km</small></span></div>
          <div class="kpi"><span class="l">${t.slice(0, 4)}</span><span class="v">${fmt(year, 0)}<small>km</small></span></div>
        </div>
        ${bars(weeks.map((w) => w[0]), weeks.map((w) => w[1]), 11)}
        <div class="kpi-row three">
          <div class="kpi"><span class="l">Ø 4 Wochen</span><span class="v sm">${fmt(avg4, 1)}<small>km/Wo</small></span></div>
          <div class="kpi"><span class="l">Ø Tempo 4 Wo.</span><span class="v sm">${fmtPace(pace4)}<small>/km</small></span>${pacePrev && pace4 ? arrow((pacePrev - pace4) * 60, 0, " s/km", 1) : ""}</div>
          <div class="kpi"><span class="l">Letzter Lauf</span><span class="v sm">${lastRun ? fmt(lastRun.v1, 1) : "–"}<small>km</small></span><span class="s">${lastRun ? (daysAgo === 0 ? "heute" : daysAgo === 1 ? "gestern" : `vor ${daysAgo} Tagen`) : "noch keiner"}</span></div>
        </div>
        ${lastFull && wk > lastFull * 1.1 ? `<p class="hint">Schon ${Math.round((wk / lastFull - 1) * 100)} % mehr als letzte Woche – Umfang nicht weiter steigern (10-%-Regel).</p>` : ""}
      </section>
      ${chall || later.length ? `<section class="card cockpit">` : `<section hidden>`}
        ${chall ? `<div class="card-head"><h2>Liegestütz-Challenge</h2><span class="small muted">heute ${fmt(pushToday)}</span></div>${chall}` : later.length ? `<p class="small muted">Liegestütz-Ziel startet am ${dateDE(later[0].start)}.</p>` : ""}
      </section>
      ${rep ? `<section class="card cockpit"><div class="card-head"><h2>Letzte Woche</h2><a class="small" href="#verlauf" data-view="woche">Bericht →</a></div>
        <p class="small" style="margin:0">${esc(rep.short)}</p>${rep.tips?.[0] ? `<p class="small muted" style="margin:6px 0 0">${esc(rep.tips[0])}</p>` : ""}</section>` : ""}`;
    $$("[data-view]", el).forEach((a) => a.onclick = () => { F.state.aview = a.dataset.view; if (a.dataset.view === "woche") F.state.weekOff = 1; });
  });

  /* ============ Wochenbericht-Einstellungen ============ */
  F.hook("mehr", async (el) => {
    const cfg = (await kv()).report || { push: true, email: "info@todorotech.de" };
    el.innerHTML = `<details class="card"><summary><span class="sum-l"><span class="ico">${F.ic("chart")}</span><span><h3>Wochenbericht</h3><span class="small muted">montags ab 7 Uhr · ${cfg.email ? "E-Mail + " : ""}${cfg.push ? "Push" : ""}</span></span></span></summary>
      <form id="repForm"><label>E-Mail-Adresse (leer = keine E-Mail)<input name="email" type="email" value="${esc(cfg.email || "")}" placeholder="name@beispiel.de"></label>
      <label class="check"><input type="checkbox" name="push" ${cfg.push ? "checked" : ""}> Zusätzlich als Push-Benachrichtigung</label>
      <p class="small muted">Der Bericht enthält Kilometer, Trainingstage, Liegestütze, Ziele und – falls vorhanden – Ruhepuls, HRV, Schlaf und Gewicht. E-Mails sind nicht Ende-zu-Ende verschlüsselt.</p>
      <div class="btns"><button class="btn">Speichern</button><button type="button" class="btn ghost" id="repTest">Jetzt Testbericht senden</button></div></form></details>`;
    const f = $("#repForm", el);
    f.onsubmit = async (ev) => { ev.preventDefault(); const d = new FormData(f); await kvSet("report", { email: String(d.get("email") || "").trim(), push: !!d.get("push") }); toast("Gespeichert ✓"); };
    $("#repTest", el).onclick = async () => { try { const r = await api("report_test", {}); toast(r.email ? "Bericht verschickt ✓" : r.push?.length ? "Push verschickt ✓" : "Versand fehlgeschlagen – E-Mail-Adresse prüfen"); } catch (e) { toast(e.message); } };
  });
  // Erinnerungen bei jedem App-Start aktuell halten (Plan-Sätze ändern sich)
  F.hook("heute-bottom", () => { if (!F.state._remSynced) { F.state._remSynced = true; kv().then((s) => { if (s.reminders || s.plans?.length) syncReminders(); }).catch(() => {}); } });
  F.syncReminders = syncReminders; F.readinessNow = async () => { const p = (await kv()).profile || {}, prof = hrProfile(p); return readiness(today(), prof, dayLoads(prof)); }; F.band = band; F.readyRing = ring; F.streak = streak; F.celebrate = celebrate; F.hrProfile = hrProfile;
})();
