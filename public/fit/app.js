/* Todorotech Fit – private Fitness-PWA
   Tabs: Heute · Erfassen · Ziele · Verlauf · Einstellungen */
(() => {
  "use strict";

  /* ================= Grundlagen ================= */
  const API = "api/?r=";
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const app = $("#app");
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const fmt = (n, d = 0) => (n == null || isNaN(n) ? "–" : Number(n).toLocaleString("de-DE", { maximumFractionDigits: d, minimumFractionDigits: 0 }));
  const pad = (n) => String(n).padStart(2, "0");
  const isoLocal = (d = new Date()) => {
    const o = -d.getTimezoneOffset(), s = o >= 0 ? "+" : "-";
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}${s}${pad(Math.floor(Math.abs(o) / 60))}:${pad(Math.abs(o) % 60)}`;
  };
  const dayKey = (ts) => String(ts).slice(0, 10);
  const today = () => isoLocal().slice(0, 10);
  const addDays = (key, n) => { const d = new Date(key + "T12:00:00"); d.setDate(d.getDate() + n); return isoLocal(d).slice(0, 10); };
  const dateDE = (key) => { const [y, m, d] = String(key).slice(0, 10).split("-"); return `${d}.${m}.${y}`; };
  const timeDE = (ts) => (String(ts).length > 10 ? String(ts).slice(11, 16) : "");
  const toast = (msg) => { const t = $("#toast"); t.textContent = msg; t.classList.add("on"); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove("on"), 2600); };
  const vibrate = (ms) => { try { navigator.vibrate && navigator.vibrate(ms); } catch (e) {} };

  const ICON = {
    home: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>',
    plus: '<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
    chart: '<path d="M3 20h18"/><path d="M4 16l5-6 4 3 7-8"/>',
    cog: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3h0a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8v0a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    push: '<path d="M3 17h18"/><path d="M5 14l5-3h6l3 3"/><circle cx="18" cy="9" r="2"/>',
    heart: '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8z"/><path d="M3.5 12h4l2-3 3 6 2-3h6"/>',
    bp: '<circle cx="12" cy="13" r="7"/><path d="M12 13l3-3M12 3v3"/>',
    scale: '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M8 9a5 5 0 0 1 8 0"/><path d="M12 9l1 3"/>',
    dumbbell: '<path d="M6 7v10M18 7v10M3 10v4M21 10v4M6 12h12"/>',
    run: '<circle cx="14" cy="4" r="2"/><path d="M6 20l4-6 3 2 2-5 4 3M9 9l3-2 3 2"/>',
    steps: '<path d="M7 18c-1.7 0-3-1.6-3-4.5S5.3 7 7 7s3 2.6 3 5.5S8.7 18 7 18zM17 13c-1.7 0-3-1.6-3-4.5S15.3 2 17 2s3 2.6 3 5.5-1.3 5.5-3 5.5z"/><path d="M5 21h4M15 16h4"/>',
  };
  const icon = (n) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[n]}</svg>`;

  /* ================= API ================= */
  const QKEY = "fitQueue";
  async function api(route, data, method) {
    const opt = { method: method || (data ? "POST" : "GET"), credentials: "same-origin", headers: { "X-Fit": "1" } };
    if (data) { opt.headers["Content-Type"] = "application/json"; opt.body = JSON.stringify(data); }
    const res = await fetch(API + route, opt);
    let j = {};
    try { j = await res.json(); } catch (e) {}
    if (res.status === 401 && !["login", "setup", "status"].includes(route)) { state.logged = false; render(); throw new Error("Bitte erneut anmelden."); }
    if (!res.ok) throw new Error(j.error || `Fehler ${res.status}`);
    return j;
  }
  async function addEntries(items) {
    try {
      const r = await api("entries", { items });
      await loadData();
      return r;
    } catch (e) {
      if (e instanceof TypeError) { // offline -> zwischenspeichern
        const q = JSON.parse(localStorage.getItem(QKEY) || "[]");
        q.push(...items); localStorage.setItem(QKEY, JSON.stringify(q));
        items.forEach((it) => state.entries.unshift({ ...it, id: "q" + Math.random(), queued: true }));
        toast("Offline gespeichert – wird später übertragen");
        return { added: items.length, queued: true };
      }
      throw e;
    }
  }
  async function flushQueue() {
    const q = JSON.parse(localStorage.getItem(QKEY) || "[]");
    if (!q.length) return;
    try { await api("entries", { items: q }); localStorage.removeItem(QKEY); toast(`${q.length} offline gespeicherte Einträge übertragen`); } catch (e) {}
  }

  /* ================= Zustand ================= */
  const state = { logged: false, setup: false, entries: [], goals: [], tab: "heute", hist: { series: "pushups", range: 90 }, installEvt: null };

  async function loadData() {
    const [e, g] = await Promise.all([api("entries&limit=20000"), api("goals")]);
    state.entries = e.entries; state.goals = g.goals;
  }
  const byType = (t) => state.entries.filter((e) => e.type === t);
  const RUN_SPORTS = ["Run", "TrailRun", "VirtualRun", "Laufen"];
  const isRun = (e) => e.type === "activity" && RUN_SPORTS.includes(e.meta?.sport);

  /* ================= Kennzahlen & Ziele ================= */
  const METRICS = {
    pushups_max:  { label: "Liegestütze am Stück (bester Satz)", unit: "Wdh.", kind: "max", type: "pushups" },
    pushups_sum:  { label: "Liegestütze gesamt im Zeitraum", unit: "Wdh.", kind: "sum", type: "pushups" },
    run_km:       { label: "Laufkilometer im Zeitraum", unit: "km", kind: "sum", filter: isRun, dec: 1 },
    act_km:       { label: "Kilometer gesamt (alle Aktivitäten)", unit: "km", kind: "sum", type: "activity", dec: 1 },
    train_days:   { label: "Trainingstage im Zeitraum", unit: "Tage", kind: "days" },
    steps_avg:    { label: "Schritte pro Tag (Durchschnitt)", unit: "Schritte", kind: "avg", type: "steps" },
    weight:       { label: "Körpergewicht", unit: "kg", kind: "last", type: "weight", dec: 1 },
    rest_hr:      { label: "Ruhepuls (Ø der letzten 7 Tage)", unit: "bpm", kind: "avg7", type: "hr", filter: (e) => (e.meta?.context || "ruhe") === "ruhe" },
    bp_sys:       { label: "Blutdruck systolisch (Ø 7 Tage)", unit: "mmHg", kind: "avg7", type: "bp" },
    bp_dia:       { label: "Blutdruck diastolisch (Ø 7 Tage)", unit: "mmHg", kind: "avg7", type: "bp", val: (e) => e.v2 },
  };
  const metricEntries = (m) => state.entries.filter((e) => (m.type ? e.type === m.type : true) && (m.filter ? m.filter(e) : true));

  function metricValue(key, start, end) {
    const m = METRICS[key];
    const val = m.val || ((e) => e.v1);
    if (m.kind === "days") {
      const days = new Set(state.entries.filter((e) => ["pushups", "strength", "activity"].includes(e.type) && dayKey(e.ts) >= start && dayKey(e.ts) <= end).map((e) => dayKey(e.ts)));
      return days.size;
    }
    const inP = metricEntries(m).filter((e) => dayKey(e.ts) >= start && dayKey(e.ts) <= end && val(e) != null);
    if (m.kind === "sum") return inP.reduce((s, e) => s + val(e), 0);
    if (m.kind === "max") return inP.length ? Math.max(...inP.map(val)) : 0;
    if (m.kind === "avg") return inP.length ? inP.reduce((s, e) => s + val(e), 0) / inP.length : null;
    if (m.kind === "last") return inP.length ? val(inP[0]) : null; // Einträge sind absteigend sortiert
    if (m.kind === "avg7") {
      if (!inP.length) return null;
      const lastDay = dayKey(inP[0].ts), from = addDays(lastDay, -6);
      const w = inP.filter((e) => dayKey(e.ts) >= from);
      return w.reduce((s, e) => s + val(e), 0) / w.length;
    }
    return null;
  }
  function baselineFor(g) {
    if (g.baseline != null && g.baseline !== "") return Number(g.baseline);
    const m = METRICS[g.metric], val = m.val || ((e) => e.v1);
    const all = metricEntries(m).filter((e) => val(e) != null);
    const before = all.find((e) => dayKey(e.ts) <= g.start); // jüngster Wert vor Start
    if (before) return val(before);
    const inP = all.filter((e) => dayKey(e.ts) >= g.start);
    return inP.length ? val(inP[inP.length - 1]) : null;
  }
  function goalProgress(g) {
    const m = METRICS[g.metric]; if (!m) return null;
    const end = g.end < today() ? g.end : today();
    const value = metricValue(g.metric, g.start, end);
    const total = (new Date(g.end) - new Date(g.start)) / 864e5 + 1;
    const elapsed = Math.min(total, Math.max(0, (new Date(end) - new Date(g.start)) / 864e5 + 1));
    const timeFrac = elapsed / total;
    let pct, expected = null;
    if (["sum", "days"].includes(m.kind)) { pct = value / g.target; expected = timeFrac; }
    else if (["max", "avg"].includes(m.kind)) { pct = value == null ? 0 : value / g.target; }
    else {
      const base = baselineFor(g);
      if (value == null || base == null || base === Number(g.target)) pct = value != null && value === Number(g.target) ? 1 : 0;
      else pct = (base - value) / (base - g.target);
    }
    pct = Math.max(0, Math.min(1.5, pct || 0));
    const done = pct >= 1;
    const status = done ? ["Erreicht", "ok"] : g.end < today() ? ["Abgelaufen", "warn"]
      : expected != null ? (pct + 0.02 >= expected ? ["Im Plan", "ok"] : ["Hinter Plan", "warn"]) : ["Läuft", ""];
    return { value, pct, expected, status, daysLeft: Math.max(0, Math.ceil((new Date(g.end) - new Date(today())) / 864e5)), m };
  }

  /* ================= Diagramm ================= */
  function chart(series, { target = null, unit = "", height = 190, dec = 0 } = {}) {
    const W = 360, H = height, P = { l: 38, r: 12, t: 14, b: 26 };
    const pts = series.flatMap((s) => s.pts);
    if (pts.length < 1) return `<div class="empty">Noch keine Daten in diesem Zeitraum.</div>`;
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]).concat(target != null ? [target] : []);
    let x0 = Math.min(...xs), x1 = Math.max(...xs); if (x0 === x1) { x0 -= 864e5; x1 += 864e5; }
    let y0 = Math.min(...ys), y1 = Math.max(...ys); const pad = (y1 - y0) * 0.12 || Math.abs(y1) * 0.1 || 1; y0 -= pad; y1 += pad;
    if (series.every((s) => s.zero)) y0 = Math.min(0, y0);
    const X = (x) => P.l + ((x - x0) / (x1 - x0)) * (W - P.l - P.r), Y = (y) => H - P.b - ((y - y0) / (y1 - y0)) * (H - P.t - P.b);
    let g = "";
    for (let i = 0; i <= 4; i++) {
      const yv = y0 + ((y1 - y0) * i) / 4, yy = Y(yv);
      g += `<line x1="${P.l}" x2="${W - P.r}" y1="${yy}" y2="${yy}" stroke="rgba(241,245,249,.07)"/>`;
      g += `<text x="${P.l - 6}" y="${yy + 3}" text-anchor="end" font-size="9" fill="#94A3B8" font-family="JetBrains Mono">${fmt(yv, y1 - y0 < 10 ? 1 : 0)}</text>`;
    }
    const d0 = new Date(x0), d1 = new Date(x1);
    g += `<text x="${P.l}" y="${H - 8}" font-size="9" fill="#94A3B8" font-family="JetBrains Mono">${pad2(d0)}</text><text x="${W - P.r}" y="${H - 8}" text-anchor="end" font-size="9" fill="#94A3B8" font-family="JetBrains Mono">${pad2(d1)}</text>`;
    if (target != null) g += `<line x1="${P.l}" x2="${W - P.r}" y1="${Y(target)}" y2="${Y(target)}" stroke="#F1F5F9" stroke-opacity=".5" stroke-dasharray="5 5"/><text x="${W - P.r}" y="${Y(target) - 5}" text-anchor="end" font-size="9" fill="#F1F5F9" font-family="JetBrains Mono">Ziel ${fmt(target, dec)}</text>`;
    series.forEach((s) => {
      const sp = [...s.pts].sort((a, b) => a[0] - b[0]);
      const path = sp.map((p, i) => `${i ? "L" : "M"}${X(p[0]).toFixed(1)} ${Y(p[1]).toFixed(1)}`).join(" ");
      if (s.area && sp.length > 1) g += `<path d="${path} L${X(sp[sp.length - 1][0])} ${H - P.b} L${X(sp[0][0])} ${H - P.b}Z" fill="${s.color}" fill-opacity=".12"/>`;
      if (s.bars) sp.forEach((p) => { g += `<rect x="${X(p[0]) - 3}" y="${Y(p[1])}" width="6" height="${Math.max(0, H - P.b - Y(p[1]))}" rx="2" fill="${s.color}" fill-opacity=".85"/>`; });
      else g += `<path d="${path}" fill="none" stroke="${s.color}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/>`;
      const last = sp[sp.length - 1];
      g += `<circle cx="${X(last[0])}" cy="${Y(last[1])}" r="4" fill="${s.color}"/>`;
    });
    const legend = series.length > 1 ? `<div class="btns small muted">${series.map((s) => `<span><i style="display:inline-block;width:10px;height:3px;background:${s.color};vertical-align:middle;margin-right:5px"></i>${esc(s.name)}</span>`).join(" ")}</div>` : "";
    return `<div class="chart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Verlauf ${esc(unit)}">${g}</svg>${legend}</div>`;
  }
  const pad2 = (d) => `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${String(d.getFullYear()).slice(2)}`;
  const tsNum = (key) => new Date(String(key).slice(0, 10) + "T12:00:00").getTime();
  function dailyAgg(list, fn = "sum", val = (e) => e.v1) {
    const m = new Map();
    list.forEach((e) => { const k = dayKey(e.ts), v = val(e); if (v == null) return; const a = m.get(k) || []; a.push(v); m.set(k, a); });
    return [...m].map(([k, a]) => [tsNum(k), fn === "sum" ? a.reduce((s, x) => s + x, 0) : fn === "max" ? Math.max(...a) : a.reduce((s, x) => s + x, 0) / a.length]);
  }
  function weeklySum(list, val = (e) => e.v1) {
    const m = new Map();
    list.forEach((e) => { const d = new Date(dayKey(e.ts) + "T12:00:00"); const wd = (d.getDay() + 6) % 7; d.setDate(d.getDate() - wd); const k = d.getTime(); m.set(k, (m.get(k) || 0) + (val(e) || 0)); });
    return [...m];
  }

  /* ================= Rahmen ================= */
  const TABS = [["heute", "Heute", "home"], ["erfassen", "Erfassen", "plus"], ["ziele", "Ziele", "target"], ["verlauf", "Verlauf", "chart"], ["einstellungen", "Mehr", "cog"]];
  function shell(inner, title) {
    return `<header class="top"><span class="wm">Todo<b>rotech</b> Fit</span><span class="mono muted">${esc(title)}</span></header>
      <main>${inner}</main>
      <nav class="tabs" aria-label="Navigation">${TABS.map(([k, l, i]) => `<a href="#${k}" class="${state.tab === k ? "on" : ""}">${icon(i)}<span>${l}</span></a>`).join("")}</nav>`;
  }

  /* ================= Anmeldung ================= */
  function renderAuth() {
    const setup = state.setup;
    app.innerHTML = `<div class="auth"><div class="card">
      <span class="wm">Todo<b>rotech</b> Fit</span>
      <h1>${setup ? "Einrichtung" : "Anmelden"}</h1>
      <p class="muted small">${setup ? "Einmalig: Einrichtungscode eingeben und ein eigenes Passwort festlegen (mind. 12 Zeichen)." : "Privater Bereich. Bitte mit deinem Passwort anmelden."}</p>
      <form id="authForm" autocomplete="on">
        ${setup ? `<label>Einrichtungscode<input name="code" required autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="FIT-XXXX-XXXX-XXXX"></label>` : ""}
        <input type="text" name="username" value="fit" autocomplete="username" hidden>
        <label>Passwort<input name="password" type="password" required minlength="${setup ? 12 : 1}" autocomplete="${setup ? "new-password" : "current-password"}"></label>
        ${setup ? `<label>Passwort wiederholen<input name="password2" type="password" required minlength="12" autocomplete="new-password"></label>` : ""}
        <p class="err" id="authErr" hidden></p>
        <button class="btn block">${setup ? "Einrichten" : "Anmelden"}</button>
      </form></div></div>`;
    $("#authForm").onsubmit = async (ev) => {
      ev.preventDefault();
      const f = new FormData(ev.target), err = $("#authErr");
      err.hidden = true;
      try {
        if (setup) {
          if (f.get("password") !== f.get("password2")) throw new Error("Die Passwörter stimmen nicht überein.");
          await api("setup", { code: f.get("code"), password: f.get("password") });
        } else await api("login", { password: f.get("password") });
        state.logged = true; state.setup = false;
        await start();
      } catch (e) { err.textContent = e.message; err.hidden = false; }
    };
  }

  /* ================= Heute ================= */
  function renderHeute() {
    const t = today();
    const push = byType("pushups").filter((e) => dayKey(e.ts) === t).reduce((s, e) => s + (e.v1 || 0), 0);
    const lastOf = (type, f = () => true) => state.entries.find((e) => e.type === type && f(e));
    const steps = lastOf("steps"), bp = lastOf("bp"), w = lastOf("weight"), hr = lastOf("hr");
    const monday = (() => { const d = new Date(); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return isoLocal(d).slice(0, 10); })();
    const runKm = state.entries.filter((e) => isRun(e) && dayKey(e.ts) >= monday).reduce((s, e) => s + (e.v1 || 0), 0);
    const when = (e) => (e ? (dayKey(e.ts) === t ? "heute " + timeDE(e.ts) : dateDE(e.ts)) : "noch kein Wert");
    const goals = state.goals.filter((g) => g.end >= t).slice(0, 4);
    const h = new Date().getHours();
    const hello = h < 11 ? "Guten Morgen" : h < 18 ? "Hallo" : "Guten Abend";
    app.innerHTML = shell(`
      <section><h1>${hello}, Oliver.</h1><p class="muted small">${new Date().toLocaleDateString("de-DE", { weekday: "long", day: "numeric", month: "long" })}</p></section>
      ${state.installEvt ? `<button class="btn ghost block" id="installBtn">App auf dem Startbildschirm installieren</button>` : ""}
      <section class="grid2">
        <a class="stat" href="#erfassen"><span class="l">Liegestütze heute</span><span class="v">${fmt(push)}</span><span class="d">${byType("pushups").filter((e) => dayKey(e.ts) === t).length} Sätze</span></a>
        <a class="stat" href="#verlauf" data-series="run"><span class="l">Laufen diese Woche</span><span class="v">${fmt(runKm, 1)}<small>km</small></span><span class="d">seit Montag</span></a>
        <a class="stat" href="#verlauf" data-series="bp"><span class="l">Blutdruck</span><span class="v">${bp ? `${fmt(bp.v1)}/${fmt(bp.v2)}` : "–"}</span><span class="d">${when(bp)}${bp?.v3 ? ` · Puls ${fmt(bp.v3)}` : ""}</span></a>
        <a class="stat" href="#verlauf" data-series="hr"><span class="l">Puls</span><span class="v">${hr ? fmt(hr.v1) : "–"}<small>bpm</small></span><span class="d">${when(hr)}</span></a>
        <a class="stat" href="#verlauf" data-series="weight"><span class="l">Gewicht</span><span class="v">${w ? fmt(w.v1, 1) : "–"}<small>kg</small></span><span class="d">${when(w)}</span></a>
        <a class="stat" href="#verlauf" data-series="steps"><span class="l">Schritte</span><span class="v">${steps ? fmt(steps.v1) : "–"}</span><span class="d">${steps ? dateDE(steps.ts) : "Import unter „Mehr“"}</span></a>
      </section>
      <section class="card"><div class="card-head"><h2>Ziele</h2><a href="#ziele" class="small">Alle →</a></div>
        ${goals.length ? goals.map(goalHTML).join("") : `<div class="empty">Noch keine Ziele. <a href="#ziele">Jetzt ein Jahres- oder Halbjahresziel setzen</a>.</div>`}
      </section>
      <section class="btns"><a class="btn" href="#erfassen" data-open="push">Liegestütze zählen</a><a class="btn ghost" href="#erfassen" data-open="bp">Blutdruck messen</a></section>
    `, "Heute");
    $$("[data-series]").forEach((a) => a.addEventListener("click", () => { state.hist.series = a.dataset.series; }));
    $$("[data-open]").forEach((a) => a.addEventListener("click", () => { state.openCard = a.dataset.open; }));
    const ib = $("#installBtn"); if (ib) ib.onclick = install;
  }
  function goalHTML(g) {
    const p = goalProgress(g); if (!p) return "";
    const dec = p.m.dec || 0;
    return `<div class="goal"><div class="goal-top"><span class="goal-title">${esc(g.title)}</span><span class="pill ${p.status[1]}">${p.status[0]}</span></div>
      <div class="bar"><i style="width:${Math.min(100, p.pct * 100)}%"></i>${p.expected != null && p.expected < 1 ? `<b style="left:${p.expected * 100}%" title="Soll heute"></b>` : ""}</div>
      <div class="goal-meta"><span>${p.value == null ? "noch keine Daten" : `${fmt(p.value, dec)} von ${fmt(g.target, dec)} ${esc(p.m.unit)}`}</span><span>${Math.round(p.pct * 100)} % · ${p.daysLeft} Tage</span></div></div>`;
  }

  /* ================= Erfassen ================= */
  function renderErfassen() {
    const nowL = isoLocal().slice(0, 16);
    const open = state.openCard; state.openCard = null;
    const card = (id, ico, title, sub, body) => `<details class="card" id="c-${id}" ${open === id ? "open" : ""}><summary><span class="sum-l"><span class="ico">${icon(ico)}</span><span><h3>${title}</h3><span class="small muted">${sub}</span></span></span></summary>${body}</details>`;
    app.innerHTML = shell(`
      ${card("push", "push", "Liegestütze", "Zähler oder manuell", `
        <div class="btns"><button class="btn" data-counter="tap">Zähler: Tippen</button><button class="btn ghost" data-counter="motion">Zähler: Hosentasche</button></div>
        <p class="hint"><b>Tippen:</b> Handy unter die Brust legen und mit Nase oder Kinn bei jeder Wiederholung antippen. Am zuverlässigsten.<br><b>Hosentasche:</b> Erkennt die Bewegung über den Beschleunigungssensor. Experimentell, Empfindlichkeit einstellbar.</p>
        <form data-type="pushups"><div class="row"><label>Wiederholungen<input name="v1" type="number" inputmode="numeric" min="1" required></label><label>Zeitpunkt<input name="ts" type="datetime-local" value="${nowL}"></label></div><button class="btn ghost">Satz speichern</button></form>`)}
      ${card("bp", "bp", "Blutdruck", "Bluetooth-Messgerät oder manuell", `
        <div class="btns"><button class="btn" id="bleBp">Mit Messgerät verbinden</button><button class="btn ghost small" id="bleBpAll">Gerät nicht gefunden? Alle anzeigen</button></div>
        <p class="hint">Messung am Gerät starten, dann hier verbinden. Viele Geräte senden die Werte erst nach Ende der Messung. Werte erscheinen unten zum Prüfen.</p>
        <div id="bpOut"></div>
        <form data-type="bp"><div class="row"><label>Systolisch<input name="v1" type="number" inputmode="numeric" min="50" max="260" required></label><label>Diastolisch<input name="v2" type="number" inputmode="numeric" min="30" max="160" required></label><label>Puls<input name="v3" type="number" inputmode="numeric" min="25" max="230"></label></div>
        <label>Zeitpunkt<input name="ts" type="datetime-local" value="${nowL}"></label><button class="btn ghost">Manuell speichern</button></form>`)}
      ${card("hr", "heart", "Puls", "Bluetooth (Brustgurt/Uhr) oder manuell", `
        <div class="btns"><button class="btn" id="bleHr">Pulsmesser verbinden</button></div>
        <div id="hrOut"></div>
        <form data-type="hr"><div class="row"><label>Puls (bpm)<input name="v1" type="number" inputmode="numeric" min="25" max="230" required></label>
        <label>Art<select name="context"><option value="ruhe">Ruhepuls</option><option value="training">Training</option><option value="sonstig">Sonstiges</option></select></label></div>
        <label>Zeitpunkt<input name="ts" type="datetime-local" value="${nowL}"></label><button class="btn ghost">Speichern</button></form>`)}
      ${card("weight", "scale", "Gewicht", "Körpergewicht in kg", `
        <form data-type="weight"><div class="row"><label>Gewicht (kg)<input name="v1" type="number" inputmode="decimal" step="0.1" min="30" max="250" required></label><label>Zeitpunkt<input name="ts" type="datetime-local" value="${nowL}"></label></div><button class="btn ghost">Speichern</button></form>`)}
      ${card("strength", "dumbbell", "Krafttraining", "Übung, Sätze, Wiederholungen, Gewicht", `
        <form data-type="strength"><label>Übung<input name="note" list="exList" required placeholder="z. B. Klimmzüge"></label>
        <datalist id="exList">${["Kniebeugen", "Klimmzüge", "Dips", "Bankdrücken", "Kreuzheben", "Schulterdrücken", "Rudern", "Ausfallschritte", "Plank (Sekunden)", "Burpees", "Sit-ups"].map((x) => `<option value="${x}">`).join("")}</datalist>
        <div class="row"><label>Sätze<input name="v3" type="number" inputmode="numeric" min="1" value="3"></label><label>Wdh.<input name="v1" type="number" inputmode="numeric" min="1" required></label><label>Gewicht (kg)<input name="v2" type="number" inputmode="decimal" step="0.5" min="0"></label></div>
        <label>Zeitpunkt<input name="ts" type="datetime-local" value="${nowL}"></label><button class="btn ghost">Speichern</button></form>`)}
      ${card("activity", "run", "Lauf / Aktivität", "Manuell (Strava wird automatisch geholt)", `
        <form data-type="activity"><label>Sportart<select name="sport"><option value="Run">Laufen</option><option value="Walk">Gehen</option><option value="Hike">Wandern</option><option value="Ride">Radfahren</option><option value="Swim">Schwimmen</option><option value="Workout">Sonstiges Training</option></select></label>
        <div class="row"><label>Distanz (km)<input name="v1" type="number" inputmode="decimal" step="0.01" min="0"></label><label>Dauer (Min.)<input name="v2" type="number" inputmode="decimal" min="1" required></label><label>Ø Puls<input name="v3" type="number" inputmode="numeric" min="40" max="230"></label></div>
        <label>Bezeichnung<input name="note" placeholder="z. B. Langer Lauf"></label>
        <label>Zeitpunkt<input name="ts" type="datetime-local" value="${nowL}"></label><button class="btn ghost">Speichern</button></form>`)}
      ${card("steps", "steps", "Schritte", "Tageswert manuell", `
        <form data-type="steps"><div class="row"><label>Schritte<input name="v1" type="number" inputmode="numeric" min="0" required></label><label>Tag<input name="day" type="date" value="${today()}"></label></div><button class="btn ghost">Speichern</button></form>`)}
    `, "Erfassen");

    $$("form[data-type]").forEach((f) => f.onsubmit = async (ev) => {
      ev.preventDefault();
      const d = Object.fromEntries(new FormData(f)), type = f.dataset.type;
      const e = { type, v1: d.v1, v2: d.v2, v3: d.v3, note: d.note, source: "manual",
        ts: d.day ? d.day + "T12:00:00" : isoLocal(d.ts ? new Date(d.ts) : new Date()) };
      if (type === "hr") e.meta = { context: d.context };
      if (type === "activity") e.meta = { sport: d.sport };
      if (type === "steps") e.ext_id = "manual:steps:" + d.day;
      try { await addEntries([e]); toast("Gespeichert ✓"); vibrate(20); f.reset(); $$("input[type=datetime-local]", f).forEach((i) => (i.value = isoLocal().slice(0, 16))); }
      catch (err) { toast(err.message); }
    });
    $$("[data-counter]").forEach((b) => b.onclick = () => openCounter(b.dataset.counter));
    $("#bleBp").onclick = () => connectBP(false);
    $("#bleBpAll").onclick = () => connectBP(true);
    $("#bleHr").onclick = connectHR;
    if (open) $("#c-" + open)?.scrollIntoView({ block: "start" });
  }

  /* ---------- Liegestütz-Zähler ---------- */
  let wakeLock = null;
  async function keepAwake(on) {
    try { if (on && "wakeLock" in navigator) wakeLock = await navigator.wakeLock.request("screen"); else if (!on && wakeLock) { await wakeLock.release(); wakeLock = null; } } catch (e) {}
  }
  let audioCtx = null;
  function beep(f = 880, ms = 70) {
    try { audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)(); const o = audioCtx.createOscillator(), g = audioCtx.createGain();
      o.frequency.value = f; g.gain.value = 0.08; o.connect(g); g.connect(audioCtx.destination); o.start(); o.stop(audioCtx.currentTime + ms / 1000); } catch (e) {}
  }
  function openCounter(mode) {
    let count = 0, sets = [], lastRep = 0, listening = false, sens = Number(localStorage.getItem("fitSens") || 1.0);
    const el = document.createElement("div");
    el.className = "counter";
    el.innerHTML = `
      <div><div class="card-head"><h2>Liegestütze · ${mode === "tap" ? "Tippen" : "Hosentasche"}</h2><button class="x" data-close aria-label="Schließen">✕</button></div>
        <p class="small muted" data-hint>${mode === "tap" ? "Tippe bei jeder Wiederholung auf die große Fläche, mit Nase, Kinn oder Hand." : "Starten, Handy in die vordere Hosentasche stecken, nach dem Signalton loslegen."}</p>
        ${mode === "motion" ? `<label>Empfindlichkeit<input type="range" min="0.4" max="2.4" step="0.1" value="${sens}" data-sens></label><div class="meter"><i data-meter></i></div>` : ""}</div>
      <div class="big" data-area><div><div class="num" data-num>0</div><div class="mono muted" data-sets></div></div></div>
      <div class="btns">${mode === "motion" ? `<button class="btn block" data-go>Start (3 s Countdown)</button>` : ""}
        <button class="btn ghost" data-minus>−1</button><button class="btn ghost" data-reset>0</button><button class="btn" style="flex:1" data-save>Satz speichern</button></div>`;
    document.body.appendChild(el);
    keepAwake(true);
    const num = $("[data-num]", el), setsEl = $("[data-sets]", el);
    const show = () => { num.textContent = count; setsEl.textContent = sets.length ? `Gespeicherte Sätze: ${sets.join(" · ")}` : ""; };
    const rep = () => { const t = Date.now(); if (t - lastRep < 450) return; lastRep = t; count++; show(); vibrate(25); beep(); el.classList.add("flash"); setTimeout(() => el.classList.remove("flash"), 150); };
    if (mode === "tap") $("[data-area]", el).addEventListener("pointerdown", (e) => { e.preventDefault(); rep(); });
    $("[data-minus]", el).onclick = () => { count = Math.max(0, count - 1); show(); };
    $("[data-reset]", el).onclick = () => { count = 0; show(); };
    const close = () => { stopMotion(); keepAwake(false); el.remove(); render(); };
    $("[data-close]", el).onclick = () => { if (count && !confirm("Aktuellen Satz verwerfen?")) return; close(); };
    $("[data-save]", el).onclick = async () => {
      if (!count) return toast("Noch keine Wiederholungen gezählt");
      stopMotion();
      try { await addEntries([{ type: "pushups", ts: isoLocal(), v1: count, source: "counter", meta: { mode } }]); sets.push(count); toast(`Satz mit ${count} gespeichert ✓`); count = 0; show(); }
      catch (e) { toast(e.message); }
      if (mode === "motion") $("[data-go]", el).textContent = "Nächster Satz (3 s Countdown)";
    };

    // Bewegungserkennung: Beschleunigung in Schwerkraft-Richtung, Schwellen mit Hysterese
    let g = null, lp = 0, phase = 0, lastSwitch = 0;
    function onMotion(ev) {
      const a = ev.accelerationIncludingGravity; if (!a || a.x == null) return;
      const v = [a.x, a.y, a.z];
      g = g ? g.map((gv, i) => gv * 0.96 + v[i] * 0.04) : v;
      const gn = Math.hypot(...g) || 1;
      const proj = v.reduce((s, x, i) => s + (x - g[i]) * (g[i] / gn), 0);
      lp = lp * 0.7 + proj * 0.3;
      const m = $("[data-meter]", el); if (m) m.style.width = Math.min(100, (Math.abs(lp) / (sens * 2)) * 100) + "%";
      const t = Date.now();
      if (phase === 0 && lp < -sens) { phase = 1; lastSwitch = t; }
      else if (phase === 1 && lp > sens * 0.8 && t - lastSwitch > 180) { phase = 0; if (t - lastRep > 650) rep(); }
      else if (phase === 1 && t - lastSwitch > 3000) phase = 0;
    }
    function stopMotion() { if (listening) { window.removeEventListener("devicemotion", onMotion); listening = false; } }
    if (mode === "motion") {
      $("[data-sens]", el).oninput = (e) => { sens = Number(e.target.value); localStorage.setItem("fitSens", sens); };
      $("[data-go]", el).onclick = async () => {
        if (typeof DeviceMotionEvent !== "undefined" && DeviceMotionEvent.requestPermission) { try { await DeviceMotionEvent.requestPermission(); } catch (e) {} }
        stopMotion(); g = null; lp = 0; phase = 0;
        let c = 3; num.textContent = c; beep(520, 60);
        const iv = setInterval(() => { c--; if (c > 0) { num.textContent = c; beep(520, 60); } else { clearInterval(iv); show(); beep(1040, 200); window.addEventListener("devicemotion", onMotion); listening = true; } }, 1000);
      };
    }
    show();
  }

  /* ---------- Bluetooth: Blutdruck (GATT 0x1810) & Puls (0x180D) ---------- */
  const sfloat = (raw) => {
    let m = raw & 0x0fff, e = raw >> 12;
    if ([0x07ff, 0x0800, 0x07fe, 0x0802, 0x0801].includes(m)) return NaN;
    if (m >= 0x0800) m -= 0x1000; if (e >= 0x8) e -= 0x10;
    return m * Math.pow(10, e);
  };
  function parseBP(dv) {
    const f = dv.getUint8(0); let i = 1;
    let sys = sfloat(dv.getUint16(i, true)), dia = sfloat(dv.getUint16(i + 2, true)); i += 6;
    let ts = null;
    if (f & 2) { const y = dv.getUint16(i, true); if (y > 2000) ts = new Date(y, dv.getUint8(i + 2) - 1, dv.getUint8(i + 3), dv.getUint8(i + 4), dv.getUint8(i + 5), dv.getUint8(i + 6)); i += 7; }
    let pulse = null; if (f & 4) { pulse = sfloat(dv.getUint16(i, true)); i += 2; }
    if (f & 1) { sys *= 7.50062; dia *= 7.50062; } // kPa -> mmHg
    return { sys: Math.round(sys), dia: Math.round(dia), pulse: pulse ? Math.round(pulse) : null, ts: ts || new Date() };
  }
  function bleSupported() {
    if (!navigator.bluetooth) { toast("Bluetooth im Browser nicht verfügbar – bitte Chrome auf Android nutzen"); return false; }
    return true;
  }
  async function connectBP(all) {
    if (!bleSupported()) return;
    const out = $("#bpOut"); const readings = [];
    try {
      const dev = await navigator.bluetooth.requestDevice(all
        ? { acceptAllDevices: true, optionalServices: [0x1810, 0x180d] }
        : { filters: [{ services: [0x1810] }], optionalServices: [0x180d] });
      out.innerHTML = `<p class="small muted">Verbinde mit ${esc(dev.name || "Gerät")} …</p>`;
      const server = await dev.gatt.connect();
      const svc = await server.getPrimaryService(0x1810);
      const ch = await svc.getCharacteristic(0x2a35);
      const draw = () => {
        out.innerHTML = readings.length ? `<div class="list">${readings.map((r, i) => `<div class="li"><span><span class="t">${r.sys}/${r.dia} mmHg${r.pulse ? ` · Puls ${r.pulse}` : ""}</span><br><span class="s">${r.ts.toLocaleString("de-DE")}</span></span></div>`).join("")}</div>
          <button class="btn block" id="bpSave">${readings.length} Messung${readings.length > 1 ? "en" : ""} speichern</button>` : `<p class="small muted">Verbunden. Warte auf Messwerte – Messung am Gerät starten bzw. abschließen.</p>`;
        const b = $("#bpSave"); if (b) b.onclick = async () => {
          try {
            const r = await addEntries(readings.map((x) => ({ type: "bp", ts: isoLocal(x.ts), v1: x.sys, v2: x.dia, v3: x.pulse, source: "bluetooth", meta: { device: dev.name || "" },
              ext_id: `ble:bp:${x.ts.toISOString().slice(0, 16)}:${x.sys}:${x.dia}` })));
            toast(`${r.added} gespeichert${r.skipped ? `, ${r.skipped} schon vorhanden` : ""} ✓`); out.innerHTML = ""; try { dev.gatt.disconnect(); } catch (e) {}
          } catch (e) { toast(e.message); }
        };
      };
      ch.addEventListener("characteristicvaluechanged", (ev) => { readings.push(parseBP(ev.target.value)); vibrate(30); draw(); });
      dev.addEventListener("gattserverdisconnected", () => { if (!readings.length) out.innerHTML = `<p class="small muted">Verbindung getrennt. Keine Werte empfangen – Messung erneut starten und verbinden.</p>`; });
      await ch.startNotifications();
      draw();
    } catch (e) {
      if (e.name === "NotFoundError") return; // Auswahl abgebrochen
      out.innerHTML = `<p class="err">Bluetooth: ${esc(e.message)}</p><p class="hint">Tipp: Manche Geräte müssen einmal in den Android-Bluetooth-Einstellungen gekoppelt werden. Bei Geräten mit eigener App-Schnittstelle (nicht Standard-Bluetooth) bitte die Werte manuell eintragen.</p>`;
    }
  }
  async function connectHR() {
    if (!bleSupported()) return;
    const out = $("#hrOut"); const samples = []; let dev;
    try {
      dev = await navigator.bluetooth.requestDevice({ filters: [{ services: [0x180d] }] });
      const ch = await (await (await dev.gatt.connect()).getPrimaryService(0x180d)).getCharacteristic(0x2a37);
      const t0 = Date.now();
      const draw = (bpm) => {
        const avg = samples.length ? Math.round(samples.reduce((s, x) => s + x, 0) / samples.length) : null;
        out.innerHTML = `<div class="ble-live">${bpm ?? "–"} <small>bpm</small></div>
          <p class="small muted" style="text-align:center">${Math.round((Date.now() - t0) / 1000)} s · Ø ${avg ?? "–"} bpm (${samples.length} Werte)</p>
          <div class="btns"><button class="btn" id="hrSaveRest">Ø als Ruhepuls speichern</button><button class="btn ghost" id="hrStop">Trennen</button></div>
          <p class="hint">Für den Ruhepuls: morgens, ruhig liegend, ca. 1–2 Minuten messen.</p>`;
        $("#hrSaveRest").onclick = async () => { if (!avg) return; try { await addEntries([{ type: "hr", ts: isoLocal(), v1: avg, source: "bluetooth", meta: { context: "ruhe", samples: samples.length, device: dev.name || "" } }]); toast(`Ruhepuls ${avg} gespeichert ✓`); } catch (e) { toast(e.message); } };
        $("#hrStop").onclick = () => { try { dev.gatt.disconnect(); } catch (e) {} out.innerHTML = ""; };
      };
      ch.addEventListener("characteristicvaluechanged", (ev) => {
        const dv = ev.target.value, f = dv.getUint8(0), bpm = f & 1 ? dv.getUint16(1, true) : dv.getUint8(1);
        if (bpm > 0) samples.push(bpm); draw(bpm);
      });
      await ch.startNotifications(); draw(null);
    } catch (e) { if (e.name !== "NotFoundError") out.innerHTML = `<p class="err">Bluetooth: ${esc(e.message)}</p>`; }
  }

  /* ================= Ziele ================= */
  function renderZiele() {
    const t = today(), y = Number(t.slice(0, 4)) + (t.slice(5) > "11-15" ? 1 : 0);
    const periods = [[`Jahr ${y}`, `${y}-01-01`, `${y}-12-31`], [`1. Halbjahr ${y}`, `${y}-01-01`, `${y}-06-30`], [`2. Halbjahr ${y}`, `${y}-07-01`, `${y}-12-31`], ["Nächste 90 Tage", t, addDays(t, 89)]];
    const active = state.goals.filter((g) => g.end >= t), past = state.goals.filter((g) => g.end < t);
    const goalRow = (g) => { const p = goalProgress(g); return `<div class="card">${goalHTML(g)}
      ${chart([{ name: g.title, color: "#FB3B63", area: true, pts: goalSeries(g) }], { target: Number(g.target), dec: p?.m.dec || 0 })}
      <div class="goal-meta"><span>${dateDE(g.start)} – ${dateDE(g.end)}</span><span><button class="x small" data-edit="${g.id}">Bearbeiten</button><button class="x small" data-del="${g.id}">Löschen</button></span></div></div>`; };
    app.innerHTML = shell(`
      <section><h1>Ziele</h1><p class="muted small">Setze dir Jahres- oder Halbjahresziele. Der Fortschritt wird automatisch aus deinen Einträgen berechnet.</p></section>
      ${active.map(goalRow).join("") || `<div class="card empty">Noch keine aktiven Ziele.</div>`}
      <details class="card" id="goalForm" ${state.goals.length ? "" : "open"}><summary><h2>Neues Ziel</h2></summary>
        <form id="gForm"><input type="hidden" name="id">
          <label>Was willst du messen?<select name="metric" required>${Object.entries(METRICS).map(([k, m]) => `<option value="${k}">${m.label} (${m.unit})</option>`).join("")}</select></label>
          <label>Bezeichnung<input name="title" required placeholder="z. B. 50 Liegestütze am Stück"></label>
          <div class="row"><label>Zielwert<input name="target" type="number" inputmode="decimal" step="any" required></label><label data-base>Startwert (optional)<input name="baseline" type="number" inputmode="decimal" step="any" placeholder="automatisch"></label></div>
          <div class="seg" id="perSeg">${periods.map((p, i) => `<button type="button" data-p="${i}" class="${i === 0 ? "on" : ""}">${p[0]}</button>`).join("")}</div>
          <div class="row"><label>Start<input name="start" type="date" required value="${periods[0][1]}"></label><label>Ende<input name="end" type="date" required value="${periods[0][2]}"></label></div>
          <p class="hint" id="mHint"></p>
          <button class="btn">Ziel speichern</button>
        </form></details>
      ${past.length ? `<section class="card"><h2>Abgeschlossen</h2><div class="list">${past.map((g) => { const p = goalProgress(g); return `<div class="li"><span><span class="t">${esc(g.title)}</span><br><span class="s">${dateDE(g.start)} – ${dateDE(g.end)} · ${Math.round(p.pct * 100)} %</span></span><span class="pill ${p.status[1]}">${p.status[0]}</span></div>`; }).join("")}</div></section>` : ""}
    `, "Ziele");
    const f = $("#gForm");
    const hint = () => {
      const m = METRICS[f.metric.value];
      const txt = { sum: "Summe aller Werte im Zeitraum.", max: "Bester Einzelwert im Zeitraum.", days: "Tage mit Liegestützen, Krafttraining oder Aktivität.", avg: "Durchschnitt aller Tageswerte im Zeitraum.",
        last: "Letzter gemessener Wert. Fortschritt vom Startwert zum Zielwert.", avg7: "Durchschnitt der letzten 7 Tage mit Messungen. Fortschritt vom Startwert zum Zielwert." }[m.kind];
      $("#mHint").innerHTML = `${txt}${["last", "avg7"].includes(m.kind) ? " Ohne Startwert wird der letzte Wert vor Beginn genommen." : ""}${["bp_sys", "bp_dia", "rest_hr"].includes(f.metric.value) ? " <b>Zielwerte für Blutdruck und Puls am besten mit deiner Ärztin oder deinem Arzt festlegen.</b>" : ""}`;
      $("[data-base]").hidden = !["last", "avg7"].includes(m.kind);
    };
    f.metric.onchange = hint; hint();
    $$("#perSeg button").forEach((b) => b.onclick = () => { $$("#perSeg button").forEach((x) => x.classList.remove("on")); b.classList.add("on"); const p = periods[b.dataset.p]; f.start.value = p[1]; f.end.value = p[2]; });
    f.onsubmit = async (ev) => {
      ev.preventDefault();
      const d = Object.fromEntries(new FormData(f));
      if (d.end < d.start) return toast("Ende liegt vor dem Start");
      try { await api("goals", d); await loadData(); toast("Ziel gespeichert ✓"); render(); } catch (e) { toast(e.message); }
    };
    $$("[data-del]").forEach((b) => b.onclick = async () => { if (!confirm("Ziel löschen?")) return; await api("goals_delete", { id: b.dataset.del }); await loadData(); render(); });
    $$("[data-edit]").forEach((b) => b.onclick = () => {
      const g = state.goals.find((x) => String(x.id) === b.dataset.edit);
      Object.entries(g).forEach(([k, v]) => { if (f[k]) f[k].value = v ?? ""; });
      $("#goalForm").open = true; hint(); $("#goalForm").scrollIntoView({ block: "start" });
    });
  }
  function goalSeries(g) {
    const m = METRICS[g.metric], val = m.val || ((e) => e.v1);
    const end = g.end < today() ? g.end : today();
    const list = (m.kind === "days" ? state.entries.filter((e) => ["pushups", "strength", "activity"].includes(e.type)) : metricEntries(m))
      .filter((e) => dayKey(e.ts) >= g.start && dayKey(e.ts) <= end);
    if (["sum", "days"].includes(m.kind)) {
      const d = m.kind === "days" ? [...new Set(list.map((e) => dayKey(e.ts)))].map((k) => [tsNum(k), 1]) : dailyAgg(list, "sum", val);
      d.sort((a, b) => a[0] - b[0]); let s = 0; return d.map(([x, y]) => [x, (s += y)]);
    }
    if (m.kind === "max") { const d = dailyAgg(list, "max", val).sort((a, b) => a[0] - b[0]); let mx = 0; return d.map(([x, y]) => [x, (mx = Math.max(mx, y))]); }
    return dailyAgg(list, "avg", val);
  }

  /* ================= Verlauf ================= */
  const SERIES = {
    pushups: ["Liegestütze", () => [{ name: "pro Tag", color: "#FB3B63", bars: true, zero: true, pts: dailyAgg(byType("pushups")) }, { name: "bester Satz", color: "#F1F5F9", pts: dailyAgg(byType("pushups"), "max") }], "pushups"],
    run: ["Laufen", () => [{ name: "km pro Woche", color: "#FB3B63", bars: true, zero: true, pts: weeklySum(state.entries.filter(isRun)) }], "activity"],
    steps: ["Schritte", () => [{ name: "Schritte", color: "#FB3B63", area: true, zero: true, pts: dailyAgg(byType("steps"), "max") }], "steps"],
    weight: ["Gewicht", () => [{ name: "kg", color: "#FB3B63", area: true, pts: dailyAgg(byType("weight"), "avg") }], "weight"],
    bp: ["Blutdruck", () => [{ name: "systolisch", color: "#FB3B63", pts: dailyAgg(byType("bp"), "avg") }, { name: "diastolisch", color: "#F1F5F9", pts: dailyAgg(byType("bp"), "avg", (e) => e.v2) }], "bp"],
    hr: ["Puls", () => [{ name: "Ruhepuls", color: "#FB3B63", pts: dailyAgg(byType("hr").filter((e) => (e.meta?.context || "ruhe") === "ruhe"), "avg") }], "hr"],
    strength: ["Kraft", () => [{ name: "Wiederholungen gesamt", color: "#FB3B63", bars: true, zero: true, pts: dailyAgg(byType("strength"), "sum", (e) => (e.v1 || 0) * (e.v3 || 1)) }], "strength"],
  };
  function describe(e) {
    switch (e.type) {
      case "pushups": return [`${fmt(e.v1)} Liegestütze`, e.meta?.mode === "motion" ? "Sensor" : e.meta?.mode === "tap" ? "Tipp-Zähler" : ""];
      case "bp": return [`${fmt(e.v1)}/${fmt(e.v2)} mmHg${e.v3 ? ` · Puls ${fmt(e.v3)}` : ""}`, e.source === "bluetooth" ? "Bluetooth" : ""];
      case "hr": return [`${fmt(e.v1)} bpm`, { ruhe: "Ruhepuls", training: "Training", sonstig: "" }[e.meta?.context || "ruhe"]];
      case "weight": return [`${fmt(e.v1, 1)} kg`, ""];
      case "steps": return [`${fmt(e.v1)} Schritte`, e.source === "import" ? "Import" : ""];
      case "strength": return [`${esc(e.note)}: ${fmt(e.v3 || 1)} × ${fmt(e.v1)}${e.v2 ? ` · ${fmt(e.v2, 1)} kg` : ""}`, ""];
      case "activity": return [`${esc(e.note || e.meta?.sport)}: ${e.v1 ? fmt(e.v1, 2) + " km · " : ""}${fmt(e.v2)} Min.${e.v3 ? ` · Ø ${fmt(e.v3)} bpm` : ""}`, e.source === "strava" ? "Strava" : ""];
    }
    return [e.type, ""];
  }
  function renderVerlauf() {
    const h = state.hist, [label, fn, type] = SERIES[h.series];
    const from = h.range ? tsNum(addDays(today(), -h.range)) : 0;
    const series = fn().map((s) => ({ ...s, pts: s.pts.filter((p) => p[0] >= from) }));
    const list = state.entries.filter((e) => e.type === type && (h.series !== "run" || isRun(e)) && tsNum(dayKey(e.ts)) >= from).slice(0, 60);
    app.innerHTML = shell(`
      <section class="seg" id="sSeg">${Object.entries(SERIES).map(([k, v]) => `<button data-s="${k}" class="${k === h.series ? "on" : ""}">${v[0]}</button>`).join("")}</section>
      <section class="card"><div class="card-head"><h2>${label}</h2><div class="seg" id="rSeg">${[[30, "30 T"], [90, "90 T"], [365, "1 J"], [0, "Alle"]].map(([r, l]) => `<button data-r="${r}" class="${r === h.range ? "on" : ""}">${l}</button>`).join("")}</div></div>
        ${chart(series)}</section>
      <section class="card"><h2>Einträge</h2><div class="list">${list.length ? list.map((e) => { const [t, s] = describe(e); return `<div class="li"><span><span class="t">${t}</span><br><span class="s">${dateDE(e.ts)} ${timeDE(e.ts)}${s ? " · " + s : ""}${e.queued ? " · wartet auf Übertragung" : ""}</span></span>${e.queued ? "" : `<button class="x" data-del="${e.id}" aria-label="Löschen">✕</button>`}</div>`; }).join("") : `<div class="empty">Keine Einträge.</div>`}</div></section>
    `, "Verlauf");
    $$("#sSeg button").forEach((b) => b.onclick = () => { h.series = b.dataset.s; render(); });
    $$("#rSeg button").forEach((b) => b.onclick = () => { h.range = Number(b.dataset.r); render(); });
    $$("[data-del]").forEach((b) => b.onclick = async () => { if (!confirm("Eintrag löschen?")) return; await api("entries_delete", { id: b.dataset.del }); await loadData(); render(); });
  }

  /* ================= Einstellungen ================= */
  async function renderEinstellungen() {
    let st = { configured: false, connected: false };
    try { st = await api("strava_status"); } catch (e) {}
    const counts = Object.fromEntries(["pushups", "bp", "hr", "weight", "steps", "strength", "activity"].map((t) => [t, byType(t).length]));
    app.innerHTML = shell(`
      <section><h1>Mehr</h1></section>
      ${state.installEvt ? `<button class="btn block" id="installBtn">App auf dem Startbildschirm installieren</button>` : ""}
      <details class="card" ${location.hash.includes("strava") || !st.connected ? "open" : ""}><summary><span class="sum-l"><span class="ico">${icon("run")}</span><span><h3>Strava</h3><span class="small muted">${st.connected ? "Verbunden" + (st.last_sync ? " · zuletzt " + new Date(st.last_sync).toLocaleString("de-DE") : "") : st.configured ? "Bereit zum Verbinden" : "Nicht eingerichtet"}</span></span></span></summary>
        ${st.connected ? `<div class="btns"><button class="btn" id="sSync">Jetzt synchronisieren</button><button class="btn ghost" id="sFull">Alles neu laden</button><button class="btn ghost" id="sDis">Trennen</button></div>` : `
        <ol class="small muted" style="margin:0;padding-left:18px">
          <li>Auf <a href="https://www.strava.com/settings/api" target="_blank" rel="noopener">strava.com/settings/api</a> eine API-Anwendung anlegen.</li>
          <li>Als <b>Authorization Callback Domain</b> eintragen: <b>${esc(st.callback_domain || "todorotech.de")}</b></li>
          <li>Client-ID und Client-Secret hier eintragen, dann verbinden.</li></ol>
        <p class="hint">Hinweis: Für neue Strava-API-Anwendungen verlangt Strava seit Juni 2026 ein Strava-Abo.</p>
        <form id="sForm"><div class="row"><label>Client-ID<input name="client_id" inputmode="numeric" required></label><label>Client-Secret<input name="client_secret" type="password" required autocomplete="off"></label></div><button class="btn ghost">Speichern</button></form>
        ${st.configured ? `<a class="btn" href="api/?r=strava_connect">Mit Strava verbinden</a>` : ""}`}
      </details>
      <details class="card"><summary><span class="sum-l"><span class="ico">${icon("steps")}</span><span><h3>Import: Schritte & Gewicht</h3><span class="small muted">Google Fit (Takeout) oder CSV</span></span></span></summary>
        <p class="small muted">Google Fit wird 2026 eingestellt. Sichere deine Daten über <a href="https://takeout.google.com" target="_blank" rel="noopener">Google Takeout</a> (nur „Fit“ auswählen). Im Archiv die Datei <b>Daily activity metrics.csv</b> (bzw. „Tägliche Aktivitätsmesswerte“) hier hochladen.</p>
        <label>Takeout-CSV (Tageswerte)<input type="file" id="fTakeout" accept=".csv,text/csv"></label>
        <p class="small muted">Eigene CSV (Trennzeichen ; oder ,): <span class="mono">datum;typ;wert1;wert2;wert3;notiz</span> mit typ = steps, weight, bp, hr, pushups.</p>
        <label>Eigene CSV<input type="file" id="fCsv" accept=".csv,text/csv"></label>
        <p class="hint">Schritte vom Pixel laufen heute über <b>Health Connect</b>. Das ist nur für Android-Apps zugänglich, nicht für Web-Apps. Für einen automatischen Abgleich wäre eine kleine Begleit-App nötig. Bis dahin: Import oder Eingabe unter „Erfassen“.</p>
        <div id="impOut"></div>
      </details>
      <section class="card"><h2>Deine Daten</h2>
        <div class="list">${[["pushups", "Liegestütz-Sätze"], ["bp", "Blutdruckmessungen"], ["hr", "Pulsmessungen"], ["weight", "Gewichtseinträge"], ["steps", "Schritte-Tage"], ["strength", "Krafteinheiten"], ["activity", "Aktivitäten"]].map(([k, l]) => `<div class="li"><span>${l}</span><span class="mono">${counts[k]}</span></div>`).join("")}</div>
        <div class="btns"><a class="btn ghost" href="api/?r=export" download>Alles exportieren (JSON)</a></div></section>
      <details class="card"><summary><h3>Passwort ändern</h3></summary>
        <form id="pwForm"><input type="text" name="username" value="fit" autocomplete="username" hidden><label>Altes Passwort<input name="old" type="password" required autocomplete="current-password"></label><label>Neues Passwort (mind. 12 Zeichen)<input name="new" type="password" minlength="12" required autocomplete="new-password"></label><button class="btn ghost">Ändern</button></form></details>
      <button class="btn ghost block" id="logout">Abmelden</button>
      <p class="small muted" style="text-align:center">Todorotech Fit · Daten liegen auf deinem eigenen Webspace, außerhalb des öffentlichen Bereichs.</p>
    `, "Mehr");
    const ib = $("#installBtn"); if (ib) ib.onclick = install;
    $("#logout").onclick = async () => { await api("logout", {}); state.logged = false; render(); };
    $("#pwForm").onsubmit = async (ev) => { ev.preventDefault(); const d = Object.fromEntries(new FormData(ev.target)); try { await api("password", { old: d.old, new: d.new }); toast("Passwort geändert ✓"); ev.target.reset(); } catch (e) { toast(e.message); } };
    const sf = $("#sForm"); if (sf) sf.onsubmit = async (ev) => { ev.preventDefault(); try { await api("strava_config", Object.fromEntries(new FormData(sf))); toast("Gespeichert ✓"); render(); } catch (e) { toast(e.message); } };
    const sync = async (full) => { toast("Synchronisiere …"); try { const r = await api("strava_sync", { full }); await loadData(); toast(`Strava: ${r.added} neu, ${r.skipped} vorhanden`); render(); } catch (e) { toast(e.message); } };
    $("#sSync") && ($("#sSync").onclick = () => sync(false));
    $("#sFull") && ($("#sFull").onclick = () => sync(true));
    $("#sDis") && ($("#sDis").onclick = async () => { if (!confirm("Strava trennen? Bereits importierte Aktivitäten bleiben erhalten.")) return; await api("strava_disconnect", {}); render(); });
    $("#fTakeout").onchange = (e) => importFile(e.target.files[0], "takeout");
    $("#fCsv").onchange = (e) => importFile(e.target.files[0], "csv");
  }

  /* ---------- CSV-Import ---------- */
  function parseCSV(text) {
    const delim = (text.split("\n")[0].match(/;/g) || []).length > (text.split("\n")[0].match(/,/g) || []).length ? ";" : ",";
    const rows = []; let row = [], cur = "", q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) { if (c === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
      else if (c === '"') q = true;
      else if (c === delim) { row.push(cur); cur = ""; }
      else if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i++; row.push(cur); rows.push(row); row = []; cur = ""; }
      else cur += c;
    }
    if (cur || row.length) { row.push(cur); rows.push(row); }
    return rows.filter((r) => r.some((x) => x.trim() !== ""));
  }
  const num = (s) => { if (s == null) return null; const t = String(s).trim().replace(/\s/g, ""); if (!t) return null; const n = Number(t.includes(",") && !t.includes(".") ? t.replace(",", ".") : t); return isNaN(n) ? null : n; };
  const normDate = (s) => { s = String(s).trim(); let m; if ((m = s.match(/^(\d{4})-(\d{2})-(\d{2})/))) return `${m[1]}-${m[2]}-${m[3]}`; if ((m = s.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})/))) return `${m[3]}-${pad(m[2])}-${pad(m[1])}`; return null; };
  async function importFile(file, kind) {
    if (!file) return;
    const out = $("#impOut"); out.innerHTML = `<p class="small muted">Lese ${esc(file.name)} …</p>`;
    try {
      const rows = parseCSV(await file.text());
      const head = rows.shift().map((h) => h.trim().toLowerCase());
      const items = [];
      if (kind === "takeout") {
        const col = (...keys) => head.findIndex((h) => keys.some((k) => h.includes(k)));
        const cDate = col("date", "datum"), cSteps = col("step count", "schrittanzahl", "schritte"), cW = col("average weight", "durchschnittsgewicht", "durchschnittliches gewicht");
        if (cDate < 0) throw new Error("Keine Datumsspalte gefunden. Bitte die Tageswerte-Datei (Daily activity metrics) wählen.");
        rows.forEach((r) => {
          const d = normDate(r[cDate]); if (!d) return;
          const st = cSteps >= 0 ? num(r[cSteps]) : null, w = cW >= 0 ? num(r[cW]) : null;
          if (st) items.push({ type: "steps", ts: d + "T12:00:00", v1: Math.round(st), source: "import", ext_id: "takeout:steps:" + d });
          if (w) items.push({ type: "weight", ts: d + "T08:00:00", v1: Math.round(w * 10) / 10, source: "import", ext_id: "takeout:weight:" + d });
        });
      } else {
        rows.forEach((r, i) => {
          const d = normDate(r[0]), type = String(r[1] || "").trim().toLowerCase();
          if (!d || !["steps", "weight", "bp", "hr", "pushups"].includes(type)) return;
          items.push({ type, ts: d + "T12:00:00", v1: num(r[2]), v2: num(r[3]), v3: num(r[4]), note: r[5] || null, source: "import",
            ext_id: `csv:${type}:${d}:${r[2]}:${r[3] || ""}`, meta: type === "hr" ? { context: "ruhe" } : null });
        });
      }
      if (!items.length) throw new Error("Keine passenden Zeilen gefunden.");
      let added = 0, skipped = 0;
      for (let i = 0; i < items.length; i += 1000) { const r = await api("entries", { items: items.slice(i, i + 1000) }); added += r.added; skipped += r.skipped; }
      await loadData();
      out.innerHTML = `<p class="small">✓ ${added} Einträge importiert${skipped ? `, ${skipped} waren schon vorhanden` : ""}.</p>`;
    } catch (e) { out.innerHTML = `<p class="err">${esc(e.message)}</p>`; }
  }

  /* ================= Installation (PWA) ================= */
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); state.installEvt = e; if (state.logged && ["heute", "einstellungen"].includes(state.tab)) render(); });
  async function install() { if (!state.installEvt) return; state.installEvt.prompt(); await state.installEvt.userChoice; state.installEvt = null; render(); }
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js", { scope: "./" }).catch(() => {});

  /* ================= Router ================= */
  function render() {
    if (!state.logged) return renderAuth();
    state.tab = (location.hash.slice(1).split("?")[0] || "heute");
    if (!TABS.some((t) => t[0] === state.tab)) state.tab = "heute";
    ({ heute: renderHeute, erfassen: renderErfassen, ziele: renderZiele, verlauf: renderVerlauf, einstellungen: renderEinstellungen })[state.tab]();
    window.scrollTo(0, 0);
  }
  window.addEventListener("hashchange", render);
  window.addEventListener("online", flushQueue);

  async function start() {
    await flushQueue();
    await loadData();
    render();
    // Strava automatisch abgleichen, wenn letzter Abgleich älter als 6 Stunden
    try {
      const st = await api("strava_status");
      if (st.connected && (!st.last_sync || Date.now() - new Date(st.last_sync) > 6 * 3600e3)) {
        const r = await api("strava_sync", {}); if (r.added) { await loadData(); render(); toast(`Strava: ${r.added} neue Aktivitäten`); }
      }
    } catch (e) {}
  }

  (async () => {
    try {
      const s = await api("status");
      state.setup = s.setup_needed; state.logged = s.logged_in;
      if (state.logged) await start(); else render();
    } catch (e) {
      app.innerHTML = `<div class="auth"><div class="card"><h1>Keine Verbindung</h1><p class="muted">${esc(e.message)}</p><p class="small muted">Wenn der Server erreichbar ist, aber diese Meldung bleibt: In Plesk prüfen, ob PHP für die Domain aktiviert ist.</p><button class="btn" onclick="location.reload()">Erneut versuchen</button></div></div>`;
    }
  })();
})();
