/* Todorotech Fit – Ansporn (#ansporn): Duell mit letzter Woche, Überraschungsaufgabe, Team und Anfeuern, Weltreise,
   Belohnungen, mitwachsendes Tagesziel, Zeitreise und Rekord in Reichweite.
   Regel: Eingetragene Verletzungen pausieren alles, was die betroffene Übung antreibt (F.injuryBlock). */
(() => {
  const F = window.FIT; if (!F) return;
  const { api, esc, fmt, toast, today, addDays, dayKey, dateDE, isRun, exKey } = F;
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const E = () => F.state.entries, ic = (n) => F.ic(n), WD = ["Sonntag", "Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag"];
  const isPush = (e) => e.type === "pushups" || (e.type === "strength" && exKey(e) === "pushups");
  const reps = (e) => (e.v1 || 0) * (e.type === "strength" ? e.v3 || 1 : 1);
  const sum = (L, f) => L.reduce((s, e) => s + (f(e) || 0), 0);
  const pushOff = () => F.injuryBlock?.("pushups") || F.injuryBlock?.("upper"), runOff = () => F.injuryBlock?.("run");
  const allKg = () => sum(E(), F.moved);
  const cfg = async () => ({ quests: {}, rewards: [], ...((await F.kv()).motiv || {}) });
  let writing = Promise.resolve(); // Schreibzugriffe nacheinander, damit nichts überschrieben wird
  const change = (fn) => (writing = writing.catch(() => {}).then(async () => { const c = await cfg(); const n = fn(structuredClone(c)) || c; await F.kvSet("motiv", n); return n; }));
  const act = (b, fn) => async () => { if (b.disabled) return; b.disabled = true; try { await fn(); } catch (e) { toast(e.message, "err"); b.disabled = false; } };

  /* ---------- Duell: diese Woche gegen die letzte, jeweils bis zur gleichen Uhrzeit ---------- */
  const monday = (d) => addDays(d, -((new Date(d + "T12:00").getDay() + 6) % 7));
  function duel() {
    const now = F.isoLocal(), a = monday(today()), b = addDays(a, -7), cut = addDays(today(), -7) + now.slice(10);
    const A = E().filter((e) => dayKey(e.ts) >= a && e.ts <= now), B = E().filter((e) => dayKey(e.ts) >= b && dayKey(e.ts) < a && e.ts <= cut), full = E().filter((e) => dayKey(e.ts) >= b && dayKey(e.ts) < a);
    const row = (k, l, f, dec, unit) => ({ k, l, unit, dec, now: sum(A, f), then: sum(B, f), full: sum(full, f) });
    return [!pushOff() && row("push", "Liegestütze", (e) => (isPush(e) ? reps(e) : 0), 0, ""), !runOff() && row("run", "Gelaufen", (e) => (isRun(e) ? e.v1 : 0), 1, " km"),
      !F.injuryBlock?.("upper") && !F.injuryBlock?.("lower") && row("sets", "Kraftsätze", (e) => (e.type === "strength" && !isPush(e) ? e.v3 || 1 : 0), 0, "")].filter((r) => r && (r.now || r.full));
  }
  const duelTxt = (r) => { const d = Math.round((r.now - r.then) * 10) / 10, day = WD[new Date().getDay()]; return !d ? `Gleichstand mit letztem ${day}` : `${fmt(Math.abs(d), r.dec)}${r.unit || (r.k === "push" ? ` Liegestütze` : Math.abs(d) === 1 ? " Satz" : " Sätze")} ${d > 0 ? "Vorsprung auf" : "Rückstand auf"} letzten ${day}`; };

  /* ---------- Überraschungsaufgabe: eine je Woche, bis zum Aufdecken geheim ---------- */
  // [Titel, Beschreibung, wird pausiert durch]
  const QUESTS = [
    ["Zeitlupe", "Mach drei Sätze Liegestütze und halte unten jeweils zwei Sekunden. Lieber wenige und sauber.", ["pushups", "upper"]],
    ["Frühe Runde", "Geh oder lauf an einem Tag vor dem Frühstück 20 Minuten raus.", ["run"]],
    ["Treppentag", "Nimm einen ganzen Tag lang jede Treppe statt Aufzug und Rolltreppe.", ["run", "lower"]],
    ["Bettzeit", "Leg an zwei Abenden das Handy 30 Minuten vor dem Schlafen weg.", []],
    ["Neue Strecke", "Lauf eine Strecke, die du noch nie gelaufen bist.", ["run"]],
    ["Durchatmen", "Mach an drei Tagen je eine Atemübung in der App.", []],
    ["Beine zählen auch", "Mach an zwei Tagen je drei Sätze Kniebeugen in ruhigem Tempo.", ["lower"]],
    ["Telefon-Spaziergang", "Führe ein Telefonat komplett im Gehen.", ["run"]],
    ["Bunter Teller", "Iss an einem Tag fünf verschiedene Gemüse- oder Obstsorten.", []],
    ["Unterhalten beim Laufen", "Lauf 30 Minuten so locker, dass du dabei ganze Sätze sprechen kannst.", ["run"]],
    ["Bürobewegung", "Steh an einem Arbeitstag jede Stunde einmal auf und geh ein paar Schritte.", []],
    ["Standfest", "Steh an drei Tagen beim Zähneputzen auf einem Bein und wechsle zur Halbzeit.", ["lower"]],
    ["Wasser zuerst", "Trink an drei Tagen direkt nach dem Aufstehen ein Glas Wasser.", []],
    ["Gemeinsam", "Beweg dich einmal zusammen mit jemandem: spazieren, laufen oder trainieren.", ["all"]],
  ];
  const weekKey = (d = today()) => monday(d);
  function quest(c) {
    const k = weekKey(), n = Math.round(new Date(k + "T12:00:00Z") / 6048e5), q = c.quests?.[k] || {}, blocked = (i) => QUESTS[i][2].some((x) => F.injuryBlock?.(x));
    let i = q.i; if (i == null || !QUESTS[i] || (!q.done && blocked(i))) { i = null; for (let s = 0; s < QUESTS.length && i == null; s++) if (!blocked((n * 5 + s) % QUESTS.length)) i = (n * 5 + s) % QUESTS.length; }
    return i == null ? null : { k, i, t: QUESTS[i][0], d: QUESTS[i][1], open: !!q.open || !!q.done, done: q.done || null };
  }
  F.questXP = () => Object.values(F.kvNow?.()?.motiv?.quests || {}).filter((q) => q.done).map((q) => [q.done, 50]);

  /* ---------- Weltreise ---------- */
  const P = { Berlin: [52.52, 13.41], Hamburg: [53.55, 9.99], München: [48.14, 11.58], Köln: [50.94, 6.96], Frankfurt: [50.11, 8.68], Stuttgart: [48.78, 9.18], Leipzig: [51.34, 12.37], Hannover: [52.37, 9.73], Nürnberg: [49.45, 11.08], Bremen: [53.08, 8.8], Dortmund: [51.51, 7.47], Dresden: [51.05, 13.74], Freiburg: [47.99, 7.85], Wien: [48.21, 16.37], Zürich: [47.38, 8.54],
    Innsbruck: [47.27, 11.39], Verona: [45.44, 10.99], Bologna: [44.49, 11.34], Florenz: [43.77, 11.26], Rom: [41.9, 12.5], Brüssel: [50.85, 4.35], Paris: [48.86, 2.35], London: [51.51, -0.13], Straßburg: [48.57, 7.75], Lyon: [45.76, 4.84], Avignon: [43.95, 4.81], Montpellier: [43.61, 3.88], Barcelona: [41.39, 2.17],
    Bordeaux: [44.84, -0.58], Bilbao: [43.26, -2.93], Madrid: [40.42, -3.7], Lissabon: [38.72, -9.14], Budapest: [47.5, 19.04], Belgrad: [44.79, 20.45], Sofia: [42.7, 23.32], Istanbul: [41.01, 28.98], Kopenhagen: [55.68, 12.57], Göteborg: [57.71, 11.97], Oslo: [59.91, 10.75], Trondheim: [63.43, 10.4], Tromsø: [69.65, 18.96], Nordkap: [71.17, 25.78] };
  const START = Object.keys(P).slice(0, 15), WAY = { Paris: ["Köln", "Brüssel"], London: ["Köln", "Brüssel"], Rom: ["München", "Innsbruck", "Verona", "Bologna", "Florenz"], Barcelona: ["Straßburg", "Lyon", "Avignon", "Montpellier"], Istanbul: ["Wien", "Budapest", "Belgrad", "Sofia"], Lissabon: ["Straßburg", "Paris", "Bordeaux", "Bilbao", "Madrid"], Nordkap: ["Hamburg", "Kopenhagen", "Göteborg", "Oslo", "Trondheim", "Tromsø"] };
  const km = (a, b) => { const r = Math.PI / 180, [x, y] = P[a], [u, v] = P[b], h = Math.sin(((u - x) * r) / 2) ** 2 + Math.cos(x * r) * Math.cos(u * r) * Math.sin(((v - y) * r) / 2) ** 2; return 12742 * Math.asin(Math.sqrt(h)); };
  // Zwischenstopps weglassen, die weiter vom Ziel weg liegen als der Start oder kaum ein Stück davon entfernt sind
  const route = (from, to) => { const L = [from, ...(WAY[to] || []).filter((w) => w !== from && km(w, to) < km(from, to) - 20), to]; let s = 0; return L.map((n, i) => { if (i) s += km(L[i - 1], n); return { n, at: s }; }); };
  function trip(c) {
    const t = c.trip; if (!t || !P[t.from] || !WAY[t.to]) return null;
    const R = route(t.from, t.to), total = R[R.length - 1].at, done = sum(E().filter((e) => isRun(e) && dayKey(e.ts) >= t.start), (e) => e.v1), at = Math.min(done, total);
    let i = 0; while (i < R.length - 1 && R[i + 1].at <= at + 0.05) i++;
    return { ...t, R, total, done, at, i, next: R[i + 1] || null, fin: i === R.length - 1 };
  }
  let geo = null; const loadGeo = async () => geo || (geo = await fetch("karte.json").then((r) => r.json()).catch(() => null));
  function mapSvg(T) {
    const X = ([, lo]) => lo * 20, Y = ([la]) => -la * 20, pts = T.R.map((r) => [X(P[r.n]), Y(P[r.n])]), K = 0.64; // Längengrade auf mittlere Breite gestaucht
    let x0 = Math.min(...pts.map((p) => p[0])), x1 = Math.max(...pts.map((p) => p[0])), y0 = Math.min(...pts.map((p) => p[1])), y1 = Math.max(...pts.map((p) => p[1]));
    let w = (x1 - x0) * K + 90, h = y1 - y0 + 60; if (h < w * 0.6) h = w * 0.6; if (w < h * 0.95) w = h * 0.95; const cx = ((x0 + x1) / 2) * K, cy = (y0 + y1) / 2, u = w / 340;
    const s = T.next ? (T.at - T.R[T.i].at) / (T.next.at - T.R[T.i].at) : 0, a = pts[T.i], b = pts[T.i + 1] || a, me = [a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s], line = (L) => L.map((p) => `${(p[0] * K).toFixed(1)},${p[1].toFixed(1)}`).join(" ");
    const lab = new Set([0, T.i, T.i + 1, pts.length - 1]);
    return `<svg class="tr-map" viewBox="${(cx - w / 2).toFixed(1)} ${(cy - h / 2).toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)}" role="img" aria-label="Karte: ${fmt(T.at)} von ${fmt(T.total)} Kilometern von ${esc(T.from)} nach ${esc(T.to)}">
      ${geo ? `<g transform="scale(${K} 1)" fill="none" vector-effect="non-scaling-stroke"><path class="tr-b" d="${geo.border}"/><path class="tr-c" d="${geo.coast}"/></g>` : ""}
      <polyline class="tr-r" points="${line(pts)}" stroke-width="${2.4 * u}" stroke-dasharray="${5 * u} ${4 * u}"/><polyline class="tr-d" points="${line([...pts.slice(0, T.i + 1), me])}" stroke-width="${3.6 * u}"/>
      ${pts.map((p, i) => `<circle class="${i <= T.i ? "on" : ""}" cx="${p[0] * K}" cy="${p[1]}" r="${(lab.has(i) ? 4 : 2.8) * u}" stroke-width="${1.6 * u}"/>`).join("")}
      ${pts.map((p, i) => { if (!lab.has(i)) return ""; const right = p[0] * K > cx + w * 0.2; return `<text x="${p[0] * K + (right ? -8 : 8) * u}" y="${p[1] + 4 * u}" text-anchor="${right ? "end" : "start"}" font-size="${12.5 * u}" stroke-width="${3.4 * u}">${esc(T.R[i].n)}</text>`; }).join("")}
      <circle class="me" cx="${me[0] * K}" cy="${me[1]}" r="${6.5 * u}" stroke-width="${2.6 * u}"/></svg>`;
  }

  /* ---------- Belohnungen ---------- */
  const RW = { t: ["Tonnen insgesamt bewegt", "t"], push: ["Liegestütze ab heute", ""], km: ["Laufkilometer ab heute", "km"], days: ["Trainingstage ab heute", "Tage"] };
  function rwVal(r) {
    if (r.m === "t") return allKg() / 1000; const L = E().filter((e) => dayKey(e.ts) >= r.start);
    return r.m === "push" ? sum(L.filter(isPush), reps) - (r.base || 0) : r.m === "km" ? sum(L.filter(isRun), (e) => e.v1) - (r.base || 0) : new Set(L.filter((e) => ["pushups", "strength", "hold", "activity"].includes(e.type)).map((e) => dayKey(e.ts))).size;
  }
  const rwTxt = (r) => { const v = Math.max(0, rwVal(r)), u = RW[r.m][1] ? " " + RW[r.m][1] : " Liegestütze", d = r.m === "t" || r.m === "km" ? 1 : 0; return { v, p: Math.min(1, v / r.target), left: `noch ${fmt(Math.max(0, r.target - v), d)}${u}`, of: `${fmt(v, d)} von ${fmt(r.target)}${r.m === "days" ? " Tagen" : u}` }; };

  /* ---------- Mitwachsendes Tagesziel (Vorschlag, wird nie von selbst geändert) ---------- */
  async function goalHint(c) {
    if (pushOff() || (c.goalAt && addDays(c.goalAt, 7) > today())) return null;
    const g = (await F.kv()).daily?.pushups ?? 100, day = new Map(); E().filter(isPush).forEach((e) => day.set(dayKey(e.ts), (day.get(dayKey(e.ts)) || 0) + reps(e)));
    const first = [...day.keys()].sort()[0]; if (!first || first > addDays(today(), -14) || !(g > 0)) return null;
    const v = [...Array(7)].map((_, i) => day.get(addDays(today(), -1 - i)) || 0), hit = v.filter((x) => x >= g).length, r5 = (x) => Math.round(x / 5) * 5;
    if (hit >= 5) return { g, to: Math.max(g + 5, r5(g * 1.1)), why: `An ${hit} der letzten 7 Tage geschafft` };
    if (hit <= 1 && v.some((x) => x) && g > 10) { const to = Math.max(10, Math.min(g - 5, r5(g * 0.8))); if (to < g) return { g, to, why: `Zuletzt an ${hit ? "einem" : "keinem"} von 7 Tagen geschafft` }; }
    return null;
  }

  /* ---------- Zeitreise ---------- */
  function past() {
    const win = (a, b) => { const L = E().filter((e) => dayKey(e.ts) >= addDays(today(), -a) && dayKey(e.ts) <= addDays(today(), -b)); return { set: Math.max(0, ...L.filter((e) => isPush(e) && (e.v1 || 0) <= 500).map((e) => e.v1 || 0)), push: sum(L.filter(isPush), reps), km: sum(L.filter(isRun), (e) => e.v1), long: Math.max(0, ...L.filter(isRun).map((e) => e.v1 || 0)), kg: sum(L, F.moved), n: L.length }; };
    const now = win(29, 0); for (const [d, l] of [[365, "Vor einem Jahr"], [180, "Vor einem halben Jahr"], [90, "Vor 3 Monaten"], [30, "Vor einem Monat"]]) {
      const old = win(d + 29, d); if (!old.push && !old.km && !old.kg) continue;
      const R = [["Liegestütze am Stück", old.set, now.set, (x) => fmt(x)], ["Liegestütze in 30 Tagen", old.push, now.push, (x) => fmt(x)], ["Gelaufen in 30 Tagen", old.km, now.km, (x) => `${fmt(x, 1)} km`], ["Längster Lauf", old.long, now.long, (x) => `${fmt(x, 1)} km`], ["Bewegtes Gewicht", old.kg, now.kg, (x) => F.kgT(x)]].filter((r) => r[1] > 0);
      if (R.length) return { l, R, up: R.filter((r) => r[2] > r[1]).sort((a, b) => b[2] / b[1] - a[2] / a[1])[0] || null };
    }
    return null;
  }

  /* ---------- Rekord in Reichweite (Zähler ruft das bei jeder Wiederholung auf) ---------- */
  F.recordHint = (key, count) => {
    const grp = ["pushups"].includes(key) ? "pushups" : ["squats", "lunges"].includes(key) ? "lower" : ["dips", "pullups"].includes(key) ? "upper" : ["situps", "plank", "superman", "bridge", "legraise"].includes(key) ? "core" : "all";
    if (!count || F.injuryBlock?.(grp) || (key === "pushups" && F.injuryBlock?.("upper"))) return null;
    const best = Math.max(0, ...E().filter((e) => ["pushups", "strength"].includes(e.type) && exKey(e) === key && (e.v1 || 0) <= 500).map((e) => e.v1 || 0)); if (best < 8) return null;
    const d = best - count; return d > 3 ? null : d > 0 ? { t: `Noch ${d} bis zu deinem Rekord (${best})`, say: d === 3 ? "Noch drei bis zum Rekord" : "" } : d === 0 ? { t: `Rekord eingestellt: ${best}`, say: "" } : { t: `Neuer Rekord: ${count}`, say: d === -1 ? "Neuer Rekord" : "", hi: true };
  };
  F.showRecord = (el, key, count, speak) => { const n = $("[data-rec]", el); if (!n) return; const h = F.recordHint(key, count); n.textContent = h?.t || ""; n.classList.toggle("hi", !!h?.hi); if (speak && h?.say) setTimeout(() => F.say(h.say), 450); };

  /* ---------- Team und Anfeuern ---------- */
  const EMO = ["💪", "🔥", "👏"]; let CR = null, crAt = 0;
  async function crew(force) { if (!force && CR && Date.now() - crAt < 60000) return CR; CR = await api("crew", { kg: Math.round(allKg()) }); crAt = Date.now(); return CR; }
  const crewSet = async (b) => { CR = await api("crew_set", { ...b, kg: Math.round(allKg()) }); crAt = Date.now(); };
  const cheerBtns = (p) => p.sent ? `<span class="an-sent">${p.sent} geschickt</span>` : `<span class="an-emo">${EMO.map((e, i) => `<button data-cheer="${p.uid}:${i}" aria-label="${esc(p.name)} mit ${e} anfeuern">${e}</button>`).join("")}</span>`;
  const bindCheer = (root, done) => $$("[data-cheer]", root).forEach((b) => b.onclick = async (ev) => {
    ev.preventDefault(); ev.stopPropagation(); const box = b.parentElement; if (box.dataset.busy) return; box.dataset.busy = 1; const [to, e] = b.dataset.cheer.split(":").map(Number);
    try { CR = await api("crew_cheer", { to, e }); crAt = Date.now(); toast("Angefeuert ✓"); done(); } catch (err) { delete box.dataset.busy; toast(err.message, "err"); }
  });

  /* ---------- Etappen und Belohnungen feiern (genau einmal) ---------- */
  let checking = false;
  async function check() {
    if (checking) return; checking = true;
    try {
      const c = await cfg(), T = trip(c), hits = (c.rewards || []).filter((r) => !r.hit && rwVal(r) >= r.target), msg = [];
      if (T && T.i > (c.trip.seen || 0)) msg.push(T.fin ? `Angekommen in ${T.to}!` : `Etappe geschafft: ${T.R[T.i].n}`);
      hits.forEach((r) => msg.push(`Belohnung verdient: ${r.text}`));
      if (!msg.length) return;
      await change((n) => { if (n.trip && T) n.trip.seen = Math.max(n.trip.seen || 0, T.i); n.rewards.forEach((r) => { if (hits.some((h) => h.id === r.id)) r.hit = today(); }); return n; });
      msg.forEach((m, i) => setTimeout(() => F.celebrate?.(m), 700 + i * 3400));
    } catch (e) {} finally { checking = false; }
  }
  F.onAdded(() => { crAt = 0; setTimeout(check, 900); });

  /* ---------- Startseite: eine Karte mit höchstens vier Zeilen ---------- */
  F.anspornCard = async (el) => { // plus.js ruft das auf, sobald die Startseite gezeichnet ist
    const c = await cfg(), rows = [], add = (i, t, s, x = "", h = "#ansporn") => rows.push(`<a class="an-r" href="${h}"><span class="ic">${ic(i)}</span><span><b>${t}</b><span class="s">${s}</span></span>${x}</a>`);
    let cr = null; try { cr = await Promise.race([crew(), new Promise((r) => setTimeout(() => r(CR), 1500))]); } catch (e) {}
    if (!el.isConnected) return;
    if (cr?.got?.length) add("heart", `${cr.got.map((g) => g.emoji).join(" ")} Du wirst angefeuert`, `von ${esc(cr.got.map((g) => g.name).join(" und "))}`);
    (cr?.feed || []).filter((p) => p.did.length && !p.sent).slice(0, 1).forEach((p) => rows.push(`<div class="an-r"><span class="ic">${ic("users")}</span><span><b>${esc(p.name)} hat trainiert</b><span class="s">${esc(p.did.join(", "))}</span></span>${cheerBtns(p)}</div>`));
    const st = F.streak?.() || {}; if (st.current > 1 && st.saved === addDays(today(), -1)) add("shield", "Joker eingesetzt", `Deine Serie läuft weiter: ${st.current} Tage`);
    const g = await goalHint(c); if (g) add("target", `Tagesziel ${fmt(g.g)} auf ${fmt(g.to)}?`, g.why);
    const q = quest(c); if (q && !q.done) add("star", q.open ? `Aufgabe: ${esc(q.t)}` : "Deine Überraschungsaufgabe wartet", q.open ? "bis Sonntag, 50 XP" : "Antippen zum Aufdecken, 50 XP");
    const D = duel(); if (D.length) { const d = D.find((r) => r.k === "push") || D[0]; add(d.now >= d.then ? "trophy" : "flag", "Duell mit letzter Woche", duelTxt(d)); }
    const T = trip(c); if (T && !T.fin) add("route", `Unterwegs nach ${esc(T.to)}`, `noch ${fmt(T.next.at - T.at, 1)} km bis ${esc(T.next.n)}`);
    const rw = (c.rewards || []).filter((r) => !r.hit).map((r) => [r, rwTxt(r)]).sort((a, b) => b[1].p - a[1].p)[0]; if (rw) add("trophy", esc(rw[0].text), rw[1].left);
    if (!rows.length || !el.isConnected) return;
    el.outerHTML = `<section class="card an-card"><div class="card-head"><h2>Ansporn</h2><a class="small" href="#ansporn">Alle</a></div><div>${rows.slice(0, 4).join("")}</div></section>`;
    if ($(".an-card")) bindCheer($(".an-card"), () => F.render());
    check();
  };

  /* ---------- Seite ---------- */
  const bar = (p) => `<span class="bar"><i style="width:${Math.max(p > 0 ? 2 : 0, Math.min(100, p * 100))}%"></i></span>`;
  const sw = (id, on, label, sub) => `<div class="setrow"><span id="${id}L"><b>${label}</b><span class="small muted">${sub}</span></span><label class="tg"><input type="checkbox" id="${id}" aria-labelledby="${id}L" ${on ? "checked" : ""}><i></i></label></div>`;
  F.ROUTES.ansporn = { tab: "menu", title: () => "Ansporn", render: async (root) => {
    const c = await cfg(), q = quest(c), D = duel(), T = trip(c), g = await goalHint(c), Z = past(), st = F.streak?.() || { current: 0, best: 0 }, hurt = pushOff(); if (T) await loadGeo();
    let cr = null, off = false; try { cr = await crew(true); } catch (e) { off = true; }
    if (!root.isConnected) return;
    const total = cr ? sum(cr.members, (m) => m.kg) : 0, nx = total ? F.nextVgl(total) : null, R = c.rewards || [];
    root.innerHTML = `
      ${hurt ? `<a class="hint" href="#verletzung">${esc(hurt.label)}: Rekord-Ansporn, höhere Ziele und das Liegestütz-Duell pausieren. Deine Serie reißt in dieser Zeit nicht.</a>` : ""}
      ${g ? `<section class="card"><h2>Tagesziel anpassen?</h2><p class="small muted">${g.why}. Vorschlag: ${fmt(g.to)} statt ${fmt(g.g)} Liegestütze pro Tag.</p><div class="btns"><button class="btn" id="gYes">Auf ${fmt(g.to)} setzen</button><button class="btn ghost" id="gNo">Bei ${fmt(g.g)} bleiben</button></div></section>` : ""}
      ${q ? `<section class="card an-q"><h2>Überraschungsaufgabe</h2>${!q.open ? `<p class="small muted">Jede Woche eine neue, 50 XP extra.</p><button class="btn" id="qOpen">Aufdecken</button>` : `<div><b>${esc(q.t)}</b><p>${esc(q.d)}</p></div>${q.done ? `<p class="an-ok">Geschafft, +50 XP. Montag gibt es die nächste.</p>` : `<button class="btn" id="qDone">Geschafft</button>`}`}</section>` : ""}
      ${D.length ? `<section class="card"><h2>Duell mit letzter Woche</h2>${D.map((r) => { const m = Math.max(r.now, r.full, 1); return `<div class="an-d"><span>${r.l}</span><b class="${r.now >= r.then ? "up" : ""}">${fmt(r.now, r.dec)}${r.unit}</b><span class="an-db"><i style="width:${(r.now / m) * 100}%"></i><em style="left:${Math.min(99, (r.then / m) * 100)}%"></em></span><span class="s">${duelTxt(r)}${r.full ? `, letzte Woche am Ende ${fmt(r.full, r.dec)}${r.unit}` : ""}</span></div>`; }).join("")}</section>` : ""}
      <section class="card"><h2>Mit den Kumpels</h2>
        ${off ? `<p class="small muted">Gerade keine Verbindung.</p>` : `
        ${cr.team ? `<div class="an-team"><b class="an-big">${F.kgT(total)}</b><span class="s">zusammen weggedrückt${F.vergleich(total) ? `, ${F.vergleich(total)}` : ""}</span>${nx ? `${bar(total / nx.kg)}<span class="s">Nächstes Teamziel: ${nx.name}, noch ${F.kgT(nx.kg - total)}${nx.name === "der Eiffelturm" ? "" : ". Die Endstation ist der Eiffelturm"}.</span>` : ""}
          ${cr.members.map((m) => `<div class="an-m ${m.me ? "me" : ""}"><span>${esc(m.name)}${m.me ? " (du)" : ""}</span><b>${F.kgT(m.kg)}</b></div>`).join("")}</div>` : ""}
        ${cr.got.length ? `<p class="an-ok">${cr.got.map((x) => `${x.emoji} von ${esc(x.name)}`).join(", ")}</p>` : ""}
        ${cr.cheer ? cr.feed.map((p) => `<div class="an-r"><span class="ic">${ic(p.did.length ? "flame" : "moon")}</span><span><b>${esc(p.name)}</b><span class="s">${p.did.length ? `heute: ${esc(p.did.join(", "))}` : "heute noch kein Training"}</span></span>${p.did.length ? cheerBtns(p) : ""}</div>`).join("") || `<p class="small muted">Beim Anfeuern macht noch niemand sonst mit.</p>` : ""}
        <div class="an-sw">${sw("crT", cr.team, "Teamziel", `${cr.teamN ? `${cr.teamN} dabei. ` : ""}Die anderen sehen dein gesamtes bewegtes Gewicht`)}${sw("crC", cr.cheer, "Anfeuern", `${cr.cheerN ? `${cr.cheerN} dabei. ` : ""}Die anderen sehen, was du heute trainiert hast, keine Zahlen`)}</div>
        ${(cr.team || cr.cheer) && cr.others > 0 ? `<button class="btn ghost" id="crI">Kumpels einladen</button>` : ""}`}</section>
      <section class="card"><h2>${T ? `Weltreise: ${esc(T.from)} – ${esc(T.to)}` : "Weltreise"}</h2>
        ${T ? `${mapSvg(T)}<div><b>${T.fin ? `Angekommen in ${esc(T.to)}!` : `Noch ${fmt(T.next.at - T.at, 1)} km bis ${esc(T.next.n)}`}</b><span class="s"> ${fmt(T.at, 1)} von ${fmt(T.total)} km Luftlinie, seit ${dateDE(T.start)}</span></div>` : `<p class="small muted">Deine Laufkilometer bringen dich quer durch Europa.</p>`}
        <details class="sub an-f"><summary>${T ? (T.fin ? "Nächste Reise planen" : "Andere Reise wählen") : "Reise planen"}</summary><form id="trF"><div class="row"><label>Start<select name="from">${START.map((s) => `<option ${s === (T?.fin && START.includes(T.to) ? T.to : T?.from) ? "selected" : ""}>${s}</option>`).join("")}</select></label><label>Ziel<select name="to">${Object.keys(WAY).map((s) => `<option ${s === (T?.to || "Rom") ? "selected" : ""}>${s}</option>`).join("")}</select></label></div>
          <label>Läufe zählen ab<input type="date" name="start" value="${T && !T.fin ? T.start : today()}" max="${today()}" required></label><p class="small muted" id="trL"></p><button class="btn">Los geht’s</button></form></details></section>
      <section class="card"><h2>Belohnungen</h2>
        ${R.length ? R.map((r) => { const x = rwTxt(r); return `<div class="an-rw"><span><b>${esc(r.text)}</b><span class="s">${r.hit ? `Verdient am ${dateDE(r.hit)}` : `${x.of}, ${x.left}`}</span>${r.hit ? "" : bar(x.p)}</span><button class="btn ghost small" data-rx="${r.id}">${r.hit ? "Eingelöst" : "Löschen"}</button></div>`; }).join("") : `<p class="small muted">Was gönnst du dir, wenn du es schaffst?</p>`}
        <details class="sub an-f"><summary>Neue Belohnung</summary><form id="rwF"><label>Was gibt es?<input name="text" maxlength="60" required placeholder="z. B. neue Laufschuhe"></label><div class="row"><label>Wofür?<select name="m">${Object.entries(RW).map(([k, v]) => `<option value="${k}">${v[0]}</option>`).join("")}</select></label><label>Ziel<input name="target" type="number" inputmode="decimal" min="1" step="any" required placeholder="100"></label></div><button class="btn">Speichern</button></form></details></section>
      ${Z ? `<section class="card"><h2>Zeitreise</h2><div class="an-z"><span></span><span class="s">${Z.l}</span><span class="s">Letzte 30 Tage</span>${Z.R.map(([l, a, b, f]) => `<span>${l}</span><span>${f(a)}</span><b class="${b > a ? "up" : ""}">${f(b)}</b>`).join("")}</div></section>` : ""}
      <section class="card"><h2>Serie und Joker</h2><p>${st.current ? `Aktuell <b>${st.current === 1 ? "1 Trainingstag" : `${st.current} Trainingstage`}</b>, Rekord ${st.best}.` : "Heute ist ein guter Tag für den Anfang."} ${st.joker ? "Dein Joker für diese Woche ist noch frei." : "Dein Joker für diese Woche ist eingesetzt."}</p><p class="small muted">Einmal pro Woche darfst du aussetzen, ohne dass die Serie reißt. Tage mit eingetragener Verletzung zählen nicht als verpasst.</p></section>`;

    const on = (s, fn) => { const b = $(s, root); if (b) b.onclick = act(b, fn); };
    on("#gYes", async () => { const kv = await F.kv(); await F.kvSet("daily", { ...(kv.daily || {}), pushups: g.to }); await change((n) => { n.goalAt = today(); return n; }); F.state._daily = null; toast(`Tagesziel: ${fmt(g.to)} Liegestütze ✓`); F.render(); });
    on("#gNo", async () => { await change((n) => { n.goalAt = today(); return n; }); F.render(); });
    on("#qOpen", async () => { await change((n) => { n.quests[q.k] = { ...(n.quests[q.k] || {}), i: q.i, open: 1 }; return n; }); F.render(); });
    on("#qDone", async () => { await change((n) => { if (!n.quests[q.k]?.done) n.quests[q.k] = { i: q.i, open: 1, done: today() }; return n; }); F.celebrate?.("Aufgabe geschafft, 50 XP extra"); F.render(); });
    on("#crI", async () => { const r = await api("crew_invite", {}); toast(r.n ? "Einladung verschickt ✓" : "Alle sind schon dabei"); });
    [["crT", "team"], ["crC", "cheer"]].forEach(([id, k]) => { const i = $("#" + id, root); if (i) i.onchange = async () => { i.disabled = true; try { await crewSet({ [k]: i.checked }); F.render(); } catch (e) { i.checked = !i.checked; i.disabled = false; toast(e.message, "err"); } }; });
    bindCheer(root, () => F.render());
    const f = $("#trF", root), len = () => { const L = route(f.from.value, f.to.value); $("#trL", root).textContent = f.from.value === f.to.value ? "Start und Ziel sind gleich." : `${fmt(L[L.length - 1].at)} km über ${L.slice(1, -1).map((x) => x.n).join(", ") || "den direkten Weg"}`; }; f.from.onchange = f.to.onchange = len; len();
    f.onsubmit = async (ev) => { ev.preventDefault(); if (f.from.value === f.to.value) return toast("Start und Ziel sind gleich"); const b = $("button", f); if (b.disabled) return; b.disabled = true;
      try { await change((n) => { n.trip = { from: f.from.value, to: f.to.value, start: f.start.value, seen: 0 }; n.trip.seen = trip(n)?.i || 0; return n; }); toast("Gute Reise ✓"); F.render(); } catch (e) { b.disabled = false; toast(e.message, "err"); } };
    const w = $("#rwF", root); w.onsubmit = async (ev) => { ev.preventDefault(); const b = $("button", w), target = Number(w.target.value), m = w.m.value; if (b.disabled || !(target > 0) || !w.text.value.trim()) return; b.disabled = true;
      const nr = { id: Date.now().toString(36), text: w.text.value.trim(), m, target, start: today() }; if (m === "push" || m === "km") nr.base = rwVal(nr);
      if (rwVal(nr) >= target) { b.disabled = false; return toast(`Das hast du schon geschafft: ${rwTxt(nr).of}. Wähle ein höheres Ziel.`); }
      try { await change((n) => { n.rewards.push(nr); return n; }); toast("Belohnung gespeichert ✓"); F.render(); } catch (e) { b.disabled = false; toast(e.message, "err"); } };
    $$("[data-rx]", root).forEach((b) => b.onclick = act(b, async () => { const r = R.find((x) => x.id === b.dataset.rx); if (!r.hit && !confirm(`„${r.text}“ löschen?`)) { b.disabled = false; return; } await change((n) => { n.rewards = n.rewards.filter((x) => x.id !== r.id); return n; }); if (r.hit) toast("Viel Spaß damit!"); F.render(); }));
    check();
  } };
})();
