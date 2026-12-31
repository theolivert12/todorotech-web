/* Todorotech Fit – Wettbewerbe gegeneinander (Liegestütze, Plank, Rücken, Schritte, Lauf-km, aktive Minuten)
   Jede Person kann einen Wettbewerb anlegen, alle anderen können sich einbuchen. Gezählt wird automatisch aus den eigenen Einträgen. */
(() => {
  const F = window.FIT; if (!F) return;
  const { api, esc, fmt, toast, today, addDays, dateDE } = F;
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const METRIC = { pushups: ["Liegestütze", "", "dumbbell"], steps: ["Schritte", "", "run"], runkm: ["Lauf-Kilometer", "km", "route"], activemin: ["Aktive Minuten", "min", "timer"],
    plank: ["Plank: längste Zeit", "", "timer"], back: ["Superman und Schulterbrücke", "", "dumbbell"] };
  // Übungen, die sich direkt aus dem Wettbewerb starten lassen
  const CAMS = { pushups: ["pushups"], plank: ["plank"], back: ["superman", "bridge"] };
  const PRESETS = [
    ["Liegestütz-Woche", "pushups", "sum", 7], ["Wer schafft am meisten an einem Tag?", "pushups", "day", 7],
    ["Schritte-Duell", "steps", "sum", 7], ["Lauf-Monat", "runkm", "sum", 30],
    ["Plank-Duell", "plank", "day", 7], ["Starker Rücken", "back", "sum", 30],
  ];
  const ic = (n) => F.ic ? F.ic(n) : "";
  const val = (m, v) => m === "plank" ? `${Math.floor(v / 60)}:${String(Math.round(v % 60)).padStart(2, "0")} min` : `${m === "runkm" ? (Math.round(v * 10) / 10).toLocaleString("de-DE") : fmt(Math.round(v))}${METRIC[m][1] ? " " + METRIC[m][1] : ""}`;
  const daysLeft = (e) => Math.round((new Date(e.end + "T12:00:00") - new Date(today() + "T12:00:00")) / 864e5);
  const stateTxt = (e) => e.state === "soon" ? `startet ${dateDE(e.start).slice(0, 6)}` : e.state === "done" ? "beendet" : daysLeft(e) === 0 ? "letzter Tag" : `noch ${daysLeft(e) + 1} Tage`;
  const medal = (r) => `<span class="ev-rk ev-rk${r <= 3 ? r : 0}">${r}</span>`;
  let cache = null;
  const load = async () => (cache = await api("events"));

  function card(e) {
    const m = METRIC[e.metric] || METRIC.pushups, me = e.board.find((r) => r.me), top = e.board.slice(0, 3);
    return `<a class="card ev-card" href="#wettbewerbe/${e.id}">
      <div class="ev-h"><span class="ico">${ic(m[2])}</span><span class="ev-t"><b>${esc(e.title)}</b><span class="small muted">${m[0]}${e.mode === "day" && e.metric !== "plank" ? " · bester Tag" : ""} · ${stateTxt(e)} · ${e.board.length} dabei</span></span>
        ${e.joined ? `<span class="pill ok">dabei</span>` : e.state !== "done" ? `<span class="pill">mitmachen</span>` : ""}</div>
      ${top.length ? `<div class="ev-mini">${top.map((r) => `<span class="${r.me ? "me" : ""}">${medal(r.rank)} ${esc(r.name)} <b>${val(e.metric, r.score)}</b></span>`).join("")}</div>` : ""}
      ${me && me.rank > 3 ? `<div class="small muted" style="margin-top:6px">Du: Platz ${me.rank} · ${val(e.metric, me.score)}</div>` : ""}
    </a>`;
  }

  function createForm() {
    const t = today();
    return `<details class="card" id="evNew"><summary><span class="sum-l"><span class="ico">${ic("plus")}</span><span><h3>Neuer Wettbewerb</h3><span class="small muted">Alle anderen können sich einbuchen</span></span></span></summary>
      <div class="chips">${PRESETS.map((p, i) => `<button class="chip" data-pre="${i}">${esc(p[0])}</button>`).join("")}</div>
      <form id="evForm" class="grid" style="gap:10px">
        <label>Name<input name="title" maxlength="60" required placeholder="z. B. Liegestütz-Woche"></label>
        <label>Was zählt?<select name="metric">${Object.entries(METRIC).map(([k, m]) => `<option value="${k}">${m[0]}</option>`).join("")}</select></label>
        <label id="evMode">Wertung<select name="mode"><option value="sum">Summe bis zum Stichtag</option><option value="day">Bester einzelner Tag</option></select></label>
        <label id="evGoal" hidden>Ziel je Person (Wiederholungen)<input type="number" name="goal" inputmode="numeric" min="1" max="100000" value="500"></label>
        <div class="row" style="gap:10px"><label style="flex:1">Start<input type="date" name="start" value="${t}" required></label><label style="flex:1">Stichtag<input type="date" name="end" value="${addDays(t, 6)}" min="${t}" required></label></div>
        <label class="check"><input type="checkbox" name="notify" checked> Die anderen per Benachrichtigung einladen</label>
        <button class="btn">Wettbewerb starten</button>
      </form></details>`;
  }

  F.ROUTES.wettbewerbe = { tab: "ziele", title: () => "Wettbewerbe", render: async (root, arg) => {
    if (arg) return detail(root, +arg);
    root.innerHTML = `<div class="small muted" style="padding:8px">Lade…</div>`;
    let d; try { d = await load(); } catch (e) { root.innerHTML = `<div class="card">${esc(e.message)}</div>`; return; }
    const live = d.events.filter((e) => e.state !== "done"), done = d.events.filter((e) => e.state === "done");
    root.innerHTML = `<p class="small muted" style="margin:0 0 12px">Miss dich mit den anderen. Gezählt wird automatisch${"\u00A0"}– Liegestütze zählen nur, wenn sie mit Kamera oder Bewegungssensor aufgenommen wurden, Plank ebenso. Superman und Schulterbrücke zählen nur mit Kamera. Allein geht es unter <a href="#erfolge">Monats-Challenges</a>.</p>
      ${createForm()}
      ${live.length ? `<h3 class="sec">Laufend & geplant</h3>${live.map(card).join("")}` : `<div class="card muted small">Noch kein Wettbewerb. Leg oben den ersten an.</div>`}
      ${done.length ? `<h3 class="sec">Beendet</h3>${done.map(card).join("")}` : ""}`;
    const f = $("#evForm", root);
    // Plank: es zählt immer die längste Zeit am Stück. Rücken: mit Ziel, z. B. 500.
    const fields = () => { $("#evMode", f).hidden = f.metric.value === "plank"; $("#evGoal", f).hidden = f.metric.value !== "back"; };
    f.metric.onchange = fields; fields();
    $$("[data-pre]", root).forEach((b) => b.onclick = () => { const p = PRESETS[+b.dataset.pre]; f.title.value = p[0]; f.metric.value = p[1]; f.mode.value = p[2]; f.end.value = addDays(f.start.value || today(), p[3] - 1); fields(); });
    f.onsubmit = async (ev) => {
      ev.preventDefault(); const b = f.querySelector("button.btn"); b.disabled = true;
      try { const r = await api("event_create", { title: f.title.value, metric: f.metric.value, mode: f.mode.value, start: f.start.value, end: f.end.value, goal: f.metric.value === "back" ? f.goal.value : null, notify: f.notify.checked });
        toast("Wettbewerb gestartet", "ok"); location.hash = `#wettbewerbe/${r.id}`; }
      catch (e) { toast(e.message, "err"); b.disabled = false; }
    };
  } };

  async function detail(root, id) {
    let e; try { e = await api(`event&id=${id}`); } catch (err) { root.innerHTML = `<div class="card">${esc(err.message)} <a href="#wettbewerbe">Zur Übersicht</a></div>`; return; }
    const m = METRIC[e.metric], me = e.board.find((r) => r.me), lead = e.board[0];
    const max = Math.max(1, ...e.board.map((r) => r.score));
    // Verlauf: kumuliert (Summe) bzw. Tageswerte (bester Tag), je Person eine Linie
    const days = []; for (let k = e.start; k <= (e.end < today() ? e.end : today()); k = addDays(k, 1)) days.push(k);
    const COLS = ["#FB3B63", "#38BDF8", "#34D399", "#FBBF24", "#A78BFA", "#F97316", "#F472B6", "#2DD4BF"];
    const series = e.board.map((r, i) => { let acc = 0; return { name: r.name, color: COLS[i % COLS.length], pts: days.map((k) => { const v = r.days?.[k] || 0; acc = e.mode === "day" ? v : acc + v; return [F.tsNum(k), acc]; }) }; });
    // Zählen und Teilen als Knöpfe, seltene Dinge (Umbenennen, Aussteigen, Löschen) als Liste darunter
    const open = e.state !== "done", admin = e.mine || F.state.admin, leave = open && e.joined;
    const go = (kind, label, k) => `<button class="btn${kind === "train" ? " ghost" : ""}" data-go="${kind}"${k ? ` data-k="${k}"` : ""}>${label}</button>`;
    const row = (rid, icon, label, attr = "", cls = "") => `<button class="navrow asbtn${cls}" id="${rid}"${attr}><span class="ico">${ic(icon)}</span><span><b>${label}</b></span></button>`;
    const count = !leave ? "" : e.metric === "pushups" ? go("cam", "Mit Kamera zählen") + go("train", "Bewegungssensor") : e.metric === "plank" ? go("cam", "Mit Kamera starten") + go("train", "Bewegungssensor") : (CAMS[e.metric] || []).map((k) => go("cam", esc(F.EX[k].name), k)).join("");
    const acts = (open && !e.joined ? `<button class="btn" id="evJoin">Mitmachen</button>` : count) + (navigator.share ? `<button class="btn ghost" id="evShare">${ic("share")}Teilen</button>` : "");
    root.innerHTML = `<a href="#wettbewerbe" class="small muted">‹ Alle Wettbewerbe</a>
      <section class="card ev-hero"><span class="ico">${ic(m[2])}</span><div><h2 style="margin:0">${esc(e.title)}</h2>
        <div class="small muted">${m[0]} · ${e.metric === "plank" ? "längste Zeit am Stück zählt" : e.mode === "day" ? "bester einzelner Tag zählt" : "Summe zählt"} · ${dateDE(e.start).slice(0, 6)} – ${dateDE(e.end).slice(0, 6)} · ${stateTxt(e)} · von ${esc(e.by)}</div></div></section>
      ${e.state === "done" && lead ? `<section class="card ev-win">${ic("trophy")}<div><b>${esc(lead.name)} gewinnt</b><div class="small muted">${val(e.metric, lead.score)}${lead.bestDay && e.mode === "day" ? ` am ${dateDE(lead.bestDay).slice(0, 6)}` : ""}</div></div></section>` : ""}
      <section class="card"><h3 style="margin-top:0">Rangliste</h3>
        ${e.board.length ? e.board.map((r) => `<div class="ev-row ${r.me ? "me" : ""}">${medal(r.rank)}<span class="ev-n">${esc(r.name)}${r.me ? " (du)" : ""}<span class="bar"><i style="width:${(r.score / max) * 100}%"></i></span>${r.credit ? `<span class="small muted">inkl. ${fmt(r.credit)} nachgezählt</span>` : ""}${r.open > 0 ? `<span class="small muted">${fmt(r.open)} von Hand eingetragen, zählen nicht</span>` : ""}${F.state.admin && r.credited ? `<button class="ev-cr" data-cr="${r.uid}" data-on="">Nachzählung zurücknehmen</button>` : F.state.admin && r.open > 0 ? `<button class="ev-cr" data-cr="${r.uid}" data-on="1">${fmt(r.open)} einmalig mitzählen</button>` : ""}</span>
          <span class="ev-s"><b>${val(e.metric, r.score)}</b>${e.state === "live" ? `<span class="small muted">heute ${val(e.metric, r.today)}</span>` : e.mode === "day" && r.bestDay ? `<span class="small muted">${dateDE(r.bestDay).slice(0, 6)}</span>` : ""}</span></div>`).join("") : `<p class="muted small">Noch niemand dabei.</p>`}
        ${e.goal && me ? `<p class="small" style="margin:10px 0 0">${me.score >= e.goal ? `Ziel ${val(e.metric, e.goal)} erreicht ✓` : `Dein Ziel: <b>${val(e.metric, e.goal)}</b>, noch ${val(e.metric, e.goal - me.score)}.`}</p>` : ""}
        ${me && lead && me.rank > 1 && e.state !== "done" ? `<p class="small" style="margin:10px 0 0">Bis Platz ${me.rank - 1}: <b>${val(e.metric, Math.max(0, e.board[e.board.indexOf(me) - 1].score - me.score) + (e.metric === "runkm" ? 0.1 : 1))}</b>.</p>` : me?.rank === 1 && e.board.length > 1 && e.state !== "done" ? `<p class="small" style="margin:10px 0 0">Du führst mit <b>${val(e.metric, me.score - e.board[1].score)}</b> Vorsprung.</p>` : ""}
      </section>
      ${days.length > 1 && e.board.length ? `<section class="card"><h3 style="margin-top:0">${e.mode === "day" ? "Pro Tag" : "Verlauf"}</h3><div id="evChart"></div>
        <div class="ev-leg">${series.map((s) => `<span><i style="background:${s.color}"></i>${esc(s.name)}</span>`).join("")}</div></section>` : ""}
      ${acts ? `<div class="btns">${acts}</div>` : ""}
      ${admin || leave ? `<section class="sgrp"><div class="sgrp-h"><h2>Verwalten</h2></div><div class="sgrp-b">
        ${admin ? `${row("evRen", "pen", "Umbenennen", ` aria-expanded="false" aria-controls="evRenForm"`)}<form id="evRenForm" class="setrow" hidden><label>Name<input name="title" maxlength="60" required value="${esc(e.title)}"></label><button class="btn">Name speichern</button></form>` : ""}
        ${leave ? row("evLeave", "logout", "Aussteigen") : ""}${admin ? row("evDel", "trash", "Löschen", "", " danger") : ""}</div></section>` : ""}
      <p class="small muted">${e.metric === "pushups" ? "<b>Liegestütze zählen nur, wenn du sie mit Kamera oder Bewegungssensor aufnimmst</b> – egal ob hier oder über Eintragen gestartet. Von Hand eingetragene Sätze (Schnell-Erfassen, Kraft-Logger) zählen nicht." : e.metric === "plank" ? "<b>Es zählt deine längste Plank am Stück</b>, gemessen mit Kamera oder Bewegungssensor." : e.metric === "back" ? "<b>Es zählen Superman und Schulterbrücke mit der Kamera</b>, beide zusammen. Von Hand eingetragene Sätze zählen nicht." : "Gezählt wird automatisch aus euren Einträgen (Uhr, Strava, Health Connect, Apple Health)."} Sichtbar ist für die anderen nur diese eine Zahl.</p>`;
    $$("[data-go]", root).forEach((b) => b.onclick = () => { const k = b.dataset.k || CAMS[e.metric][0]; if (b.dataset.go === "cam" && F.openCam) F.openCam(k); else F.openTrainer(k, k === "pushups" ? "accel" : undefined); });
    const ch = $("#evChart", root);
    if (ch) drawLines(ch, series, e);
    const act = (route, msg) => async () => { try { await api(route, { id }); toast(msg, "ok"); F.render(); } catch (err) { toast(err.message, "err"); } };
    $$("[data-cr]", root).forEach((b) => b.onclick = async () => {
      const r = e.board.find((x) => x.uid === +b.dataset.cr), on = !!b.dataset.on;
      if (!confirm(on ? `${fmt(r.open)} von Hand eingetragene Liegestütze von ${r.name} einmalig mitzählen? Spätere Handeinträge zählen weiterhin nicht.` : `Nachgezählte Liegestütze von ${r.name} wieder abziehen?`)) return;
      try { await api("event_credit", { id, uid: r.uid, on }); cache = null; toast(on ? `${fmt(r.open)} Liegestütze von ${r.name} mitgezählt ✓` : "Zurückgenommen", "ok"); F.render(); } catch (err) { toast(err.message, "err"); }
    });
    $("#evJoin", root) && ($("#evJoin", root).onclick = act("event_join", "Du bist dabei – viel Erfolg!"));
    $("#evLeave", root) && ($("#evLeave", root).onclick = () => confirm("Aus dem Wettbewerb aussteigen?") && act("event_leave", "Ausgestiegen")());
    const rf = $("#evRenForm", root);
    if (rf) {
      $("#evRen", root).onclick = (ev) => { rf.hidden = !rf.hidden; ev.currentTarget.setAttribute("aria-expanded", String(!rf.hidden)); if (!rf.hidden) rf.elements.title.focus(); };
      rf.onsubmit = async (ev) => {
        ev.preventDefault(); const b = $("button", rf); b.disabled = true;
        try { await api("event_rename", { id, title: rf.elements.title.value }); cache = null; toast("Name geändert", "ok"); F.render(); } catch (err) { toast(err.message, "err"); b.disabled = false; }
      };
    }
    $("#evDel", root) && ($("#evDel", root).onclick = async () => { if (!confirm(`„${e.title}“ für alle löschen?`)) return; try { await api("event_delete", { id }); toast("Gelöscht", "ok"); location.hash = "#wettbewerbe"; } catch (err) { toast(err.message, "err"); } });
    $("#evShare", root) && ($("#evShare", root).onclick = () => navigator.share({ title: e.title, text: `${e.title}: ${e.board.map((r) => `${r.rank}. ${r.name} ${val(e.metric, r.score)}`).join(" · ")}`, url: location.href }).catch(() => {}));
  }

  // Einfaches Liniendiagramm mehrerer Personen (SVG), Wochentage auf der Achse
  function drawLines(el, series, e) {
    const W = 340, H = 206, L = 44, R = 10, T = 24, B = 40, used = [];
    const xs = series[0].pts.map((p) => p[0]), x0 = xs[0], x1 = xs[xs.length - 1] || x0 + 1;
    const NT = F.niceTicks(0, Math.max(1, ...series.flatMap((s) => s.pts.map((p) => p[1]))) * 1.05), ymax = NT.t[NT.t.length - 1];
    const X = (t) => L + ((t - x0) / Math.max(1, x1 - x0)) * (W - L - R), Y = (v) => T + (1 - v / ymax) * (H - T - B);
    const ticks = F.axisLabels(F.dayTicks(x0, x1), X, L, W - R);
    const g = NT.t.map((v) => `<line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}" class="ev-grid"/><text x="${L - 6}" y="${Y(v) + 4}" text-anchor="end" class="ev-ax">${fmt(v, NT.dec)}</text>`).join("") + `<text x="2" y="12" class="ct" font-size="11">${esc(METRIC[e.metric][0])}${METRIC[e.metric][1] ? ` (${METRIC[e.metric][1]})` : e.metric === "plank" ? " (Sekunden)" : ""}</text><text x="${(L + W - R) / 2}" y="${H - 4}" text-anchor="middle" class="ct" font-size="11">Tag</text>`;
    const tk = ticks.map((t) => `<text x="${t.px}" y="${H - B + 15}" text-anchor="${t.a}" class="ev-ax">${esc(t.l)}</text>`).join("");
    const ln = series.map((s) => `<polyline fill="none" stroke="${s.color}" stroke-width="2.2" stroke-linejoin="round" points="${s.pts.map((p) => `${X(p[0]).toFixed(1)},${Y(p[1]).toFixed(1)}`).join(" ")}"/>${s.pts.length === 1 ? `<circle cx="${X(s.pts[0][0])}" cy="${Y(s.pts[0][1])}" r="3" fill="${s.color}"/>` : ""}`).join("");
    el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Verlauf">${g}${tk}${ln}${series.map((s) => { const p = s.pts[s.pts.length - 1]; return p ? F.putLabel(used, X(p[0]), Y(p[1]), e.metric === "plank" ? fmt(p[1]) : val(e.metric, p[1]).replace(/ (km|min)$/, ""), { l: L, r: W, top: 12, bot: H - B }) : ""; }).join("")}</svg>`;
  }

  /* ---------- Hinweis: von Hand eingetragene Liegestütze zählen im Wettbewerb nicht ---------- */
  const COUNTED = ["camera", "sensor", "counter"];
  const livePush = async () => {
    if (!cache) await load().catch(() => {});
    return (cache?.events || []).filter((e) => e.joined && e.metric === "pushups" && e.start <= today() && e.end >= today());
  };
  const measure = (how) => { if (how === "cam" && F.openCam) F.openCam("pushups"); else F.openTrainer("pushups", "accel"); };
  const bindMeasure = (el, done) => $$("[data-ms]", el).forEach((b) => b.onclick = () => { done?.(); measure(b.dataset.ms); });
  // vor dem Eintragen: Zeile direkt an der Eingabe
  F.pushNote = async (after) => {
    const L = await livePush(); if (!L.length || !after?.isConnected || after.nextElementSibling?.classList.contains("ev-note")) return;
    const n = document.createElement("div"); n.className = "ev-note small";
    n.innerHTML = `<span><b>${esc(L[0].title)}:</b> Liegestütze zählen nur mit Kamera oder Bewegungssensor.</span><span class="chips"><button type="button" class="chip" data-ms="cam">Kamera</button><button type="button" class="chip" data-ms="accel">Sensor</button></span>`;
    after.after(n); bindMeasure(n);
  };
  F.hook("erfassen", () => { F.pushNote($('form[data-type="pushups"]')); });
  // nach dem Eintragen: bleibt stehen, bis er weggetippt wird
  F.onAdded(async (items) => {
    const hand = items.filter((i) => (i.type === "pushups" && !COUNTED.includes(i.source)) || (i.type === "strength" && i.meta?.ex === "pushups"));
    if (!hand.length) return;
    const L = (await livePush()).filter((e) => hand.some((i) => F.dayKey(i.ts) >= e.start && F.dayKey(i.ts) <= e.end)); if (!L.length) return;
    $("#evHint")?.remove();
    const h = document.createElement("div"); h.id = "evHint"; h.setAttribute("role", "alert");
    h.innerHTML = `<b>Zählt nicht für „${esc(L[0].title)}“</b><p class="small">Dein Satz ist gespeichert. Im Wettbewerb zählen Liegestütze aber nur, wenn du sie mit Kamera oder Bewegungssensor aufnimmst.</p>
      <div class="btns"><button class="btn small" data-ms="cam">Kamera</button><button class="btn small" data-ms="accel">Sensor</button><button class="btn ghost small" data-x>Verstanden</button></div>`;
    document.body.appendChild(h); h.querySelector("[data-x]").onclick = () => h.remove(); bindMeasure(h, () => h.remove());
  });

  /* ---------- Heute: laufende Wettbewerbe, in denen ich dabei bin ---------- */
  F.hook("heute-mid", async (el) => {
    let d; try { d = cache && Date.now() - (cache._t || 0) < 60000 ? cache : await load(); d._t = d._t || Date.now(); } catch (e) { return; }
    const mine = d.events.filter((e) => e.joined && e.state === "live"), open = d.events.filter((e) => !e.joined && e.state !== "done");
    if (!mine.length && !open.length) return;
    el.insertAdjacentHTML("beforeend", `<section class="card ev-today"><div class="ev-th"><b>${ic("flag")} Wettbewerbe</b><a href="#wettbewerbe" class="small">alle</a></div>
      ${mine.map((e) => { const me = e.board.find((r) => r.me), n = e.board.length; return `<a class="ev-tr" href="#wettbewerbe/${e.id}">${medal(me.rank)}<span><b>${esc(e.title)}</b><span class="small muted">Platz ${me.rank} von ${n} · ${val(e.metric, me.score)}${me.rank > 1 ? ` · ${esc(e.board[0].name)} führt` : n > 1 ? " · du führst" : ""}</span>${n > 1 ? `<span class="ev-duel">${[me.rank === 1 ? e.board[1] : e.board[0], me].map((r) => `<span class="${r.me ? "me" : ""}"><span>${r.me ? "Du" : esc(r.name)}</span><i><i style="width:${(r.score / Math.max(1, e.board[0].score)) * 100}%"></i></i><b>${val(e.metric, r.score)}</b></span>`).join("")}</span>` : ""}</span><span class="small muted">${stateTxt(e)}</span></a>`; }).join("")}
      ${open.slice(0, 2).map((e) => `<a class="ev-tr" href="#wettbewerbe/${e.id}"><span class="ev-rk ev-rk0">${ic("plus")}</span><span><b>${esc(e.title)}</b><span class="small muted">von ${esc(e.by)} · ${e.board.length} dabei</span></span><span class="pill">mitmachen</span></a>`).join("")}
    </section>`);
  });
})();
