/* Todorotech Fit – Intervallfasten & Mahlzeiten
   Mahlzeiten (Typ "meal") und ausdrückliche Fasten-Starts (Typ "fast") ergeben die Fastenphasen.
   Einstellungen im Speicher "fasting"; Erinnerungen verschickt der Server (fasting_messages). */
(() => {
  const F = window.FIT; if (!F) return;
  const { api, esc, fmt, toast, isoLocal, dayKey, today, addDays, dateDE } = F;
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const E = () => F.state.entries || [];
  const pad = (n) => String(n).padStart(2, "0");

  const KIND = { frueh: ["Frühstück", "sunrise"], mittag: ["Mittagessen", "sun"], abend: ["Abendessen", "moon"], snack: ["Snack", "apple"] };
  const KI = (k) => F.ic(KIND[k]?.[1] || "utensils");
  const METHODS = [
    ["12:12", "12:12", "Sanfter Einstieg", 12, "08:00", "20:00"],
    ["14:10", "14:10", "Leicht", 14, "09:00", "19:00"],
    ["16:8", "16:8", "Der Klassiker", 16, "12:00", "20:00"],
    ["18:6", "18:6", "Fortgeschritten", 18, "13:00", "19:00"],
    ["20:4", "20:4", "Warrior", 20, "15:00", "19:00"],
    ["omad", "OMAD", "Eine Mahlzeit am Tag", 23, "18:00", "19:00"],
    ["abend20", "Abends ab 20 Uhr", "Nur Abendessen", 22, "20:00", "22:00"],
    ["5:2", "5:2", "2 Tage ~500 kcal", 0, "", ""],
    ["custom", "Individuell", "Eigenes Fenster", 0, "", ""],
  ];
  const DAYS = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"];
  const DEF = { active: false, method: "16:8", start: "12:00", end: "20:00", target: 16, days: [1, 2, 3, 4, 5, 6, 7], fastDays: [1, 4], kcal: 500, remind: { open: true, closeSoon: true, close: false, goal: true, milestones: true } };

  const mins = (hm) => { const [h, m] = String(hm || "0:0").split(":").map(Number); return h * 60 + (m || 0); };
  const windowH = (c) => { let d = mins(c.end) - mins(c.start); if (d <= 0) d += 1440; return d / 60; };
  const targetOf = (c) => c.method === "5:2" ? 0 : c.method === "custom" ? Math.round((24 - windowH(c)) * 2) / 2 : (METHODS.find((m) => m[0] === c.method)?.[3] || 16);
  const hm = (h) => `${Math.floor(h)}:${pad(Math.floor((h % 1) * 60))}`;
  const dur = (h) => h >= 1 ? `${Math.floor(h)} h ${pad(Math.round((h % 1) * 60))} min` : `${Math.round(h * 60)} min`;
  const t = (e) => new Date(e.ts).getTime();
  async function cfg() { const kv = await F.kv(); return { ...DEF, ...(kv.fasting || {}), remind: { ...DEF.remind, ...(kv.fasting?.remind || {}) } }; }

  /* ---------- Auswertung ---------- */
  const marks = () => E().filter((e) => e.type === "meal" || e.type === "fast").sort((a, b) => t(a) - t(b));
  function analyse(c) {
    const M = marks(), last = M[M.length - 1] || null;
    const since = last ? (Date.now() - t(last)) / 36e5 : null;
    // abgeschlossene Fastenphasen: Abstand zur nächsten Mahlzeit
    const periods = [];
    for (let i = 1; i < M.length; i++) if (M[i].type === "meal") { const h = (t(M[i]) - t(M[i - 1])) / 36e5; if (h >= 8) periods.push({ end: M[i], start: M[i - 1], h, day: dayKey(M[i].ts) }); }
    const byDay = new Map(); periods.forEach((p) => { if (!byDay.has(p.day) || byDay.get(p.day).h < p.h) byDay.set(p.day, p); });
    const tgt = targetOf(c) || 16, d14 = [...Array(14)].map((_, i) => addDays(today(), -13 + i));
    const vals = d14.map((d) => byDay.get(d)?.h || 0), done = vals.filter((v) => v > 0);
    let streak = 0; for (let i = d14.length - 1; i >= 0; i--) { if ((vals[i] || 0) >= tgt - 0.25) streak++; else if (i === d14.length - 1) continue; else break; }
    return { M, last, since, periods, byDay, d14, vals, tgt, streak,
      avg: done.length ? done.reduce((s, v) => s + v, 0) / done.length : 0, hits: vals.filter((v) => v >= tgt - 0.25).length,
      longest: periods.reduce((m, p) => Math.max(m, p.h), 0) };
  }
  // Wo stehen wir gerade? (Essensfenster offen/zu, Countdown)
  function windowState(c, now = new Date()) {
    if (c.method === "5:2") { const dow = ((now.getDay() + 6) % 7) + 1; return { fastDay: c.fastDays.includes(dow) }; }
    const n = now.getHours() * 60 + now.getMinutes(), s = mins(c.start), e = mins(c.end);
    const open = s < e ? n >= s && n < e : n >= s || n < e;
    const until = (x) => { let d = x - n; if (d <= 0) d += 1440; return d / 60; };
    return { open, toOpen: until(s), toClose: until(e) };
  }
  const PHASES = [[0, "Verdauung", "Der Körper verarbeitet die letzte Mahlzeit."], [4, "Blutzucker sinkt", "Insulin geht zurück, der Körper greift auf Speicher zurück."],
    [12, "Fettstoffwechsel", "Der Anteil der Fettverbrennung steigt deutlich."], [16, "Tiefe Fastenphase", "Ketonkörper steigen – viele berichten von klarem Kopf."],
    [24, "Langes Fasten", "Über 24 Stunden nur mit Erfahrung und gut trinken – im Zweifel ärztlich abklären."]];
  const phase = (h) => [...PHASES].reverse().find((p) => h >= p[0]);

  const ring = (p, big) => { const r = big ? 92 : 30, c = 2 * Math.PI * r, w = big ? 14 : 7, s = (r + w) * 2;
    return `<svg viewBox="0 0 ${s} ${s}" class="fring" width="${s}" height="${s}" aria-hidden="true"><circle cx="${s / 2}" cy="${s / 2}" r="${r}" fill="none" stroke="currentColor" stroke-opacity=".12" stroke-width="${w}"/>
      <circle cx="${s / 2}" cy="${s / 2}" r="${r}" fill="none" stroke="var(--accent)" stroke-width="${w}" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - Math.min(1, Math.max(0, p)))}" transform="rotate(-90 ${s / 2} ${s / 2})" class="fring-p"/></svg>`; };
  const kindAt = (h) => h < 11 ? "frueh" : h < 16 ? "mittag" : h < 22 ? "abend" : "snack";
  const kindNow = () => kindAt(new Date().getHours());
  const tiles = (attr, on) => `<div class="fmeals">${Object.entries(KIND).map(([k, [l]]) => `<button type="button" class="fmeal ${k === on ? "on" : ""}" data-${attr}="${k}"><span>${KI(k)}</span>${l}</button>`).join("")}</div>`;
  const loc = (e) => isoLocal(new Date(e.ts)), hhmm = (e) => loc(e).slice(11, 16); // Ortszeit, auch bei Einträgen in UTC
  const mealRow = (e) => { const own = !e.queued, txt = `<span class="t">${KIND[e.meta?.kind]?.[0] || "Mahlzeit"} · ${hhmm(e)}</span>${e.note ? `<br><span class="s">${esc(e.note)}</span>` : ""}`;
    return `<div class="li">${own ? `<button type="button" class="fedit" data-fedit="${e.id}" aria-label="${KIND[e.meta?.kind]?.[0] || "Mahlzeit"} ${hhmm(e)} ändern"><span>${txt}</span><span class="small muted">Ändern</span></button>` : `<span>${txt}</span>`}<button class="x" data-fdel="${e.id}" aria-label="Löschen">✕</button></div>`; };

  async function logMeal(kind, ts, note) {
    await F.addEntries([{ type: "meal", ts: ts || isoLocal(), v1: 1, note: note || null, source: "manual", meta: { kind } }]);
    F.vibrate?.(20); toast(`${KIND[kind][0]} eingetragen ✓`, "ok");
  }
  F.logMeal = logMeal;

  /* ---------- Seite #fasten ---------- */
  F.ROUTES.fasten = { tab: "heute", title: () => "Fasten & Mahlzeiten", render: async (root) => {
    const c = await cfg(), A = analyse(c), W = windowState(c);
    const tgt = targetOf(c), is52 = c.method === "5:2";
    const todayMeals = E().filter((e) => e.type === "meal" && dayKey(e.ts) === today()).sort((a, b) => t(a) - t(b));
    const yest = addDays(today(), -1), yMeals = E().filter((e) => e.type === "meal" && dayKey(e.ts) === yest).sort((a, b) => t(a) - t(b));
    const lastMeal = [...A.M].reverse().find((e) => e.type === "meal");
    const goalAt = A.last && tgt ? new Date(t(A.last) + tgt * 36e5) : null;
    const status = !c.active ? `<span class="pill">Fasten-Plan aus</span>` : is52 ? `<span class="pill ${W.fastDay ? "warn" : "ok"}">${W.fastDay ? `Heute Fastentag · ~${c.kcal} kcal` : "Heute normaler Esstag"}</span>`
      : W.open ? `<span class="pill ok">Essensfenster offen · noch ${hm(W.toClose)} h</span>` : `<span class="pill warn">Fastenzeit · Fenster öffnet in ${hm(W.toOpen)} h</span>`;
    const metrics = (() => { const ws = E().filter((e) => e.type === "weight").sort((a, b) => t(a) - t(b)); if (!c.since || ws.length < 2) return "";
      const first = ws.find((e) => dayKey(e.ts) >= c.since), lastW = ws[ws.length - 1]; if (!first || first === lastW) return "";
      const d = lastW.v1 - first.v1; return `<div class="fst"><b>${d > 0 ? "+" : ""}${fmt(d, 1)} kg</b><span>Gewicht seit Planstart</span></div>`; })();

    root.innerHTML = `
      <section class="card fhero">
        <div class="fhero-ring">${ring(A.since != null && tgt ? A.since / tgt : 0, true)}
          <div class="fhero-c"><span class="small muted">${A.since == null ? "noch keine Mahlzeit" : A.last.type === "fast" ? "gefastet seit Start" : "seit letzter Mahlzeit"}</span>
            <b id="fTimer">${A.since == null ? "–" : "0:00:00"}</b><span class="small muted">${tgt ? `Ziel ${fmt(tgt, 1)} h${goalAt && goalAt > Date.now() ? ` · um ${pad(goalAt.getHours())}:${pad(goalAt.getMinutes())}` : A.since >= tgt ? " · erreicht 🎉" : ""}` : ""}</span></div></div>
        <div class="center">${status}</div>
        ${A.since != null ? (() => { const p = phase(A.since); return `<p class="small center fphase"><b>${p[1]}</b> – ${p[2]}</p>`; })() : ""}
      </section>

      <section class="card">
        <div id="fNow">
          <h2>Ich esse jetzt</h2>
          ${tiles("meal", kindNow())}
          ${c.active && !is52 && !W.open ? `<p class="small muted" style="margin:10px 0 0">Gerade ist Fastenzeit. Du kannst trotzdem eintragen – ehrliche Daten helfen dir mehr als ein perfekter Streak.</p>` : ""}
          <div class="btns" style="margin-top:12px"><button class="btn ghost" id="fStart">Fertig gegessen – Fasten startet jetzt</button></div>
          <button type="button" class="flate-row" id="fLateOpen">${F.ic("plus")}<span><b>Mahlzeit nachtragen</b><span class="small muted">Vergessen? Zeit selbst wählen</span></span><span class="chev" aria-hidden="true">›</span></button>
        </div>
        <form id="fLate" class="flate" hidden>
          <h2 id="fLateT">Mahlzeit nachtragen</h2>
          ${tiles("lk", "")}
          <div id="fQuick"><p class="small muted">Wann war das?</p>
            <div class="chips eq"><button type="button" class="chip" data-ago="30">vor 30 Min.</button><button type="button" class="chip" data-ago="60">vor 1 Std.</button><button type="button" class="chip" data-ago="120">vor 2 Std.</button><button type="button" class="chip" data-ago="y">Gestern</button></div></div>
          <div class="flate-2"><label>Tag<input type="date" name="day" max="${today()}" required></label><label>Uhrzeit<input type="time" name="time" required></label></div>
          <label>Notiz (freiwillig)<input name="note" maxlength="200" placeholder="z. B. Haferflocken, Salat …"></label>
          <button class="btn block" id="fLateGo">Speichern</button>
          <button type="button" class="btn ghost block" id="fLateX">Abbrechen</button>
        </form>
        ${todayMeals.length ? `${yMeals.length ? `<p class="small muted fday">Heute</p>` : ""}<div class="list"${yMeals.length ? "" : ` style="margin-top:12px"`}>${todayMeals.map(mealRow).join("")}</div>`
          : `<p class="small muted" style="margin:12px 0 0">Heute noch nichts eingetragen.${lastMeal && !yMeals.length ? ` Letzte Mahlzeit: ${dateDE(lastMeal.ts)}, ${hhmm(lastMeal)} Uhr.` : ""}</p>`}
        ${yMeals.length ? `<p class="small muted fday">Gestern</p><div class="list">${yMeals.map(mealRow).join("")}</div>` : ""}
      </section>

      <section class="card">
        <h2>Ergebnisse · 14 Tage</h2>
        <div class="fstats">
          <div class="fst"><b>${A.avg ? fmt(A.avg, 1) + " h" : "–"}</b><span>Ø Fastenzeit</span></div>
          <div class="fst"><b>${A.hits}/14</b><span>Ziel erreicht</span></div>
          <div class="fst"><b>${A.longest ? fmt(A.longest, 1) + " h" : "–"}</b><span>Längste Phase</span></div>
          <div class="fst"><b>${A.streak} ${A.streak === 1 ? "Tag" : "Tage"}</b><span>Serie</span></div>${metrics}
        </div>
        ${bars(A)}
        <h3 style="margin:18px 0 6px">Wann du gegessen hast</h3>
        ${timeline(c)}
      </section>

      <section class="card" id="fCfg">
        <h2>Methode & Erinnerungen</h2>
        <label class="li" style="padding:0 0 12px"><span><b>Fasten-Plan aktiv</b><br><span class="small muted">Status, Ziel und Erinnerungen nach deiner Methode</span></span><input type="checkbox" id="fOn" ${c.active ? "checked" : ""} style="width:auto"></label>
        <div class="fmeth">${METHODS.map(([k, l, d]) => `<button class="${c.method === k ? "on" : ""}" data-m="${k}"><b>${esc(l)}</b><span>${esc(d)}</span></button>`).join("")}</div>
        <div id="fWin" ${is52 ? "hidden" : ""}>
          <div class="row" style="gap:10px;margin-top:12px"><label style="flex:1">Essensfenster ab<input type="time" id="fS" value="${esc(c.start)}"></label><label style="flex:1">bis<input type="time" id="fE" value="${esc(c.end)}"></label></div>
          <p class="small muted" id="fInfo" style="margin:6px 0 0"></p>
          <div class="fdays" style="margin-top:10px">${DAYS.map((d, i) => `<button class="chip ${c.days.includes(i + 1) ? "on" : ""}" data-d="${i + 1}">${d}</button>`).join("")}</div>
        </div>
        <div id="f52" ${is52 ? "" : "hidden"}>
          <p class="small muted" style="margin:12px 0 6px">An zwei nicht aufeinanderfolgenden Tagen nur rund 500–600 kcal, an den anderen normal essen.</p>
          <div class="fdays">${DAYS.map((d, i) => `<button class="chip ${c.fastDays.includes(i + 1) ? "on" : ""}" data-fd="${i + 1}">${d}</button>`).join("")}</div>
          <label style="margin-top:10px">Kalorien am Fastentag<input type="number" id="fK" min="300" max="1000" step="50" value="${c.kcal}"></label>
        </div>
        <h3 style="margin:16px 0 4px">Erinnerungen (Push)</h3>
        <div class="list">
          ${[["open", "Essensfenster öffnet", "mit Knopf „Mahlzeit eingetragen“"], ["closeSoon", "30 Min. vor Fensterende", "letzte Chance zu essen"], ["close", "Fastenzeit beginnt", "zum Fensterende"], ["goal", "Fastenziel erreicht", "wenn deine Stunden voll sind"], ["milestones", "Meilensteine & Rekorde", "Lob nach 3, 6, 12, 18 … Stunden und bei neuem Rekord"]]
            .map(([k, l, s]) => `<label class="li"><span>${l}<br><span class="s">${s}</span></span><input type="checkbox" data-r="${k}" ${c.remind[k] ? "checked" : ""} style="width:auto"></label>`).join("")}
        </div>
        <div id="fPush"></div>
        <div class="btns" style="margin-top:14px"><button class="btn block" id="fSave">Speichern</button></div>
        <p class="small muted" style="margin-top:12px">Hinweis: Fasten ist nicht für alle geeignet – etwa in Schwangerschaft und Stillzeit, bei Diabetes mit Medikamenten, Untergewicht oder einer Essstörung in der Vorgeschichte. Im Zweifel vorher ärztlich abklären. Während der Fastenzeit viel trinken; Wasser, ungesüßter Tee und schwarzer Kaffee sind erlaubt.</p>
      </section>`;

    // Live-Timer
    if (A.last) { const el = $("#fTimer", root), base = t(A.last);
      const tick = () => { if (!el.isConnected) return clearInterval(iv); const s = Math.max(0, Math.floor((Date.now() - base) / 1000)); el.textContent = `${Math.floor(s / 3600)}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`; };
      const iv = setInterval(tick, 1000); tick(); }

    $$("[data-meal]", root).forEach((b) => b.onclick = async () => { b.disabled = true; try { await logMeal(b.dataset.meal); F.render(); } catch (e) { toast(e.message, "err"); b.disabled = false; } });
    $("#fStart", root).onclick = async () => { await F.addEntries([{ type: "fast", ts: isoLocal(), v1: 1, source: "manual", meta: { method: c.method, target: tgt } }]); toast("Fasten läuft ⏱️", "ok"); F.render(); };
    // Nachtragen und Ändern teilen sich ein Formular
    const lf = $("#fLate", root), L = { kind: "", picked: false, id: null };
    const lDate = () => new Date(`${lf.day.value}T${lf.time.value}`);
    const lShow = () => { $$("[data-lk]", lf).forEach((x) => { x.classList.toggle("on", x.dataset.lk === L.kind); x.setAttribute("aria-pressed", x.dataset.lk === L.kind); });
      const d = lf.day.value, w = d === today() ? "um" : d === yest ? "gestern um" : d ? `am ${dateDE(d).slice(0, 6)} um` : "";
      $("#fLateGo", lf).textContent = d && lf.time.value ? `${KIND[L.kind][0]} ${w} ${lf.time.value} speichern` : "Speichern"; };
    const lSet = (d) => { const iso = isoLocal(d); lf.day.value = iso.slice(0, 10); lf.time.value = iso.slice(11, 16); };
    const lGuess = () => { if (!L.picked && lf.time.value) L.kind = kindAt(+lf.time.value.slice(0, 2)); };
    const lChip = (b) => $$("[data-ago]", lf).forEach((x) => x.classList.toggle("on", x === b));
    const lOpen = (e) => { L.id = e ? e.id : null; L.picked = !!e; lf.note.value = e?.note || "";
      if (e) { lf.day.value = loc(e).slice(0, 10); lf.time.value = hhmm(e); L.kind = KIND[e.meta?.kind] ? e.meta.kind : kindAt(+hhmm(e).slice(0, 2)); lChip(null); }
      else { lSet(new Date(Date.now() - 36e5)); lGuess(); lChip($("[data-ago='60']", lf)); }
      $("#fLateT", lf).textContent = e ? "Mahlzeit ändern" : "Mahlzeit nachtragen"; $("#fQuick", lf).hidden = !!e;
      lShow(); $("#fNow", root).hidden = true; lf.hidden = false; lf.scrollIntoView({ block: "start" }); };
    $("#fLateOpen", root).onclick = () => lOpen(null);
    $("#fLateX", root).onclick = () => { lf.hidden = true; $("#fNow", root).hidden = false; };
    $$("[data-fedit]", root).forEach((b) => b.onclick = () => { const e = E().find((x) => String(x.id) === b.dataset.fedit); if (e) lOpen(e); });
    $$("[data-lk]", lf).forEach((b) => b.onclick = () => { L.kind = b.dataset.lk; L.picked = true; lShow(); });
    $$("[data-ago]", lf).forEach((b) => b.onclick = () => { if (b.dataset.ago === "y") lf.day.value = yest; else lSet(new Date(Date.now() - b.dataset.ago * 6e4)); lChip(b); lGuess(); lShow(); });
    lf.day.oninput = lf.time.oninput = () => { lChip(null); lGuess(); lShow(); };
    lf.onsubmit = async (ev) => { ev.preventDefault(); const d = lDate(), go = $("#fLateGo", lf);
      if (isNaN(d)) return toast("Bitte Tag und Uhrzeit wählen.", "err");
      if (d > Date.now() + 6e4) return toast("Der Zeitpunkt liegt in der Zukunft.", "err");
      go.disabled = true;
      try {
        if (L.id) { await api("meal_update", { id: L.id, ts: isoLocal(d), kind: L.kind, note: lf.note.value.trim() }); await F.loadData(); toast("Mahlzeit geändert ✓", "ok"); }
        else await logMeal(L.kind, isoLocal(d), lf.note.value.trim());
        F.render();
      } catch (e) { toast(e instanceof TypeError ? "Keine Verbindung – bitte später noch einmal versuchen." : e.message, "err"); go.disabled = false; } };
    $$("[data-fdel]", root).forEach((b) => b.onclick = async () => { if (!confirm("Mahlzeit löschen?")) return; await api("entries_delete", { id: b.dataset.fdel }); await F.loadData(); F.render(); });

    // Einstellungen
    const st = JSON.parse(JSON.stringify(c));
    const info = () => { if (st.method === "5:2") return; const w = windowH(st); $("#fInfo", root).textContent = `Essensfenster ${fmt(w, 1)} h · Fastenzeit ${fmt(24 - w, 1)} h${24 - w > 23 ? " – sehr lang, bitte vorsichtig" : ""}`; };
    $$("[data-m]", root).forEach((b) => b.onclick = () => {
      st.method = b.dataset.m; $$("[data-m]", root).forEach((x) => x.classList.toggle("on", x === b));
      const m = METHODS.find((x) => x[0] === st.method); if (m[4]) { st.start = m[4]; st.end = m[5]; $("#fS", root).value = m[4]; $("#fE", root).value = m[5]; }
      $("#fWin", root).hidden = st.method === "5:2"; $("#f52", root).hidden = st.method !== "5:2"; info(); });
    ["#fS", "#fE"].forEach((s) => $(s, root).oninput = () => { st.start = $("#fS", root).value; st.end = $("#fE", root).value;
      const m = METHODS.find((x) => x[0] === st.method); if (m && m[4] && (m[4] !== st.start || m[5] !== st.end) && st.method !== "custom") {
        // Fenster verschoben: bei gleicher Länge bleibt die Methode, sonst „Individuell“
        if (Math.abs(windowH(st) - (24 - m[3])) > 0.01) { st.method = "custom"; $$("[data-m]", root).forEach((x) => x.classList.toggle("on", x.dataset.m === "custom")); } }
      info(); });
    $$("[data-d]", root).forEach((b) => b.onclick = () => { const d = +b.dataset.d; st.days = st.days.includes(d) ? st.days.filter((x) => x !== d) : [...st.days, d].sort(); b.classList.toggle("on"); });
    $$("[data-fd]", root).forEach((b) => b.onclick = () => { const d = +b.dataset.fd; st.fastDays = st.fastDays.includes(d) ? st.fastDays.filter((x) => x !== d) : [...st.fastDays, d].sort(); b.classList.toggle("on"); });
    $$("[data-r]", root).forEach((i) => i.onchange = () => { st.remind[i.dataset.r] = i.checked; });
    $("#fOn", root).onchange = (e) => { st.active = e.target.checked; };
    info();
    const perm = "Notification" in window ? Notification.permission : "na";
    if (perm !== "granted") $("#fPush", root).innerHTML = `<p class="hint" style="margin-top:10px">Damit Erinnerungen ankommen, Benachrichtigungen erlauben. <button class="btn small" id="fPushOn" style="margin-top:8px">Benachrichtigungen aktivieren</button></p>`;
    $("#fPushOn", root) && ($("#fPushOn", root).onclick = async () => { try { await F.enablePush(); toast("Benachrichtigungen aktiv ✓", "ok"); $("#fPush", root).innerHTML = ""; } catch (e) { toast(e.message, "err"); } });
    $("#fSave", root).onclick = async () => {
      if (st.method === "5:2" && st.fastDays.length !== 2) return toast("Bitte genau zwei Fastentage wählen.", "err");
      if (st.method !== "5:2" && !st.days.length) return toast("Bitte mindestens einen Tag wählen.", "err");
      st.target = targetOf(st); if (st.active && !c.active) st.since = today();
      await F.kvSet("fasting", st); toast(st.active ? `Fasten-Plan ${METHODS.find((m) => m[0] === st.method)[1]} gespeichert ✓` : "Gespeichert ✓", "ok"); F.render(); };
  } };

  // Balken: tägliche Fastenzeit vs. Ziel
  function bars(A) {
    const W = 320, H = 120, bw = W / 14, max = Math.max(A.tgt + 4, ...A.vals, 1);
    const y = (v) => H - (v / max) * H;
    return `<svg viewBox="0 0 ${W} ${H + 18}" class="fbars" role="img" aria-label="Fastenstunden der letzten 14 Tage">
      <line x1="0" x2="${W}" y1="${y(A.tgt)}" y2="${y(A.tgt)}" stroke="var(--accent)" stroke-dasharray="4 4" stroke-opacity=".7"/>
      <text x="${W - 2}" y="${y(A.tgt) - 4}" text-anchor="end" class="fbt">${fmt(A.tgt, 1)} h</text>
      ${A.vals.map((v, i) => `<rect x="${i * bw + 3}" y="${y(v)}" width="${bw - 6}" height="${H - y(v)}" rx="3" fill="${v >= A.tgt - 0.25 ? "var(--accent)" : "currentColor"}" fill-opacity="${v >= A.tgt - 0.25 ? 1 : 0.3}"><title>${dateDE(A.d14[i])}: ${v ? fmt(v, 1) + " h" : "keine Daten"}</title></rect>
        <text x="${i * bw + bw / 2}" y="${H + 14}" text-anchor="middle" class="fbt">${["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"][new Date(A.d14[i] + "T12:00").getDay()]}</text>`).join("")}</svg>
      ${A.vals.every((v) => !v) ? `<p class="small muted">Trage ein paar Tage lang deine Mahlzeiten ein – dann erscheinen hier deine Fastenphasen.</p>` : ""}`;
  }
  // Zeitleiste: Mahlzeiten der letzten 7 Tage auf 0–24 Uhr, Essensfenster hinterlegt
  function timeline(c) {
    const days = [...Array(7)].map((_, i) => addDays(today(), -6 + i)), meals = E().filter((e) => e.type === "meal");
    const x = (m) => (m / 1440) * 100, s = mins(c.start), e = mins(c.end), win = c.method !== "5:2" && c.start && c.end;
    const band = win ? (s < e ? `<i class="fwin" style="left:${x(s)}%;width:${x(e - s)}%"></i>` : `<i class="fwin" style="left:${x(s)}%;width:${100 - x(s)}%"></i><i class="fwin" style="left:0;width:${x(e)}%"></i>`) : "";
    return `<div class="ftl">${days.map((d) => `<div class="ftl-r"><span class="ftl-d">${["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"][new Date(d + "T12:00").getDay()]}</span><div class="ftl-b">${band}${meals.filter((m) => dayKey(m.ts) === d).map((m) => { const dt = new Date(m.ts);
      return `<b class="fdot" style="left:${x(dt.getHours() * 60 + dt.getMinutes())}%" title="${KIND[m.meta?.kind]?.[0] || "Mahlzeit"} ${pad(dt.getHours())}:${pad(dt.getMinutes())}">${KI(m.meta?.kind)}</b>`; }).join("")}</div></div>`).join("")}
      <div class="ftl-r"><span></span><div class="ftl-ax"><span>0</span><span>6</span><span>12</span><span>18</span><span>24</span></div></div></div>`;
  }

  /* ---------- Heute: kompakte Karte ---------- */
  F.hook("heute-mid", async (el) => {
    const c = await cfg(); const A = analyse(c);
    if (!c.active && !A.M.length) return;
    const tgt = targetOf(c), W = windowState(c), is52 = c.method === "5:2";
    const sub = !c.active ? "Mahlzeiten-Tracking" : is52 ? (W.fastDay ? `Fastentag · ~${c.kcal} kcal` : "normaler Esstag (5:2)") : W.open ? `Fenster offen · noch ${hm(W.toClose)} h` : `Fenster öffnet in ${hm(W.toOpen)} h`;
    el.insertAdjacentHTML("beforeend", `<section class="card fmini"><a href="#fasten" class="fmini-l">${ring(A.since != null && tgt ? A.since / tgt : 0)}
      <span><b>${A.since != null ? dur(A.since) : "–"}</b><span class="small muted">${A.since != null ? "gefastet · " : ""}${sub}</span></span></a>
      <button class="btn small" id="fMiniEat">Ich esse</button></section>`);
    $("#fMiniEat", el).onclick = async (ev) => { ev.preventDefault(); try { await logMeal(kindNow()); F.render(); } catch (e) { toast(e.message, "err"); } };
  });

  /* ---------- Analyse-Ansicht ---------- */
  F.VIEWS.fasten = { label: "Fasten", render: async (root) => { const c = await cfg(), A = analyse(c);
    root.innerHTML = `<section class="card"><h2>Fasten · 14 Tage</h2><div class="fstats"><div class="fst"><b>${A.avg ? fmt(A.avg, 1) + " h" : "–"}</b><span>Ø Fastenzeit</span></div><div class="fst"><b>${A.hits}/14</b><span>Ziel ${fmt(A.tgt, 1)} h erreicht</span></div></div>${bars(A)}<h3 style="margin:18px 0 6px">Mahlzeiten</h3>${timeline(c)}<a class="btn ghost small" href="#fasten" style="margin-top:12px">Zum Fasten-Tracker</a></section>`; } };
})();
