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
  const toast = (msg, kind) => {
    const t = $("#toast"); kind = kind || (/✓/.test(msg) ? "ok" : /fehl|ungültig|nicht|fehler/i.test(msg) ? "err" : "");
    t.textContent = msg; t.className = "on " + kind; clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove("on"), kind === "err" ? 5000 : 3500);
    try { navigator.vibrate?.(kind === "err" ? [40, 60, 40] : kind === "ok" ? [12, 50, 12] : 8); } catch (e) {}
  };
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
  ICON.menu = ICON.menu || '<path d="M4 7h16M4 12h16M4 17h16"/>';
  const icon = (n) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[n]}</svg>`;

  /* ================= API ================= */
  const QKEY = "fitQueue";
  async function apiCall(route, data, method, ms) {
    const opt = { method: method || (data ? "POST" : "GET"), credentials: "same-origin", headers: { "X-Fit": "1" } };
    if (data) { opt.headers["Content-Type"] = "application/json"; opt.body = JSON.stringify(data); }
    let timer = null; if (ms) { const c = new AbortController(); opt.signal = c.signal; timer = setTimeout(() => c.abort(), ms); }
    try {
      const res = await fetch(API + route, opt);
      let j = {};
      try { j = await res.json(); } catch (e) { if (e.name === "AbortError" || res.ok) throw new TypeError("Antwort unvollständig"); }
      if (res.status === 401 && !["login", "setup", "status"].includes(route)) { state.logged = false; render(); throw new Error("Bitte erneut anmelden."); }
      if (!res.ok) throw new Error(j.error || `Fehler ${res.status}`);
      return j;
    } catch (e) { if (e.name === "AbortError") throw new TypeError("Server antwortet nicht"); throw e; }
    finally { clearTimeout(timer); }
  }
  /* Schutz vor Doppel-Speichern (gilt für die ganze App):
     1. Der angetippte Knopf ist gesperrt und zeigt „arbeitet“, bis der Server geantwortet hat.
     2. Läuft dieselbe Anfrage schon, wird sie nicht noch einmal geschickt.
     3. Jeder Eintrag trägt eine eigene Kennung (ext_id) – der Server legt ihn auch bei Wiederholung nur einmal an. */
  let lastBtn = null; const busy = new Map(), running = new Map();
  const swallow = (ev) => { ev.preventDefault(); ev.stopImmediatePropagation(); };
  window.addEventListener("click", (ev) => { const b = ev.target.closest?.("button, a.btn"); if (b?.hasAttribute("data-busy")) return swallow(ev); lastBtn = b || null; }, true);
  window.addEventListener("submit", (ev) => { if (ev.target.querySelector("[data-busy]")) return swallow(ev); lastBtn = ev.submitter || ev.target.querySelector("button:not([type=button])") || lastBtn; }, true);
  function lock(p) {
    const b = lastBtn; if (!b) return p;
    busy.set(b, (busy.get(b) || 0) + 1); b.setAttribute("data-busy", ""); b.setAttribute("aria-busy", "true");
    const free = () => { const n = busy.get(b) - 1; if (n > 0) return busy.set(b, n); busy.delete(b); b.removeAttribute("data-busy"); b.removeAttribute("aria-busy"); };
    p.then(free, free); return p;
  }
  function once(key, fn) {
    if (running.has(key)) return running.get(key);
    const p = fn(); running.set(key, p); const end = () => running.delete(key); p.then(end, end); return p;
  }
  function api(route, data, method) {
    // Schalter und Hintergrund-Speicher (kv) nie zusammenfassen: dort zählt die Reihenfolge
    if (!data || route === "kv" || route.startsWith("push_")) return apiCall(route, data, method);
    return lock(once(route + JSON.stringify(data), () => apiCall(route, data, method)));
  }
  const newId = () => "app:" + (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
  const readQueue = () => { try { return JSON.parse(localStorage.getItem(QKEY) || "[]"); } catch (e) { return []; } };
  const asQueued = (it) => ({ ...it, id: "q" + it.ext_id, queued: true });
  function addEntries(items) {
    const sig = "add" + JSON.stringify(items.map(({ type, v1, v2, v3, note, meta, source }) => [type, v1, v2, v3, note, meta, source]));
    return lock(once(sig, () => saveEntries(items.map((it) => ({ ...it, ext_id: it.ext_id || newId() })))));
  }
  async function saveEntries(items) {
    let r;
    try { r = await apiCall("entries", { items }, "POST", items.length < 50 ? 15000 : 0); }
    catch (e) {
      if (!(e instanceof TypeError)) throw e;
      // offline oder keine Antwort -> zwischenspeichern; dank ext_id entsteht beim Nachsenden kein Doppel
      localStorage.setItem(QKEY, JSON.stringify([...readQueue(), ...items]));
      items.forEach((it) => state.entries.unshift(asQueued(it)));
      toast("Offline gespeichert – wird später übertragen");
      return { added: items.length, queued: true };
    }
    // Der Eintrag ist sicher. Klappt das Neuladen nicht (oder dauert es), wird er trotzdem sofort angezeigt.
    if (r.ids?.length === items.length) {
      const n = (v) => (v == null || v === "" ? null : Number(v));
      items.forEach((it, i) => state.entries.unshift({ note: null, meta: null, ...it, id: r.ids[i], v1: n(it.v1), v2: n(it.v2), v3: n(it.v3) }));
      state.entries.sort((x, y) => (x.ts < y.ts ? 1 : x.ts > y.ts ? -1 : 0));
    }
    await Promise.race([loadData().catch(() => {}), new Promise((res) => setTimeout(res, 3000))]);
    ADDED.forEach((fn) => { try { fn(items, r); } catch (e) { console.error(e); } });
    if (readQueue().length) flushQueue();
    return r;
  }
  let flushing = false;
  async function flushQueue() {
    const q = readQueue().map((it) => ({ ...it, ext_id: it.ext_id || newId() }));
    if (!q.length || flushing) return;
    flushing = true; localStorage.setItem(QKEY, JSON.stringify(q));
    // nur entfernen, was wirklich gesendet wurde – inzwischen kann Neues dazugekommen sein
    const sent = new Set(q.map((it) => it.ext_id)), drop = () => { const left = readQueue().filter((it) => !sent.has(it.ext_id)); left.length ? localStorage.setItem(QKEY, JSON.stringify(left)) : localStorage.removeItem(QKEY); };
    try { await apiCall("entries", { items: q }, "POST", 30000); drop(); toast(`${q.length} offline gespeicherte Einträge übertragen`); loadData().catch(() => {}); }
    catch (e) { if (!(e instanceof TypeError) && !/anmelden/i.test(e.message)) { drop(); toast("Offline-Eintrag nicht übernommen: " + e.message, "err"); } } // vom Server abgelehnt -> nicht endlos wiederholen
    finally { flushing = false; }
  }
  setInterval(() => { if (state.logged && navigator.onLine !== false && readQueue().length) flushQueue(); }, 60000);

  /* ================= Zustand ================= */
  const state = { logged: false, setup: false, entries: [], goals: [], tab: "heute", hist: { series: "pushups", range: 90, ex: "squats" }, installEvt: null };

  let loadNo = 0, loadDone = 0;
  async function loadData() {
    const my = ++loadNo;
    const [e, g] = await Promise.all([api("entries&limit=20000"), api("goals")]);
    if (my < loadDone) return; loadDone = my; // eine ältere Antwort darf eine neuere nicht überschreiben
    const have = new Set(e.entries.map((x) => x.ext_id).filter(Boolean));
    state.entries = [...readQueue().filter((it) => it.ext_id && !have.has(it.ext_id)).map(asQueued), ...e.entries]; state.goals = g.goals;
  }
  const byType = (t) => state.entries.filter((e) => e.type === t);
  const RUN_SPORTS = ["Run", "TrailRun", "VirtualRun", "Laufen"];
  const isRun = (e) => e.type === "activity" && RUN_SPORTS.includes(e.meta?.sport);

  /* Kilometer zu Fuß an einem Tag: Trainingsläufe (Strava, von Hand) + Alltag (Handy, Google Fit).
     Google Fit zeichnet jeden Strava-Lauf mit auf, deshalb wird der Lauf von den Handywerten abgezogen.
     L = Einträge eines Tages. distM (Meter, von der Android-App) geht vor, sonst Schätzung aus den Schritten. */
  const RUN_CAD = 165; // Laufschritte pro Minute (Richtwert)
  const stride = () => { const h = Number(window.FIT?.kvNow?.()?.nutrition?.height); return h >= 120 && h <= 230 ? Math.round(h * 0.414) / 100 : 0.7; }; // Schrittlänge in m aus der Körpergröße im Ernährungsplan
  function footKm(L) {
    const runs = L.filter(isRun), st = L.filter((e) => e.type === "steps"), run = runs.reduce((s, e) => s + (e.v1 || 0), 0);
    const steps = Math.max(0, ...st.map((e) => e.v1 || 0)), dist = Math.max(0, ...st.map((e) => Number(e.meta?.distM) || 0));
    const walked = L.filter((e) => e.type === "activity" && ["Walk", "Hike"].includes(e.meta?.sport)).reduce((s, e) => s + (e.v1 || 0), 0);
    const real = dist > 0 && dist <= steps * 1.4; // mehr Meter als Schritte hergeben: Rad oder Auto war dabei
    const runSteps = runs.reduce((s, e) => s + (e.v2 ? e.v2 * RUN_CAD : (e.v1 || 0) * 1000), 0);
    const phone = real ? dist / 1000 - run : (steps - runSteps) * stride() / 1000;
    const daily = Math.max(0, phone, walked);
    return { run, daily, total: run + daily, est: daily > 0 && !real && phone >= walked };
  }
  function footDays(from = "") {
    const m = new Map();
    state.entries.forEach((e) => { if (e.type !== "steps" && e.type !== "activity") return; const k = dayKey(e.ts); if (k >= from) m.has(k) ? m.get(k).push(e) : m.set(k, [e]); });
    return [...m].map(([k, L]) => ({ k, ...footKm(L) })).filter((x) => x.total > 0).sort((a, b) => (a.k < b.k ? -1 : 1));
  }

  /* ================= Kennzahlen & Ziele ================= */
  const METRICS = {
    pushups_max:  { label: "Liegestütze am Stück (bester Satz)", unit: "Wdh.", kind: "max", type: "pushups" },
    pushups_sum:  { label: "Liegestütze gesamt im Zeitraum", unit: "Wdh.", kind: "sum", type: "pushups" },
    run_km:       { label: "Laufkilometer im Zeitraum", unit: "km", kind: "sum", filter: isRun, dec: 1 },
    act_km:       { label: "Kilometer gesamt (alle Aktivitäten)", unit: "km", kind: "sum", type: "activity", dec: 1 },
    train_days:   { label: "Trainingstage im Zeitraum", unit: "Tage", kind: "days" },
    steps_avg:    { label: "Schritte pro Tag (Durchschnitt)", unit: "Schritte", kind: "avg", type: "steps" },
    weight:       { label: "Körpergewicht", unit: "kg", kind: "last", type: "weight", dec: 1 },
    rest_hr:      { label: "Ruhepuls (Ø der letzten 7 Tage)", unit: "bpm", kind: "avg7", type: "hr", filter: (e) => e.v1 != null && (e.meta?.context || "ruhe") === "ruhe" },
    bp_sys:       { label: "Blutdruck systolisch (Ø 7 Tage)", unit: "mmHg", kind: "avg7", type: "bp" },
    bp_dia:       { label: "Blutdruck diastolisch (Ø 7 Tage)", unit: "mmHg", kind: "avg7", type: "bp", val: (e) => e.v2 },
  };
  const metricEntries = (m) => state.entries.filter((e) => (m.type ? e.type === m.type : true) && (m.filter ? m.filter(e) : true));

  function metricValue(key, start, end) {
    const m = METRICS[key];
    const val = m.val || ((e) => e.v1);
    if (m.kind === "days") {
      const days = new Set(state.entries.filter((e) => ["pushups", "strength", "activity", "hold"].includes(e.type) && dayKey(e.ts) >= start && dayKey(e.ts) <= end).map((e) => dayKey(e.ts)));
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
    if (g.start > today()) { // Ziel beginnt erst in der Zukunft
      const until = Math.ceil((new Date(g.start) - new Date(today())) / 864e5);
      return { value, pct: 0, expected: null, upcoming: until, status: [`Startet ${dateDE(g.start)}`, ""], daysLeft: Math.max(0, Math.ceil((new Date(g.end) - new Date(today())) / 864e5)), m };
    }
    const status = done ? ["Erreicht", "ok"] : g.end < today() ? ["Abgelaufen", "warn"]
      : expected != null ? (pct + 0.02 >= expected ? ["Im Plan", "ok"] : ["Hinter Plan", "warn"]) : ["Läuft", ""];
    return { value, pct, expected, status, daysLeft: Math.max(0, Math.ceil((new Date(g.end) - new Date(today())) / 864e5)), m };
  }

  /* ================= Diagramm ================= */
  /** Runde Teilstriche zwischen a und b */
  function niceTicks(a, b, n = 4) { const r = (b - a || 1) / n, p = 10 ** Math.floor(Math.log10(r)), st = [1, 2, 2.5, 5, 10].map((x) => x * p).find((x) => x >= r - 1e-9), o = []; for (let v = Math.floor(a / st + 1e-6) * st; v <= Math.ceil(b / st - 1e-6) * st + st / 1e3; v += st) o.push(+v.toFixed(6)); return { t: o, dec: st % 1 ? (String(+st.toFixed(6)).split(".")[1] || "").length : 0 }; }
  /** Welche Punkte beschriftet werden: letzter, höchster, tiefster, bei wenigen alle */
  const labelIdx = (v, low = true) => { const n = v.length; return [...new Set([n - 1, v.indexOf(Math.max(...v)), ...(low ? [v.indexOf(Math.min(...v)), 0] : []), ...(n <= 7 ? v.keys() : [])])]; };
  /** Beschriftung der Zeitachse ohne Überlappung; der jüngste Tag steht immer da */
  function axisLabels(tk, X, l, r, max = 7) { let out = []; for (let every = Math.max(1, Math.ceil(tk.length / max)); every <= Math.max(1, tk.length); every++) { let ok = true, prev = Infinity; out = []; for (let i = tk.length - 1; i >= 0; i -= every) { const x = X(tk[i].x), w = String(tk[i].l).length * 6.9, a = x < l + 22 ? "start" : x > r - 22 ? "end" : "middle", q = a === "start" ? x : a === "end" ? x - w : x - w / 2; if (q + w > prev - 6) { if (i >= every) { ok = false; break; } continue; } prev = q; out.push({ ...tk[i], px: x, a }); } if (ok) break; } return out; }
  /** Zahl an einen Punkt setzen, ohne andere Zahlen zu überdecken. used: Liste belegter Flächen */
  function putLabel(used, x, y, txt, { l = 0, r = 360, top = 0, bot = 999, size = 11, up = true } = {}) { const w = String(txt).length * size * 0.62, cx = Math.min(r - w / 2, Math.max(l + w / 2, x)); for (const yy of up ? [y - 8, y + size + 8] : [y + size + 8, y - 8]) { const q = [cx - w / 2 - 2, yy - size, cx + w / 2 + 2, yy + 2]; if (q[1] < top || q[3] > bot || used.some((u) => q[0] < u[2] && q[2] > u[0] && q[1] < u[3] && q[3] > u[1])) continue; used.push(q); return `<text x="${cx.toFixed(1)}" y="${yy.toFixed(1)}" text-anchor="middle" class="cv" font-size="${size}">${txt}</text>`; } return ""; }
  function chart(series, { target = null, unit = "", height = 190, dec = 0, yMin = null, yMax = null, x: xName = "Datum" } = {}) {
    const W = 360, H = height + 26, P = { l: 44, r: 10, t: 24, b: 38 };
    const pts = series.flatMap((s) => s.pts);
    if (pts.length < 1) return `<div class="empty">Noch keine Daten in diesem Zeitraum.</div>`;
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]).concat(target != null ? [target] : []);
    let x0 = Math.min(...xs), x1 = Math.max(...xs); if (x0 === x1) { x0 -= 864e5; x1 += 864e5; }
    const raw0 = Math.min(...ys), raw1 = Math.max(...ys), pad = (raw1 - raw0) * 0.1 || Math.abs(raw1) * 0.1 || 1; let y0 = raw0 - pad, y1 = raw1 + pad;
    if (series.some((s) => s.zero || s.bars)) y0 = Math.min(0, raw0); // Balken immer ab 0
    if (y0 < 0 && raw0 >= 0) y0 = 0; // keine negativen Achsenwerte bei nur positiven Daten
    if (yMin != null) y0 = yMin; if (yMax != null) y1 = yMax;
    const T = niceTicks(y0, y1, yMax != null ? Math.min(5, yMax - y0) : height < 150 ? 3 : 4); y0 = T.t[0]; y1 = T.t[T.t.length - 1];
    const bw = Math.max(3, Math.min(22, ((W - P.l - P.r) / Math.max(1, ...series.filter((s) => s.bars).map((s) => s.pts.length))) * 0.62)), inn = series.some((s) => s.bars) ? bw / 2 + 2 : 5;
    const X = (x) => P.l + inn + ((x - x0) / (x1 - x0)) * (W - P.l - P.r - 2 * inn), Y = (y) => H - P.b - ((y - y0) / (y1 - y0)) * (H - P.t - P.b);
    let g = `<text x="2" y="12" font-size="11" class="ct">${esc(unit || (series.length === 1 ? series[0].name : ""))}</text><text x="${(P.l + W - P.r) / 2}" y="${H - 4}" text-anchor="middle" font-size="11" class="ct">${xName}</text>`, lab = "";
    T.t.forEach((yv) => { const yy = Y(yv); g += `<line x1="${P.l}" x2="${W - P.r}" y1="${yy}" y2="${yy}" stroke="rgba(148,163,184,.28)"/><text x="${P.l - 6}" y="${yy + 4}" text-anchor="end" font-size="11" fill="#8A94A6" font-family="JetBrains Mono">${fmt(yv, T.dec)}</text>`; });
    const tk = dayTicks(x0, x1), xl = axisLabels(tk, X, P.l, W - P.r);
    tk.forEach((t) => { const xx = X(t.x); if (t.strong) g += `<line x1="${xx}" x2="${xx}" y1="${P.t}" y2="${H - P.b}" stroke="rgba(148,163,184,.14)"/>`; });
    xl.forEach((t) => { g += `<text x="${t.px}" y="${H - P.b + 15}" text-anchor="${t.a}" font-size="11" fill="#8A94A6" font-family="JetBrains Mono" font-weight="${t.strong ? 700 : 400}">${t.l}</text>`; });
    const used = [];
    if (target != null) { g += `<line x1="${P.l}" x2="${W - P.r}" y1="${Y(target)}" y2="${Y(target)}" stroke="currentColor" stroke-opacity=".6" stroke-dasharray="5 5"/>`; const z = `Ziel ${fmt(target, dec)}`; lab += `<text x="${P.l + 4}" y="${Y(target) - 5}" font-size="11" class="ct">${z}</text>`; used.push([P.l, Y(target) - 17, P.l + 10 + z.length * 6.8, Y(target) + 2]); }
    series.forEach((s) => {
      const sp = [...s.pts].sort((a, b) => a[0] - b[0]);
      const path = sp.map((p, i) => `${i ? "L" : "M"}${X(p[0]).toFixed(1)} ${Y(p[1]).toFixed(1)}`).join(" ");
      if (s.area && sp.length > 1) g += `<path d="${path} L${X(sp[sp.length - 1][0])} ${H - P.b} L${X(sp[0][0])} ${H - P.b}Z" fill="${s.color}" fill-opacity=".12"/>`;
      if (s.bars) sp.forEach((p) => { g += `<rect x="${X(p[0]) - bw / 2}" y="${Y(p[1])}" width="${bw}" height="${Math.max(0, H - P.b - Y(p[1]))}" rx="2" fill="${s.color}" fill-opacity=".85"/>`; });
      else g += `<path d="${path}" fill="none" stroke="${s.color}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/>`;
      if (!s.bars) (sp.length <= 14 ? sp : [sp[sp.length - 1]]).forEach((p, i, a) => { g += `<circle cx="${X(p[0])}" cy="${Y(p[1])}" r="${i === a.length - 1 ? 4.5 : 3}" fill="${s.color}"/>`; });
      if (sp.length) for (const i of series.length > 1 && !s.bars ? [sp.length - 1] : labelIdx(sp.map((p) => p[1]), !s.bars)) if (!s.bars || sp[i][1] > 0) lab += putLabel(used, X(sp[i][0]), Y(sp[i][1]), fmt(sp[i][1], sp[i][1] % 1 ? Math.max(dec, 1) : 0), { l: P.l, r: W, top: 12, bot: H - P.b, up: s.bars || i === 0 || i === sp.length - 1 || sp[i][1] >= (sp[i - 1][1] + sp[i + 1][1]) / 2 });
    });
    const legend = series.length > 1 ? `<div class="btns small muted">${series.map((s) => `<span><i style="display:inline-block;width:12px;height:${s.bars ? 10 : 3}px;border-radius:2px;background:${s.color};vertical-align:middle;margin-right:5px"></i>${esc(s.name)}</span>`).join(" ")}</div>` : "";
    return `<div class="chart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Verlauf ${esc(unit || series.map((s) => s.name).join(", "))}">${g}${lab}</svg>${legend}</div>`;
  }
  // Zeitachse: Wochentage bzw. Montage/Monate – je nach Zeitraum
  const WD = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"], MON = ["Jan", "Feb", "Mär", "Apr", "Mai", "Jun", "Jul", "Aug", "Sep", "Okt", "Nov", "Dez"];
  function dayTicks(x0, x1) {
    const span = (x1 - x0) / 864e5, out = [], d = new Date(x0); d.setHours(12, 0, 0, 0); if (d.getTime() < x0 - 432e5) d.setDate(d.getDate() + 1);
    const push = (t, l, strong) => { if (t >= x0 - 432e5 && t <= x1 + 432e5) out.push({ x: Math.min(Math.max(t, x0), x1), l, strong }); };
    if (span <= 16) { for (const c = new Date(d); c.getTime() <= x1 + 432e5; c.setDate(c.getDate() + 1)) push(c.getTime(), span <= 8 ? `${WD[c.getDay()]} ${c.getDate()}.` : WD[c.getDay()], c.getDay() === 1); }
    else if (span <= 63) { const c = new Date(d); while (c.getDay() !== 1) c.setDate(c.getDate() + 1); for (; c.getTime() <= x1 + 432e5; c.setDate(c.getDate() + 7)) push(c.getTime(), `Mo ${c.getDate()}.${c.getMonth() + 1}.`, true); }
    else { const step = span > 500 ? 3 : span > 200 ? 2 : 1, c = new Date(d.getFullYear(), d.getMonth() + 1, 1, 12); for (; c.getTime() <= x1; c.setMonth(c.getMonth() + step)) push(c.getTime(), c.getMonth() === 0 ? String(c.getFullYear()) : MON[c.getMonth()], true); }
    return out;
  }
  const dayLabel = (t) => { const c = new Date(t); return `${WD[c.getDay()]} ${pad(c.getDate())}.${pad(c.getMonth() + 1)}.`; };
  // Exponentiell geglätteter Trend über Tage (Lücken werden berücksichtigt)
  function ema(pts, days) { let v = null, lt = null; return pts.map(([t, y]) => { if (v == null) v = y; else { const a = 1 - Math.exp(-((t - lt) / 864e5) / days); v = v + a * (y - v); } lt = t; return [t, Math.round(v * 10) / 10]; }); }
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
  const TABS = [["heute", "Heute", "home"], ["verlauf", "Analyse", "chart"], ["+", "", "plus"], ["ziele", "Ziele", "target"], ["menu", "Menü", "menu"]];
  function shell(inner, title, opt = {}) {
    const sub = ["erfassen", "einstellungen"].includes(state.tab) && !opt.back;
    // „Heute“ hat keine Kopfzeile, nur den Streifen hinter der Statusleiste des Handys
    return `<header class="top${opt.slim ? " slim" : ""}">${opt.slim ? "" : opt.back || sub ? `<button class="back" onclick="FIT.nav ? FIT.nav.back() : history.back()" aria-label="Zurück"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button><span class="ttl">${esc(title)}</span>`
        : `<span class="ttl">${esc(title)}</span>`}</header>
      <main>${inner}</main>
      <nav class="tabs" aria-label="Navigation">${TABS.map(([k, l, i]) => k === "+" ? `<button class="tab-add" data-add aria-label="Schnell eintragen"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg></button>`
        : k === "menu" ? `<button class="tab-btn" data-menu aria-label="Menü">${icon(i)}<span>${l}</span></button>`
        : `<a href="#${k}" class="${state.tab === k ? "on" : ""}">${icon(i)}<span>${l}</span></a>`).join("")}</nav>`;
  }

  /* ================= Anmeldung ================= */
  function renderAuth() {
    const setup = state.setup;
    const inv = new URLSearchParams(location.search).get("invite") || state.inviteCode || "";
    const reg = !setup && (state.authMode === "register" || (inv && state.authMode !== "login"));
    const mode = setup ? "setup" : reg ? "register" : "login";
    const T = { setup: ["Einrichtung", "Einmalig: Einrichtungscode eingeben und ein eigenes Passwort festlegen (mind. 12 Zeichen).", "Einrichten"],
      register: ["Konto erstellen", "Mit deinem Einladungscode bekommst du einen eigenen, privaten Bereich. Deine Daten sieht niemand sonst.", "Konto erstellen"],
      login: ["Anmelden", "Privater Bereich. Bitte mit Name und Passwort anmelden.", "Anmelden"] }[mode];
    app.innerHTML = `<div class="auth"><div class="card">
      <span class="wm"><img src="icons/icon.svg" class="wm-logo" alt="" width="28" height="28"><span>Todo<b>rotech</b> Fit</span></span>
      <h1>${T[0]}</h1>
      <p class="muted small">${T[1]}</p>
      <form id="authForm" autocomplete="on">
        ${setup ? `<label>Einrichtungscode<input name="code" required autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="FIT-XXXX-XXXX-XXXX"></label>` : ""}
        ${reg ? `<label>Einladungscode<input name="code" required autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="FIT-XXXX-XXXX-XXXX" value="${esc(inv)}"></label>` : ""}
        ${setup ? `<input type="text" name="name" value="oliver" autocomplete="username" hidden>` : `<label>Name<input name="name" ${reg ? "required" : ""} autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="${reg ? "z. B. max" : "Name"}" value="${esc(reg ? "" : (localStorage.getItem("fitName") || ""))}"></label>`}
        <label>Passwort<input name="password" type="password" required minlength="${mode === "login" ? 1 : 12}" autocomplete="${mode === "login" ? "current-password" : "new-password"}"></label>
        ${mode !== "login" ? `<label>Passwort wiederholen<input name="password2" type="password" required minlength="12" autocomplete="new-password"></label>` : ""}
        <p class="err" id="authErr" hidden></p>
        <button class="btn block">${T[2]}</button>
      </form>
      ${setup ? "" : `<p class="small muted center" style="margin-top:14px">${reg ? `Schon ein Konto? <a href="#" data-auth="login">Anmelden</a>` : `Einladung bekommen? <a href="#" data-auth="register">Konto erstellen</a>`}</p>`}
      ${mode === "login" ? `<div data-hook="auth"></div>` : ""}</div></div>`;
    fillHooks();
    app.querySelectorAll("[data-auth]").forEach((a) => a.onclick = (ev) => { ev.preventDefault(); state.authMode = a.dataset.auth; renderAuth(); });
    $("#authForm").onsubmit = async (ev) => {
      ev.preventDefault();
      const f = new FormData(ev.target), err = $("#authErr");
      err.hidden = true;
      try {
        if (mode !== "login" && f.get("password") !== f.get("password2")) throw new Error("Die Passwörter stimmen nicht überein.");
        if (mode === "setup") await api("setup", { code: f.get("code"), password: f.get("password") });
        else if (mode === "register") await api("register", { code: f.get("code"), name: f.get("name"), password: f.get("password") });
        else await api("login", { name: f.get("name"), password: f.get("password") });
        if (f.get("name")) { try { localStorage.setItem("fitName", f.get("name")); } catch (e) {} }
        if (inv) history.replaceState(null, "", location.pathname + location.hash);
        state.logged = true; state.setup = false; state.authMode = null;
        await start();
        if (mode === "register") { toast("Willkommen! Dein Konto ist eingerichtet.", "ok"); if (/iPhone|iPad/.test(navigator.userAgent)) location.hash = "#geraete"; }
      } catch (e) { err.textContent = e.message; err.hidden = false; }
    };
  }

  /* ================= Heute ================= */
  function renderHeute() {
    const t = today();
    const push = byType("pushups").filter((e) => dayKey(e.ts) === t).reduce((s, e) => s + (e.v1 || 0), 0);
    const lastOf = (type, f = () => true) => state.entries.find((e) => e.type === type && f(e));
    const steps = lastOf("steps"), bp = lastOf("bp"), w = lastOf("weight"), hr = lastOf("hr", (e) => e.v1 != null);
    const monday = (() => { const d = new Date(); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return isoLocal(d).slice(0, 10); })();
    const runKm = state.entries.filter((e) => isRun(e) && dayKey(e.ts) >= monday).reduce((s, e) => s + (e.v1 || 0), 0);
    const when = (e) => (e ? (dayKey(e.ts) === t ? "heute " + timeDE(e.ts) : dateDE(e.ts)) : "noch kein Wert");
    const goals = state.goals.filter((g) => g.end >= t).slice(0, 4);
    const h = new Date().getHours();
    const hello = h < 11 ? "Guten Morgen" : h < 18 ? "Hallo" : "Guten Abend";
    app.innerHTML = shell(`
      <div data-hook="heute-alert"></div>
      <section class="hello"><h1>${hello}${state.me ? ", " + esc(state.me.charAt(0).toUpperCase() + state.me.slice(1)) : ""}</h1><p class="muted small">${new Date().toLocaleDateString("de-DE", { weekday: "short", day: "numeric", month: "short" })}</p></section>
      ${state.installEvt ? `<button class="btn ghost block" id="installBtn">App auf dem Startbildschirm installieren</button>` : ""}
      <div data-hook="heute-hero"></div>
      <div data-hook="heute-mid"></div>
      <div data-hook="heute-top"></div>
      <div data-hook="heute-quote"></div>
      <div data-hook="heute-bottom"></div>
    `, "Heute", { slim: true });
    $$("[data-series]").forEach((a) => a.addEventListener("click", () => { state.hist.series = a.dataset.series; }));
    $$("[data-open]").forEach((a) => a.addEventListener("click", () => { state.openCard = a.dataset.open; }));
    const ib = $("#installBtn"); if (ib) ib.onclick = install;
  }
  function goalHTML(g) {
    const p = goalProgress(g); if (!p) return "";
    const dec = p.m.dec || 0;
    return `<div class="goal"><div class="goal-top"><span class="goal-title">${esc(g.title)}</span><span class="pill ${p.status[1]}">${p.status[0]}</span></div>
      <div class="bar"><i style="width:${Math.min(100, p.pct * 100)}%"></i>${p.expected != null && p.expected < 1 ? `<b style="left:${p.expected * 100}%" title="Soll heute"></b>` : ""}</div>
      <div class="goal-meta">${p.upcoming != null ? `<span>Ziel: ${fmt(g.target, dec)} ${esc(p.m.unit)} · gezählt wird ab ${dateDE(g.start)}</span><span>in ${p.upcoming} ${p.upcoming === 1 ? "Tag" : "Tagen"}</span>` : `<span>${p.value == null ? "noch keine Daten" : `${fmt(p.value, dec)} von ${fmt(g.target, dec)} ${esc(p.m.unit)}`}</span><span>${Math.round(p.pct * 100)} % · ${p.daysLeft} Tage</span>`}</div></div>`;
  }

  /* ================= Erfassen ================= */
  function renderErfassen() {
    const nowL = isoLocal().slice(0, 16);
    const open = state.openCard; state.openCard = null;
    const card = (id, ico, title, sub, body) => `<details class="card" id="c-${id}" ${open === id ? "open" : ""}><summary><span class="sum-l"><span class="ico">${icon(ico)}</span><span><h3>${title}</h3><span class="small muted">${sub}</span></span></span></summary>${body}</details>`;
    app.innerHTML = shell(`
      <section class="sgrp"><div class="sgrp-h"><h2>Training</h2></div><div class="sgrp-b">
      ${card("train", "push", "Zähler", "Handy zählt mit: Kamera oder Sensor", `
        <div data-hook="erf-cam"></div>
        <h4 class="exh">Mit Bewegungssensor</h4><div class="exgrid">${Object.entries(EX).filter(([, x]) => x.modes.length).map(([k, x]) => `<button class="exbtn" data-ex="${k}"><b>${esc(x.name)}</b><span>${x.modes.map((m) => MODE_LABEL[m]).join(" · ")}</span></button>`).join("")}</div>
        <p class="hint"><b>Automatik:</b> Ansage jeder Wiederholung, Satz endet nach 9 s ohne Bewegung von selbst, danach läuft der Pausentimer und der nächste Satz startet automatisch.</p>`)}
      <div data-hook="erf-kraft"></div>
      ${card("push", "push", "Liegestütze nachtragen", "von Hand", `
        <form data-type="pushups"><div class="row"><label>Wiederholungen<input name="v1" type="number" inputmode="numeric" min="1" required></label><label>Zeitpunkt<input name="ts" type="datetime-local" value="${nowL}"></label></div><button class="btn">Satz speichern</button></form>`)}
      ${card("strength", "dumbbell", "Kraftsatz nachtragen", "von Hand", `
        <form data-type="strength"><label>Übung<input name="note" list="exList" required placeholder="z. B. Bankdrücken"></label>
        <datalist id="exList">${["Bankdrücken", "Kreuzheben", "Schulterdrücken", "Rudern", "Bizepscurls", "Beinpresse", ...Object.values(EX).filter((x) => !x.hold && !x.test).map((x) => x.name)].map((x) => `<option value="${x}">`).join("")}</datalist>
        <div class="row"><label>Sätze<input name="v3" type="number" inputmode="numeric" min="1" value="3"></label><label>Wdh.<input name="v1" type="number" inputmode="numeric" min="1" required></label><label>Gewicht (kg)<input name="v2" type="number" inputmode="decimal" step="0.5" min="0"></label></div>
        <label>Zeitpunkt<input name="ts" type="datetime-local" value="${nowL}"></label><button class="btn">Speichern</button></form>`)}
      ${card("activity", "run", "Lauf / Aktivität", "von Hand, Strava kommt automatisch", `
        <form data-type="activity"><label>Sportart<select name="sport"><option value="Run">Laufen</option><option value="Walk">Gehen</option><option value="Hike">Wandern</option><option value="Ride">Radfahren</option><option value="Swim">Schwimmen</option><option value="Workout">Sonstiges Training</option></select></label>
        <div class="row"><label>Distanz (km)<input name="v1" type="number" inputmode="decimal" step="0.01" min="0"></label><label>Dauer (Min.)<input name="v2" type="number" inputmode="decimal" min="1" required></label><label>Ø Puls<input name="v3" type="number" inputmode="numeric" min="40" max="230"></label></div>
        <label>Bezeichnung<input name="note" placeholder="z. B. Langer Lauf"></label>
        <label>Zeitpunkt<input name="ts" type="datetime-local" value="${nowL}"></label><button class="btn">Speichern</button></form>`)}
      </div></section>
      <section class="sgrp"><div class="sgrp-h"><h2>Messwerte</h2></div><div class="sgrp-b">
      ${card("bp", "bp", "Blutdruck", "Messgerät, von Hand, 7-Tage-Protokoll", `
        <div class="btns"><button class="btn" id="bleBp">Mit Messgerät verbinden</button><button class="btn ghost small" id="bleBpAll">Gerät nicht gefunden? Alle anzeigen</button></div>
        <p class="hint">Messung am Gerät starten, dann hier verbinden. Viele Geräte senden die Werte erst nach Ende der Messung. Werte erscheinen unten zum Prüfen.</p>
        <div id="bpOut"></div>
        <form data-type="bp"><div class="row"><label>Systolisch<input name="v1" type="number" inputmode="numeric" min="50" max="260" required></label><label>Diastolisch<input name="v2" type="number" inputmode="numeric" min="30" max="160" required></label><label>Puls<input name="v3" type="number" inputmode="numeric" min="25" max="230"></label></div>
        <label>Zeitpunkt<input name="ts" type="datetime-local" value="${nowL}"></label><button class="btn ghost">Manuell speichern</button></form>
        <div data-hook="erf-bp"></div>`)}
      ${card("hr", "heart", "Puls", "Brustgurt, Uhr oder von Hand", `
        <div class="btns"><button class="btn" id="bleHr">Pulsmesser verbinden</button></div>
        <div id="hrOut"></div>
        <form data-type="hr"><div class="row"><label>Puls (bpm)<input name="v1" type="number" inputmode="numeric" min="25" max="230" required></label>
        <label>Art<select name="context"><option value="ruhe">Ruhepuls</option><option value="training">Training</option><option value="sonstig">Sonstiges</option></select></label></div>
        <label>Zeitpunkt<input name="ts" type="datetime-local" value="${nowL}"></label><button class="btn ghost">Speichern</button></form>`)}
      ${card("weight", "scale", "Gewicht", "Körpergewicht in kg", `
        <form data-type="weight"><div class="row"><label>Gewicht (kg)<input name="v1" type="number" inputmode="decimal" step="0.1" min="30" max="250" required></label><label>Zeitpunkt<input name="ts" type="datetime-local" value="${nowL}"></label></div><button class="btn">Speichern</button></form>`)}
      ${card("steps", "steps", "Schritte", "Tageswert von Hand", `
        <form data-type="steps"><div class="row"><label>Schritte<input name="v1" type="number" inputmode="numeric" min="0" required></label><label>Tag<input name="day" type="date" value="${today()}"></label></div><button class="btn">Speichern</button></form>`)}
      </div></section>
      <div data-hook="erfassen"></div>
    `, "Eintragen");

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
    $$("[data-ex]").forEach((b) => b.onclick = () => openTrainer(b.dataset.ex));
    $("#bleBp").onclick = () => connectBP(false);
    $("#bleBpAll").onclick = () => connectBP(true);
    $("#bleHr").onclick = connectHR;
    if (open) $("#c-" + open)?.scrollIntoView({ block: "start" });
  }

  /* ---------- Sensor-Trainer: Übungen, Erkennung, Automatik ---------- */
  // Messverfahren:
  //  angle – Winkel der Schwerkraft gegenüber der Startposition (Oberschenkel/Oberkörper kippt)
  //  accel – Beschleunigung in Schwerkraft-Richtung (Körper hebt und senkt sich)
  //  peak  – Beschleunigungsspitzen (Sprünge, Seilspringen)
  //  tap   – Antippen des Bildschirms
  //  hold  – Zeit halten; optional Auto-Stopp, wenn die Position kippt
  //  jump  – Flugzeit eines Sprungs -> Sprunghöhe
  const EX = {
    pushups:  { name: "Liegestütze", modes: ["tap", "accel"], accel: 1.0,
      place: { tap: "Handy unter die Brust legen, bei jeder Wiederholung mit Nase/Kinn antippen.", accel: "Handy in die vordere Hosentasche." } },
    squats:   { name: "Kniebeugen", modes: ["angle", "tap"], deep: 55, top: 25, place: { angle: "Handy längs in die vordere Hosentasche. Aufrecht starten." } },
    lunges:   { name: "Ausfallschritte", modes: ["angle", "tap"], deep: 40, top: 18, place: { angle: "Handy in die vordere Hosentasche. Zählt Schritte mit diesem Bein – Bein wechseln = neuer Satz." } },
    dips:     { name: "Dips", modes: ["accel", "tap"], accel: 0.9, place: { accel: "Handy in die Hosentasche oder in eine eng anliegende Tasche am Oberkörper." } },
    pullups:  { name: "Klimmzüge", modes: ["accel", "tap"], accel: 0.9, place: { accel: "Handy in die Hosentasche, vor dem Hochziehen ruhig hängen." } },
    situps:   { name: "Sit-ups / Crunches", modes: ["angle", "tap"], deep: 30, top: 12, place: { angle: "Handy flach auf die Brust halten. Liegend starten." } },
    burpees:  { name: "Burpees", modes: ["angle", "tap"], deep: 60, top: 25, place: { angle: "Handy in die vordere Hosentasche. Aufrecht starten." } },
    jacks:    { name: "Hampelmänner", modes: ["peak", "tap"], peak: 1.9, minGap: 380, place: { peak: "Handy in die Hosentasche oder fest in die Hand." } },
    rope:     { name: "Seilspringen", modes: ["peak", "tap"], peak: 1.7, minGap: 220, place: { peak: "Handy in eine eng anliegende Tasche." } },
    kbswing:  { name: "Kettlebell-Swings", modes: ["angle", "tap"], deep: 45, top: 20, place: { angle: "Handy in die vordere Hosentasche (Hüftbeugung wird gemessen)." } },
    // nur mit Kamera (pose.js), deshalb ohne Sensor-Verfahren
    superman: { name: "Superman", modes: [], place: {} },
    bridge:   { name: "Schulterbrücke", modes: [], place: {} },
    legraise: { name: "Beinheben", modes: [], place: {} },
    plank:    { name: "Plank", modes: ["hold"], hold: true, place: { hold: "Handy flach auf den unteren Rücken legen: Timer stoppt automatisch, wenn die Hüfte absackt oder du ablegst." } },
    sideplank:{ name: "Seitstütz", modes: ["hold"], hold: true, place: { hold: "Handy auf die Hüfte legen: stoppt automatisch beim Absacken." } },
    wallsit:  { name: "Wandsitz", modes: ["hold"], hold: true, place: { hold: "Handy in die vordere Hosentasche: stoppt automatisch beim Aufstehen." } },
    jump:     { name: "Sprunghöhe (Test)", modes: ["jump"], test: true, place: { jump: "Handy fest in die vordere Hosentasche. Aus dem Stand senkrecht hochspringen, beidbeinig landen." } },
  };
  // Ziele je Übung automatisch anbieten
  Object.entries(EX).forEach(([k, x]) => {
    if (k === "pushups") return;
    const f = (e) => exKey(e) === k;
    if (x.hold) METRICS["hold_max:" + k] = { label: `${x.name}: längste Zeit`, unit: "Sek.", kind: "max", type: "hold", filter: f };
    else if (x.test) METRICS["test_max:" + k] = { label: `${x.name}: bester Wert`, unit: "cm", kind: "max", type: "test", filter: (e) => e.meta?.test === k, dec: 1 };
    else {
      METRICS["ex_max:" + k] = { label: `${x.name}: am Stück (bester Satz)`, unit: "Wdh.", kind: "max", type: "strength", filter: f };
      METRICS["ex_sum:" + k] = { label: `${x.name}: gesamt im Zeitraum`, unit: "Wdh.", kind: "sum", type: "strength", filter: f, val: (e) => (e.v1 || 0) * (e.v3 || 1) };
    }
  });
  METRICS.hrv = { label: "HRV / RMSSD (Ø 7 Tage, höher = erholter)", unit: "ms", kind: "avg7", type: "hr", filter: (e) => e.meta?.rmssd != null, val: (e) => e.meta?.rmssd };
  METRICS.volume = { label: "Trainingsvolumen Kraft (kg × Wdh.) im Zeitraum", unit: "kg", kind: "sum", type: "strength", val: (e) => (e.v1 || 0) * (e.v3 || 1) * (e.v2 || 0) };
  METRICS.moved = { label: "Bewegtes Gewicht inkl. Körpergewicht im Zeitraum", unit: "kg", kind: "sum", filter: (e) => ["pushups", "strength"].includes(e.type), val: (e) => moved(e) };

  /* ---------- Bewegtes Gewicht ---------- */
  // Anteil des Körpergewichts, der je Wiederholung bewegt wird. Liegestütze: Mittel aus oben 69 % und unten 75 % (Suprak 2011).
  // Rest: Richtwerte aus den Anteilen der Körperteile (de Leva 1996), z. B. Kniebeuge = Körper ohne Unterschenkel/Füße und halbe Oberschenkel.
  // Sprung- und Schwungübungen (Hampelmann, Seil, Kettlebell) haben bewusst keinen Anteil: dort wird nichts weggedrückt.
  const BW = { pushups: 0.72, pushup_w: 0.72, squats: 0.75, lunges: 0.75, lunge: 0.75, bulgarian: 0.75, step_up: 0.75, burpees: 0.75, dips: 0.95, pullups: 0.95, pullup: 0.95, chinup: 0.95, muscle_up: 0.95,
    situps: 0.3, bridge: 0.5, legraise: 0.3, crunch: 0.2, hyper: 0.5, nordic: 0.6, glute_bridge: 0.5, hanging_raise: 0.35, ab_wheel: 0.5 };
  let bwRef = null, bwL = [];
  // Körpergewicht zum Zeitpunkt des Satzes: letzter Wert davor, sonst der erste danach
  function bodyKg(ts) {
    if (bwRef !== state.entries) { bwRef = state.entries; bwL = state.entries.filter((e) => e.type === "weight" && e.v1 >= 25 && e.v1 <= 300).sort((a, b) => (a.ts < b.ts ? -1 : 1)); }
    if (!bwL.length) return null; if (!ts) return bwL[bwL.length - 1].v1;
    let r = bwL[0]; for (const e of bwL) { if (e.ts <= ts) r = e; else break; } return r.v1;
  }
  const bwPart = (key, ts) => (BW[key] || 0) * (bodyKg(ts) || 0);
  const repKg = (key, extra, ts) => bwPart(key, ts) + (Number(extra) || 0);
  const moved = (e) => (["pushups", "strength"].includes(e.type) ? repKg(e.meta?.ex || e.type === "pushups" || e.note ? exKey(e) : null, e.v2, e.ts) * (e.v1 || 0) * (e.type === "strength" ? e.v3 || 1 : 1) : 0);
  const kgT = (v) => (v >= 1e4 ? `${fmt(v / 1000, 1)} t` : `${fmt(Math.round(v))} kg`);
  // Anschauliche Vergleiche: [kg, Einzahl, Mehrzahl], runde Richtwerte
  const VGL = [
    [18, "ein Kasten Bier", "Kästen Bier"], [70, "eine Waschmaschine", "Waschmaschinen"], [220, "ein Klavier", "Klaviere"], [500, "ein Pferd", "Pferde"], [1200, "ein Kleinwagen", "Kleinwagen"],
    [2000, "ein Nashorn", "Nashörner"], [6000, "ein Elefant", "Elefanten"], [12000, "ein Stadtbus", "Stadtbusse"], [42000, "eine leere Boeing 737", "leere Boeing 737"], [50000, "ein Fertighaus", "Fertighäuser"],
    [100000, "ein massives Einfamilienhaus", "massive Einfamilienhäuser"], [150000, "ein großer Blauwal", "große Blauwale"], [225000, "die Freiheitsstatue", "Freiheitsstatuen"], [277000, "ein leerer Airbus A380", "leere Airbus A380"],
    [560000, "ein startklarer Airbus A380", "startklare Airbus A380"], [10100000, "der Eiffelturm", "Eiffeltürme"],
  ];
  const ZW = ["", "", "zwei", "drei", "vier", "fünf", "sechs", "sieben", "acht", "neun", "zehn"];
  // turn: wechselt den Gegenstand (z. B. täglich) unter den drei schwersten, die passen; ohne turn immer der schwerste
  function vergleich(kg, turn = 0) {
    const fit = VGL.filter(([w]) => kg / w >= 0.92).reverse(); if (!fit.length) return "";
    const near = fit.filter(([w], i) => i === 0 || kg / w < 9.5).slice(0, 3), [w, one, many] = near[turn % near.length];
    const r = kg / w, n = Math.max(1, Math.floor(r + 0.08)), rest = r - n, up = rest >= 0.7, k = up ? n + 1 : n;
    const what = k === 1 ? one : `${ZW[k] || fmt(k)} ${many}`;
    return rest > 0.08 && !up ? `mehr als ${what}` : up || rest < -0.03 ? `fast so viel wie ${what}` : `so viel wie ${what}`;
  }
  const nextVgl = (kg) => { const i = VGL.findIndex(([w]) => w > kg * 1.0001); return i < 0 ? null : { kg: VGL[i][0], name: VGL[i][1], from: i ? VGL[i - 1][0] : 0 }; };
  // Zeile im Zähler: laufender Satz und Gewicht je Wiederholung
  const kgLine = (key, reps, extra) => {
    if (BW[key] && !bodyKg()) return "Mit eingetragenem Körpergewicht siehst du hier die bewegten Kilo";
    const r = repKg(key, extra); if (!r) return "";
    return `${reps ? `<b>≈ ${kgT(r * reps)}</b> bewegt · ` : ""}${fmt(Math.round(r))} kg pro Wdh.`;
  };
  const MODE_LABEL = { tap: "Tippen", accel: "Bewegung", angle: "Winkel", peak: "Sprünge", hold: "Zeit", jump: "Flugzeit" };
  const exKey = (e) => e.meta?.ex || (e.type === "pushups" ? "pushups" : Object.keys(EX).find((k) => EX[k].modes.length && EX[k].name.toLowerCase().startsWith(String(e.note || "").toLowerCase().split(" ")[0])) || null);
  const prefs = () => JSON.parse(localStorage.getItem("fitPrefs") || '{"voice":true,"autoEnd":true,"rest":90}');
  const savePrefs = (p) => localStorage.setItem("fitPrefs", JSON.stringify(p));

  // Vorlauf bis zum Start der Aufnahme (Sensor und Kamera), einstellbar, nie unter 5 s
  const PREPS = [5, 10, 15, 20];
  const prep = () => { const v = Number(prefs().prep); return PREPS.includes(v) ? v : 10; };
  const nextPrep = () => { const p = prefs(); p.prep = PREPS[(PREPS.indexOf(prep()) + 1) % PREPS.length]; savePrefs(p); return p.prep; };
  // zählt herunter; angesagt werden Beginn und die letzten 5 Sekunden. Rückgabe: Abbrechen
  function runPrep(onTick, onDone) {
    let c = prep(); const tick = () => { onTick(c); if (c <= 5) { beep(520, 60); say(c); } };
    if (c > 5) say(`Start in ${c} Sekunden`);
    tick();
    const iv = setInterval(() => { c--; if (c > 0) tick(); else { clearInterval(iv); beep(1040, 200); onDone(); } }, 1000);
    return () => clearInterval(iv);
  }

  let wakeLock = null;
  async function keepAwake(on) {
    try { if (on && "wakeLock" in navigator) wakeLock = await navigator.wakeLock.request("screen"); else if (!on && wakeLock) { await wakeLock.release(); wakeLock = null; } } catch (e) {}
  }
  let audioCtx = null;
  function beep(f = 880, ms = 70) {
    try { audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)(); if (audioCtx.state !== "running") audioCtx.resume?.()?.catch?.(() => {}); const o = audioCtx.createOscillator(), g = audioCtx.createGain();
      o.frequency.value = f; g.gain.value = 0.08; o.connect(g); g.connect(audioCtx.destination); o.start(); o.stop(audioCtx.currentTime + ms / 1000); } catch (e) {}
  }
  // Muss direkt aus einem Antippen heraus laufen, sonst bleiben Ton und Ansagen auf iPhones stumm
  let voiceOpen = false;
  function unlockAudio() {
    beep(20, 1);
    if (!voiceOpen && prefs().voice && "speechSynthesis" in window) try { const u = new SpeechSynthesisUtterance(" "); u.volume = 0; speechSynthesis.speak(u); voiceOpen = true; } catch (e) {}
  }
  function say(text) {
    if (!prefs().voice || !("speechSynthesis" in window)) return;
    try { if (speechSynthesis.speaking || speechSynthesis.pending) speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(String(text)); u.lang = "de-DE"; u.rate = 1.15; speechSynthesis.speak(u); } catch (e) {}
  }

  function openTrainer(key, mode, opts = {}) {
    unlockAudio();
    const ex = EX[key]; if (!ex.modes.length) return window.FIT.openCam(key);
    mode = mode || opts.mode || ex.modes[0];
    const plan = opts.targets ? { targets: opts.targets, idx: 0, onDone: opts.onDone, label: opts.label } : null;
    const P = prefs();
    const sensKey = `fitSens:${key}:${mode}`;
    let sens = Number(localStorage.getItem(sensKey) || 1);
    let count = 0, auto = 0, repTimes = [], session = [], listening = false, lastRep = 0, running = false;
    let holdStart = 0, holdTimer = null, restTimer = null, idleTimer = null, jumps = [];
    const el = document.createElement("div");
    el.className = "counter";
    const isRep = !ex.hold && !ex.test;
    const goLabel = () => `Start in ${prep()} s`;
    let stopPrep = null;
    el.innerHTML = `
      <div class="ct-top"><div class="card-head"><h2>${esc(ex.name)}</h2><button class="x" data-close aria-label="Schließen">✕</button></div>
        <div class="seg modes" data-modes>${window.FIT.camFor?.(key) ? `<button data-cam>Kamera</button>` : ""}${ex.modes.map((m) => `<button data-m="${m}" class="${m === mode ? "on" : ""}">${m === "hold" && window.FIT.camFor?.(key) ? "Bewegung" : MODE_LABEL[m]}</button>`).join("")}</div>
        <p class="small muted">${esc(ex.place[mode] || "Bei jeder Wiederholung auf die große Fläche tippen.")}</p>
      </div>
      <div class="big" data-area><div><div class="num" data-num>${ex.hold ? "0:00" : ex.test ? "–" : "0"}</div><div class="ct-sub" data-sub></div><div class="ct-kg" data-kgl></div><div class="ct-rec" data-rec aria-live="polite"></div><div class="ct-sets" data-sets></div></div></div>
      <div class="ct-foot">
        ${isRep ? `<div class="ct-stats"><div><b data-day>0</b>heute gesamt</div><div><b data-avg>–</b>pro Wdh.</div><div><b data-setn>0</b>Sätze gerade</div></div>` : ""}
        ${["accel", "angle", "peak"].includes(mode) ? `<div class="meter" aria-hidden="true"><i data-meter></i></div>` : ""}
        <div class="ct-opts"><button data-prep>Vorlauf ${prep()} s</button><button data-rest>Pause ${P.rest} s</button></div>
        <details class="ct-more"><summary>Weitere Einstellungen</summary><div>
          <div class="seg"><button data-pref="voice" class="${P.voice ? "on" : ""}">Ansage</button>${isRep ? `<button data-pref="autoEnd" class="${P.autoEnd ? "on" : ""}">Satz automatisch beenden</button>` : ""}</div>
          ${["accel", "angle", "peak"].includes(mode) ? `<label>Empfindlichkeit <input type="range" min="0.5" max="1.8" step="0.05" value="${sens}" data-sens></label>` : ""}
          ${isRep ? `<label>Zusatzgewicht (kg, optional)<input type="number" inputmode="decimal" step="0.5" min="0" data-kg></label>` : ""}</div></details>
        ${mode !== "tap" ? `<button class="btn block" data-go>${goLabel()}</button>` : ""}
        <div class="btns">${isRep ? `<button class="btn ghost" data-minus>−1</button><button class="btn ghost" data-plus>+1</button>` : ""}<button class="btn" style="flex:1" data-save>${ex.test ? "Besten Wert speichern" : "Satz speichern"}</button></div>
      </div>`;
    { const p = prefs(); if (window.FIT.camFor?.(key) && !ex.hold) { p.cmode = mode; savePrefs(p); } }
    document.body.appendChild(el);
    keepAwake(true);
    const num = $("[data-num]", el), sub = $("[data-sub]", el), setsEl = $("[data-sets]", el), meter = () => $("[data-meter]", el);
    new MutationObserver(() => num.classList.toggle("long", num.textContent.length > 3)).observe(num, { childList: true, characterData: true, subtree: true }); // Zeiten kleiner, damit sie ins Feld passen
    num.classList.toggle("long", num.textContent.length > 3);
    const fmtTime = (s) => `${Math.floor(s / 60)}:${pad(Math.floor(s % 60))}`;
    const showSets = () => {
      const done = session.length ? `Sätze: ${session.map((x) => ex.hold ? fmtTime(x) : x).join(" · ")}` : "";
      setsEl.innerHTML = esc(done) + (plan ? `<br><b style="color:var(--fg)">${plan.idx < plan.targets.length ? `Plan: Satz ${plan.idx + 1}/${plan.targets.length} · Ziel ${ex.hold ? fmtTime(plan.targets[plan.idx]) : plan.targets[plan.idx]}` : "Plan-Training abgeschlossen ✓"}</b>` : "");
    };
    const dayTotal = () => state.entries.filter((e) => exKey(e) === key && ["pushups", "strength"].includes(e.type) && dayKey(e.ts) === today()).reduce((n, e) => n + (Number(e.v1) || 0) * (e.type === "strength" ? e.v3 || 1 : 1), 0);
    const show = () => {
      if (isRep) { num.textContent = count; $("[data-day]", el).textContent = fmt(dayTotal() + count); $("[data-setn]", el).textContent = session.length; $("[data-kgl]", el).innerHTML = kgLine(key, count, $("[data-kg]", el)?.value); window.FIT.showRecord?.(el, key, count); }
      el.classList.toggle("has", !isRep || count > 0); showSets();
    };
    const rep = () => {
      const t = Date.now(); if (saving || t - lastRep < 300) return;
      if (lastRep && t - lastRep < 15000) repTimes.push((t - lastRep) / 1000);
      lastRep = t; count++; auto++; show(); vibrate(25); beep(); say(count); window.FIT.showRecord?.(el, key, count, true);
      if (plan && plan.targets[plan.idx] === count) { setTimeout(() => { beep(1320, 160); say("Ziel erreicht"); }, 350); }
      el.classList.add("flash"); setTimeout(() => el.classList.remove("flash"), 150);
      const avg = repTimes.length ? repTimes.reduce((a, b) => a + b, 0) / repTimes.length : null;
      sub.textContent = ""; $("[data-avg]", el) && ($("[data-avg]", el).textContent = avg ? `${fmt(avg, 1)} s` : "–");
      clearTimeout(idleTimer);
      if (prefs().autoEnd && mode !== "tap") idleTimer = setTimeout(() => { if (count) saveSet(true); }, 9000);
    };

    // ---- Sensorik ----
    let g = null, ref = null, calib = [], lp = 0, phase = 0, lastSwitch = 0, peakArmed = true, ff = 0, maxAngle = 0;
    const angleTo = (a, b) => { const d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; return (Math.acos(Math.max(-1, Math.min(1, d / (Math.hypot(...a) * Math.hypot(...b))))) * 180) / Math.PI; };
    function onMotion(ev) {
      const a = ev.accelerationIncludingGravity; if (!a || a.x == null) return;
      const v = [a.x, a.y, a.z], t = Date.now();
      if (mode === "accel") {
        g = g ? g.map((gv, i) => gv * 0.96 + v[i] * 0.04) : v;
        const gn = Math.hypot(...g) || 1;
        const proj = v.reduce((s, x, i) => s + (x - g[i]) * (g[i] / gn), 0);
        lp = lp * 0.7 + proj * 0.3;
        const th = (ex.accel || 1) * sens;
        if (meter()) meter().style.width = Math.min(100, (Math.abs(lp) / (th * 2)) * 100) + "%";
        if (phase === 0 && lp < -th) { phase = 1; lastSwitch = t; }
        else if (phase === 1 && lp > th * 0.8 && t - lastSwitch > 180) { phase = 0; if (t - lastRep > 650) rep(); }
        else if (phase === 1 && t - lastSwitch > 3000) phase = 0;
      } else if (mode === "angle" || mode === "hold") {
        g = g ? g.map((gv, i) => gv * 0.85 + v[i] * 0.15) : v;
        if (!ref) { calib.push(g); if (calib.length >= 25) { ref = [0, 1, 2].map((i) => calib.reduce((s, c) => s + c[i], 0) / calib.length); beep(1040, 120); if (mode === "hold") startHold(); } return; }
        const ang = angleTo(g, ref);
        if (mode === "hold") {
          if (meter()) meter().style.width = Math.min(100, (ang / 25) * 100) + "%";
          if (ang > 22 * sens && t - holdStart > 3000) { phase++; if (phase > 12) stopHold(true); } else phase = 0; // ~0,2 s außerhalb -> Stopp
          return;
        }
        const deep = ex.deep * sens, top = ex.top * Math.min(1.2, sens);
        maxAngle = Math.max(maxAngle, ang);
        if (meter()) meter().style.width = Math.min(100, (ang / (deep * 1.3)) * 100) + "%";
        sub.textContent = `${Math.round(ang)}° · Ziel ${Math.round(deep)}°` + (repTimes.length ? ` · Ø ${(repTimes.reduce((a, b) => a + b, 0) / repTimes.length).toFixed(1)} s` : "");
        if (phase === 0 && ang > deep) { phase = 1; lastSwitch = t; }
        else if (phase === 1 && ang < top && t - lastSwitch > 200) { phase = 0; if (t - lastRep > 600) rep(); }
      } else if (mode === "peak") {
        const m = Math.hypot(...v) / 9.81, th = (ex.peak || 1.8) * sens;
        if (meter()) meter().style.width = Math.min(100, (m / (th * 1.4)) * 100) + "%";
        if (peakArmed && m > th && t - lastRep > (ex.minGap || 300)) { peakArmed = false; rep(); }
        else if (!peakArmed && m < 1.25) peakArmed = true;
      } else if (mode === "jump") {
        const m = Math.hypot(...v) / 9.81;
        if (meter()) meter().style.width = Math.min(100, (m / 3) * 100) + "%";
        if (!ff && m < 0.35) ff = t;                       // Freier Fall beginnt
        else if (ff && m > 1.6) {                          // Landung
          const ft = (t - ff) / 1000; ff = 0;
          if (ft > 0.18 && ft < 1.0) {
            const h = (9.81 * ft * ft) / 8 * 100;          // h = g·t²/8
            jumps.push(Math.round(h * 10) / 10); beep(1040, 120); vibrate(40);
            const best = Math.max(...jumps);
            num.textContent = `${fmt(jumps[jumps.length - 1], 1)}`; sub.textContent = `cm · Flugzeit ${ft.toFixed(2)} s`; say(`${Math.round(h)} Zentimeter`);
            setsEl.textContent = `Sprünge: ${jumps.map((j) => fmt(j, 1)).join(" · ")} · Bester ${fmt(best, 1)} cm`;
          }
        } else if (ff && t - ff > 1200) ff = 0;
      }
    }
    // iPhone: die Freigabe muss direkt beim Antippen kommen, nicht erst nach dem Vorlauf
    async function askMotion() { if (typeof DeviceMotionEvent !== "undefined" && DeviceMotionEvent.requestPermission) { try { await DeviceMotionEvent.requestPermission(); } catch (e) {} } }
    function startSensors() {
      stopSensors(); g = null; ref = null; calib = []; lp = 0; phase = 0; ff = 0; peakArmed = true; maxAngle = 0;
      window.addEventListener("devicemotion", onMotion); listening = true;
    }
    function stopSensors() { if (listening) { window.removeEventListener("devicemotion", onMotion); listening = false; } }
    const cancelPrep = () => { if (stopPrep) { stopPrep(); stopPrep = null; const go = $("[data-go]", el); if (go) go.textContent = goLabel(); } };
    function countdown(fn) {
      cancelPrep(); clearInterval(restTimer); clearTimeout(idleTimer); stopSensors();
      const go = $("[data-go]", el); if (go) go.textContent = "Abbrechen";
      sub.textContent = "Handy platzieren und Startposition einnehmen";
      stopPrep = runPrep((c) => { num.textContent = c; }, () => { cancelPrep(); sub.textContent = ""; show(); fn(); });
    }
    // ---- Halten (Plank & Co.) ----
    function startHold() {
      holdStart = Date.now(); running = true; say("Los");
      clearInterval(holdTimer);
      let lastSaid = 0;
      holdTimer = setInterval(() => { const s = (Date.now() - holdStart) / 1000, sec = Math.floor(s); num.textContent = fmtTime(s); if (sec > 0 && sec % 15 === 0 && sec !== lastSaid) { lastSaid = sec; say(sec + " Sekunden"); } }, 200);
    }
    function stopHold(autoStop) {
      if (!running) return; running = false; clearInterval(holdTimer); stopSensors();
      const s = Math.round((Date.now() - holdStart) / 1000); num.textContent = fmtTime(s); count = s;
      beep(440, 300); vibrate([60, 60, 60]); say(`${s} Sekunden`);
      sub.textContent = autoStop ? "Automatisch gestoppt" : "Gestoppt";
      saveSet(true);
    }
    // ---- Speichern & Pause ----
    let saving = false;
    async function saveSet(autoStop) {
      clearTimeout(idleTimer);
      if (saving) return;
      let entry;
      if (ex.test) {
        if (!jumps.length) return toast("Noch kein gültiger Sprung gemessen");
        entry = { type: "test", ts: isoLocal(), v1: Math.max(...jumps), note: ex.name, source: "sensor", meta: { test: key, unit: "cm", tries: jumps } };
      } else {
        if (!count) return toast("Noch nichts gemessen");
        const kg = Number($("[data-kg]", el)?.value || 0) || null;
        const avg = repTimes.length ? Math.round((repTimes.reduce((a, b) => a + b, 0) / repTimes.length) * 10) / 10 : null;
        entry = ex.hold
          ? { type: "hold", ts: isoLocal(), v1: count, note: ex.name, source: "sensor", meta: { ex: key, unit: "s" } }
          : key === "pushups"
            ? { type: "pushups", ts: isoLocal(), v1: count, v2: kg, source: "sensor", meta: { ex: key, mode: mode === "accel" ? "motion" : mode, rep_s: avg, auto: Math.min(auto, count) } }
            : { type: "strength", ts: isoLocal(), v1: count, v2: kg, v3: 1, note: ex.name, source: "sensor", meta: { ex: key, mode, rep_s: avg } };
      }
      stopSensors();
      const sv = $("[data-save]", el), svLabel = sv.textContent; saving = true; sv.textContent = "Speichert …";
      try {
        await addEntries([entry]);
        session.push(entry.v1);
        if (plan && plan.idx < plan.targets.length) { plan.idx++; if (plan.idx >= plan.targets.length) { say("Training abgeschlossen. Stark!"); plan.onDone && plan.onDone(session.slice()); } }
        toast(ex.test ? `Bester Sprung ${fmt(entry.v1, 1)} cm gespeichert ✓` : `${ex.hold ? fmtTime(entry.v1) : `${entry.v1} Wdh.${moved(entry) ? ` · ≈ ${kgT(moved(entry))}` : ""}`} gespeichert ✓`);
        if (!ex.test && !(plan && plan.idx >= plan.targets.length)) say(autoStop ? `Satz gespeichert. ${ex.hold ? "" : entry.v1 + " Wiederholungen."}` : "Gespeichert");
      } catch (e) { toast(e.message, "err"); return; }
      finally { saving = false; sv.textContent = svLabel; }
      if (!el.isConnected) return;
      count = 0; auto = 0; repTimes = []; lastRep = 0; jumps = []; show();
      if (!ex.test && !(plan && plan.idx >= plan.targets.length)) startRest();
    }
    function startRest() {
      let r = prefs().rest; clearInterval(restTimer);
      sub.textContent = ""; num.textContent = fmtTime(r);
      setsEl.textContent = (setsEl.textContent ? setsEl.textContent + " · " : "") + "Pause läuft";
      restTimer = setInterval(() => {
        r--; num.textContent = fmtTime(Math.max(0, r));
        if (r === 10) { say("Noch 10 Sekunden"); beep(660, 80); }
        if (r <= 5 && r > 0) { beep(520, 60); say(r); }
        if (r <= 0) {
          clearInterval(restTimer); sub.textContent = ""; beep(1040, 300); vibrate([100, 80, 100]); say("Nächster Satz"); show();
          if (mode !== "tap" && !ex.hold) startSensors(); // die letzten Sekunden der Pause waren schon der Vorlauf
          else if (ex.hold) { num.textContent = "0:00"; }
        }
      }, 1000);
    }

    // ---- Bedienung ----
    if (mode === "tap") $("[data-area]", el).addEventListener("pointerdown", (e) => { e.preventDefault(); clearInterval(restTimer); rep(); });
    if (ex.hold) $("[data-area]", el).addEventListener("pointerdown", () => { if (running) stopHold(false); });
    $("[data-minus]", el) && ($("[data-minus]", el).onclick = () => { count = Math.max(0, count - 1); show(); });
    $("[data-plus]", el) && ($("[data-plus]", el).onclick = () => { count++; show(); });
    $("[data-kg]", el) && ($("[data-kg]", el).oninput = (e) => { $("[data-kgl]", el).innerHTML = kgLine(key, count, e.target.value); });
    $("[data-sens]", el) && ($("[data-sens]", el).oninput = (e) => { sens = Number(e.target.value); localStorage.setItem(sensKey, sens); });
    $("[data-go]", el) && ($("[data-go]", el).onclick = () => {
      if (stopPrep) { cancelPrep(); sub.textContent = ""; if (ex.hold) num.textContent = "0:00"; else if (ex.test) num.textContent = "–"; else show(); try { speechSynthesis.cancel(); } catch (e) {} return; }
      askMotion();
      countdown(() => { startSensors(); if (mode === "jump") { num.textContent = "Spring!"; say("Springen"); } });
    });
    $("[data-prep]", el).onclick = (e) => { e.target.textContent = `Vorlauf ${nextPrep()} s`; const go = $("[data-go]", el); if (go && !stopPrep) go.textContent = goLabel(); };
    $("[data-cam]", el) && ($("[data-cam]", el).onclick = () => { if ((count || running) && !confirm("Aktuellen Satz verwerfen?")) return; cleanup(); window.FIT.openCam(key); });
    $("[data-save]", el).onclick = () => { if (ex.hold && running) return stopHold(false); cancelPrep(); saveSet(false); };
    $$("[data-pref]", el).forEach((b) => b.onclick = () => { const p = prefs(); p[b.dataset.pref] = !p[b.dataset.pref]; savePrefs(p); b.classList.toggle("on"); });
    $("[data-rest]", el).onclick = (e) => { const opts = [45, 60, 90, 120, 180]; const p = prefs(); p.rest = opts[(opts.indexOf(p.rest) + 1) % opts.length]; savePrefs(p); e.target.textContent = `Pause ${p.rest} s`; };
    $$("[data-m]", el).forEach((b) => b.onclick = () => { cleanup(); openTrainer(key, b.dataset.m, opts); });
    function cleanup() { stopPrep?.(); stopPrep = null; stopSensors(); clearInterval(holdTimer); clearInterval(restTimer); clearTimeout(idleTimer); try { speechSynthesis.cancel(); } catch (e) {} el.remove(); }
    $("[data-close]", el).onclick = () => { if (count && !saving && !confirm("Aktuellen Satz verwerfen?")) return; cleanup(); keepAwake(false); render(); };
    show();
  }

  // Zähler im zuletzt genutzten Modus öffnen (Liegestütze starten mit der Kamera, wenn es eine gibt)
  function startCount(key) {
    const m = prefs().cmode, cam = window.FIT.camFor?.(key) && navigator.mediaDevices?.getUserMedia;
    if (cam && (!m || m === "camera")) return window.FIT.openCam(key);
    openTrainer(key, EX[key].modes.includes(m) ? m : undefined);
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
    const out = $("#hrOut"); const samples = [], rr = []; let dev;
    const rmssd = () => { if (rr.length < 20) return null; let s = 0; for (let i = 1; i < rr.length; i++) s += (rr[i] - rr[i - 1]) ** 2; return Math.round(Math.sqrt(s / (rr.length - 1))); };
    try {
      dev = await navigator.bluetooth.requestDevice({ filters: [{ services: [0x180d] }] });
      const ch = await (await (await dev.gatt.connect()).getPrimaryService(0x180d)).getCharacteristic(0x2a37);
      const t0 = Date.now();
      const draw = (bpm) => {
        const avg = samples.length ? Math.round(samples.reduce((s, x) => s + x, 0) / samples.length) : null, hv = rmssd();
        out.innerHTML = `<div class="ble-live">${bpm ?? "–"} <small>bpm</small></div>
          <p class="small muted" style="text-align:center">${Math.round((Date.now() - t0) / 1000)} s · Ø ${avg ?? "–"} bpm · HRV ${hv != null ? hv + " ms" : rr.length ? "misst … (" + rr.length + "/20)" : "vom Gerät nicht geliefert"}</p>
          <div class="btns"><button class="btn" id="hrSaveRest">Als Ruhepuls${hv != null ? " + HRV" : ""} speichern</button><button class="btn ghost" id="hrStop">Trennen</button></div>
          <p class="hint">Morgenmessung: direkt nach dem Aufwachen, liegend, ruhig atmen, 2–3 Minuten. HRV (RMSSD) zeigt die Erholung – höher ist besser, wichtig ist dein eigener Trend.</p>`;
        $("#hrSaveRest").onclick = async () => { if (!avg) return; try { await addEntries([{ type: "hr", ts: isoLocal(), v1: avg, source: "bluetooth", meta: { context: "ruhe", samples: samples.length, rmssd: hv, rr_count: rr.length, seconds: Math.round((Date.now() - t0) / 1000), device: dev.name || "" } }]); toast(`Ruhepuls ${avg}${hv != null ? ` · HRV ${hv} ms` : ""} gespeichert ✓`); } catch (e) { toast(e.message); } };
        $("#hrStop").onclick = () => { try { dev.gatt.disconnect(); } catch (e) {} out.innerHTML = ""; };
      };
      ch.addEventListener("characteristicvaluechanged", (ev) => {
        const dv = ev.target.value, f = dv.getUint8(0); let i = 1;
        const bpm = f & 1 ? dv.getUint16(i, true) : dv.getUint8(i); i += f & 1 ? 2 : 1;
        if (f & 8) i += 2;                                  // Energieverbrauch überspringen
        if (f & 16) for (; i + 1 < dv.byteLength; i += 2) {   // RR-Intervalle (1/1024 s)
          const ms = (dv.getUint16(i, true) / 1024) * 1000;
          if (ms > 300 && ms < 2000 && (!rr.length || Math.abs(ms - rr[rr.length - 1]) < 400)) rr.push(ms);
        }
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
    const goalRow = (g) => { const p = goalProgress(g); return `<div class="card goalcard" data-gid="${g.id}">${goalHTML(g)}
      ${chart([{ name: g.title, color: "#FB3B63", area: true, pts: goalSeries(g) }], { target: Number(g.target), dec: p?.m.dec || 0 })}
      <div class="goal-meta"><span>${dateDE(g.start)} – ${dateDE(g.end)}</span><span><button class="x small" data-edit="${g.id}">Bearbeiten</button><button class="x small" data-del="${g.id}">Löschen</button></span></div></div>`; };
    app.innerHTML = shell(`
      <section><h1>Ziele & Pläne</h1><p class="muted small">Ziele messen, Pläne bringen dich hin: Trainingspläne steigern sich automatisch mit deinen Leistungen.</p></section>
      <div data-hook="ziele-top"></div>
      <div class="card-head" style="margin-top:6px"><h2>Ziele</h2><button class="btn small" id="gNew">+ Ziel</button></div>
      ${active.map(goalRow).join("") || `<div class="card empty">Noch keine aktiven Ziele. <button class="btn small" id="gNew2">Erstes Ziel anlegen</button></div>`}
      <dialog class="sheet" id="goalDlg"><form id="gForm" method="dialog"><input type="hidden" name="id">
          <div class="sheet-head"><h2 id="gTitle">Neues Ziel</h2><button type="button" class="x" id="gCancel" aria-label="Schließen">✕</button></div>
          <label>Was willst du messen?<select name="metric" required>${Object.entries(METRICS).map(([k, m]) => `<option value="${k}">${m.label} (${m.unit})</option>`).join("")}</select></label>
          <label>Bezeichnung<input name="title" required placeholder="z. B. 50 Liegestütze am Stück"></label>
          <div class="row"><label>Zielwert<input name="target" type="number" inputmode="decimal" step="any" required></label><label data-base>Startwert (optional)<input name="baseline" type="number" inputmode="decimal" step="any" placeholder="automatisch"></label></div>
          <div class="seg" id="perSeg">${periods.map((p, i) => `<button type="button" data-p="${i}">${p[0]}</button>`).join("")}<button type="button" data-p="today">Ab heute bis Jahresende ${y}</button></div>
          <div class="row"><label>Start<input name="start" type="date" required></label><label>Ende<input name="end" type="date" required></label></div>
          <p class="hint" id="mHint"></p>
          <div class="btns"><button type="submit" class="btn" id="gSave">Ziel speichern</button><button type="button" class="btn ghost" id="gCancel2">Abbrechen</button></div>
        </form></dialog>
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
    const dlg = $("#goalDlg");
    const setPeriod = (k) => { $$("#perSeg button").forEach((x) => x.classList.toggle("on", x.dataset.p === String(k))); if (k === "today") { f.start.value = t; f.end.value = `${y}-12-31`; } else if (k != null && periods[k]) { f.start.value = periods[k][1]; f.end.value = periods[k][2]; } };
    const openSheet = (g) => {
      f.reset(); f.elements.id.value = "";
      if (g) { Object.entries(g).forEach(([k, v]) => { if (f.elements[k]) f.elements[k].value = v ?? ""; }); setPeriod(null); }
      else setPeriod(0);
      $("#gTitle").textContent = g ? "Ziel bearbeiten" : "Neues Ziel"; $("#gSave").textContent = g ? "Änderungen speichern" : "Ziel anlegen";
      hint(); dlg.showModal ? dlg.showModal() : dlg.setAttribute("open", "");
    };
    const closeSheet = () => { dlg.close ? dlg.close() : dlg.removeAttribute("open"); f.reset(); f.elements.id.value = ""; };
    [$("#gNew"), $("#gNew2")].forEach((b) => b && (b.onclick = () => openSheet(null)));
    [$("#gCancel"), $("#gCancel2")].forEach((b) => b.onclick = closeSheet);
    dlg.addEventListener("click", (ev) => { if (ev.target === dlg) closeSheet(); }); // Tipp neben das Blatt schließt es
    $$("#perSeg button").forEach((b) => b.onclick = () => setPeriod(b.dataset.p === "today" ? "today" : Number(b.dataset.p)));
    f.onsubmit = async (ev) => {
      ev.preventDefault();
      const d = Object.fromEntries(new FormData(f));
      if (d.end < d.start) return toast("Ende liegt vor dem Start");
      const btn = $("#gSave"), label = btn.textContent; btn.disabled = true; btn.textContent = "Speichere …";
      try {
        const r = await api("goals", d); await loadData();
        closeSheet(); state.flashGoal = r.id;
        const g = state.goals.find((x) => x.id === r.id);
        render();
        const where = g && g.end < t ? " (liegt in der Vergangenheit → unter „Abgeschlossen“)" : g && g.start > t ? ` – startet am ${dateDE(g.start)}` : "";
        toast(`✓ ${r.created ? "Ziel angelegt" : "Änderungen gespeichert"}: „${d.title}“${where}`, "ok");
      } catch (e) { toast(e.message, "err"); btn.disabled = false; btn.textContent = label; }
    };
    $$("[data-del]").forEach((b) => b.onclick = async () => { const g = state.goals.find((x) => String(x.id) === b.dataset.del); if (!confirm(`Ziel „${g?.title || ""}“ löschen?`)) return; await api("goals_delete", { id: b.dataset.del }); await loadData(); render(); toast("Ziel gelöscht", "ok"); });
    $$("[data-edit]").forEach((b) => b.onclick = () => openSheet(state.goals.find((x) => String(x.id) === b.dataset.edit)));
    // gerade gespeichertes Ziel hervorheben
    if (state.flashGoal) { const c = $(`.goalcard[data-gid="${state.flashGoal}"]`); state.flashGoal = null; if (c) { requestAnimationFrame(() => c.scrollIntoView({ block: "center", behavior: "smooth" })); c.classList.add("flash"); } }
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
    pushups: ["Liegestütze", () => [{ name: "pro Tag", color: "#FB3B63", bars: true, zero: true, pts: dailyAgg(byType("pushups")) }, { name: "bester Satz", color: "#8A94A6", pts: dailyAgg(byType("pushups"), "max") }], "pushups"],
    run: ["Laufen", () => [{ name: "km pro Woche", color: "#FB3B63", bars: true, zero: true, pts: weeklySum(footDays().map((x) => ({ ts: x.k, v1: x.total }))) }, { name: "davon Training", color: "#8A94A6", pts: weeklySum(state.entries.filter(isRun)).sort((a, b) => a[0] - b[0]) }], "activity"],
    steps: ["Schritte", () => [{ name: "Schritte", color: "#FB3B63", area: true, zero: true, pts: dailyAgg(byType("steps"), "max") }], "steps"],
    weight: ["Gewicht", () => { const d = dailyAgg(byType("weight"), "avg").sort((a, b) => a[0] - b[0]); return [{ name: "Messwert", color: "#64748B", pts: d }, { name: "Trend (7-Tage-geglättet)", color: "#FB3B63", pts: ema(d, 7) }]; }, "weight"],
    bp: ["Blutdruck", () => [{ name: "systolisch", color: "#FB3B63", pts: dailyAgg(byType("bp"), "avg") }, { name: "diastolisch", color: "#8A94A6", pts: dailyAgg(byType("bp"), "avg", (e) => e.v2) }], "bp"],
    hr: ["Puls", () => [{ name: "Ruhepuls", color: "#FB3B63", pts: dailyAgg(byType("hr").filter((e) => e.v1 != null && (e.meta?.context || "ruhe") === "ruhe"), "avg") }], "hr"],
    exercise: ["Übungen", () => { const k = state.hist.ex, L = state.entries.filter((e) => exKey(e) === k && ["strength", "hold", "pushups"].includes(e.type));
      return EX[k]?.hold ? [{ name: "Sekunden (bester Wert pro Tag)", color: "#FB3B63", bars: true, zero: true, pts: dailyAgg(L, "max") }]
        : [{ name: "Wdh. pro Tag", color: "#FB3B63", bars: true, zero: true, pts: dailyAgg(L, "sum", (e) => (e.v1 || 0) * (e.v3 || 1)) }, { name: "bester Satz", color: "#8A94A6", pts: dailyAgg(L, "max") }]; }, "exercise"],
    tests: ["Sprunghöhe", () => [{ name: "cm (bester Sprung)", color: "#FB3B63", pts: dailyAgg(byType("test").filter((e) => e.meta?.test === "jump"), "max") }], "test"],
    sleep: ["Schlaf", () => [{ name: "Stunden", color: "#FB3B63", bars: true, zero: true, pts: dailyAgg(byType("sleep"), "sum") }], "sleep"],
    hrv: ["HRV", () => [{ name: "RMSSD (ms)", color: "#FB3B63", pts: dailyAgg(byType("hr").filter((e) => e.meta?.rmssd != null), "avg", (e) => e.meta.rmssd) }], "hr"],
  };
  function describe(e) {
    switch (e.type) {
      case "pushups": return [`${fmt(e.v1)} Liegestütze${e.v2 ? ` · +${fmt(e.v2, 1)} kg` : ""}`, [e.meta?.mode === "motion" ? "Sensor" : e.meta?.mode === "tap" ? "Tipp-Zähler" : "", moved(e) ? `≈ ${kgT(moved(e))} bewegt` : ""].filter(Boolean).join(" · ")];
      case "bp": return [`${fmt(e.v1)}/${fmt(e.v2)} mmHg${e.v3 ? ` · Puls ${fmt(e.v3)}` : ""}`, e.source === "bluetooth" ? "Bluetooth" : ""];
      case "hr": return [`${e.v1 != null ? fmt(e.v1) + " bpm" : e.meta?.context === "nacht" ? "Kurze Pulsmessung" : "HRV-Messung"}${e.meta?.rmssd != null ? ` · HRV ${fmt(e.meta.rmssd)} ms` : ""}`, { ruhe: "Ruhepuls", nacht: "Nachtpuls", training: "Training", sonstig: "" }[e.meta?.context || "ruhe"]];
      case "weight": return [`${fmt(e.v1, 1)} kg`, e.source === "healthconnect" ? "Health Connect" : ""];
      case "sleep": return [`${fmt(e.v1, 1)} h Schlaf`, e.source === "healthconnect" ? "Health Connect" : ""];
      case "steps": return [`${fmt(e.v1)} Schritte`, e.source === "import" ? "Import" : ""];
      case "strength": return [`${esc(e.note)}: ${(e.v3 || 1) > 1 ? fmt(e.v3) + " × " : ""}${fmt(e.v1)} Wdh.${e.v2 ? ` · ${fmt(e.v2, 1)} kg` : ""}`, [e.meta?.mode === "camera" ? "Kamera" : e.meta?.mode ? "Sensor: " + (MODE_LABEL[e.meta.mode] || e.meta.mode) : "", e.meta?.rep_s ? `Ø ${fmt(e.meta.rep_s, 1)} s/Wdh.` : "", moved(e) ? `≈ ${kgT(moved(e))} bewegt` : ""].filter(Boolean).join(" · ")];
      case "hold": return [`${esc(e.note)}: ${Math.floor(e.v1 / 60)}:${pad(Math.round(e.v1 % 60))} min`, e.source === "camera" ? "Kamera" : "Sensor"];
      case "test": return [`${esc(e.note)}: ${fmt(e.v1, 1)} ${esc(e.meta?.unit || "")}`, e.meta?.tries ? `${e.meta.tries.length} Versuche` : ""];
      case "supp": return [`${esc(e.meta?.groupName || "Supplements")} genommen`, esc((e.meta?.items || []).join(", "))];
      case "mood": return e.meta?.breath ? [`Atemübung ${Math.round(e.meta.breath / 60)} Min.`, e.meta?.rmssd ? `HRV ${fmt(e.meta.rmssd)} ms` : ""] : [`Stimmung ${e.v1}/5 · Energie ${e.v2}/5 · Stress ${e.v3}/5`, esc(e.note || "")];
      case "meal": return [`🍽️ ${({ frueh: "Frühstück", mittag: "Mittagessen", abend: "Abendessen", snack: "Snack" })[e.meta?.kind] || "Mahlzeit"}`, esc(e.note || "")];
      case "mobility": return [`Mobility ${fmt(e.v1)} Min.`, esc(e.meta?.name || "")];
      case "fast": return [`Fasten gestartet`, e.meta?.method ? esc(e.meta.method) : ""];
      case "lab": return [`${esc(e.note)}: ${fmt(e.v1, 1)} ${esc(e.meta?.unit || "")}`, "Laborwert"];
      case "activity": return [`${esc(e.note || e.meta?.sport)}: ${e.v1 ? fmt(e.v1, 2) + " km · " : ""}${fmt(e.v2)} Min.${e.v3 ? ` · Ø ${fmt(e.v3)} bpm` : ""}`, e.source === "strava" ? "Strava" : ""];
    }
    return [e.type, ""];
  }
  const VIEWS = {}; // von Modulen registriert: key -> {label, render(el)}
  const viewSeg = () => `<section class="seg" id="vSeg"><button data-v="" class="${!state.aview ? "on" : ""}">Verlauf</button>${Object.entries(VIEWS).map(([k, v]) => `<button data-v="${k}" class="${state.aview === k ? "on" : ""}">${v.label}</button>`).join("")}</section>`;
  function bindViewSeg() { $$("#vSeg button").forEach((b) => b.onclick = () => { state.aview = b.dataset.v || null; render(); }); }
  function renderVerlauf() {
    if (state.aview && VIEWS[state.aview]) {
      app.innerHTML = shell(`${viewSeg()}<div id="viewRoot" style="display:grid;gap:16px"></div>`, VIEWS[state.aview].label);
      bindViewSeg();
      return VIEWS[state.aview].render($("#viewRoot"));
    }
    const h = state.hist, [label, fn, type] = SERIES[h.series];
    const from = h.range ? tsNum(addDays(today(), -h.range)) : 0;
    const series = fn().map((s) => ({ ...s, pts: s.pts.filter((p) => p[0] >= from) }));
    const list = state.entries.filter((e) => (type === "exercise" ? exKey(e) === h.ex && ["strength", "hold", "pushups"].includes(e.type) : e.type === type) && (h.series !== "run" || isRun(e)) && (h.series !== "hrv" || e.meta?.rmssd != null) && tsNum(dayKey(e.ts)) >= from).slice(0, 60);
    const used = [...new Set(state.entries.map(exKey).filter((k) => k && k !== "jump"))];
    app.innerHTML = shell(`
      ${viewSeg()}
      <section class="seg" id="sSeg">${Object.entries(SERIES).map(([k, v]) => `<button data-s="${k}" class="${k === h.series ? "on" : ""}">${v[0]}</button>`).join("")}</section>
      ${h.series === "exercise" ? `<label>Übung<select id="exSel">${Object.entries(EX).filter(([k, x]) => !x.test).map(([k, x]) => `<option value="${k}" ${k === h.ex ? "selected" : ""}>${esc(x.name)}${used.includes(k) ? "" : " (noch keine Daten)"}</option>`).join("")}</select></label>` : ""}
      <section class="card"><div class="card-head"><h2>${h.series === "exercise" ? esc(EX[h.ex]?.name || "") : label}</h2><div class="seg" id="rSeg">${[[30, "30 T"], [90, "90 T"], [365, "1 J"], [0, "Alle"]].map(([r, l]) => `<button data-r="${r}" class="${r === h.range ? "on" : ""}">${l}</button>`).join("")}</div></div>
        ${chart(series)}</section>
      <section class="card"><h2>Einträge</h2>${(() => { const s = ["pushups", "strength", "exercise"].includes(type) ? list.reduce((n, e) => n + moved(e), 0) : 0; return s ? `<p class="small muted">Zusammen ≈ <b class="kgsum">${kgT(s)}</b> bewegt${vergleich(s) ? `, ${vergleich(s)}` : ""}</p>` : ""; })()}<div class="list">${list.length ? (state.allHist ? list : list.slice(0, 8)).map((e) => { const [t, s] = describe(e); return `<div class="li"><span><span class="t">${t}</span><br><span class="s">${dateDE(e.ts)} ${timeDE(e.ts)}${s ? " · " + s : ""}${e.queued ? " · wartet auf Übertragung" : ""}</span></span>${e.queued ? "" : `<button class="x" data-del="${e.id}" aria-label="Löschen">✕</button>`}</div>`; }).join("") : `<div class="empty">Keine Einträge.</div>`}</div>${list.length > 8 && !state.allHist ? `<button class="btn ghost" id="moreHist">${list.length >= 60 ? "Letzte 60" : `Alle ${list.length}`} anzeigen</button>` : ""}</section>
    `, "Analyse");
    bindViewSeg();
    $("#moreHist") && ($("#moreHist").onclick = () => { const y = scrollY; state.allHist = true; renderVerlauf(); scrollTo(0, y); });
    $$("#sSeg button").forEach((b) => b.onclick = () => { state.allHist = false; h.series = b.dataset.s; render(); });
    $$("#rSeg button").forEach((b) => b.onclick = () => { h.range = Number(b.dataset.r); render(); });
    $("#exSel") && ($("#exSel").onchange = (e) => { h.ex = e.target.value; render(); });
    $$("[data-del]").forEach((b) => b.onclick = async () => { if (!confirm("Eintrag löschen?")) return; await api("entries_delete", { id: b.dataset.del }); await loadData(); render(); });
  }

  /* ================= Einstellungen ================= */
  // Aufteilung wie im Seitenmenü: Geräte · Benachrichtigungen · Freunde haben eigene Seiten, hier bleibt der Rest.
  const ic = (n) => (window.FIT.ic ? window.FIT.ic(n) : "");
  const sum = (i, t, sub = "") => `<summary><span class="sum-l"><span class="ico">${ic(i)}</span><span><h3>${t}</h3>${sub ? `<span class="small muted">${sub}</span>` : ""}</span></span></summary>`;
  const navRow = (i, t, sub, href, attr = "") => `<a class="navrow" href="${href}" ${attr}><span class="ico">${ic(i)}</span><span><b>${t}</b><span class="small muted">${sub}</span></span><span class="chev" aria-hidden="true">›</span></a>`;
  const group = (t, sub, inner) => `<section class="sgrp"><div class="sgrp-h"><h2>${t}</h2>${sub ? `<p class="small muted">${sub}</p>` : ""}</div><div class="sgrp-b">${inner}</div></section>`;

  function renderEinstellungen() {
    const counts = Object.fromEntries(["pushups", "bp", "hr", "weight", "steps", "strength", "activity"].map((t) => [t, byType(t).length]));
    app.innerHTML = shell(`
      ${state.installEvt ? `<button class="btn block" id="installBtn">App auf dem Startbildschirm installieren</button>` : ""}
      ${group("Darstellung", "", `<div class="setrow"><div class="theme-seg">${[["auto", "auto", "Auto"], ["light", "sun", "Hell"], ["dark", "moon", "Dunkel"]].map(([k, i, l]) => `<button data-theme-set="${k}" class="${window.FIT.theme?.get() === k ? "on" : ""}">${ic(i)}${l}</button>`).join("")}</div></div>
        ${window.FIT.haptik?.can ? `<div class="setrow"><span id="hapL">Beim Tippen vibrieren</span><label class="tg"><input type="checkbox" id="hapSw" aria-labelledby="hapL" ${window.FIT.haptik.on() ? "checked" : ""}><i></i></label></div>` : ""}
        <div data-hook="startseite"></div>`)}
      ${group("Verbindungen", "", `<nav class="card navrows">
        ${navRow("watch", "Geräte verbinden", "Handy, Uhr, Strava, Messgerät", "#geraete")}
        ${navRow("moon", "Langzeit-Pulsmessung", "Ruhepuls in der Nacht, mit Brustgurt", "#nachtpuls")}
        ${navRow("bell", "Benachrichtigungen", "Was kommt wann, Ruhezeit", "#benachrichtigungen")}
        ${state.admin ? navRow("users", "Freunde einladen", "Einladungen und Konten", "#freunde") : ""}
      </nav>`)}
      ${group("Konto", "", `
      <details class="card" id="c-name">${sum("users", "Name", esc(state.me || ""))}
        <form id="nameForm"><label>Dein Name / Spitzname<input name="name" required minlength="2" maxlength="30" autocomplete="nickname" value="${esc(state.me || "")}"></label>
        <p class="small muted" style="margin:4px 0 10px">So sehen dich die anderen in Wettbewerben. Du meldest dich danach mit dem neuen Namen an (Groß-/Kleinschreibung egal).</p>
        <button class="btn">Speichern</button></form></details>
      <details class="card" id="c-pw">${sum("lock", "Passwort", "ändern")}
        <form id="pwForm"><input type="text" name="username" value="${esc(state.me || "")}" autocomplete="username" hidden><label>Altes Passwort<input name="old" type="password" required autocomplete="current-password"></label><label>Neues Passwort (mind. 12 Zeichen)<input name="new" type="password" minlength="12" required autocomplete="new-password"></label><button class="btn">Ändern</button></form></details>
      <div data-hook="konto"></div>
      <button class="navrow asbtn" id="logout"><span class="ico">${ic("logout")}</span><span><b>Abmelden</b></span></button>`)}
      ${group("Training", "", `<div data-hook="training"></div>`)}
      ${group("Meine Daten", "", `
      <details class="card" id="c-data">${sum("chart", "Gespeicherte Einträge", `${fmt(state.entries.length)} insgesamt · Export`)}
        <div class="list">${[["pushups", "Liegestütz-Sätze"], ["bp", "Blutdruckmessungen"], ["hr", "Pulsmessungen"], ["weight", "Gewichtseinträge"], ["steps", "Schritte-Tage"], ["strength", "Krafteinheiten"], ["activity", "Aktivitäten"]].map(([k, l]) => `<div class="li"><span>${l}</span><span class="mono">${counts[k]}</span></div>`).join("")}</div>
        <div class="btns"><a class="btn ghost" href="api/?r=export" download>Alles exportieren (JSON)</a></div></details>
      <div data-hook="daten"></div>`)}
      <div class="about"><span class="wm"><img src="icons/icon.svg" class="wm-logo" alt="" width="28" height="28"><span>Todo<b>rotech</b> Fit</span></span>
        <p class="small muted">Deine Daten liegen auf deinem eigenen Webspace.</p></div>
    `, "Einstellungen");
    const ib = $("#installBtn"); if (ib) ib.onclick = install;
    $$("[data-theme-set]").forEach((b) => b.onclick = () => { window.FIT.theme.set(b.dataset.themeSet); $$("[data-theme-set]").forEach((x) => x.classList.toggle("on", x === b)); });
    $("#hapSw") && ($("#hapSw").onchange = (e) => window.FIT.haptik.set(e.target.checked));
    $("#logout").onclick = async () => { if (!confirm("Abmelden?")) return; await api("logout", {}); state.logged = false; render(); };
    const nf = $("#nameForm"); if (nf) nf.onsubmit = async (ev) => { ev.preventDefault();
      try { const r = await api("rename", { name: nf.name.value }); state.me = r.name; try { localStorage.setItem("fitName", r.name); } catch (e) {} toast(`Du heißt jetzt ${r.name}`, "ok"); render(); } catch (e) { toast(e.message, "err"); } };
    $("#pwForm").onsubmit = async (ev) => { ev.preventDefault(); const d = Object.fromEntries(new FormData(ev.target)); try { await api("password", { old: d.old, new: d.new }); toast("Passwort geändert ✓"); ev.target.reset(); } catch (e) { toast(e.message); } };
  }

  /* ================= Geräte verbinden (#geraete) ================= */
  async function renderGeraete(root) {
    let st = { configured: false, connected: false };
    try { st = await api("strava_status"); } catch (e) {}
    root.innerHTML = `
      ${group("Verbindungen", "", `<div data-hook="geraete"></div>
      <details class="card" id="c-strava" ${location.hash.includes("strava") ? "open" : ""}><summary><span class="sum-l"><span class="ico">${icon("run")}</span><span><h3>Strava</h3><span class="small muted">${st.connected ? "Verbunden · " + (st.count || 0) + " Aktivitäten" + (st.last_sync ? " · zuletzt " + new Date(st.last_sync).toLocaleString("de-DE") : "") : st.configured ? "Bereit zum Verbinden" : "Nicht eingerichtet"}</span></span></span></summary>
        ${st.connected ? `<p class="small muted">Neue Aktivitäten kommen automatisch (stündlich bzw. beim Öffnen der App).${st.last_result?.error ? ` <b>Letzter Fehler:</b> ${esc(st.last_result.error)}` : ""}</p><div class="btns"><button class="btn" id="sSync">Jetzt synchronisieren</button><button class="btn ghost" id="sFull">Alles neu laden</button><button class="btn ghost" id="sDis">Trennen</button></div>` : `
        <ol class="small muted" style="margin:0;padding-left:18px">
          <li>Auf <a href="https://www.strava.com/settings/api" target="_blank" rel="noopener">strava.com/settings/api</a> eine API-Anwendung anlegen.</li>
          <li>Als <b>Authorization Callback Domain</b> eintragen: <b>${esc(st.callback_domain || "todorotech.de")}</b></li>
          <li>Client-ID und Client-Secret hier eintragen, dann verbinden.</li></ol>
        <p class="hint">Hinweis: Für neue Strava-API-Anwendungen verlangt Strava seit Juni 2026 ein Strava-Abo.</p>
        <form id="sForm"><div class="row"><label>Client-ID<input name="client_id" inputmode="numeric" required></label><label>Client-Secret<input name="client_secret" type="password" required autocomplete="off"></label></div><button class="btn${st.configured ? " ghost" : ""}">Speichern</button></form>
        ${st.configured ? `<a class="btn" href="api/?r=strava_connect">Mit Strava verbinden</a>` : ""}`}
      </details>
      <nav class="card navrows">${navRow("heart", "Blutdruckmessgerät", "Verbinden und Messung übernehmen", "#erfassen", "data-bp")}</nav>`)}
      ${group("Einmaliger Import", "", `
      <details class="card" id="c-import"><summary><span class="sum-l"><span class="ico">${ic("file")}</span><span><h3>Schritte & Gewicht aus Datei</h3><span class="small muted">Google Fit (Takeout) oder CSV</span></span></span></summary>
        <p class="small muted">Google Fit wird 2026 eingestellt. Sichere deine Daten über <a href="https://takeout.google.com" target="_blank" rel="noopener">Google Takeout</a> (nur „Fit“ auswählen). Im Archiv die Datei <b>Daily activity metrics.csv</b> (bzw. „Tägliche Aktivitätsmesswerte“) hier hochladen.</p>
        <label>Takeout-CSV (Tageswerte)<input type="file" id="fTakeout" accept=".csv,text/csv"></label>
        <p class="small muted">Eigene CSV (Trennzeichen ; oder ,): <span class="mono">datum;typ;wert1;wert2;wert3;notiz</span> mit typ = steps, weight, bp, hr, pushups.</p>
        <label>Eigene CSV<input type="file" id="fCsv" accept=".csv,text/csv"></label>
        <p class="hint">Einmaliger Import für ältere Daten. Laufend und automatisch geht es über die Verbindungen oben.</p>
        <div id="impOut"></div>
      </details>`)}`;
    $("[data-bp]", root).onclick = () => { state.openCard = "bp"; };
    const sf = $("#sForm"); if (sf) sf.onsubmit = async (ev) => { ev.preventDefault(); try { await api("strava_config", Object.fromEntries(new FormData(sf))); toast("Gespeichert ✓"); render(); } catch (e) { toast(e.message); } };
    const sync = async (full) => { toast("Synchronisiere …"); try { const r = await api("strava_sync", { full }); await loadData(); toast(`Strava: ${r.fetched} geladen · ${r.added} neu · ${r.updated || 0} aktualisiert`); render(); } catch (e) { toast(e.message); } };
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

  /* ================= Erweiterungen (Module) ================= */
  const HOOKS = {}; const ADDED = [];
  function fillHooks() {
    $$("[data-hook]").forEach((el) => {
      if (el.dataset.filled) return; el.dataset.filled = "1"; el.style.display = "grid"; el.style.gap = "16px";
      (HOOKS[el.dataset.hook] || []).forEach((fn) => { const box = document.createElement("div"); box.style.display = "contents"; el.appendChild(box); Promise.resolve().then(() => fn(box)).catch((e) => console.error(e)); });
    });
  }
  const ROUTES = {};
  ROUTES.geraete = { tab: "einstellungen", title: () => "Geräte verbinden", render: renderGeraete };
  ROUTES.freunde = { tab: "einstellungen", title: () => "Freunde einladen", render: (root) => { root.innerHTML = state.admin ? `<div data-hook="freunde"></div>` : `<p class="muted">Einladungen verschickt nur der Admin.</p>`; } };
  window.FIT = { state, api, addEntries, loadData, render, toast, esc, fmt, pad, $, $$, icon, isoLocal, dayKey, today, addDays, dateDE, timeDE, chart, dailyAgg, weeklySum, ema, tsNum,
    niceTicks, labelIdx, putLabel, axisLabels, dayTicks, dayLabel, METRICS, EX, MODE_LABEL, exKey, bodyKg, bwPart, repKg, moved, kgT, kgLine, vergleich, nextVgl, byType, isRun, footKm, footDays, stride, goalProgress, say, beep, unlockAudio, vibrate, prep, nextPrep, runPrep, keepAwake, openTrainer, startCount, prefs, savePrefs, VIEWS, ROUTES, shell,
    hook: (name, fn) => (HOOKS[name] = HOOKS[name] || []).push(fn), onAdded: (fn) => ADDED.push(fn) };

  /* ================= Router ================= */
  function renderNow() {
    if (!state.logged) return renderAuth();
    const [r, ...args] = (location.hash.slice(1).split("?")[0] || "heute").split("/");
    if (ROUTES[r]) {
      const R = ROUTES[r]; state.tab = R.tab || "heute";
      app.innerHTML = shell(`<div id="routeRoot" class="route"></div>`, R.title ? R.title(...args) : "", { back: true });
      Promise.resolve(R.render($("#routeRoot"), ...args)).then(fillHooks).catch((e) => console.error(e));
      window.scrollTo(0, 0); return;
    }
    state.tab = r;
    if (!["heute", "erfassen", "ziele", "verlauf", "einstellungen"].includes(state.tab)) state.tab = "heute";
    Promise.resolve(({ heute: renderHeute, erfassen: renderErfassen, ziele: renderZiele, verlauf: renderVerlauf, einstellungen: renderEinstellungen })[state.tab]()).then(fillHooks);
    window.scrollTo(0, 0);
    if (state.tab === "einstellungen" && args[0]) window.FIT.openCard?.(args[0])();
  }
  function render() {
    // weiche Übergänge zwischen Seiten (Chrome auf Android unterstützt View Transitions)
    if (document.startViewTransition && state.logged && !matchMedia("(prefers-reduced-motion: reduce)").matches) { const vt = document.startViewTransition(() => renderNow()); [vt.ready, vt.finished, vt.updateCallbackDone].forEach((p) => p?.catch?.(() => {})); }
    else renderNow();
  }
  window.addEventListener("hashchange", render);
  // spürbares Feedback beim Antippen (wie native Apps)
  window.addEventListener("online", flushQueue);
  // Programmfehler an den Server melden (er schreibt eine E-Mail). Eingabefehler, fehlendes Internet und abgebrochene Vorgänge gehören nicht dazu.
  const gemeldet = new Set();
  function melde(err) {
    if (!err || !state.logged || !/^(Type|Reference|Range|Syntax|Runtime|Internal)Error$/.test(err.name || "")) return;
    const msg = err.name === "SyntaxError" ? "SyntaxError" : `${err.name}: ${err.message || ""}`; // SyntaxError zitiert Daten, deshalb ohne Text
    if (/fetch|load failed|network|connection|Antwort unvollständig|Server antwortet nicht|abort/i.test(msg)) return;
    const st = String(err.stack || ""), m = st.match(/\/fit\/(?:[\w-]+\/)*([\w.-]+\.js)[^:\s]*:(\d+)/); if (!m) return; // z. B. Browser-Erweiterungen
    const ort = `${m[1]}:${m[2]}`; if (gemeldet.has(msg + ort) || gemeldet.size >= 5) return; gemeldet.add(msg + ort);
    fetch(API + "client_error", { method: "POST", credentials: "same-origin", keepalive: true, headers: { "Content-Type": "application/json", "X-Fit": "1" },
      body: JSON.stringify({ msg, ort, seite: location.hash.replace(/^#/, "").split("/")[0] }) }).catch(() => {});
  }
  window.addEventListener("error", (ev) => melde(ev.error));
  window.addEventListener("unhandledrejection", (ev) => melde(ev.reason));
  // Nicht abgefangene Fehler (z. B. vom Server abgelehnte Werte) sichtbar machen statt still zu scheitern
  window.addEventListener("unhandledrejection", (ev) => { const m = ev.reason?.message || ""; if (!m || /transition|abort|skipped|NotAllowed/i.test(m)) return; toast(m, "err"); });

  async function start() {
    try { const s = await api("status"); state.me = s.name; state.admin = s.admin; state.flavor = s.flavor; } catch (e) {}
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

  const boot = async () => {
    try {
      const s = await api("status");
      state.setup = s.setup_needed; state.logged = s.logged_in; state.me = s.name; state.admin = s.admin; state.flavor = s.flavor;
      if (state.logged) await start(); else render();
    } catch (e) {
      app.innerHTML = `<div class="auth"><div class="card"><h1>Keine Verbindung</h1><p class="muted">${esc(e.message)}</p><p class="small muted">Wenn der Server erreichbar ist, aber diese Meldung bleibt: In Plesk prüfen, ob PHP für die Domain aktiviert ist.</p><button class="btn" onclick="location.reload()">Erneut versuchen</button></div></div>`;
    }
  };
  window.addEventListener("load", boot); // Module (pro.js, pose.js) sind dann registriert
})();
