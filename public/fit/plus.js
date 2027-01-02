/* Todorotech Fit – Plus
   Tagesringe & Tagesziele · "Heute zu tun" · KPI-Kacheln mit Detailseiten · Schnell-Erfassen
   Coach-Einstellungen · Ziehen zum Aktualisieren */
(() => {
  "use strict";
  const F = window.FIT; if (!F) return;
  const { $, $$, esc, fmt, pad, toast, dayKey, today, addDays, dateDE, chart, dailyAgg, ema, tsNum, isRun, byType, exKey } = F;
  const E = () => F.state.entries;
  const COL = { push: "#FB3B63", move: "#34D399", check: "#38BDF8", run: "#F97316", weight: "#A78BFA", rhr: "#F472B6", hrv: "#2DD4BF", bp: "#FB7185", sleep: "#818CF8", steps: "#FBBF24" };

  /* ============ Tagesziele ============ */
  // Bewegungsminuten aus Uhr/Handy: Apple liefert Trainingsminuten; Health Connect (Google Fit) kennt keine „Aktivitätsminuten“,
  // daher Schätzung aus den Schritten (≈ 100 Schritte pro Gehminute) bzw. aus der Android-App (Trainings + Gehminuten)
  F.stepMin = (e) => { const m = Number(e.meta?.exerciseMin); return Number.isFinite(m) && e.meta?.exerciseMin != null ? m : Math.round((e.v1 || 0) / 100); };
  const DEF = { pushups: 100, activeMin: 30, steps: 8000, weeklyKm: 30, weightTarget: "", sleepH: 7.5 };
  async function goalsDaily() { const s = F.kv ? await F.kv() : {}; return { ...DEF, ...(s.daily || {}) }; }

  /* ============ Check-in: was zählt, legt jeder selbst fest (kv „checkin“, leer = Standard) ============ */
  // [Schlüssel, Name, Erklärung, Prüfung der Tageseinträge, offen-Text, Adresse]; Supplements haben eine eigene Prüfung in dayData
  const isRestHr = (e) => e.type === "hr" && (e.meta?.context || "ruhe") === "ruhe";
  const CHECKS = [
    ["weight", "Gewicht", "mindestens ein Eintrag am Tag", (L) => L.some((e) => e.type === "weight"), "10 Sekunden morgens", "#q/weight"],
    ["morning", "Morgenmessung", "Ruhepuls oder Blutdruck, eins davon reicht", (L) => L.some((e) => isRestHr(e) || e.type === "bp"), "Ruhepuls/HRV oder Blutdruck", "#q/hr"],
    ["supps", "Supplements", "wenn alle Gruppen des Tages abgehakt sind"],
    ["mood", "Abend-Check-in", "Stimmung, Energie und Stress", (L) => L.some((e) => e.type === "mood" && !e.meta?.breath), "Stimmung · Energie · Stress", "#q/mood"],
    ["bp", "Blutdruck", "nur Blutdruck, Puls allein reicht nicht", (L) => L.some((e) => e.type === "bp"), "einmal messen", "#q/bp"],
    ["sleep", "Schlaf", "von der Uhr oder von Hand", (L) => L.some((e) => e.type === "sleep"), "Stunden der letzten Nacht", "#q/sleep"],
    ["meal", "Mahlzeit", "mindestens eine eingetragen", (L) => L.some((e) => e.type === "meal"), "mindestens eine eintragen", "#fasten"],
    ["mobility", "Mobilität", "z. B. Nackenroutine oder kurze Pause", (L) => L.some((e) => e.type === "mobility"), "eine kurze Routine", "#haltung"],
    ["workout", "Training", "Kraft, Lauf oder andere Aktivität", (L) => L.some((e) => ["pushups", "strength", "hold", "activity"].includes(e.type)), "Kraft, Lauf oder andere Aktivität", "#erfassen"],
    ["breath", "Atemübung", "mindestens eine", (L) => L.some((e) => e.type === "mood" && e.meta?.breath), "2 Minuten", "#atem"],
  ];
  const CHECK_DEF = ["weight", "morning", "supps", "mood"];
  const checkOn = (kv = F.kvNow?.()) => { const a = kv?.checkin?.items; return Array.isArray(a) ? CHECKS.map((c) => c[0]).filter((k) => a.includes(k)) : CHECK_DEF; };

  /* ============ Tageswerte ============ */
  function dayData(k) {
    const L = E().filter((e) => dayKey(e.ts) === k);
    const sum = (f, v = (e) => e.v1 || 0) => L.filter(f).reduce((s, e) => s + v(e), 0);
    const push = sum((e) => e.type === "pushups") + sum((e) => e.type === "strength" && exKey(e) === "pushups", (e) => (e.v1 || 0) * (e.v3 || 1));
    // Bewegungsminuten: Aktivitäten + grobe Schätzung für Krafttraining/Halteübungen
    // Uhr/Handy (Apple Trainingsminuten, Health Connect: Trainings & zügiges Gehen) zählen mit – ohne Workouts doppelt zu zählen
    const devMin = Math.max(0, ...L.filter((e) => e.type === "steps").map((e) => F.stepMin(e)));
    const wo = sum((e) => e.type === "activity", (e) => e.v2 || 0), mob = sum((e) => e.type === "mobility"), sets = L.filter((e) => ["pushups", "strength"].includes(e.type)).length * 2 + sum((e) => e.type === "hold") / 60;
    const activeMin = Math.round(Math.max(wo, devMin) + mob + sets);
    const moveParts = { dev: devMin, devEst: L.some((e) => e.type === "steps" && e.meta?.exerciseMin == null), wo, mob, sets: Math.round(sets) };
    const steps = Math.max(0, ...L.filter((e) => e.type === "steps").map((e) => e.v1 || 0));
    const groups = (F.state._supps?.groups || []).filter((g) => g.items?.length);
    const supps = groups.length ? groups.every((g) => L.some((e) => e.type === "supp" && e.meta?.group === g.id)) : null;
    const runKm = F.footKm(L).total; // Trainingsläufe + Alltag
    // Supplements ohne eingerichtete Gruppen zählen nicht mit
    const marks = Object.fromEntries(checkOn().map((c) => [c, c === "supps" ? supps : CHECKS.find((x) => x[0] === c)[3](L)]).filter((x) => x[1] !== null));
    const checks = Object.values(marks).filter(Boolean).length, checkMax = Object.keys(marks).length;
    return { k, push, activeMin, moveParts, steps, runKm, marks, checks, checkMax };
  }
  const ringPct = (d, g) => [F.injuryBlockOn?.(d.k, "pushups") ? Math.max(1, Math.min(1.5, d.push / (g.pushups || 1))) : Math.min(1.5, d.push / (g.pushups || 1)), Math.min(1.5, d.activeMin / (g.activeMin || 1)), ...(d.checkMax ? [d.checks / d.checkMax] : [])]; // ohne Check-in nur zwei Ringe
  F.checksToday = () => { const d = dayData(today()); return [d.checks, d.checkMax]; };
  const closedAll = (d, g) => ringPct(d, g).every((p) => p >= 1);

  /* ============ Grafik-Helfer ============ */
  function rings(pcts, size = 132, stroke = 13, gap = 3) {
    const cols = [COL.push, COL.move, COL.check]; let out = "";
    pcts.forEach((p, i) => {
      const r = size / 2 - stroke / 2 - i * (stroke + gap), c = 2 * Math.PI * r, v = Math.max(0, Math.min(1, p));
      out += `<circle cx="${size / 2}" cy="${size / 2}" r="${r}" stroke="${cols[i]}" stroke-opacity=".16" stroke-width="${stroke}" fill="none"/>`;
      if (v > 0) out += `<circle class="ring-arc" cx="${size / 2}" cy="${size / 2}" r="${r}" stroke="${cols[i]}" stroke-width="${stroke}" fill="none" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - v)}" style="--c:${c}" transform="rotate(-90 ${size / 2} ${size / 2})"/>`;
    });
    return `<svg class="rings" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-hidden="true">${out}</svg>`;
  }
  function spark(pts, color, w = 96, h = 30) {
    if (pts.length < 2) return `<svg class="sp" viewBox="0 0 ${w} ${h}"></svg>`;
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const X = (x) => ((x - x0) / (x1 - x0 || 1)) * (w - 4) + 2, Y = (y) => h - 3 - ((y - y0) / (y1 - y0 || 1)) * (h - 6);
    const d = pts.map((p, i) => `${i ? "L" : "M"}${X(p[0]).toFixed(1)} ${Y(p[1]).toFixed(1)}`).join(" ");
    return `<svg class="sp" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true"><path d="${d} L${X(x1)} ${h} L${X(x0)} ${h}Z" fill="${color}" fill-opacity=".14"/><path d="${d}" fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>`;
  }
  const delta = (d, dec = 0, unit = "", better = 1) => d == null || !isFinite(d) ? "" : Math.abs(d) < Math.pow(10, -dec) / 2 ? `<span class="delta">±0${unit}</span>`
    : `<span class="delta ${better === 0 ? "" : d * better > 0 ? "up" : "down"}">${d > 0 ? "▲" : "▼"} ${fmt(Math.abs(d), dec)}${unit}</span>`;
  const avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
  const fmtPace = (m) => (m ? `${Math.floor(m)}:${pad(Math.round((m % 1) * 60) % 60)}` : "–");

  /* ============ KPI-Definitionen (Kachel + Detailseite) ============ */
  const inRange = (e, from) => dayKey(e.ts) >= from;
  const KPI = {
    push: { title: "Liegestütze", unit: "Wdh.", color: COL.push, dec: 0, agg: "sum", add: "push",
      list: () => E().filter((e) => e.type === "pushups" || (e.type === "strength" && exKey(e) === "pushups")), val: (e) => (e.v1 || 0) * (e.type === "strength" ? e.v3 || 1 : 1) },
    run: { title: "Laufen", unit: "km", color: COL.run, dec: 1, agg: "sum", add: "run", weekly: true, days: (from) => F.footDays(from).map((x) => [tsNum(x.k), x.total]), list: () => E().filter(isRun), val: (e) => e.v1 },
    weight: { title: "Gewicht", unit: "kg", color: COL.weight, dec: 1, agg: "avg", add: "weight", better: -1, trend: true, list: () => byType("weight"), val: (e) => e.v1 },
    rhr: { title: "Ruhepuls", unit: "bpm", color: COL.rhr, dec: 0, agg: "avg", add: "hr", better: -1, list: () => E().filter((e) => isRestHr(e) && e.v1 != null), val: (e) => e.v1 },
    hrv: { title: "HRV", unit: "ms", color: COL.hrv, dec: 0, agg: "avg", add: "hr", list: () => E().filter((e) => e.meta?.rmssd != null), val: (e) => e.meta.rmssd },
    bp: { title: "Blutdruck", unit: "mmHg", color: COL.bp, dec: 0, agg: "avg", add: "bp", better: -1, list: () => byType("bp"), val: (e) => e.v1, val2: (e) => e.v2 },
    sleep: { title: "Schlaf", unit: "h", color: COL.sleep, dec: 1, agg: "sum", add: "sleep", list: () => byType("sleep"), val: (e) => e.v1 },
    steps: { title: "Schritte", unit: "", color: COL.steps, dec: 0, agg: "max", add: "steps", list: () => byType("steps"), val: (e) => e.v1 },
    move: { title: "Bewegungsminuten", unit: "min", color: COL.move, dec: 0, agg: "sum", derived: true },
  };
  function series(key, from) {
    const K = KPI[key];
    if (K.derived) { const out = []; for (let d = from; d <= today(); d = addDays(d, 1)) { const v = dayData(d).activeMin; if (v) out.push([tsNum(d), v]); } return out; }
    if (K.days) return K.days(from);
    return dailyAgg(K.list().filter((e) => inRange(e, from)), K.agg, K.val).sort((a, b) => a[0] - b[0]);
  }
  function summary(key) {
    const t = today(), K = KPI[key], s14 = series(key, addDays(t, -13)), g = F.state._daily || DEF;
    const last = s14.length ? s14[s14.length - 1] : null, lastDay = last ? F.isoLocal(new Date(last[0])).slice(0, 10) : null;
    const sumIn = (a, b) => series(key, a).filter((p) => p[0] <= tsNum(b)).reduce((s, p) => s + p[1], 0);
    const avgIn = (a, b) => avg(series(key, a).filter((p) => p[0] <= tsNum(b)).map((p) => p[1]));
    switch (key) {
      case "push": { const td = dayData(t).push; return { v: fmt(td), sub: `heute · Ziel ${fmt(g.pushups)}`, d: delta(td - dayData(addDays(t, -1)).push, 0, "", 1), pts: s14 }; }
      case "run": { const ws = weekStartK(t), wk = sumIn(ws, t); return { v: fmt(wk, 1), u: "km", sub: `diese Woche · Ziel ${fmt(g.weeklyKm)}`, d: delta(wk - sumIn(addDays(ws, -7), addDays(t, -7)), 1, "", 1), pts: weeklyPts(key, 10) }; }
      case "weight": { const all = series(key, addDays(t, -60)), tr = ema(all, 7), cur = tr.length ? tr[tr.length - 1][1] : null; const old = tr.find((p) => p[0] >= tsNum(addDays(t, -30))); return { v: cur != null ? fmt(cur, 1) : "–", u: "kg", sub: "Trend (geglättet)", d: cur != null && old && old !== tr[tr.length - 1] ? delta(cur - old[1], 1, " / 30T", -1) : "", pts: tr.slice(-30) }; }
      case "bp": { const e = byType("bp")[0]; return { v: e ? `${fmt(e.v1)}/${fmt(e.v2)}` : "–", sub: e ? (dayKey(e.ts) === t ? "heute" : dateDE(e.ts)) : "noch kein Wert", d: "", pts: s14 }; }
      case "steps": case "sleep": case "move": { const v = last && lastDay === t ? last[1] : key === "move" ? dayData(t).activeMin : null; const target = key === "steps" ? g.steps : key === "sleep" ? g.sleepH : g.activeMin;
        return { v: v != null ? fmt(v, K.dec) : "–", u: K.unit, sub: v != null ? `heute · Ziel ${fmt(target, K.dec)}` : last ? `zuletzt ${fmt(last[1], K.dec)} (${dateDE(lastDay)})` : "noch keine Daten", d: "", pts: s14 }; }
      default: { const a7 = avgIn(addDays(t, -6), t), p7 = avgIn(addDays(t, -13), addDays(t, -7)); return { v: a7 != null ? fmt(a7, K.dec) : "–", u: K.unit, sub: a7 != null ? "Ø 7 Tage" : "noch keine Daten", d: a7 != null && p7 != null ? delta(a7 - p7, K.dec, "", K.better ?? 1) : "", pts: s14 }; }
    }
  }
  function weekStartK(k) { const d = new Date(k + "T12:00:00"); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return F.isoLocal(d).slice(0, 10); }
  function weeklyPts(key, n) { const ws = weekStartK(today()); return [...Array(n)].map((_, i) => { const a = addDays(ws, -7 * (n - 1 - i)); return [tsNum(a), series(key, a).filter((p) => p[0] <= tsNum(addDays(a, 6))).reduce((s, p) => s + p[1], 0)]; }); }

  /* ============ Startseite: Auswahl, was angezeigt wird ============ */
  // Gespeichert wird nur, was ausgeblendet ist (Speicher „home“). Neues ist dadurch von allein sichtbar.
  // Verletzungen, ein laufendes Training und Hinweise bleiben immer stehen.
  const HOME = [
    ["Kacheln", [["form", "Tagesform"], ["push", "Kraft"], ["move", "Minuten"], ["check", "Check-in"], ["run", "Laufen (Woche)"], ["weight", "Gewicht"], ["rhr", "Ruhepuls"], ["hrv", "HRV"], ["bp", "Blutdruck"], ["sleep", "Schlaf"], ["steps", "Schritte"]]],
    ["Bereiche", [["quick", "Liegestütze eintragen"], ["rings", "Wochenringe"], ["todo", "Heute zu tun"], ["ansporn", "Ansporn"], ["moved", "Weggedrückt"], ["level", "Level und Challenges"], ["events", "Wettbewerbe"], ["plan", "Laufplan"], ["fast", "Fasten"], ["meal", "Nächste Mahlzeit"], ["posture", "Haltung"], ["nacht", "Ruhepuls letzte Nacht"], ["quote", "Tagesspruch"]]],
  ];
  const homeKeys = HOME.flatMap(([, L]) => L.map((x) => x[0]));
  const homeHide = (kv = F.kvNow?.()) => (Array.isArray(kv?.home?.hide) ? kv.home.hide.filter((k) => homeKeys.includes(k)) : []);
  // Karten aus anderen Dateien blendet sport.css über dieses Merkmal aus; der letzte Stand liegt auf dem Gerät, damit beim Start nichts aufblitzt
  const homeMark = (hide) => { document.documentElement.dataset.hide = hide.join(" "); try { localStorage.setItem("fitHome", hide.join(" ")); } catch (e) {} };
  try { document.documentElement.dataset.hide = localStorage.getItem("fitHome") || ""; } catch (e) {}

  /* ============ Startseite: Kacheln, Liegestütze, Heute zu tun ============ */
  F.hook("heute-hero", async (el) => {
    const g = await goalsDaily(); F.state._daily = g; F.state._supps = (await F.kv()).supps || F.DEF_SUPPS || null;
    const hide = homeHide(await F.kv()), show = (k) => !hide.includes(k); homeMark(hide);
    const t = today(), d = dayData(t), p = ringPct(d, g);
    const ws = weekStartK(t), week = [...Array(7)].map((_, i) => addDays(ws, i));
    let perfect = 0; for (let k = closedAll(d, g) ? t : addDays(t, -1); closedAll(dayData(k), g); k = addDays(k, -1)) perfect++;
    const restPush = Math.max(0, g.pushups - d.push), restMin = Math.max(0, g.activeMin - d.activeMin);
    const wkKm = week.filter((k) => k <= t).reduce((s, k) => s + dayData(k).runKm, 0);
    const routines = F.dailyRoutines ? await F.dailyRoutines().catch(() => []) : [];
    // Angehakte Check-ins stehen in der Liste; „Mobilität“ nur, wenn dort nicht schon eine Routine steht
    const checkTodo = (keys) => CHECKS.filter((c) => keys.includes(c[0]) && c[0] in d.marks && !(c[0] === "mobility" && routines.length))
      .map(([c, n, , , open, href]) => [d.marks[c], c === "weight" ? "Gewicht eintragen" : n, d.marks[c] ? "erledigt" : open, href]);
    const todo = [
      F.injuryBlock?.("pushups") ? [true, "Liegestütze pausiert", `${F.injuryBlock("pushups").label} – erst mal auskurieren`, "#verletzung", "inj"] : [d.push >= g.pushups, `${fmt(g.pushups)} Liegestütze`, d.push >= g.pushups ? `geschafft: ${fmt(d.push)} 💪` : `noch ${fmt(restPush)}`, "#q/push", "push"],
      ...routines,
      ...checkTodo(["weight", "morning", "bp", "sleep"]),
      ...((F.state._supps?.groups || []).filter((x) => x.items?.length).map((x) => { const on = E().some((e) => e.type === "supp" && e.meta?.group === x.id && dayKey(e.ts) === t);
        return [on, x.name, on ? "genommen" : `${x.items.map((i) => i.name).join(", ")}`, "", "supp:" + x.id]; })),
      ...checkTodo(["meal", "mobility", "workout", "breath", "mood"]),
      [d.activeMin >= g.activeMin, `${fmt(g.activeMin)} Min. Bewegung`, d.activeMin >= g.activeMin ? `${fmt(d.activeMin)} Min.` : `noch ${fmt(restMin)} Min.`, "#erfassen"],
    ];
    if (g.weeklyKm) todo.push([wkKm >= g.weeklyKm, `${fmt(g.weeklyKm)} km diese Woche`, wkKm >= g.weeklyKm ? `${fmt(wkKm, 1)} km 🏁` : `${fmt(wkKm, 1)} km – noch ${fmt(g.weeklyKm - wkKm, 1)} km`, "#d/run"]);
    const done = todo.filter((x) => x[0]).length;
    let ready = null; try { if (F.readinessNow) { const r = await F.readinessNow(); const [b, , col] = F.band(r.score); ready = { score: r.score, b, col, measured: r.measured }; } } catch (e) {}
    const st = F.streak ? F.streak() : { current: 0 };
    // offene Aufgaben zuerst, erledigte eingeklappt
    todo.sort((a, b) => (a[0] === b[0] ? 0 : a[0] ? 1 : -1));
    const inj = F.injuryBlock?.("pushups"), openN = todo.filter((x) => !x[0]).length, showDone = !!F.state.showDone;
    // Liegestütze haben eine eigene Zeile mit Schnell-Knöpfen. Ist die ausgeblendet, stehen sie in der Liste.
    const list = todo.filter((x) => !show("quick") || (x[4] !== "push" && x[4] !== "inj")), open = list.filter((x) => !x[0]), closed = list.filter((x) => x[0]), MAX = 6;
    const shown = [...(F.state.showAllTodo ? open : open.slice(0, MAX)), ...(showDone ? closed : [])];
    const kbar = (q) => `<i class="kbar"><i style="width:${Math.max(0, Math.min(1, q)) * 100}%"></i></i>`;
    const ziel = [["push", "Kraft", inj ? "Pause" : fmt(d.push), inj ? "" : fmt(g.pushups), p[0], "#d/push"], ["move", "Minuten", fmt(d.activeMin), fmt(g.activeMin), p[1], "#d/move"],
      ...(d.checkMax ? [["check", "Check-in", d.checks, d.checkMax, p[2], "#einstellungen/c-checkin"]] : [])].filter((x) => show(x[0]));
    const tiles = ["run", "weight", "rhr", "hrv", "bp", "sleep", "steps"].filter(show), short = { run: "Lauf/Woche" };
    const units = (show("form") ? 2 : 0) + ziel.length + tiles.length; // Tagesform ist zwei Kacheln breit; die letzte füllt die Reihe auf
    const hello = $(".hello p"); hello?.querySelector("b")?.remove(); if (hello && st.current) hello.insertAdjacentHTML("beforeend", `<b> · ${st.current} Tag${st.current === 1 ? "" : "e"} Serie</b>`);
    el.innerHTML = `
      ${units ? `<section class="kgrid" style="--rest:${1 + ((4 - (units % 4)) % 4)}">
        ${show("form") ? `<a class="ktile kform" href="#verlauf" data-view="tagesform" aria-label="Tagesform ${ready ? ready.score + " von 100, " + esc(ready.b) : "noch nicht berechnet"}">
          <b>${ready ? ready.score : "–"}</b><span class="l">Tagesform</span><span class="s">${ready ? esc(ready.b) : "Messung fehlt"}</span>${kbar(ready ? ready.score / 100 : 0)}</a>` : ""}
        ${ziel.map(([k, l, v, of, q, h]) => `<a class="ktile hs-${k}" href="${h}"><span class="l">${l}</span><b>${v}${of !== "" ? `<small> / ${of}</small>` : ""}</b>${kbar(q)}</a>`).join("")}
        ${tiles.map((k) => { const K = KPI[k], s = summary(k); return `<a class="ktile" href="#d/${k}" aria-label="${K.title}: ${s.v} ${s.u || ""}, ${s.sub}"><span class="l">${short[k] || K.title}</span><b${s.v.length > 6 ? ` class="lang"` : ""}>${s.v}${s.u && s.v !== "–" ? `<small> ${s.u}</small>` : ""}</b>${spark(s.pts, K.color)}</a>`; }).join("")}
      </section>` : ""}
      ${show("quick") || show("rings") ? `<section class="card kact">
        ${!show("quick") ? "" : inj ? `<a class="kpush" href="#verletzung"><span><b>Liegestütze pausiert</b><br>${esc(inj.label)}</span><span class="chev">›</span></a>`
          : `<div class="kpush"><span>${restPush ? `Noch <b>${fmt(restPush)}</b> Liegestütze` : "Tagesziel geschafft 💪"}</span>${[10, 20, 25].map((v) => `<button class="chip" data-push="${v}" aria-label="${v} Liegestütze eintragen">+${v}</button>`).join("")}<button class="btn" data-count aria-label="Liegestütze zählen">Start</button></div>`}
        ${show("rings") ? `<div class="week-rings">${week.map((k, i) => { const dd = dayData(k), pp = k > t ? p.map(() => 0) : ringPct(dd, g); return `<span class="${k === t ? "today" : ""}"><i>${["M", "D", "M", "D", "F", "S", "S"][i]}</i>${rings(pp, 28, 3.6, 1.2)}</span>`; }).join("")}</div>` : ""}
        ${perfect && show("rings") ? `<p class="small" style="margin:0">${perfect} perfekte${perfect > 1 ? "" : "r"} Tag${perfect > 1 ? "e" : ""} in Folge, alle Ringe geschlossen.</p>` : ""}
      </section>` : ""}
      ${show("todo") ? `<section class="card ktodo">
        <div class="card-head"><h2>${openN ? "Heute zu tun" : "Alles erledigt 🎉"}</h2><span class="small muted">${done} von ${todo.length}</span></div>
        <div class="todo">${shown.map(([ok, ti, sub, href, kind]) => (kind || "").startsWith("supp:")
          ? `<button class="todo-i tap ${ok ? "ok" : ""}" data-supp="${kind.slice(5)}"><span class="tick">${ok ? "✓" : ""}</span><b>${esc(ti)}</b><span class="s">${esc(sub)}</span></button>`
          : `<a class="todo-i ${ok ? "ok" : ""}" href="${href}"><span class="tick">${ok ? "✓" : ""}</span><b>${ti}</b><span class="s">${sub}</span></a>`).join("")}</div>
        <div class="todo-foot">${open.length > MAX && !F.state.showAllTodo ? `<button class="todo-more" data-showall>+${open.length - MAX} weitere offen</button>` : ""}${closed.length ? `<button class="todo-more" data-showdone>${showDone ? "Erledigte ausblenden" : `✓ ${closed.length} erledigt`}</button>` : ""}</div>
      </section>` : ""}
      ${show("ansporn") ? "<div data-an hidden></div>" : ""}
      ${show("moved") ? movedCard() : ""}
      ${hide.length === homeKeys.length ? `<a class="card" href="#einstellungen/c-home">Alles ausgeblendet. Hier wählst du aus, was du sehen willst.</a>` : ""}`;
    if ($("[data-an]", el)) F.anspornCard?.($("[data-an]", el)).catch((e) => console.error(e));
    $$("[data-supp]", el).forEach((b) => b.onclick = async () => {
      if (b.disabled) return; b.disabled = true; b.classList.add("busy");
      const g = (F.state._supps?.groups || []).find((x) => x.id === b.dataset.supp);
      try { await F.toggleSupp(g); } catch (e) { toast("Konnte nicht speichern: " + e.message, "err"); b.disabled = false; b.classList.remove("busy"); }
    });
    $$("[data-push]", el).forEach((b) => b.onclick = async (ev) => { ev.preventDefault(); b.disabled = true; await F.addEntries([{ type: "pushups", ts: F.isoLocal(), v1: Number(b.dataset.push), source: "quick", meta: { ex: "pushups", mode: "quick" } }]); toast(`+${b.dataset.push} Liegestütze ✓`); F.render(); });
    F.pushNote?.($("[data-push]", el)?.parentElement);
    $("[data-showdone]", el)?.addEventListener("click", () => { F.state.showDone = !F.state.showDone; F.render(); });
    $("[data-showall]", el)?.addEventListener("click", () => { F.state.showAllTodo = true; F.render(); });
    $$("[data-view]", el).forEach((a) => a.addEventListener("click", (ev) => { ev.stopPropagation(); F.state.aview = a.dataset.view; }));
    $("[data-count]", el)?.addEventListener("click", () => F.startCount("pushups"));
  });

  // Karte „Bewegtes Gewicht“: heute und insgesamt mit Vergleich, dazu die nächste Marke
  function movedCard() {
    const t = today(); let all = 0, day = 0; E().forEach((e) => { const m = F.moved(e); if (m) { all += m; if (dayKey(e.ts) === t) day += m; } });
    if (!all) return "";
    const nx = F.nextVgl(all);
    return `<section class="card mvc"><h2>Weggedrückt</h2><span>heute <b>${day ? F.kgT(day) : "–"}</b></span><span>gesamt <b>${F.kgT(all)}</b></span>
      <p>${[F.vergleich(all), nx ? `nächste Marke: ${nx.name}, noch ${F.kgT(nx.kg - all)}` : ""].filter(Boolean).join(" · ")}</p></section>`;
  }

  /* ============ Detailseiten #d/<kpi> ============ */
  const RANGES = [["7T", 7], ["30T", 30], ["90T", 90], ["1J", 365], ["Alles", 3650]];
  F.ROUTES.d = { tab: "verlauf", title: (k) => KPI[k]?.title || "Detail", render: async (root, key) => {
    const K = KPI[key]; if (!K) { root.innerHTML = `<div class="empty">Unbekannt.</div>`; return; }
    const g = F.state._daily || await goalsDaily();
    const days = F.state.drange || 30, t = today(), from = addDays(t, -(days - 1)), pfrom = addDays(from, -days), pto = addDays(from, -1);
    let pts = series(key, from);
    const prev = series(key, pfrom).filter((p) => p[0] <= tsNum(pto));
    const vals = pts.map((p) => p[1]), pvals = prev.map((p) => p[1]);
    const total = vals.reduce((s, v) => s + v, 0), ptotal = pvals.reduce((s, v) => s + v, 0);
    const isSum = K.agg === "sum" && !["sleep"].includes(key);
    const head = isSum ? total : avg(vals), phead = isSum ? ptotal : avg(pvals);
    const target = { push: g.pushups, move: g.activeMin, steps: g.steps, sleep: g.sleepH, weight: g.weightTarget ? Number(g.weightTarget) : null }[key] ?? null;
    // Diagramm
    let ser;
    if (K.weekly && days >= 60) ser = [{ name: "km/Woche", color: K.color, bars: true, zero: true, pts: weeklyPts(key, Math.ceil(days / 7)).filter((p) => p[1] > 0 || true) }];
    else if (key === "bp") ser = [{ name: "systolisch", color: K.color, pts }, { name: "diastolisch", color: "#8A94A6", pts: dailyAgg(K.list().filter((e) => inRange(e, from)), "avg", K.val2).sort((a, b) => a[0] - b[0]) }];
    else if (K.trend) ser = [{ name: "Messung", color: "rgba(138,148,166,.6)", pts }, { name: "Trend", color: K.color, area: true, pts: ema(series(key, addDays(from, -30)), 7).filter((p) => p[0] >= tsNum(from)) }];
    else ser = [{ name: K.title, color: K.color, bars: K.agg === "sum", zero: K.agg === "sum", area: K.agg !== "sum", pts }];
    // Kennzahlen
    const stat = [];
    if (isSum) stat.push(["Summe", fmt(total, K.dec)], ["Ø pro Tag", fmt(total / days, K.dec + (total / days < 10 ? 1 : 0))], ["Aktive Tage", `${pts.length} / ${days}`]);
    else stat.push(["Durchschnitt", head != null ? fmt(head, K.dec) : "–"]);
    if (vals.length) stat.push([isSum ? "Bester Tag" : "Höchster", fmt(Math.max(...vals), K.dec)], [key === "weight" || key === "rhr" ? "Tiefster" : "Kleinster Tag", fmt(Math.min(...vals), K.dec)]);
    // Erkenntnisse
    const ins = [];
    if (key === "push") {
      const sets = K.list().filter((e) => inRange(e, from)), best = sets.length ? Math.max(...sets.map((e) => e.v1 || 0)) : 0, allBest = Math.max(0, ...K.list().map((e) => e.v1 || 0));
      const mv = sets.reduce((n, e) => n + F.moved(e), 0); if (mv) { stat.push(["Bewegt", F.kgT(mv)]); const vg = F.vergleich(mv); if (vg) ins.push(`Weggedrückt: ${F.kgT(mv)}, ${vg}.`); }
      stat.push(["Bester Satz", fmt(best)], ["Rekord (immer)", fmt(allBest)]);
      const hit = pts.filter((p) => p[1] >= g.pushups).length; ins.push(`Tagesziel ${fmt(g.pushups)} an ${hit} von ${days} Tagen erreicht.`);
      if (sets.length) { const hrs = {}; sets.forEach((e) => { const h = Number(String(e.ts).slice(11, 13)); const b = h < 12 ? "morgens" : h < 17 ? "mittags" : "abends"; hrs[b] = (hrs[b] || 0) + (e.v1 || 0); }); const top = Object.entries(hrs).sort((a, b) => b[1] - a[1])[0]; ins.push(`Am meisten trainierst du ${top[0]}.`); }
    }
    if (key === "run") {
      const runs = K.list().filter((e) => inRange(e, from)), km = runs.reduce((s, e) => s + (e.v1 || 0), 0), min = runs.reduce((s, e) => s + (e.v2 || 0), 0);
      const foot = F.footDays(from), daily = foot.reduce((s, x) => s + x.daily, 0);
      stat.push(["Training", `${fmt(km, 1)} km`], ["Alltag", `${fmt(daily, 1)} km`]);
      ins.push(`Alltag: deine übrigen Kilometer zu Fuß vom Handy (Google Fit).${foot.some((x) => x.est) ? ` Teilweise aus den Schritten geschätzt, mit ${fmt(F.stride() * 100)} cm pro Schritt.` : ""} Trainingsläufe, die Google Fit mitgezählt hat, sind abgezogen. Tempo, Puls und Rekorde gelten nur fürs Training.`);
      stat.push(["Läufe", String(runs.length)], ["Ø Tempo", `${fmtPace(km ? min / km : null)} /km`], ["Längster", `${fmt(Math.max(0, ...runs.map((e) => e.v1 || 0)), 1)} km`], ["Zeit", `${Math.floor(min / 60)} h ${pad(Math.round(min % 60))}`]);
      const hrRuns = runs.filter((e) => e.v3); if (hrRuns.length) stat.push(["Ø Puls", `${fmt(avg(hrRuns.map((e) => e.v3)))} bpm`]);
      const elev = runs.reduce((s, e) => s + (e.meta?.elev || 0), 0); if (elev) stat.push(["Höhenmeter", fmt(elev)]);
      if (g.weeklyKm) { const wk = weeklyPts(key, 4); const hit = wk.filter((p) => p[1] >= g.weeklyKm).length; ins.push(`Wochenziel ${fmt(g.weeklyKm)} km in ${hit} der letzten 4 Wochen erreicht.`); }
    }
    if (key === "weight") {
      const tr = ema(series(key, addDays(t, -90)), 7), recent = tr.filter((p) => p[0] >= tsNum(addDays(t, -28)));
      if (recent.length >= 2) {
        const n = recent.length, mx = avg(recent.map((p) => p[0])), my = avg(recent.map((p) => p[1]));
        const slope = recent.reduce((s, p) => s + (p[0] - mx) * (p[1] - my), 0) / (recent.reduce((s, p) => s + (p[0] - mx) ** 2, 0) || 1) * 7 * 864e5;
        ins.push(`Tendenz: ${slope >= 0 ? "+" : "−"}${fmt(Math.abs(slope), 2)} kg pro Woche.`);
        if (target && Math.sign(target - tr[tr.length - 1][1]) === Math.sign(slope) && Math.abs(slope) > 0.02) {
          const weeks = Math.abs((target - tr[tr.length - 1][1]) / slope); ins.push(`Bei diesem Tempo erreichst du ${fmt(target, 1)} kg etwa am ${dateDE(addDays(t, Math.round(weeks * 7)))}.`);
        } else if (target) ins.push(`Zielgewicht ${fmt(target, 1)} kg – noch ${fmt(Math.abs(tr[tr.length - 1][1] - target), 1)} kg.`);
      } else ins.push("Ab ein paar Messungen zeige ich hier Trend und Prognose. Am besten täglich morgens wiegen.");
      if (!target) ins.push("Tipp: Zielgewicht unter Mehr → Tagesziele eintragen, dann gibt es eine Prognose.");
    }
    if (key === "bp" && vals.length) { const sys = avg(vals), dia = avg(ser[1].pts.map((p) => p[1])); ins.push(`Ø ${fmt(sys)}/${fmt(dia)} mmHg im Zeitraum.`); ins.push("Für ärztliche Beurteilung: 7-Tage-Protokoll unter Erfassen → Blutdruck-Protokoll."); }
    if (key === "rhr" || key === "hrv") ins.push(key === "rhr" ? "Ein über mehrere Tage erhöhter Ruhepuls kann auf Stress, Schlafmangel oder einen Infekt hinweisen." : "HRV schwankt stark – aussagekräftig ist der Trend über Wochen, gemessen immer morgens im Liegen.");
    if (key === "move") { const P = dayData(today()).moveParts;
      ins.unshift(`Heute: ${P.dev ? `${fmt(P.dev)} Min. Gehen/Uhr${P.devEst ? " (aus Schritten geschätzt)" : ""}` : "keine Minuten von Uhr/Handy"}${P.wo ? ` · ${fmt(P.wo)} Min. Workouts` : ""}${P.mob ? ` · ${fmt(P.mob)} Min. Mobilität` : ""}${P.sets ? ` · ${fmt(P.sets)} Min. Kraft` : ""}. Von Uhr/Handy und Workouts zählt nur der höhere Wert, damit nichts doppelt zählt.`);
      ins.push("Bewegung = aktive Minuten: Workouts (Strava, Uhr), Gehen (Apple-Trainingsminuten bzw. aus den Schritten, ca. 100 Schritte pro Minute), Mobilität und deine Kraftsätze."); }
    if (key === "steps" && !vals.length) ins.push("Schritte kommen über die Android-App aus Health Connect – sobald eine App dort Schritte speichert.");
    if (key === "sleep" && !vals.length) ins.push("Schlaf kommt über die Android-App aus Health Connect (z. B. von Fitbit oder einer Uhr).");
    if (phead != null && head != null && pvals.length) ins.unshift(`Gegenüber den ${days} Tagen davor: ${head - phead >= 0 ? "+" : "−"}${fmt(Math.abs(head - phead), K.dec)} ${K.unit}${isSum ? "" : " im Schnitt"}.`);
    // letzte Einträge
    const entries = K.derived ? [] : K.list().slice(0, 12);
    const desc = (e) => key === "bp" ? `${fmt(e.v1)}/${fmt(e.v2)} mmHg${e.v3 ? ` · Puls ${fmt(e.v3)}` : ""}` : key === "run" ? `${fmt(e.v1, 1)} km · ${fmtPace(e.v1 ? e.v2 / e.v1 : null)} /km${e.v3 ? ` · ${fmt(e.v3)} bpm` : ""}` : key === "hrv" ? `${fmt(e.meta.rmssd)} ms` : `${fmt(K.val(e), K.dec)} ${K.unit}`;
    root.innerHTML = `
      <section class="d-hero" style="--c:${K.color}"><span class="l">${isSum ? `${K.agg === "sum" ? "Summe" : ""} letzte ${days} Tage` : `Ø letzte ${days} Tage`}</span>
        <span class="v">${head != null ? fmt(head, K.dec) : "–"}<small>${K.unit}</small></span>${phead != null && head != null && pvals.length ? delta(head - phead, K.dec, ` ${K.unit} ggü. davor`, K.better ?? 1) : ""}</section>
      <section class="seg rng">${RANGES.map(([l, n]) => `<button data-r="${n}" class="${days === n ? "on" : ""}">${l}</button>`).join("")}</section>
      <section class="card"><div id="dz">${F.zchart ? "" : chart(ser, { target, dec: K.dec, unit: K.unit, height: 210 })}</div></section>
      <section class="stats">${stat.map(([l, v]) => `<div><span class="l">${l}</span><b>${v}</b></div>`).join("")}</section>
      ${ins.length ? `<section class="card"><h2>Erkenntnisse</h2><ul class="ins">${ins.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></section>` : ""}
      ${entries.length ? `<section class="card"><div class="card-head"><h2>Letzte Einträge</h2><a class="small" href="#verlauf">Alle →</a></div><div class="list">${entries.map((e) => `<${key === "run" ? `a href="#run/${e.id}"` : "div"} class="li"><span><span class="t">${desc(e)}</span><br><span class="s">${dateDE(e.ts)} ${F.timeDE(e.ts)}${e.source && e.source !== "manual" ? " · " + esc(e.source) : ""}</span></span>${key === "run" ? `<span class="chev">›</span></a>` : "</div>"}`).join("")}</div></section>` : ""}
      ${K.add ? `<a class="fab" href="#q/${K.add}" aria-label="${K.title} eintragen">+</a>` : ""}`;
    if (F.zchart) F.zchart($("#dz", root), { panels: [{ title: K.title, unit: K.unit, target, zero: K.agg === "sum", height: 210, fmt: (v) => fmt(v, K.dec),
      series: ser.map((x) => ({ name: x.name, color: x.color, kind: x.bars ? "bars" : x.area ? "area" : "line", pts: x.pts })) }] });
    $$("[data-r]", root).forEach((b) => b.onclick = () => { F.state.drange = Number(b.dataset.r); F.render(); });
  } };

  /* ============ Schnell-Erfassen #q/<typ> (auch App-Kürzel) ============ */
  const Q = {
    weight: { title: "Gewicht", unit: "kg", step: 0.1, dec: 1, init: () => byType("weight")[0]?.v1 ?? 90, save: (v) => [{ type: "weight", ts: F.isoLocal(), v1: v }] },
    push: { title: "Liegestütze (ein Satz)", unit: "Wdh.", step: 1, dec: 0, init: () => 20, chips: [5, 10, 15, 20, 25, 30, 40, 50], save: (v) => [{ type: "pushups", ts: F.isoLocal(), v1: v, source: "quick", meta: { ex: "pushups", mode: "quick" } }] },
    hr: { title: "Ruhepuls (morgens)", unit: "bpm", step: 1, dec: 0, init: () => byType("hr").find((e) => e.v1 != null)?.v1 ?? 60, save: (v) => [{ type: "hr", ts: F.isoLocal(), v1: v, meta: { context: "ruhe" } }] },
    sleep: { title: "Schlaf letzte Nacht", unit: "h", step: 0.25, dec: 2, init: () => byType("sleep")[0]?.v1 ?? 7, save: (v) => [{ type: "sleep", ts: today() + "T07:00:00", v1: v }] },
    steps: { title: "Schritte heute", unit: "", step: 500, dec: 0, init: () => 8000, save: (v) => [{ type: "steps", ts: today() + "T12:00:00", v1: v }] },
  };
  F.ROUTES.q = { tab: "erfassen", title: (k) => (Q[k]?.title || F.QXT?.[k] || (k === "bp" ? "Blutdruck" : k === "run" ? "Lauf" : "Erfassen")), render: async (root, key) => {
    if (key === "train" || key === "bp" || key === "run") { F.state.openCard = key === "run" ? "activity" : key; location.replace("#erfassen"); return; }
    if (F.QX?.[key]) return F.QX[key](root);
    const C = Q[key]; if (!C) { location.replace("#erfassen"); return; }
    let v = Number(C.init());
    root.innerHTML = `<section class="q">
      <div class="q-val"><button class="q-btn" data-d="-1" aria-label="weniger">−</button><input id="qv" inputmode="decimal" value="${fmt(v, C.dec).replace(/\./g, "")}"><button class="q-btn" data-d="1" aria-label="mehr">+</button></div>
      <div class="q-unit">${C.unit}</div>
      ${C.chips ? `<div class="chips eq">${C.chips.map((c) => `<button class="chip" data-v="${c}">${c}</button>`).join("")}</div>` : ""}
      <button class="btn block big" id="qs">Speichern</button>
      <p class="small muted center">${key === "push" ? "Tipp: Mit dem Sensor-Trainer zählt das Handy automatisch – unter Erfassen." : key === "weight" ? "Am aussagekräftigsten: morgens nach dem Aufstehen, vor dem Frühstück." : ""}</p></section>`;
    const inp = $("#qv", root), read = () => Number(String(inp.value).replace(",", ".")) || 0, write = (x) => { v = Math.max(0, Math.round(x / C.step) * C.step); inp.value = fmt(v, C.dec).replace(/\./g, ""); };
    let hold; $$("[data-d]", root).forEach((b) => {
      const go = () => { write(read() + Number(b.dataset.d) * C.step); try { navigator.vibrate?.(5); } catch (e) {} };
      b.onpointerdown = () => { go(); hold = setTimeout(function rep() { go(); hold = setTimeout(rep, 70); }, 400); };
      b.onpointerup = b.onpointerleave = () => clearTimeout(hold);
    });
    $$("[data-v]", root).forEach((b) => b.onclick = () => write(Number(b.dataset.v)));
    if (key === "push") F.pushNote?.($("#qs", root));
    $("#qs", root).onclick = async () => { const x = read(); if (!x) return toast("Bitte einen Wert eingeben"); $("#qs", root).disabled = true; try { await F.addEntries(C.save(x)); } catch (e) { $("#qs", root).disabled = false; return toast(e.message, "err"); } try { navigator.vibrate?.([15, 40, 15]); } catch (e) {} toast(`${C.title}: ${fmt(x, C.dec)} ${C.unit} gespeichert ✓`); location.hash = "#heute"; };
  } };

  /* ============ Einstellungen: Tagesziele & Coach ============ */
  F.hook("training", async (el) => {
    const g = await goalsDaily(), c = { enabled: true, morning: "07:30", evening: "19:00", late: "21:00", ...((await F.kv()).coach || {}) };
    const num = (k, l, step = 1) => `<label>${l}<input name="${k}" type="number" inputmode="decimal" step="${step}" value="${esc(g[k])}"></label>`;
    el.innerHTML = `<details class="card" id="c-coach"><summary><span class="sum-l"><span class="ico">${F.ic("target")}</span><span><h3>Tagesziele & Coach</h3><span class="small muted">${fmt(g.pushups)} Liegestütze · ${fmt(g.activeMin)} Min. · ${c.enabled ? "Coach an" : "Coach aus"}</span></span></span></summary>
      <form id="dgForm"><div class="row">${num("pushups", "Liegestütze pro Tag")}${num("activeMin", "Bewegung (Min./Tag)")}</div>
        <div class="row">${num("steps", "Schritte pro Tag", 500)}${num("weeklyKm", "Laufen (km/Woche)")}</div>
        <div class="row">${num("weightTarget", "Zielgewicht (kg)", 0.1)}${num("sleepH", "Schlaf (Std.)", 0.25)}</div>
        <h3 style="margin-top:8px">Coach-Erinnerungen</h3>
        <label class="check"><input type="checkbox" name="enabled" ${c.enabled ? "checked" : ""}> Motivierende Push-Nachrichten</label>
        <div class="row"><label>Morgens (Gewicht)<input type="time" name="morning" value="${esc(c.morning)}"></label><label>Abends (Ziele)<input type="time" name="evening" value="${esc(c.evening)}"></label></div>
        <div class="row"><label>Letzte Erinnerung<input type="time" name="late" value="${esc(c.late)}"></label><label>Abend-Check-in<input type="time" name="moodTime" value="${esc(c.moodTime || "21:30")}"></label></div>
        <p class="small muted">Der Coach meldet sich nur, wenn etwas fehlt – z. B. „Noch 40 Liegestütze bis 100“ oder wenn deine Serie reißen würde. Voraussetzung: <a href="#benachrichtigungen">Benachrichtigungen</a> sind auf diesem Gerät erlaubt.</p>
        <button class="btn">Speichern</button></form></details>`;
    $("#dgForm", el).onsubmit = async (ev) => {
      ev.preventDefault(); const d = new FormData(ev.target), n = (k) => (d.get(k) === "" ? "" : Number(String(d.get(k)).replace(",", ".")));
      await F.kvSet("daily", { pushups: n("pushups"), activeMin: n("activeMin"), steps: n("steps"), weeklyKm: n("weeklyKm"), weightTarget: n("weightTarget"), sleepH: n("sleepH") });
      await F.kvSet("coach", { enabled: !!d.get("enabled"), morning: d.get("morning"), evening: d.get("evening"), late: d.get("late"), moodTime: d.get("moodTime") });
      F.state._daily = null; toast("✓ Tagesziele & Coach gespeichert"); F.render();
    };
    checkinCard(el, await F.kv());
  });

  function checkinCard(el, kv) {
    const on = checkOn(kv), hasSupps = ((kv.supps || F.DEF_SUPPS)?.groups || []).some((g) => g.items?.length);
    const row = ([k, n, s]) => `<label class="check"><input type="checkbox" name="${k}" ${on.includes(k) ? "checked" : ""}><span>${n}<br><span class="small muted">${k === "supps" && !hasSupps ? "zählt erst, wenn du Supplements eingerichtet hast" : s}</span></span></label>`;
    const names = CHECKS.filter((c) => on.includes(c[0])).map((c) => c[1]).join(" · ");
    el.insertAdjacentHTML("beforeend", `<details class="card" id="c-checkin"><summary><span class="sum-l"><span class="ico">${F.ic("target")}</span><span><h3>Check-in</h3><span class="small muted">${names || "ausgeschaltet"}</span></span></span></summary>
      <form id="ciForm"><p class="small muted" style="margin:0">Was angehakt ist, zählt für den Check-in-Ring und steht unter „Heute zu tun“.</p>
        ${CHECKS.filter((c) => CHECK_DEF.includes(c[0])).map(row).join("")}
        <h3 style="margin-top:8px">Zusätzlich möglich</h3>
        ${CHECKS.filter((c) => !CHECK_DEF.includes(c[0])).map(row).join("")}
        <p class="small muted">Gilt auch rückwirkend für Wochenringe und perfekte Tage. Ganz ohne Haken entfällt der Ring. Supplements bleiben zum Abhaken immer in der Liste. Einträge, XP und Wettbewerbe ändern sich nicht. Erinnerungen stellst du unter <a href="#benachrichtigungen">Benachrichtigungen</a> ein.</p>
        <div class="row"><button class="btn">Speichern</button><button class="btn ghost" type="button" id="ciDef">Standard</button></div></form></details>`);
    const save = async (v) => { try { await F.kvSet("checkin", v); } catch (e) { return toast("Konnte nicht speichern: " + e.message, "err"); } toast("✓ Check-in gespeichert"); F.render(); };
    $("#ciForm", el).onsubmit = (ev) => { ev.preventDefault(); const d = new FormData(ev.target); save({ items: CHECKS.map((c) => c[0]).filter((k) => d.has(k)) }); };
    $("#ciDef", el).onclick = () => save({});
  }

  F.hook("startseite", async (el) => {
    const hide = homeHide(await F.kv());
    el.innerHTML = `<details class="card" id="c-home"><summary><span class="sum-l"><span class="ico">${F.ic("sliders")}</span><span><h3>Startseite anpassen</h3><span class="small muted">${hide.length ? `${homeKeys.length - hide.length} von ${homeKeys.length} sichtbar` : "alles sichtbar"}</span></span></span></summary>
      <form id="homeForm"><p class="small muted" style="margin:0">Angehakt heißt: steht auf „Heute“. Ausblenden löscht nichts, und Serien, XP und Erinnerungen laufen weiter.</p>
        ${HOME.map(([h, L]) => `<h3>${h}</h3><div class="homegrid">${L.map(([k, n]) => `<label class="check"><input type="checkbox" name="${k}" ${hide.includes(k) ? "" : "checked"}><span>${n}</span></label>`).join("")}</div>`).join("")}
        <p class="small muted">Manche Bereiche erscheinen erst, wenn du sie nutzt, zum Beispiel Fasten oder Laufplan. Verletzungen und ein laufendes Training siehst du immer.</p>
        <div class="row"><button class="btn">Speichern</button><button class="btn ghost" type="button" id="homeDef">Alles zeigen</button></div></form></details>`;
    const save = async (h) => { try { await F.kvSet("home", { hide: h }); } catch (e) { return toast("Konnte nicht speichern: " + e.message, "err"); } homeMark(h); toast("✓ Startseite gespeichert"); F.render(); };
    $("#homeForm", el).onsubmit = (ev) => { ev.preventDefault(); const d = new FormData(ev.target); save(homeKeys.filter((k) => !d.has(k))); };
    $("#homeDef", el).onclick = () => save([]);
  });

  /* ============ Ziehen zum Aktualisieren ============ */
  let y0 = null, pulling = false;
  const ind = document.createElement("div"); ind.className = "ptr"; ind.innerHTML = `<svg viewBox="0 0 24 24"><path d="M20 12a8 8 0 1 1-2.3-5.6M20 4v5h-5"/></svg>`; document.body.appendChild(ind);
  addEventListener("touchstart", (e) => { if (scrollY <= 0 && F.state.logged && !document.querySelector(".counter")) { y0 = e.touches[0].clientY; pulling = true; } }, { passive: true });
  addEventListener("touchmove", (e) => { if (!pulling || y0 == null) return; const dy = Math.min(120, e.touches[0].clientY - y0); if (dy > 0) { ind.style.transform = `translate(-50%, ${dy - 40}px) rotate(${dy * 3}deg)`; ind.style.opacity = Math.min(1, dy / 80); } }, { passive: true });
  addEventListener("touchend", async (e) => {
    if (!pulling || y0 == null) return; const dy = e.changedTouches[0].clientY - y0; pulling = false; y0 = null;
    if (dy > 90) { ind.classList.add("spin"); try { navigator.vibrate?.(10); await F.api("strava_sync", {}).catch(() => {}); await F.loadData(); F.render(); toast("Aktualisiert ✓"); } finally { ind.classList.remove("spin"); } }
    ind.style.transform = ""; ind.style.opacity = 0;
  });
})();
