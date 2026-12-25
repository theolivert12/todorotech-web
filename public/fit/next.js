/* Todorotech Fit – Next Level
   Supplement-Stack · Kraft-Logger · Kopf & Erholung · XP/Level/Challenges/Rückblick · Laufplan */
(() => {
  "use strict";
  const F = window.FIT; if (!F) return;
  const { $, $$, esc, fmt, pad, toast, dayKey, today, addDays, dateDE, chart, dailyAgg, ema, tsNum, isRun, byType } = F;
  const E = () => F.state.entries;
  const kv = () => F.kv(), kvSet = (k, v) => F.kvSet(k, v);
  const iso = () => F.isoLocal();
  const avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
  const vib = (p) => { try { navigator.vibrate?.(p); } catch (e) {} };
  const uid = () => Math.random().toString(36).slice(2, 9);
  const hms = (s) => { s = Math.round(s); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60; return h ? `${h}:${pad(m)}:${pad(x)}` : `${m}:${pad(x)}`; };
  const pace = (secPerKm) => secPerKm ? `${Math.floor(secPerKm / 60)}:${pad(Math.round(secPerKm % 60) % 60)}` : "–";
  F.QX = F.QX || {}; F.QXT = F.QXT || {};

  /* =====================================================================
     1) SUPPLEMENT-STACK
     ===================================================================== */
  const DEF_SUPPS = { groups: [
    { id: "morning", name: "Frühstück", remind: "10:00", items: [{ name: "Vitamin D" }, { name: "Omega-3" }, { name: "Kreatin" }] },
    { id: "evening", name: "Abend", remind: "21:00", items: [{ name: "Magnesium" }, { name: "Zink" }] }] };
  F.DEF_SUPPS = DEF_SUPPS;
  async function supps() { return (await kv()).supps || DEF_SUPPS; }
  const suppEntry = (gid, day) => E().find((e) => e.type === "supp" && e.meta?.group === gid && dayKey(e.ts) === day);
  function suppStreak(gid) { let n = 0, d = today(); if (!suppEntry(gid, d)) d = addDays(d, -1); while (suppEntry(gid, d)) { n++; d = addDays(d, -1); } return n; }
  function stockLeft(it, gid) {
    if (it.stock == null || it.stock === "" || !it.stockDate) return null;
    const taken = new Set(E().filter((e) => e.type === "supp" && e.meta?.group === gid && dayKey(e.ts) >= it.stockDate).map((e) => dayKey(e.ts))).size;
    const left = Number(it.stock) - taken * (Number(it.perDay) || 1);
    return { left, days: Math.floor(left / (Number(it.perDay) || 1)) };
  }
  async function toggleSupp(g) {
    const t = today(), ex = suppEntry(g.id, t);
    if (ex) { await F.api("entries_delete", { id: ex.id }); await F.loadData(); toast(`${g.name}: zurückgenommen`); }
    else {
      const r = await F.addEntries([{ type: "supp", ts: iso(), v1: 1, ext_id: `supp:${g.id}:${t}`, meta: { group: g.id, groupName: g.name, items: g.items.map((i) => i.name) } }]);
      if (!r?.queued && !suppEntry(g.id, t)) throw new Error("Server hat den Eintrag nicht bestätigt");
      vib([12, 50, 12]); toast(`✓ ${g.name} genommen · Serie ${suppStreak(g.id)} Tag${suppStreak(g.id) === 1 ? "" : "e"}`, "ok");
    }
    F.render();
  }
  F.toggleSupp = toggleSupp;
  function suppCard(cfg) {
    const t = today(), groups = cfg.groups.filter((g) => g.items.length);
    if (!groups.length) return "";
    const low = []; groups.forEach((g) => g.items.forEach((it) => { const s = stockLeft(it, g.id); if (s && s.days <= 10) low.push(`${it.name}: noch ${Math.max(0, s.days)} Tage`); }));
    return `<section class="card"><div class="card-head"><h2>Supplements</h2><a class="small" href="#supps">Stack →</a></div>
      <div class="supp-row">${groups.map((g) => { const on = !!suppEntry(g.id, t); return `<button class="supp ${on ? "on" : ""}" data-sg="${g.id}"><span class="tick">${on ? "✓" : ""}</span><span><b>${esc(g.name)}</b><br><span class="s">${esc(g.items.map((i) => i.name).join(", "))}</span></span><span class="streak">🔥 ${suppStreak(g.id)}</span></button>`; }).join("")}</div>
      ${low.length ? `<p class="hint">🛒 Bald nachkaufen: ${esc(low.join(" · "))}</p>` : ""}</section>`;
  }
  F.ROUTES.supps = { tab: "einstellungen", title: () => "Supplement-Stack", render: async (root) => {
    const cfg = JSON.parse(JSON.stringify(await supps())), t = today();
    const days = [...Array(28)].map((_, i) => addDays(t, -27 + i));
    const labs = byType("lab"), labNames = [...new Set(labs.map((e) => e.note))];
    const draw = () => {
      root.innerHTML = `
      <section class="card"><h2>Deine Gruppen</h2><p class="small muted">Ein Tipp hakt die ganze Gruppe ab. Erinnert wird nur, wenn sie zur Uhrzeit noch offen ist – mit „✓ Genommen“ direkt in der Benachrichtigung.</p>
        ${cfg.groups.map((g, gi) => `<div class="sgroup">
          <div class="row"><label>Name<input data-g="${gi}" data-f="name" value="${esc(g.name)}"></label><label>Erinnerung<input type="time" data-g="${gi}" data-f="remind" value="${esc(g.remind || "")}"></label></div>
          ${g.items.map((it, ii) => { const s = stockLeft(it, g.id); return `<div class="sitem">
            <input data-g="${gi}" data-i="${ii}" data-f="name" value="${esc(it.name)}" placeholder="Name" aria-label="Name">
            <input data-g="${gi}" data-i="${ii}" data-f="dose" value="${esc(it.dose || "")}" placeholder="Dosis (z. B. 1 Kapsel)" aria-label="Dosis">
            <input data-g="${gi}" data-i="${ii}" data-f="stock" type="number" inputmode="numeric" value="${esc(it.stock ?? "")}" placeholder="Vorrat" aria-label="Vorrat (Stück/Portionen)">
            <button class="x" data-del="${gi}:${ii}" aria-label="Entfernen">✕</button>
            ${s ? `<span class="s ${s.days <= 10 ? "warnc" : "muted"}">reicht noch ca. ${Math.max(0, s.days)} Tage</span>` : ""}</div>`; }).join("")}
          <div class="btns"><button class="btn ghost small" data-add="${gi}">+ Präparat</button>${cfg.groups.length > 1 ? `<button class="btn ghost small" data-delg="${gi}">Gruppe löschen</button>` : ""}</div>
          <div class="cal">${days.map((d) => `<i class="${suppEntry(g.id, d) ? "on" : ""} ${d === t ? "today" : ""}" title="${dateDE(d)}"></i>`).join("")}</div>
          <p class="small muted" style="margin:0">Letzte 28 Tage · Serie: ${suppStreak(g.id)} Tage · Treue: ${Math.round(days.filter((d) => suppEntry(g.id, d)).length / 28 * 100)} %</p>
        </div>`).join("")}
        <div class="btns"><button class="btn ghost" id="addG">+ Gruppe</button><button class="btn" id="saveS">Speichern</button></div>
        <p class="small muted">Vorrat: Anzahl Kapseln/Portionen, die du jetzt noch hast. Die App zählt jeden abgehakten Tag herunter und warnt 10 Tage vorher.</p>
      </section>
      <section class="card"><h2>Kombinieren – kurz & knapp</h2><ul class="ins small">
        <li><b>Vitamin D + Omega-3</b> zu einer Mahlzeit mit etwas Fett (z. B. Frühstück) – fettlösliche Stoffe werden so besser aufgenommen.</li>
        <li><b>Kreatin</b>: Uhrzeit egal, entscheidend ist jeden Tag. An eine feste Gewohnheit koppeln.</li>
        <li><b>Magnesium</b> abends; <b>Zink</b> nicht in hoher Dosis zusammen mit Magnesium/Calcium.</li>
        <li>EFSA-Obergrenzen für Erwachsene (Nahrungsergänzung): Magnesium 250 mg/Tag, Zink 25 mg/Tag (inkl. Nahrung), Vitamin D 100 µg (4.000 IE)/Tag.</li>
        <li>Einmal im Jahr <b>Vitamin-D-Spiegel (25-OH-D)</b> messen lassen – hier unten eintragen.</li></ul>
        <p class="small muted" style="margin:0">Keine medizinische Beratung – Dosierungen bitte mit Ärztin/Arzt oder Apotheke abstimmen.</p></section>
      <section class="card"><h2>Laborwerte</h2>
        ${labNames.length ? labNames.map((n) => { const L = labs.filter((e) => e.note === n).sort((a, b) => a.ts < b.ts ? -1 : 1), last = L[L.length - 1];
          return `<div class="li"><span><span class="t">${esc(n)}</span><br><span class="s">${L.length} Messung${L.length > 1 ? "en" : ""} · zuletzt ${dateDE(last.ts)}</span></span><span class="mono">${fmt(last.v1, 1)} ${esc(last.meta?.unit || "")}</span></div>
            ${L.length > 1 ? chart([{ name: n, color: "#38BDF8", pts: L.map((e) => [tsNum(dayKey(e.ts)), e.v1]) }], { height: 130, dec: 1 }) : ""}`; }).join("") : `<div class="empty">Noch keine Werte.</div>`}
        <form id="labForm"><div class="row"><label>Wert<input name="note" list="labList" required placeholder="z. B. Vitamin D (25-OH-D)"></label><label>Ergebnis<input name="v1" type="number" step="any" inputmode="decimal" required></label></div>
          <div class="row"><label>Einheit<input name="unit" list="unitList" placeholder="ng/ml"></label><label>Datum<input name="date" type="date" value="${t}"></label></div>
          <datalist id="labList">${["Vitamin D (25-OH-D)", "Ferritin", "Hämoglobin", "Magnesium (Serum)", "Zink", "Omega-3-Index", "HbA1c", "LDL-Cholesterin", "HDL-Cholesterin", "Triglyceride", "TSH", "Kreatinin", "Testosteron", "CRP", "Vitamin B12"].map((x) => `<option value="${x}">`).join("")}</datalist>
          <datalist id="unitList">${["ng/ml", "nmol/l", "µg/l", "g/dl", "mmol/l", "mg/dl", "%", "pg/ml", "mU/l"].map((x) => `<option value="${x}">`).join("")}</datalist>
          <button class="btn ghost">Laborwert speichern</button></form>
        <p class="small muted" style="margin:0">Referenzbereiche unterscheiden sich je nach Labor – die Einordnung gehört in ärztliche Hand.</p></section>`;
      const read = () => $$("[data-f]", root).forEach((i) => { const g = cfg.groups[i.dataset.g]; const tgt = i.dataset.i != null ? g.items[i.dataset.i] : g; const old = tgt[i.dataset.f]; tgt[i.dataset.f] = i.value;
        if (i.dataset.f === "stock" && String(old ?? "") !== i.value) tgt.stockDate = t; });
      $$("[data-add]", root).forEach((b) => b.onclick = () => { read(); cfg.groups[b.dataset.add].items.push({ name: "" }); draw(); });
      $$("[data-del]", root).forEach((b) => b.onclick = () => { read(); const [g, i] = b.dataset.del.split(":"); cfg.groups[g].items.splice(i, 1); draw(); });
      $$("[data-delg]", root).forEach((b) => b.onclick = () => { if (!confirm("Gruppe löschen?")) return; read(); cfg.groups.splice(b.dataset.delg, 1); draw(); });
      $("#addG", root).onclick = () => { read(); cfg.groups.push({ id: "g" + uid(), name: "Mittag", remind: "13:00", items: [{ name: "" }] }); draw(); };
      $("#saveS", root).onclick = async () => { read(); cfg.groups.forEach((g) => g.items = g.items.filter((i) => i.name.trim())); await kvSet("supps", cfg); F.state._supps = cfg; toast("✓ Supplement-Stack gespeichert", "ok"); draw(); };
      $("#labForm", root).onsubmit = async (ev) => { ev.preventDefault(); const d = Object.fromEntries(new FormData(ev.target)); await F.addEntries([{ type: "lab", ts: (d.date || t) + "T08:00:00", v1: Number(String(d.v1).replace(",", ".")), note: d.note, meta: { unit: d.unit } }]); toast("✓ Laborwert gespeichert", "ok"); F.render(); };
    };
    draw();
  } };

  /* =====================================================================
     2) KRAFT-LOGGER
     ===================================================================== */
  const M = ["Brust", "Rücken", "Schultern", "Bizeps", "Trizeps", "Unterarme", "Bauch", "Unterer Rücken", "Gesäß", "Quadrizeps", "Beinbeuger", "Waden"];
  const L_ = (k, n, m, s = [], bw = false) => ({ k, n, m, s, bw });
  const LIB = [
    L_("bench", "Bankdrücken", "Brust", ["Trizeps", "Schultern"]), L_("incline_db", "Schrägbankdrücken (KH)", "Brust", ["Schultern", "Trizeps"]), L_("incline_bb", "Schrägbankdrücken (LH)", "Brust", ["Schultern", "Trizeps"]),
    L_("db_bench", "Kurzhantel-Bankdrücken", "Brust", ["Trizeps"]), L_("flys", "Fliegende / Butterfly", "Brust"), L_("cable_cross", "Kabelzug-Crossover", "Brust"), L_("chest_press", "Brustpresse (Maschine)", "Brust", ["Trizeps"]),
    L_("pushup_w", "Liegestütze (mit Gewicht)", "Brust", ["Trizeps", "Schultern"], true), L_("dips", "Dips", "Trizeps", ["Brust", "Schultern"], true),
    L_("ohp", "Schulterdrücken (LH)", "Schultern", ["Trizeps"]), L_("db_press", "Schulterdrücken (KH)", "Schultern", ["Trizeps"]), L_("arnold", "Arnold Press", "Schultern"), L_("lat_raise", "Seitheben", "Schultern"),
    L_("rear_delt", "Reverse Flys", "Schultern", ["Rücken"]), L_("face_pull", "Face Pulls", "Schultern", ["Rücken"]), L_("upright", "Aufrechtes Rudern", "Schultern"),
    L_("pullup", "Klimmzüge", "Rücken", ["Bizeps"], true), L_("chinup", "Klimmzüge Untergriff", "Rücken", ["Bizeps"], true), L_("lat_pd", "Latziehen", "Rücken", ["Bizeps"]),
    L_("bb_row", "Langhantelrudern", "Rücken", ["Bizeps", "Unterer Rücken"]), L_("db_row", "Kurzhantelrudern", "Rücken", ["Bizeps"]), L_("cable_row", "Rudern am Kabel", "Rücken", ["Bizeps"]),
    L_("tbar", "T-Bar-Rudern", "Rücken", ["Bizeps"]), L_("pullover", "Pullover", "Rücken", ["Brust"]), L_("shrugs", "Shrugs", "Rücken"),
    L_("deadlift", "Kreuzheben", "Unterer Rücken", ["Gesäß", "Beinbeuger", "Rücken", "Unterarme"]), L_("rdl", "Rumänisches Kreuzheben", "Beinbeuger", ["Gesäß", "Unterer Rücken"]),
    L_("hyper", "Hyperextensions", "Unterer Rücken", ["Gesäß"], true), L_("good_morning", "Good Mornings", "Unterer Rücken", ["Beinbeuger"]),
    L_("squat", "Kniebeuge (LH)", "Quadrizeps", ["Gesäß", "Unterer Rücken"]), L_("front_squat", "Frontkniebeuge", "Quadrizeps", ["Gesäß", "Bauch"]), L_("goblet", "Goblet Squat", "Quadrizeps", ["Gesäß"]),
    L_("leg_press", "Beinpresse", "Quadrizeps", ["Gesäß"]), L_("hack", "Hackenschmidt", "Quadrizeps", ["Gesäß"]), L_("lunge", "Ausfallschritte", "Quadrizeps", ["Gesäß"]),
    L_("bulgarian", "Bulgarian Split Squat", "Quadrizeps", ["Gesäß"]), L_("step_up", "Step-ups", "Quadrizeps", ["Gesäß"]), L_("leg_ext", "Beinstrecker", "Quadrizeps"),
    L_("leg_curl", "Beinbeuger (Maschine)", "Beinbeuger"), L_("nordic", "Nordic Curls", "Beinbeuger", [], true), L_("hip_thrust", "Hip Thrust", "Gesäß", ["Beinbeuger"]),
    L_("glute_bridge", "Glute Bridge", "Gesäß", ["Beinbeuger"], true), L_("abductor", "Abduktoren", "Gesäß"), L_("calf_stand", "Wadenheben stehend", "Waden"), L_("calf_seat", "Wadenheben sitzend", "Waden"),
    L_("bb_curl", "Bizepscurls (LH)", "Bizeps", ["Unterarme"]), L_("db_curl", "Bizepscurls (KH)", "Bizeps", ["Unterarme"]), L_("hammer", "Hammercurls", "Bizeps", ["Unterarme"]),
    L_("preacher", "Scottcurls", "Bizeps"), L_("cable_curl", "Curls am Kabel", "Bizeps"), L_("pushdown", "Trizepsdrücken am Kabel", "Trizeps"), L_("skull", "French Press / Skullcrusher", "Trizeps"),
    L_("overhead_tri", "Trizeps über Kopf", "Trizeps"), L_("cgbp", "Enges Bankdrücken", "Trizeps", ["Brust"]), L_("wrist_curl", "Handgelenkcurls", "Unterarme"), L_("farmer", "Farmer's Walk", "Unterarme", ["Rücken", "Bauch"]),
    L_("crunch", "Crunches (mit Gewicht)", "Bauch", [], true), L_("hanging_raise", "Beinheben hängend", "Bauch", [], true), L_("cable_crunch", "Kabel-Crunch", "Bauch"), L_("ab_wheel", "Ab-Roller", "Bauch", [], true),
    L_("russian", "Russian Twists", "Bauch", [], true), L_("pallof", "Pallof Press", "Bauch"), L_("kb_swing", "Kettlebell-Swings", "Gesäß", ["Beinbeuger", "Unterer Rücken"]),
    L_("clean", "Umsetzen (Power Clean)", "Gesäß", ["Quadrizeps", "Rücken", "Schultern"]), L_("thruster", "Thruster", "Quadrizeps", ["Schultern"]), L_("muscle_up", "Muscle-ups", "Rücken", ["Trizeps", "Brust"], true),
  ];
  const LIBK = Object.fromEntries(LIB.map((x) => [x.k, x]));
  const TPL = [
    { id: "push", name: "Push", ex: ["bench", "incline_db", "ohp", "lat_raise", "dips", "pushdown"] },
    { id: "pull", name: "Pull", ex: ["pullup", "bb_row", "lat_pd", "face_pull", "bb_curl", "hammer"] },
    { id: "legs", name: "Beine", ex: ["squat", "rdl", "leg_press", "bulgarian", "leg_curl", "calf_stand"] },
    { id: "full", name: "Ganzkörper", ex: ["deadlift", "bench", "pullup", "goblet", "ohp", "hanging_raise"] },
    { id: "upper", name: "Oberkörper", ex: ["bench", "bb_row", "db_press", "lat_pd", "db_curl", "skull"] },
  ];
  const e1rm = (kg, reps) => (kg > 0 && reps > 0 ? (reps === 1 ? kg : kg * (1 + reps / 30)) : 0); // Epley
  const lifts = (k) => E().filter((e) => e.type === "strength" && e.meta?.ex === k);
  const best1rm = (k, before) => Math.max(0, ...lifts(k).filter((e) => !before || e.ts < before).map((e) => e.meta?.e1rm || e1rm(e.v2 || 0, e.v1 || 0)));
  function lastSession(k) {
    const L = lifts(k); if (!L.length) return null;
    const sid = L[0].meta?.session || dayKey(L[0].ts), sets = L.filter((e) => (e.meta?.session || dayKey(e.ts)) === sid).sort((a, b) => (a.meta?.set || 0) - (b.meta?.set || 0));
    return { day: dayKey(sets[0].ts), sets };
  }
  function suggest(k) {
    const ls = lastSession(k), x = LIBK[k]; if (!ls) return { sets: [{ kg: x?.bw ? 0 : 20, reps: 10 }, { kg: x?.bw ? 0 : 20, reps: 10 }, { kg: x?.bw ? 0 : 20, reps: 10 }], note: "Erstes Mal – mit leichtem Gewicht herantasten." };
    const easy = ls.sets.every((s) => (s.meta?.rpe || 8) <= 8);
    const step = x?.m && ["Quadrizeps", "Gesäß", "Unterer Rücken", "Beinbeuger"].includes(x.m) ? 5 : 2.5;
    const sets = ls.sets.map((s) => ({ kg: s.v2 || 0, reps: s.v1 || 0 }));
    if (easy) { if (x?.bw && !sets[0].kg) sets.forEach((s) => s.reps += 1); else sets.forEach((s) => s.kg = Math.round((s.kg + step) * 4) / 4); }
    return { sets, note: easy ? (x?.bw && !ls.sets[0].v2 ? "Letztes Mal locker → +1 Wiederholung" : `Letztes Mal locker → +${fmt(step, 1)} kg`) : "Letztes Mal fordernd → Gewicht halten" };
  }
  const WSK = "fit_ws";
  const getWS = () => { try { return JSON.parse(localStorage.getItem(WSK) || "null"); } catch (e) { return null; } };
  const setWS = (w) => { try { w ? localStorage.setItem(WSK, JSON.stringify(w)) : localStorage.removeItem(WSK); } catch (e) {} };
  let restT = null;
  const rest = { end: 0, sec: 0 }; // laufende Pause – Leiste und Vollbild zeigen dieselbe
  const restLeft = () => Math.max(0, Math.round((rest.end - Date.now()) / 1000));
  const stopRest = () => { clearInterval(restT); rest.end = 0; $("#restBar")?.remove(); };
  function startRest(sec) {
    clearInterval(restT); rest.end = Date.now() + sec * 1000; rest.sec = sec; let said = null;
    let bar = $("#restBar"); if (!bar) { bar = document.createElement("div"); bar.id = "restBar"; document.body.appendChild(bar); }
    const tick = () => {
      const left = restLeft();
      if (left <= 5 && left > 0 && left !== said) { said = left; F.beep(520, 60); }
      bar.innerHTML = `<span>Pause</span><b>${hms(left)}</b><button data-r="-15">−15</button><button data-r="15">+15</button><button data-r="x">Fertig</button>`;
      bar.style.setProperty("--p", `${(1 - left / sec) * 100}%`);
      $$("button", bar).forEach((b) => b.onclick = () => { if (b.dataset.r === "x") stopRest(); else { rest.end += Number(b.dataset.r) * 1000; tick(); } });
      if (left <= 0) { clearInterval(restT); rest.end = 0; vib([200, 100, 200]); F.beep(1320, 200); setTimeout(() => F.beep(1760, 250), 250); bar.classList.add("done"); bar.innerHTML = `<span>Pause vorbei</span><b>Nächster Satz 💪</b><button data-r="x">OK</button>`; $("button", bar).onclick = () => bar.remove(); setTimeout(() => bar.remove(), 8000); }
    };
    tick(); restT = setInterval(tick, 500);
  }
  function muscleSets(from, to = today()) {
    const m = Object.fromEntries(M.map((x) => [x, 0]));
    E().filter((e) => e.type === "strength" && dayKey(e.ts) >= from && dayKey(e.ts) <= to).forEach((e) => {
      const x = LIBK[e.meta?.ex] || (e.meta?.ex === "squats" ? LIBK.squat : e.meta?.ex === "pullups" ? LIBK.pullup : e.meta?.ex === "dips" ? LIBK.dips : e.meta?.ex === "lunges" ? LIBK.lunge : null); if (!x) return;
      const n = e.v3 || 1; m[x.m] += n; x.s.forEach((s) => m[s] += n * 0.5);
    });
    E().filter((e) => e.type === "pushups" && dayKey(e.ts) >= from && dayKey(e.ts) <= to).forEach((e) => { m.Brust += 1; m.Trizeps += 0.5; m.Schultern += 0.5; });
    return m;
  }
  function heatmap(m) {
    const col = (v) => v >= 20 ? "#F97316" : v >= 10 ? "#34D399" : v >= 5 ? "rgba(52,211,153,.4)" : v > 0 ? "rgba(52,211,153,.22)" : "transparent";
    return `<div class="heat">${M.map((x) => `<span class="${m[x] >= 10 ? "hot" : ""}" style="--h:${col(m[x])}"><b>${fmt(m[x], m[x] % 1 ? 1 : 0)}</b>${x}</span>`).join("")}</div>
      <p class="small muted" style="margin:0">Sätze diese Woche (Hilfsmuskeln zählen halb). Faustregel für Muskelaufbau: ca. 10–20 Sätze pro Muskel und Woche. Orange = sehr viel.</p>`;
  }
  // Laufendes Training: auf „Heute“ immer sichtbar und mit einem Tipp fortsetzbar
  F.hook("heute-hero", (el) => {
    const ws = getWS(); if (!ws) return;
    const done = ws.ex.reduce((s, x) => s + x.sets.filter((z) => z.done).length, 0), min = Math.round((Date.now() - ws.start) / 60000);
    el.insertAdjacentHTML("afterbegin", `<a class="card wsbar" href="#w"><span class="live-dot"></span><span><b>${esc(ws.name || "Training")} läuft</b><span class="small muted">${min} Min. · ${done} Sätze erledigt</span></span><span class="btn small">Weiter</span></a>`);
  });

  F.ROUTES.w = { tab: "erfassen", title: () => (getWS() ? "Training läuft" : "Krafttraining"), render: async (root, arg) => {
    const store = await kv(), tpls = [...TPL, ...(store.templates || [])];
    let ws = getWS();
    if (arg && !ws) { const tp = tpls.find((x) => x.id === arg); if (tp) { ws = { id: uid(), start: Date.now(), name: tp.name, ex: tp.ex.map((k) => ({ k, sets: suggest(k).sets.map((s) => ({ ...s, rpe: 8, done: false })) })) }; setWS(ws); location.replace("#w"); return; } }
    if (!ws) {
      const ws0 = addDays(today(), -((new Date().getDay() + 6) % 7));
      const sess = {}; E().filter((e) => e.type === "strength" && e.source === "workout").forEach((e) => { const s = e.meta?.session; if (!s) return; (sess[s] = sess[s] || { day: dayKey(e.ts), name: e.meta?.wname, sets: 0, vol: 0, ex: new Set() }); sess[s].sets++; sess[s].vol += (e.v1 || 0) * (e.v2 || 0); sess[s].ex.add(e.note); });
      const recent = Object.values(sess).sort((a, b) => (a.day < b.day ? 1 : -1)).slice(0, 6);
      const prs = LIB.map((x) => [x, best1rm(x.k)]).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).slice(0, 8);
      root.innerHTML = `
        ${F.injuryBanner ? F.injuryBanner("upper", "lower", "core") : ""}
        <section class="card"><h2>Training starten</h2><div class="tpls">${tpls.map((tp) => `<a class="tpl" href="#w/${tp.id}"><b>${esc(tp.name)}</b><span class="s">${tp.ex.map((k) => LIBK[k]?.n || k).slice(0, 4).join(", ")}${tp.ex.length > 4 ? " …" : ""}</span></a>`).join("")}<button class="tpl ghost" id="wEmpty"><b>+ Freies Training</b><span class="s">Übungen selbst wählen</span></button></div></section>
        <section class="card"><h2>Muskel-Heatmap</h2>${heatmap(muscleSets(ws0))}</section>
        ${prs.length ? `<section class="card"><h2>Maximalkraft (geschätztes 1RM)</h2><div class="list">${prs.map(([x, v]) => `<div class="li"><span>${esc(x.n)}</span><span class="mono">${fmt(v, 1)} kg</span></div>`).join("")}</div><p class="small muted" style="margin:0">Epley-Formel aus deinem besten Satz: kg × (1 + Wdh./30).</p></section>` : ""}
        ${recent.length ? `<section class="card"><h2>Letzte Trainings</h2><div class="list">${recent.map((s) => `<div class="li"><span><span class="t">${esc(s.name || "Training")}</span><br><span class="s">${dateDE(s.day)} · ${s.ex.size} Übungen · ${s.sets} Sätze</span></span><span class="mono">${fmt(s.vol)} kg</span></div>`).join("")}</div></section>` : ""}`;
      $("#wEmpty", root).onclick = () => { setWS({ id: uid(), start: Date.now(), name: "Freies Training", ex: [] }); F.render(); };
      return;
    }
    const save = () => setWS(ws);
    const L0 = (x) => LIBK[x.k] || { n: x.k, m: "", s: [] };
    let busyDone = false;
    // Satz speichern bzw. zurücknehmen; gegen Doppeltippen gesperrt
    async function toggleSet(xi, si) {
      const x = ws.ex[xi], s = x.sets[si], L = L0(x); if (busyDone) return false;
      busyDone = true;
      try {
        if (s.done) {
          // offline gespeicherter Satz: noch nicht übertragen → aus dem Puffer nehmen statt auf dem Server löschen
          const hit = s.eid ? { id: s.eid } : E().find((e) => s.xid && e.ext_id === s.xid);
          if (hit?.queued) { const q = JSON.parse(localStorage.getItem("fitQueue") || "[]").filter((i) => i.ext_id !== s.xid); q.length ? localStorage.setItem("fitQueue", JSON.stringify(q)) : localStorage.removeItem("fitQueue"); F.state.entries = E().filter((e) => e.ext_id !== s.xid); }
          else if (hit) await F.api("entries_delete", { id: hit.id });
          s.done = false; s.eid = s.xid = null; save(); await F.loadData().catch(() => {}); return true; }
        if (!s.reps) { toast("Bitte Wiederholungen eintragen"); return false; }
        const prev = best1rm(x.k), est = e1rm(s.kg, s.reps);
        const xid = `ws:${ws.id}:${uid()}`;
        const r = await F.addEntries([{ type: "strength", ts: iso(), v1: s.reps, v2: s.kg, v3: 1, note: L.n, source: "workout", ext_id: xid, meta: { ex: x.k, rpe: s.rpe, session: ws.id, set: si + 1, wname: ws.name, e1rm: Math.round(est * 10) / 10, muscle: L.m } }]);
        s.done = true; s.xid = xid; s.eid = r?.ids?.[0] || null; save();
        if (est > prev && prev > 0 && s.kg > 0) F.celebrate?.(`Neue Bestleistung ${L.n}: 1RM ≈ ${fmt(est, 1)} kg`); else vib(15);
        return true;
      } catch (e) { toast("Nicht gespeichert: " + e.message, "err"); return false; }
      finally { busyDone = false; }
    }
    const addSet = (x) => { const last = x.sets[x.sets.length - 1] || { kg: 0, reps: 10, rpe: 8 }; x.sets.push({ kg: last.kg, reps: last.reps, rpe: 8, done: false }); save(); };
    const newEx = (k) => ({ k, sets: suggest(k).sets.map((s) => ({ ...s, rpe: 8, done: false })) });
    const nextRest = () => { const o = [60, 90, 120, 180, 240]; ws.rest = o[(o.indexOf(ws.rest || 90) + 1) % o.length]; save(); };
    async function endW() {
        const sets = ws.ex.flatMap((x) => x.sets.filter((s) => s.done).map((s) => ({ ...s, k: x.k })));
        if (!sets.length && !confirm("Noch kein Satz abgehakt – trotzdem beenden?")) return;
        const vol = sets.reduce((s, x) => s + x.kg * x.reps, 0), dur = (Date.now() - ws.start) / 1000;
        const startIso = F.isoLocal(new Date(ws.start));
        const prs = ws.ex.filter((x) => { const before = best1rm(x.k, startIso), now = Math.max(0, ...x.sets.filter((s) => s.done).map((s) => e1rm(s.kg, s.reps))); return before > 0 && now > before; });
        if (sets.length && confirm(`Stark! ${sets.length} Sätze · ${fmt(vol)} kg · ${hms(dur)}.\n\nAls Vorlage „${ws.name}“ speichern, um sie nächstes Mal mit einem Tipp zu starten?`)) {
          const t2 = (await kv()).templates || [], id = "t" + uid(); await kvSet("templates", [...t2.filter((x) => x.name !== ws.name), { id, name: ws.name === "Freies Training" ? `Training ${dateDE(today())}` : ws.name, ex: ws.ex.map((x) => x.k) }]);
        }
        setWS(null); stopRest();
        toast(`✓ Training gespeichert: ${sets.length} Sätze, ${fmt(vol)} kg${prs.length ? ` · ${prs.length} Bestleistung${prs.length > 1 ? "en" : ""} 🏆` : ""}`, "ok");
        location.hash = "#heute";
    }
    const cancelW = () => { if (!confirm("Training verwerfen? Bereits abgehakte Sätze bleiben gespeichert.")) return; setWS(null); stopRest(); location.hash = "#erfassen"; };
    const draw = () => { if (ws.view === "list" || !ws.ex.length) drawList(); else drawFull(); };
    /* ---------- Vollbild: eine Übung pro Seite ---------- */
    const firstOpen = (x) => x.sets.findIndex((s) => !s.done);
    const nextOpenEx = (from) => { const n = ws.ex.length; for (let i = 1; i <= n; i++) { const k = (from + i) % n; if (firstOpen(ws.ex[k]) >= 0) return k; } return -1; };
    const kgTxt = (s) => (s.kg ? `${fmt(s.kg, 2)} kg` : "ohne Gewicht");
    const drawFull = () => {
      if (!(ws.cur >= 0 && ws.cur < ws.ex.length)) ws.cur = Math.max(0, ws.ex.findIndex((x) => firstOpen(x) >= 0));
      const xi = ws.cur, x = ws.ex[xi], L = L0(x), si = firstOpen(x), s = x.sets[si], ls = lastSession(x.k), sg = suggest(x.k), b1 = best1rm(x.k);
      const inj = F.injuryFor ? F.injuryFor([L.m, ...(L.s || [])]) : null, nx = nextOpenEx(xi), allDone = nx < 0, resting = restLeft() > 0;
      const prevSets = ls && ls.sets[0]?.meta?.session !== ws.id ? ls : null, fig = F.gymFig?.(x.k, { size: 260, muscle: L.m }) || "";
      const chips = x.sets.map((z, i) => `<button data-chip="${i}" class="${z.done ? "ok" : i === si ? "cur" : ""}" ${z.done ? `aria-label="Satz ${i + 1} erledigt, zum Zurücknehmen antippen"` : ""}>${z.done ? `${z.kg ? fmt(z.kg, 1) + " × " : ""}${z.reps} ✓` : `Satz ${i + 1}`}</button>`).join("");
      root.innerHTML = `<section class="wfs" data-full>
        <header><button class="wfs-min" data-min aria-label="Verkleinern, Training läuft weiter"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></button>
          <span class="wfs-t"><b id="wTime">${hms((Date.now() - ws.start) / 1000)}</b><span>${esc(ws.name)}</span></span><button class="wfs-list" data-list>Übersicht</button></header>
        <nav class="wfs-seg" aria-label="Übungen">${ws.ex.map((y, i) => { const d = y.sets.filter((z) => z.done).length; return `<button data-go-ex="${i}" class="${i === xi ? "cur" : ""}" aria-label="${esc(L0(y).n)}, ${d} von ${y.sets.length} Sätzen"><i style="width:${(d / Math.max(1, y.sets.length)) * 100}%"></i></button>`; }).join("")}</nav>
        <div class="wfs-body">
          <div class="wfs-fig">${resting ? `<div class="wfs-rest"><span>Pause</span><b data-rest>${hms(restLeft())}</b><i><i data-restbar></i></i></div>` : fig}</div>
          <div class="wfs-name"><h1>${esc(L.n)}</h1><p>${esc([L.m, ...(L.s || [])].filter(Boolean).join(", "))}${inj ? ` <a class="injtag" href="#verletzung">${esc(inj.label)}</a>` : ""}</p></div>
          <div class="wfs-chips">${chips}<button data-addset aria-label="Satz hinzufügen">+</button></div>
          ${s ? `<div class="wfs-in">
            <div><span id="lkg">Gewicht (kg)</span><div class="stp"><button data-st="kg:-1" aria-label="weniger Gewicht">−</button><input id="fkg" inputmode="decimal" aria-labelledby="lkg" value="${fmt(s.kg, 2).replace(/\./g, "")}"><button data-st="kg:1" aria-label="mehr Gewicht">+</button></div></div>
            <div><span id="lrp">Wiederholungen</span><div class="stp"><button data-st="reps:-1" aria-label="weniger Wiederholungen">−</button><input id="freps" inputmode="numeric" aria-labelledby="lrp" value="${s.reps}"><button data-st="reps:1" aria-label="mehr Wiederholungen">+</button></div></div></div>
            <div class="wfs-rpe"><span>Wie schwer?</span><div role="group" aria-label="Anstrengung">${[[6, "leicht"], [7, "gut"], [8, "fordernd"], [9, "hart"], [10, "alles"]].map(([r, l]) => `<button data-rpe="${r}" class="${s.rpe == r ? "on" : ""}"><b>${r}</b>${l}</button>`).join("")}</div></div>
            <p class="wfs-note">${prevSets ? `Zuletzt: ${prevSets.sets.map((z) => `${z.v2 ? fmt(z.v2, 1) + " × " : ""}${z.v1}`).join(", ")}. ` : ""}${prevSets || !ls ? esc(sg.note) : ""}${b1 ? `${prevSets || !ls ? " · " : ""}1RM ≈ ${fmt(b1, 1)} kg` : ""}</p>`
          : `<div class="wfs-done"><b>${allDone ? "Alle Übungen geschafft" : "Übung geschafft"}</b><span>${allDone ? `${ws.ex.reduce((n, y) => n + y.sets.filter((z) => z.done).length, 0)} Sätze in ${hms((Date.now() - ws.start) / 1000)}` : `Weiter mit ${esc(L0(ws.ex[nx]).n)}`}</span></div>`}
        </div>
        <footer>${resting ? `<div class="wfs-rb"><button class="btn ghost" data-ra="-15">−15 s</button><button class="btn ghost" data-ra="15">+15 s</button><button class="btn" data-ra="x">${s ? `Satz ${si + 1} starten` : allDone ? "Pause beenden" : "Nächste Übung"}</button></div>`
          : s ? `<button class="btn" data-ok>Satz ${si + 1} geschafft</button>` : allDone ? `<button class="btn" data-end>Training beenden</button>` : `<button class="btn" data-go-ex="${nx}">Nächste Übung</button>`}
          <div class="wfs-nav"><button data-go-ex="${xi - 1}" ${xi ? "" : "disabled"}>‹ Zurück</button><button data-pause>Pause ${ws.rest || 90} s</button><button data-go-ex="${xi + 1}" ${xi < ws.ex.length - 1 ? "" : "disabled"}>Weiter ›</button></div></footer></section>`;
      const kg0 = s?.kg;
      const rdF = () => { if (!s) return; const num = (id) => Math.max(0, Number(String($(id, root).value).replace(",", ".")) || 0); s.kg = Math.round(num("#fkg") * 100) / 100; s.reps = Math.round(num("#freps")); save(); };
      const go = (i) => { rdF(); if (i < 0 || i >= ws.ex.length) return; ws.cur = i; save(); draw(); };
      $("[data-min]", root).onclick = () => { rdF(); location.hash = "#heute"; };
      $("[data-list]", root).onclick = () => { rdF(); ws.view = "list"; save(); draw(); window.scrollTo(0, 0); };
      $$("[data-go-ex]", root).forEach((b) => b.onclick = () => { if (restLeft() && b.closest("footer") && b.classList.contains("btn")) stopRest(); go(+b.dataset.goEx); });
      ["#fkg", "#freps"].forEach((id) => { const i = $(id, root); if (i) { i.onchange = rdF; i.onfocus = () => i.select(); } });
      $$("[data-st]", root).forEach((b) => b.onclick = () => { rdF(); const [f, d] = b.dataset.st.split(":"); if (f === "kg") s.kg = Math.max(0, Math.round((s.kg + d * (L.bw ? 1.25 : 2.5)) * 100) / 100); else s.reps = Math.max(0, s.reps + +d); save(); $("#fkg", root).value = fmt(s.kg, 2).replace(/\./g, ""); $("#freps", root).value = s.reps; vib(8); });
      $$("[data-rpe]", root).forEach((b) => b.onclick = () => { s.rpe = +b.dataset.rpe; save(); $$("[data-rpe]", root).forEach((z) => z.classList.toggle("on", z === b)); });
      $("[data-addset]", root).onclick = () => { rdF(); addSet(x); draw(); };
      $$("[data-chip]", root).forEach((b) => b.onclick = async () => { const i = +b.dataset.chip; rdF(); if (x.sets[i].done) { if (confirm(`Satz ${i + 1} zurücknehmen und ändern?`) && await toggleSet(xi, i)) { stopRest(); draw(); } }
        else if (x.sets.length > 1 && i === x.sets.length - 1 && confirm(`Satz ${i + 1} entfernen?`)) { x.sets.splice(i, 1); save(); draw(); } });
      $("[data-pause]", root).onclick = (ev) => { nextRest(); ev.currentTarget.textContent = `Pause ${ws.rest} s`; };
      $$("[data-ra]", root).forEach((b) => b.onclick = () => { if (b.dataset.ra !== "x") { rest.end += +b.dataset.ra * 1000; return; } stopRest(); rdF(); if (!s && !allDone) ws.cur = nx; save(); draw(); });
      $("[data-end]", root) && ($("[data-end]", root).onclick = endW);
      $("[data-ok]", root) && ($("[data-ok]", root).onclick = async () => {
        rdF(); if (!await toggleSet(xi, si)) return;
        x.sets.slice(si + 1).forEach((n) => { if (!n.done && n.kg === kg0) n.kg = s.kg; }); save(); // geändertes Gewicht gilt auch für die nächsten Sätze
        if (nextOpenEx(xi) >= 0) startRest(ws.rest || 90);
        if (root.isConnected && $("[data-full]", root)) draw();
      });
      // Wischen: nächste / vorige Übung
      const bd = $(".wfs-body", root); let p0 = null;
      bd.addEventListener("touchstart", (e) => { p0 = e.target.closest("input,.wfs-chips") ? null : [e.touches[0].clientX, e.touches[0].clientY]; }, { passive: true });
      bd.addEventListener("touchend", (e) => { if (!p0) return; const dx = e.changedTouches[0].clientX - p0[0], dy = e.changedTouches[0].clientY - p0[1]; p0 = null; if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.8) go(xi + (dx < 0 ? 1 : -1)); }, { passive: true });
      F.keepAwake?.(true);
      clearInterval(root._t); let was = resting;
      root._t = setInterval(() => {
        const el = $("[data-full]", root); if (!el || !root.isConnected) { clearInterval(root._t); if (!document.querySelector(".counter")) F.keepAwake?.(false); return; }
        $("#wTime", root).textContent = hms((Date.now() - ws.start) / 1000);
        const left = restLeft();
        if (was && !left) { was = false; rdF(); if (!s && !allDone) ws.cur = nx; save(); return draw(); } // Pause vorbei: weiter zum nächsten Satz
        if (left) { const r = $("[data-rest]", root); if (r) { r.textContent = hms(left); $("[data-restbar]", root).style.width = `${Math.min(100, (left / rest.sec) * 100)}%`; } }
      }, 250);
    };
    const drawList = () => {
      const dur = (Date.now() - ws.start) / 1000, done = ws.ex.flatMap((x) => x.sets).filter((s) => s.done);
      root.innerHTML = `
        <section class="w-head"><div><span class="l">${esc(ws.name)}</span><b id="wTime">${hms(dur)}</b></div><div><span class="l">Sätze</span><b>${done.length}</b></div><div><span class="l">Volumen</span><b>${fmt(done.reduce((s, x) => s + x.kg * x.reps, 0))}<small>kg</small></b></div></section>
        ${ws.ex.length ? `<button class="btn block" id="wFull">Im Vollbild trainieren</button>` : `<p class="muted center" style="margin:8px 0">Füge deine erste Übung hinzu.</p>`}
        ${ws.ex.map((x, xi) => { const L = LIBK[x.k] || { n: x.k, m: "" }, ls = lastSession(x.k), sg = suggest(x.k), b1 = best1rm(x.k);
          const inj = F.injuryFor ? F.injuryFor([L.m, ...(L.s || [])]) : null;
          return `<section class="card wex"><div class="card-head"><h3>${esc(L.n)}${inj ? ` <a class="injtag" href="#verletzung" title="Verletzung: ${esc(inj.label)}">${esc(inj.label)}</a>` : ""}</h3><button class="x" data-rmx="${xi}" aria-label="Übung entfernen">✕</button></div>
            <p class="small muted" style="margin:0">${L.m}${ls ? ` · zuletzt ${dateDE(ls.day)}: ${ls.sets.map((s) => `${fmt(s.v2 || 0, 1)}×${s.v1}`).join(", ")}` : ""}${b1 ? ` · 1RM ≈ ${fmt(b1, 1)} kg` : ""}</p>
            <p class="small" style="margin:0;color:var(--ok)">${esc(sg.note)}</p>
            <div class="sets"><span class="h">Satz</span><span class="h">kg</span><span class="h">Wdh.</span><span class="h">RPE</span><span></span>
            ${x.sets.map((s, si) => `<span class="n">${si + 1}</span>
              <input inputmode="decimal" data-x="${xi}" data-s="${si}" data-f="kg" value="${fmt(s.kg, 2).replace(/\./g, "")}" ${s.done ? "disabled" : ""} aria-label="Gewicht">
              <input inputmode="numeric" data-x="${xi}" data-s="${si}" data-f="reps" value="${s.reps}" ${s.done ? "disabled" : ""} aria-label="Wiederholungen">
              <select data-x="${xi}" data-s="${si}" data-f="rpe" ${s.done ? "disabled" : ""} aria-label="Anstrengung">${[6, 7, 8, 9, 10].map((r) => `<option ${s.rpe == r ? "selected" : ""}>${r}</option>`).join("")}</select>
              <button class="ok ${s.done ? "on" : ""}" data-done="${xi}:${si}" aria-label="Satz erledigt">✓</button>`).join("")}</div>
            <div class="btns"><button class="btn ghost small" data-adds="${xi}">+ Satz</button></div></section>`; }).join("")}
        <section class="btns"><button class="btn ghost" id="wAdd">+ Übung</button><button class="btn ghost" id="wRest">Pause: ${ws.rest || 90} s</button></section>
        <section class="btns"><button class="btn block big" id="wEnd">Training beenden</button></section>
        <button class="btn ghost small" id="wCancel" style="justify-self:center">Training verwerfen</button>
        <p class="small muted center">RPE = gefühlte Anstrengung: 10 = nichts mehr möglich, 8 = noch 2 Wiederholungen im Tank.</p>`;
      const rd = () => $$("[data-f]", root).forEach((i) => { const s = ws.ex[i.dataset.x].sets[i.dataset.s]; if (s.done) return; s[i.dataset.f] = Number(String(i.value).replace(",", ".")) || 0; });
      $$("[data-f]", root).forEach((i) => i.onchange = () => { rd(); save(); });
      $$("[data-done]", root).forEach((b) => b.onclick = async () => {
        rd(); const [xi, si] = b.dataset.done.split(":").map(Number), was = ws.ex[xi].sets[si].done;
        if (!await toggleSet(xi, si)) return; if (!was) startRest(ws.rest || 90); draw();
      });
      $$("[data-adds]", root).forEach((b) => b.onclick = () => { rd(); addSet(ws.ex[b.dataset.adds]); draw(); });
      $$("[data-rmx]", root).forEach((b) => b.onclick = () => { if (ws.ex[b.dataset.rmx].sets.some((s) => s.done) && !confirm("Übung mit gespeicherten Sätzen aus der Liste nehmen? (Gespeicherte Sätze bleiben erhalten.)")) return; ws.ex.splice(b.dataset.rmx, 1); save(); draw(); });
      $("#wRest", root).onclick = () => { rd(); nextRest(); draw(); };
      $("#wAdd", root).onclick = () => picker((k) => { rd(); ws.ex.push(newEx(k)); save(); draw(); });
      $("#wFull", root) && ($("#wFull", root).onclick = () => { rd(); ws.view = "full"; save(); draw(); });
      $("#wCancel", root).onclick = cancelW;
      $("#wEnd", root).onclick = () => { rd(); save(); endW(); };
      clearInterval(root._t); root._t = setInterval(() => { const el = $("#wTime"); if (!el) return clearInterval(root._t); el.textContent = hms((Date.now() - ws.start) / 1000); }, 1000);
    };
    draw();
  } };
  function picker(onPick) {
    const d = document.createElement("dialog"); d.className = "sheet";
    d.innerHTML = `<form method="dialog"><div class="sheet-head"><h2>Übung wählen</h2><button class="x" value="x" aria-label="Schließen">✕</button></div>
      <input id="pq" placeholder="Suchen, z. B. Rudern" autocomplete="off">
      <div class="seg" id="pm"><button type="button" data-m="" class="on">Alle</button>${M.map((m) => `<button type="button" data-m="${m}">${m}</button>`).join("")}</div>
      <div class="list" id="pl"></div></form>`;
    document.body.appendChild(d); d.showModal(); let mf = "";
    const list = () => { const q = $("#pq", d).value.toLowerCase(); $("#pl", d).innerHTML = LIB.filter((x) => (!mf || x.m === mf || x.s.includes(mf)) && (!q || x.n.toLowerCase().includes(q))).map((x) => `<button type="button" class="li pick" data-k="${x.k}"><span><span class="t">${esc(x.n)}</span><br><span class="s">${x.m}${x.s.length ? " · " + x.s.join(", ") : ""}</span></span><span class="chev">+</span></button>`).join("");
      $$("[data-k]", d).forEach((b) => b.onclick = () => { onPick(b.dataset.k); d.close(); d.remove(); }); };
    $("#pq", d).oninput = list; $$("#pm button", d).forEach((b) => b.onclick = () => { mf = b.dataset.m; $$("#pm button", d).forEach((x) => x.classList.toggle("on", x === b)); list(); });
    d.addEventListener("close", () => d.remove()); list();
  }
  F.VIEWS.kraft = { label: "Kraft", render: async (root) => {
    const t = today(), ws0 = addDays(t, -((new Date().getDay() + 6) % 7));
    const W = E().filter((e) => e.type === "strength");
    const weeks = [...Array(12)].map((_, i) => { const a = addDays(ws0, -7 * (11 - i)); return [tsNum(a), W.filter((e) => dayKey(e.ts) >= a && dayKey(e.ts) <= addDays(a, 6)).reduce((s, e) => s + (e.v1 || 0) * (e.v2 || 0) * (e.v3 || 1), 0)]; });
    const main = ["bench", "squat", "deadlift", "ohp", "pullup", "bb_row"].filter((k) => lifts(k).length);
    const cols = ["#FB3B63", "#34D399", "#38BDF8", "#FBBF24", "#A78BFA", "#F97316"];
    root.innerHTML = `<section class="card"><div class="card-head"><h2>Muskel-Heatmap</h2><a class="small" href="#w">Training →</a></div>${heatmap(muscleSets(ws0))}</section>
      <section class="card"><h2>Volumen pro Woche</h2>${chart([{ name: "kg", color: "#FB3B63", bars: true, zero: true, pts: weeks }])}</section>
      ${main.length ? `<section class="card"><h2>1RM-Verlauf</h2>${chart(main.map((k, i) => ({ name: LIBK[k].n, color: cols[i], pts: dailyAgg(lifts(k), "max", (e) => e.meta?.e1rm || e1rm(e.v2 || 0, e.v1 || 0)).sort((a, b) => a[0] - b[0]) })), { dec: 0 })}</section>` : `<section class="card"><p class="empty">Logge Trainings mit Gewicht über „Krafttraining“, dann siehst du hier deinen 1RM-Verlauf.</p></section>`}`;
  } };

  /* =====================================================================
     3) KOPF & ERHOLUNG
     ===================================================================== */
  const FACES = { v1: ["😞", "🙁", "😐", "🙂", "😄"], v2: ["🪫", "😴", "😐", "⚡", "🔋"], v3: ["😌", "🙂", "😐", "😟", "😫"] };
  F.QXT.mood = "Abend-Check-in";
  F.QX.mood = (root) => {
    const ex = E().find((e) => e.type === "mood" && !e.meta?.breath && dayKey(e.ts) === today());
    const val = { v1: ex?.v1 || 0, v2: ex?.v2 || 0, v3: ex?.v3 || 0 };
    root.innerHTML = `<section class="q mood">${[["v1", "Wie war deine Stimmung?"], ["v2", "Wie viel Energie hattest du?"], ["v3", "Wie gestresst warst du?"]].map(([k, l]) => `<div><h3>${l}</h3><div class="faces">${FACES[k].map((f, i) => `<button data-k="${k}" data-v="${i + 1}" class="${val[k] === i + 1 ? "on" : ""}">${f}</button>`).join("")}</div></div>`).join("")}
      <label>Notiz (optional)<input id="mn" value="${esc(ex?.note || "")}" placeholder="z. B. lange Meetings, guter Lauf"></label>
      <button class="btn block big" id="ms">Speichern</button><a class="btn ghost block" href="#atem">2-Minuten-Atemübung</a></section>`;
    $$(".faces button", root).forEach((b) => b.onclick = () => { val[b.dataset.k] = Number(b.dataset.v); $$(`.faces button[data-k="${b.dataset.k}"]`, root).forEach((x) => x.classList.toggle("on", x === b)); vib(6); });
    $("#ms", root).onclick = async () => {
      if (!val.v1 || !val.v2 || !val.v3) return toast("Bitte alle drei antippen");
      await F.addEntries([{ type: "mood", ts: iso(), ...val, note: $("#mn", root).value, ext_id: `mood:${today()}`, upsert: true }]);
      toast("✓ Check-in gespeichert – danke!", "ok"); location.hash = "#heute";
    };
  };
  F.ROUTES.atem = { tab: "heute", title: () => "Atemübung", render: async (root) => {
    root.innerHTML = `<section class="breath"><div class="bcirc" id="bc"><span id="bt">Bereit?</span></div>
      <p class="center" id="bp">Ruhig sitzen oder liegen. 4 Sekunden ein, 6 Sekunden aus – 2 Minuten. Das beruhigt das Nervensystem und hebt meist die HRV.</p>
      <div class="seg center" id="bd"><button data-d="60">1 Min.</button><button data-d="120" class="on">2 Min.</button><button data-d="300">5 Min.</button></div>
      <button class="btn block big" id="bs">Start</button></section>`;
    let dur = 120; $$("#bd button", root).forEach((b) => b.onclick = () => { dur = Number(b.dataset.d); $$("#bd button", root).forEach((x) => x.classList.toggle("on", x === b)); });
    $("#bs", root).onclick = async () => {
      $("#bs", root).hidden = true; $("#bd", root).hidden = true; try { F.keepAwake?.(true); } catch (e) {}
      const t0 = Date.now(), c = $("#bc", root), tx = $("#bt", root), p = $("#bp", root); let phase = -1;
      const tick = () => {
        if (!document.body.contains(c)) return; const el = (Date.now() - t0) / 1000, left = dur - el;
        if (left <= 0) { tx.textContent = "Fertig 🙏"; c.className = "bcirc"; p.textContent = "Gut gemacht."; vib([30, 80, 30]);
          F.addEntries([{ type: "mood", ts: iso(), meta: { breath: dur } }]).then(() => toast("✓ Atemübung gespeichert", "ok")); try { F.keepAwake?.(false); } catch (e) {} return; }
        const cyc = el % 10, ph = cyc < 4 ? 0 : 1;
        if (ph !== phase) { phase = ph; c.className = "bcirc " + (ph ? "out" : "in"); tx.textContent = ph ? "Ausatmen" : "Einatmen"; vib(ph ? [10] : [20]); }
        p.textContent = `noch ${hms(left)}`; requestAnimationFrame(tick);
      };
      tick();
    };
  } };
  F.VIEWS.kopf = { label: "Kopf", render: async (root) => {
    const M_ = E().filter((e) => e.type === "mood" && !e.meta?.breath && e.v1);
    const byDay = new Map(M_.map((e) => [dayKey(e.ts), e]));
    const sleepOf = (d) => E().find((e) => e.type === "sleep" && dayKey(e.ts) === d)?.v1;
    const ran = (d) => E().some((e) => isRun(e) && dayKey(e.ts) === d);
    const lifted = (d) => E().some((e) => ["strength", "pushups"].includes(e.type) && dayKey(e.ts) === d);
    const breathed = (d) => E().some((e) => e.type === "mood" && e.meta?.breath && dayKey(e.ts) === d);
    const steps = (d) => Math.max(0, ...E().filter((e) => e.type === "steps" && dayKey(e.ts) === d).map((e) => e.v1 || 0));
    const sup = (d) => E().some((e) => e.type === "supp" && dayKey(e.ts) === d);
    const days = [...byDay.keys()];
    const factors = [["Lauf am selben Tag", ran], ["Krafttraining am selben Tag", lifted], ["Mind. 7 h Schlaf", (d) => (sleepOf(d) ?? -1) >= 7], ["Atemübung gemacht", breathed], ["Über 8.000 Schritte", (d) => steps(d) >= 8000], ["Supplements genommen", sup]];
    const res = [];
    factors.forEach(([n, f]) => ["v1", "v2", "v3"].forEach((k) => {
      const yes = days.filter(f).map((d) => byDay.get(d)[k]), no = days.filter((d) => !f(d)).map((d) => byDay.get(d)[k]);
      if (yes.length >= 3 && no.length >= 3) { const a = avg(yes), b = avg(no), diff = (a - b) / b; if (Math.abs(diff) >= 0.08) res.push([n, k, diff, yes.length]); }
    }));
    res.sort((a, b) => Math.abs(b[2]) - Math.abs(a[2]));
    const lbl = { v1: "Stimmung", v2: "Energie", v3: "Stress" };
    const s = (k) => dailyAgg(M_.filter((e) => dayKey(e.ts) >= addDays(today(), -60)), "avg", (e) => e[k]).sort((a, b) => a[0] - b[0]);
    root.innerHTML = `<section class="card"><div class="card-head"><h2>Stimmung · Energie · Stress</h2><a class="small" href="#q/mood">Check-in →</a></div>
      ${M_.length ? chart([{ name: "Stimmung", color: "#FBBF24", pts: s("v1") }, { name: "Energie", color: "#34D399", pts: s("v2") }, { name: "Stress", color: "#FB3B63", pts: s("v3") }], { dec: 0, yMin: 1, yMax: 5 }) : `<p class="empty">Noch keine Check-ins. Abends 10 Sekunden reichen.</p>`}</section>
      <section class="card"><h2>Was dir guttut</h2>${res.length ? `<ul class="ins">${res.slice(0, 6).map(([n, k, d, c]) => `<li>${n}: <b>${lbl[k]} ${d > 0 ? "+" : "−"}${Math.round(Math.abs(d) * 100)} %</b> <span class="muted small">(${c} Tage)</span>${k === "v3" ? (d < 0 ? " – weniger Stress 👍" : "") : ""}</li>`).join("")}</ul><p class="small muted" style="margin:0">Zusammenhänge aus deinen eigenen Daten – keine Beweise für Ursache und Wirkung.</p>`
        : `<p class="small muted">Nach etwa 2–3 Wochen täglicher Check-ins zeige ich hier, was deine Stimmung, Energie und deinen Stress beeinflusst – z. B. Läufe, Schlaf oder Atemübungen.</p>`}</section>
      <section class="card"><h2>Atemübung</h2><p class="small muted" style="margin:0">${E().filter((e) => e.meta?.breath).length} Übungen bisher.</p><a class="btn ghost" href="#atem">Jetzt 2 Minuten</a></section>
      <p class="small muted center">Wenn es dir über längere Zeit nicht gut geht, sprich mit jemandem, dem du vertraust, oder mit deiner Hausärztin / deinem Hausarzt.</p>`;
  } };

  /* =====================================================================
     4) XP · LEVEL · CHALLENGES · RÜCKBLICK
     ===================================================================== */
  function xpByDay() {
    const m = new Map(), add = (d, v) => m.set(d, (m.get(d) || 0) + v), once = new Set();
    E().forEach((e) => {
      const d = dayKey(e.ts);
      switch (e.type) {
        case "pushups": add(d, 0.5 * (e.v1 || 0)); break;
        case "strength": add(d, 5 * (e.v3 || 1)); break;
        case "hold": add(d, (e.v1 || 0) / 10); break;
        case "activity": add(d, isRun(e) ? 10 * (e.v1 || 0) : (e.v2 || 0)); break;
        case "supp": add(d, 5); break;
        case "mood": add(d, e.meta?.breath ? 15 : 10); break;
        case "weight": case "hr": case "bp": case "sleep": case "lab": { const k = d + e.type; if (!once.has(k)) { once.add(k); add(d, 5); } break; }
      }
    });
    return m;
  }
  const LV_NAMES = [[1, "Starter"], [5, "Aktiv"], [10, "Athlet"], [15, "Ausdauer-Profi"], [20, "Eisern"], [30, "Elite"], [40, "Legende"]];
  function level(xp) { let n = 1, need = 300; while (xp >= need) { xp -= need; n++; need = 300 + 120 * (n - 1); } return { n, cur: xp, need, name: [...LV_NAMES].reverse().find(([l]) => n >= l)[1] }; }
  F.levelInfo = () => level(totalXP());
  function totalXP() { let s = 0; xpByDay().forEach((v) => s += v); return Math.round(s); }
  async function challenges(month = today().slice(0, 7)) {
    const g = { pushups: 100, weeklyKm: 30, ...((await kv()).daily || {}) };
    const [y, mo] = month.split("-").map(Number), dim = new Date(y, mo, 0).getDate(), from = `${month}-01`, to = `${month}-${pad(dim)}`;
    const In = (e) => dayKey(e.ts) >= from && dayKey(e.ts) <= to;
    const push = E().filter((e) => e.type === "pushups" && In(e)).reduce((s, e) => s + (e.v1 || 0), 0);
    const km = E().filter((e) => isRun(e) && In(e)).reduce((s, e) => s + (e.v1 || 0), 0);
    const trainDays = new Set(E().filter((e) => ["pushups", "strength", "activity", "hold"].includes(e.type) && In(e)).map((e) => dayKey(e.ts))).size;
    const suppDays = new Set(E().filter((e) => e.type === "supp" && In(e)).map((e) => dayKey(e.ts))).size;
    const moods = E().filter((e) => e.type === "mood" && In(e) && !e.meta?.breath).length;
    const sets = E().filter((e) => e.type === "strength" && In(e)).length;
    const r = (v, s) => Math.max(s, Math.round(v / s) * s);
    return [
      ["pulse", "Liegestütze", push, r(g.pushups * dim * 0.9, 100), ""],
      ["run", "Laufkilometer", km, r((g.weeklyKm || 20) * dim / 7, 10), " km"],
      ["calendar", "Trainingstage", trainDays, Math.round(dim * 0.65), ""],
      ["dumbbell", "Kraftsätze", sets, 120, ""],
      ["pill", "Supplement-Tage", suppDays, dim - 2, ""],
      ["smile", "Check-ins", moods, 20, ""],
    ];
  }
  F.hook("heute-mid", async (el) => {
    const cfg = await supps(); F.state._supps = cfg;
    const xp = totalXP(), lv = level(xp), today_xp = Math.round(xpByDay().get(today()) || 0);
    const ch = await challenges(), mName = new Date().toLocaleDateString("de-DE", { month: "long" });
    const lastLv = Number(localStorage.getItem("fit_lv") || 0);
    if (lastLv && lv.n > lastLv) setTimeout(() => F.celebrate?.(`Level ${lv.n} erreicht – ${lv.name}!`), 600);
    try { localStorage.setItem("fit_lv", lv.n); } catch (e) {}
    const race = (await kv()).race, plan = race ? runPlan(race) : null, todayRun = plan ? plan.today : null;
    const ws = getWS();
    el.innerHTML = `
      ${ws ? `<a class="card live" href="#w"><b>${esc(ws.name)} läuft</b><span class="s">seit ${hms((Date.now() - ws.start) / 1000)} · weiter →</span></a>` : ""}
      ${F.LEAN ? "" : suppCard(cfg)}
      <section class="card lvl" data-go="#erfolge"><div class="lvl-row"><div class="lvl-badge">${lv.n}</div><div style="min-width:0;flex:1"><span class="l">Level ${lv.n} · ${lv.name}</span>
        <div class="bar"><i style="width:${(lv.cur / lv.need) * 100}%"></i></div><span class="s">${fmt(lv.cur)} / ${fmt(lv.need)} XP bis Level ${lv.n + 1} · heute +${today_xp} XP</span></div></div>
        <div class="card-head" style="margin-top:4px"><h3>${mName}-Challenges</h3><a class="small" href="#erfolge">Alle →</a></div>
        ${ch.slice(0, F.LEAN ? 2 : 3).map(([ic, n, v, tgt, u]) => `<div class="ch"><span>${F.ic(ic, "inl")} ${n}</span><span class="mono">${fmt(v, u ? 1 : 0)}/${fmt(tgt)}${u}</span><div class="bar"><i style="width:${Math.min(100, (v / tgt) * 100)}%"></i></div></div>`).join("")}</section>
      ${todayRun && F.injuryBlock?.("run") ? `<a class="card runtoday" href="#verletzung"><span class="l">Laufplan pausiert</span><b>${esc(F.injuryBlock("run").label)}</b><span class="s">Heute kein Lauf – Erholung geht vor. Status aktualisieren →</span></a>` : todayRun ? `<a class="card runtoday" href="#lauf"><span class="l">Heute im Laufplan · ${esc(plan.label)}</span><b>${esc(todayRun.title)}</b><span class="s">${esc(todayRun.detail)}</span></a>` : ""}
      ${F.LEAN ? "" : `<section class="quick">
        <a class="qa" href="#w"><span>🏋️</span>Krafttraining</a><a class="qa" href="#q/mood"><span>🧠</span>Check-in</a><a class="qa" href="#atem"><span>🫁</span>Atmen</a><a class="qa" href="#lauf"><span>🏃</span>Laufplan</a>
      </section>`}`;
    $$("[data-sg]", el).forEach((b) => b.onclick = async () => { if (b.disabled) return; b.disabled = true; b.classList.add("busy"); try { await toggleSupp(cfg.groups.find((g) => g.id === b.dataset.sg)); } catch (e) { toast("Konnte nicht speichern: " + e.message, "err"); b.disabled = false; b.classList.remove("busy"); } });
    const lc = $(".lvl", el); lc.onclick = (ev) => { if (!ev.target.closest("a,button")) location.hash = "#erfolge"; };
  });
  F.ROUTES.erfolge = { tab: "ziele", title: () => "Erfolge", render: async (root) => {
    const xp = totalXP(), lv = level(xp), m = today().slice(0, 7);
    const months = [...Array(6)].map((_, i) => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - i); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; });
    const all = await Promise.all(months.map((x) => challenges(x)));
    const xd = xpByDay(), last30 = [...Array(30)].map((_, i) => { const d = addDays(today(), -29 + i); return [tsNum(d), Math.round(xd.get(d) || 0)]; });
    const st = F.streak?.() || { current: 0, best: 0 };
    root.innerHTML = `<section class="card lvl"><div class="lvl-row"><div class="lvl-badge big">${lv.n}</div><div style="flex:1;min-width:0"><span class="l">${lv.name}</span><b style="font-family:var(--display);font-size:1.4rem">${fmt(xp)} XP gesamt</b>
        <div class="bar"><i style="width:${(lv.cur / lv.need) * 100}%"></i></div><span class="s">noch ${fmt(lv.need - lv.cur)} XP bis Level ${lv.n + 1}</span></div></div>
        ${chart([{ name: "XP", color: "#FBBF24", bars: true, zero: true, pts: last30 }])}
        <p class="small muted" style="margin:0">XP gibt es für alles: ½ pro Liegestütz, 5 pro Kraftsatz, 10 pro Laufkilometer, 5 pro Messung/Supplement-Gruppe, 10 pro Check-in, 15 pro Atemübung.</p></section>
      <section class="card"><h2>Challenges ${new Date().toLocaleDateString("de-DE", { month: "long" })}</h2>${all[0].map(([ic, n, v, tgt, u]) => `<div class="ch"><span>${F.ic(ic, "inl")} ${n}</span><span class="mono">${fmt(v, u ? 1 : 0)}/${fmt(tgt)}${u} ${v >= tgt ? "✅" : ""}</span><div class="bar"><i style="width:${Math.min(100, (v / tgt) * 100)}%"></i></div></div>`).join("")}</section>
      <section class="card"><h2>Abzeichen</h2><div class="badges">${months.map((x, i) => { const done = all[i].filter(([, , v, t]) => v >= t); return done.map(([ic, n]) => `<span class="badge on">${F.ic(ic, "inl")} ${n} · ${new Date(x + "-15").toLocaleDateString("de-DE", { month: "short", year: "2-digit" })}</span>`).join(""); }).join("") || `<span class="small muted">Schließe eine Monats-Challenge ab, um dein erstes Abzeichen zu bekommen.</span>`}
        ${st.best >= 7 ? `<span class="badge on">${F.ic("flame", "inl")} ${st.best}-Tage-Serie</span>` : ""}${lv.n >= 5 ? `<span class="badge on">${F.ic("star", "inl")} Level 5</span>` : ""}${lv.n >= 10 ? `<span class="badge on">🌟 Level 10</span>` : ""}</div></section>
      <a class="card wrappedlink" href="#rueckblick/${today().slice(0, 4)}"><b>${F.ic("calendar", "inl")} Dein Jahresrückblick ${today().slice(0, 4)}</b><span class="s">Kilometer, Liegestütze, Bestleistungen und mehr →</span></a>`;
  } };
  F.ROUTES.rueckblick = { tab: "ziele", title: (y) => `Rückblick ${y || today().slice(0, 4)}`, render: async (root, y = today().slice(0, 4)) => {
    const In = (e) => String(e.ts).startsWith(y), L = E().filter(In);
    const runs = L.filter(isRun), km = runs.reduce((s, e) => s + (e.v1 || 0), 0), runMin = runs.reduce((s, e) => s + (e.v2 || 0), 0);
    const push = L.filter((e) => e.type === "pushups").reduce((s, e) => s + (e.v1 || 0), 0);
    const pushDays = dailyAgg(L.filter((e) => e.type === "pushups")).sort((a, b) => b[1] - a[1]);
    const sets = L.filter((e) => e.type === "strength"), vol = sets.reduce((s, e) => s + (e.v1 || 0) * (e.v2 || 0) * (e.v3 || 1), 0);
    const days = new Set(L.filter((e) => ["pushups", "strength", "activity", "hold"].includes(e.type)).map((e) => dayKey(e.ts))).size;
    const longest = runs.reduce((b, e) => (!b || e.v1 > b.v1 ? e : b), null);
    const byMonth = {}; runs.forEach((e) => { const m = String(e.ts).slice(5, 7); byMonth[m] = (byMonth[m] || 0) + e.v1; });
    const topM = Object.entries(byMonth).sort((a, b) => b[1] - a[1])[0];
    const W = L.filter((e) => e.type === "weight").sort((a, b) => (a.ts < b.ts ? -1 : 1));
    const sleep = avg(L.filter((e) => e.type === "sleep").map((e) => e.v1));
    const supp = new Set(L.filter((e) => e.type === "supp").map((e) => dayKey(e.ts))).size;
    let xp = 0; xpByDay().forEach((v, d) => { if (d.startsWith(y)) xp += v; });
    const card = (big, unit, label, sub = "", c = "#FB3B63") => `<section class="wr" style="--c:${c}"><span class="l">${label}</span><b>${big}<small>${unit}</small></b>${sub ? `<span class="s">${sub}</span>` : ""}</section>`;
    root.innerHTML = `<section class="wr hero"><span class="l">Dein Jahr</span><b>${y}</b><span class="s">${days} aktive Tage · ${fmt(Math.round(xp))} XP</span></section>
      ${card(fmt(km, 0), "km", "gelaufen", `${runs.length} Läufe · ${Math.round(runMin / 60)} Stunden${topM ? ` · stärkster Monat: ${new Date(`${y}-${topM[0]}-15`).toLocaleDateString("de-DE", { month: "long" })}` : ""}`, "#F97316")}
      ${longest ? card(fmt(longest.v1, 1), "km", "längster Lauf", dateDE(longest.ts), "#F97316") : ""}
      ${card(fmt(push), "", "Liegestütze", pushDays[0] ? `bester Tag: ${fmt(pushDays[0][1])} am ${dateDE(F.isoLocal(new Date(pushDays[0][0])))}` : "", "#FB3B63")}
      ${sets.length ? card(fmt(vol / 1000, 1), "t", "bewegt im Krafttraining", `${sets.length} Sätze`, "#34D399") : ""}
      ${W.length > 1 ? card(`${W[W.length - 1].v1 - W[0].v1 > 0 ? "+" : ""}${fmt(W[W.length - 1].v1 - W[0].v1, 1)}`, "kg", "Gewicht", `${fmt(W[0].v1, 1)} → ${fmt(W[W.length - 1].v1, 1)} kg`, "#A78BFA") : ""}
      ${sleep ? card(fmt(sleep, 1), "h", "Ø Schlaf", "", "#818CF8") : ""}
      ${supp ? card(fmt(supp), "", "Tage Supplements", "", "#38BDF8") : ""}
      <p class="small muted center">Weiter so – nächstes Jahr wird noch stärker.</p>`;
  } };

  /* =====================================================================
     5) LAUFPLAN MIT WETTKAMPFZIEL
     ===================================================================== */
  const DIST = { 5: "5 km", 10: "10 km", 21.0975: "Halbmarathon", 42.195: "Marathon" };
  const PEAK = { 5: 35, 10: 45, 21.0975: 55, 42.195: 70 };
  const LONG_MAX = { 5: 12, 10: 16, 21.0975: 21, 42.195: 32 };
  function weekKm(a) { return E().filter((e) => isRun(e) && dayKey(e.ts) >= a && dayKey(e.ts) <= addDays(a, 6)).reduce((s, e) => s + (e.v1 || 0), 0); }
  function prognosis(dist) {
    let best = null; E().filter(isRun).filter((e) => dayKey(e.ts) >= addDays(today(), -120) && e.v1 >= 3 && e.v2 > 0).forEach((e) => { if (e.v1 < dist * 0.3) return; const t = e.v2 * 60 * Math.pow(dist / e.v1, 1.06); if (!best || t < best) best = t; });
    return best;
  }
  function runPlan(r) {
    const d = Number(r.dist), T = Number(r.target), t = today(), ws = addDays(t, -((new Date().getDay() + 6) % 7));
    const raceWs = addDays(r.date, -((new Date(r.date + "T12:00:00").getDay() + 6) % 7));
    const nWeeks = Math.max(1, Math.round((new Date(raceWs) - new Date(ws)) / (7 * 864e5)) + 1);
    const base = Math.max(12, avg([1, 2, 3, 4].map((i) => weekKm(addDays(ws, -7 * i)))) || 12), peak = Math.max(base, PEAK[d] || 45);
    const per = (dd) => (T * Math.pow(dd / d, 1.06)) / dd; // s/km, Riegel aus Zielzeit
    const pRace = T / d, p5 = per(5), p10 = per(10), pM = per(42.195), pEasy = Math.max(pM + 60, pRace + 75);
    const days = Number(r.days) || 3;
    const weeks = []; let v = base;
    for (let i = 0; i < nWeeks; i++) {
      const toRace = nWeeks - 1 - i; let km;
      if (toRace === 0) km = Math.max(d + 6, v * 0.45); else if (toRace === 1) km = v * 0.7; else if ((i + 1) % 4 === 0) km = v * 0.8; else { v = Math.min(peak, v * 1.08); km = v; }
      km = Math.round(km);
      const reps = d <= 5 ? [8, 0.4] : d <= 10 ? [6, 0.8] : d <= 21.1 ? [5, 1] : [3, 3];
      const ints = reps[1] < 1 ? `${reps[0]} × ${reps[1] * 1000} m` : `${reps[0]} × ${reps[1]} km`;
      const intPace = d <= 10 ? per(d <= 5 ? 1.5 : 3) : d <= 21.1 ? p10 : per(21.0975);
      const qK = toRace === 0 ? 5 : Math.round(4 + reps[0] * reps[1] * 1.4); // inkl. Ein-/Auslaufen und Trabpausen
      const quality = toRace === 0 ? { t: "Lockerer Lauf mit 4 Steigerungen", k: qK, det: `5 km locker @ ${pace(pEasy)} /km + 4 × 20 s zügig` } : { t: `Intervalle ${ints}`, k: qK, det: `2 km einlaufen, ${ints} @ ${pace(intPace)} /km mit Trabpausen, 2 km auslaufen` };
      const easyN = Math.max(1, days - 2);
      const long = toRace === 0 ? d : Math.min(LONG_MAX[d] || 20, Math.max(8, qK, Math.round(km * 0.35)));
      const easyK = Math.max(5, Math.round((km - qK - long) / easyN));
      km = Math.round(toRace === 0 ? qK + easyK * easyN + d : qK + long + easyK * easyN);
      const sessions = [quality, ...Array(easyN).fill(0).map((_, j) => ({ t: j === 0 && days >= 4 ? "Zone 2 + Tempo" : "Zone 2 locker", k: easyK, det: j === 0 && days >= 4 ? `${easyK} km locker, davon ${Math.round(easyK / 3)} km @ ${pace(pRace)} /km` : `${easyK} km @ ${pace(pEasy)} /km – unterhalten möglich, Nasenatmung` })),
        toRace === 0 ? { t: `🏁 ${DIST[d]} – Wettkampf`, k: d, det: `Ziel ${hms(T)} = ${pace(pRace)} /km. Locker loslaufen, ab der Hälfte nach Gefühl.` } : { t: "Langer Lauf", k: long, det: `${long} km @ ${pace(pEasy + 10)} /km, ganz ruhig` }];
      weeks.push({ start: addDays(ws, 7 * i), km, sessions, deload: (i + 1) % 4 === 0 && toRace > 1, taper: toRace <= 1 });
    }
    // Wochentage: Di Qualität, Do (Sa) locker, So lang
    const map = days >= 4 ? { 2: 0, 4: 1, 6: 2, 7: 3 } : { 2: 0, 4: 1, 7: 2 };
    const wd = ((new Date().getDay() + 6) % 7) + 1, idx = map[wd];
    const cur = weeks[0], todayS = idx != null && cur ? cur.sessions[Math.min(idx, cur.sessions.length - 1)] : null;
    const done = weekKm(ws);
    return { weeks, label: `${DIST[d]} in ${hms(T)}`, pRace, pEasy, p5, p10, today: todayS ? { title: `${todayS.t} · ${todayS.k} km`, detail: todayS.det } : wd === 1 || wd === 3 || wd === 5 ? { title: "Ruhetag oder Kraft", detail: "Erholung ist Training – heute locker bewegen oder Krafttraining." } : null, doneKm: done };
  }
  F.ROUTES.lauf = { tab: "ziele", title: () => "Laufplan", render: async (root) => {
    const r = (await kv()).race;
    const form = (x = {}) => `<section class="card"><h2>${x.dist ? "Ziel ändern" : "Dein Wettkampfziel"}</h2>
      <form id="rf"><label>Distanz<select name="dist">${Object.entries(DIST).map(([k, l]) => `<option value="${k}" ${Number(x.dist) === Number(k) ? "selected" : ""}>${l}</option>`).join("")}</select></label>
        <div class="row"><label>Zielzeit (h:mm:ss)<input name="target" required placeholder="1:50:00" value="${x.target ? hms(x.target) : ""}"></label><label>Datum<input type="date" name="date" required value="${x.date || addDays(today(), 84)}"></label></div>
        <label>Lauftage pro Woche<select name="days">${[3, 4].map((n) => `<option ${Number(x.days || 3) === n ? "selected" : ""}>${n}</option>`).join("")}</select></label>
        <button class="btn">Plan erstellen</button></form></section>`;
    if (!r) { root.innerHTML = `<section class="card"><p>Setz dir ein Ziel – z. B. Halbmarathon unter 1:50 in 12 Wochen. Daraus entsteht ein Wochenplan mit lockeren Läufen, einem Intervalltraining und einem langen Lauf. Steigerung max. 8 % pro Woche, jede 4. Woche leichter, vor dem Rennen Tapering.</p></section>${form()}`; }
    else {
      const p = runPlan(r), prog = prognosis(Number(r.dist)), diffS = prog ? (prog - r.target) / Number(r.dist) : null;
      const cw = p.weeks[0], left = Math.max(0, Math.round((new Date(r.date) - new Date(today())) / 864e5));
      root.innerHTML = `<section class="d-hero" style="--c:#F97316"><span class="l">${esc(p.label)} · in ${left} Tagen</span><b class="v">${prog ? hms(prog) : "–"}<small>Prognose</small></b>
          ${diffS != null ? `<span class="delta ${diffS <= 0 ? "up" : "down"}">${diffS <= 0 ? "▲ auf Kurs" : `▼ noch ${Math.round(diffS)} s/km schneller nötig`}</span>` : `<span class="s muted">Prognose ab ersten Läufen über 3 km</span>`}</section>
        <section class="stats"><div><span class="l">Renntempo</span><b>${pace(p.pRace)}</b></div><div><span class="l">Locker</span><b>${pace(p.pEasy)}</b></div><div><span class="l">10-km-Tempo</span><b>${pace(p.p10)}</b></div></section>
        <section class="card"><div class="card-head"><h2>Diese Woche</h2><span class="mono">${fmt(p.doneKm, 1)} / ${fmt(cw.km)} km</span></div><div class="bar"><i style="width:${Math.min(100, (p.doneKm / cw.km) * 100)}%"></i></div>
          <div class="list">${cw.sessions.map((s) => `<div class="li"><span><span class="t">${esc(s.t)} · ${s.k} km</span><br><span class="s">${esc(s.det)}</span></span></div>`).join("")}</div>
          <p class="small muted" style="margin:0">Läufe kommen automatisch von Strava. Tage: Di Qualität · Do locker${Number(r.days) >= 4 ? " · Sa locker" : ""} · So lang.</p></section>
        <section class="card"><h2>Alle Wochen</h2><div class="list">${p.weeks.map((w, i) => `<div class="li"><span><span class="t">Woche ${i + 1} · ${dateDE(w.start)}</span><br><span class="s">${w.sessions.map((s) => s.t.replace(/ ·.*/, "")).join(" · ")}</span></span><span class="mono">${w.km} km ${w.taper ? "🏁" : w.deload ? "↓" : ""}</span></div>`).join("")}</div>
          <p class="small muted" style="margin:0">↓ = Entlastungswoche · 🏁 = Tapering. Bei Schmerzen oder schlechter Tagesform lieber einen Lauf streichen.</p></section>
        ${form(r)}<button class="btn ghost small" id="rDel" style="justify-self:center">Ziel entfernen</button>`;
      $("#rDel", root).onclick = async () => { if (!confirm("Laufziel entfernen?")) return; await kvSet("race", null); toast("Laufziel entfernt"); F.render(); };
    }
    $("#rf", root).onsubmit = async (ev) => {
      ev.preventDefault(); const d = Object.fromEntries(new FormData(ev.target)); const parts = String(d.target).split(":").map(Number);
      const sec = parts.length === 3 ? parts[0] * 3600 + parts[1] * 60 + parts[2] : parts.length === 2 ? parts[0] * 60 + parts[1] : NaN;
      if (!sec || sec < 600) return toast("Zielzeit bitte als h:mm:ss, z. B. 1:50:00", "err");
      if (d.date <= today()) return toast("Datum muss in der Zukunft liegen", "err");
      await kvSet("race", { dist: Number(d.dist), target: sec, date: d.date, days: Number(d.days) }); toast(`✓ Laufplan erstellt: ${DIST[d.dist]} in ${hms(sec)}`, "ok"); F.render();
    };
  } };
  F.hook("ziele-top", async (el) => {
    const r = (await kv()).race;
    el.innerHTML = `<a class="card runtoday" href="#lauf"><span class="l">Laufplan</span><b>${r ? `${DIST[r.dist]} in ${hms(r.target)} · ${dateDE(r.date)}` : "Wettkampfziel setzen →"}</b><span class="s">${r ? "Wochenplan, Tempi und Prognose ansehen →" : "z. B. Halbmarathon unter 1:50 – mit Wochenplan"}</span></a>
      <a class="card runtoday" href="#erfolge" style="--c:#FBBF24"><span class="l">Erfolge</span><b>Level ${level(totalXP()).n} · Monats-Challenges & Abzeichen →</b></a>`;
  });
  // Einstieg Krafttraining auch unter „Erfassen“
  F.hook("erfassen", async (el) => { el.innerHTML = `<a class="card runtoday" href="#w" style="--c:#34D399"><span class="l">Krafttraining mit Gewicht</span><b>${getWS() ? "Laufendes Training fortsetzen →" : "Training starten (Push, Pull, Beine …) →"}</b><span class="s">60 Übungen · kg × Wdh. × RPE · Pausentimer · Fortschrittsvorschläge</span></a>`; });
})();
