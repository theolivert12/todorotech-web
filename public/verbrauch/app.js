/* Hausverbrauch – Oberfläche */
{
const $ = (s, r = document) => r.querySelector(s), app = $("#app"), nav = $("#nav"), sheet = $("#sheet");
const e = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const nf = (v, d = 0, min = d) => v.toLocaleString("de-DE", { maximumFractionDigits: d, minimumFractionDigits: min });
const eur = (v, d = 2) => nf(v, d) + " €";
const amount = (v, unit) => nf(v, Math.abs(v) < 100 ? (unit === "m³" ? 2 : 1) : 0, 0) + " " + unit;
const dt = (s) => s.split("-").reverse().join(".");
const MON = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"], MO = MON.map((m) => m.slice(0, 3));
const CAT = { strom: "Strom", waerme: "Wärme", wasser: "Wasser" }, KIND = { verbrauch: "Verbrauch", abzug: "Abzugszähler", einspeisung: "Einspeisung" };
const P = {
  strom: '<path d="M13 2 5 13.5h6L10 22l9-12h-6.5z"/>', waerme: '<path d="M12 22a6.5 6.5 0 0 0 6.500-6.500C18.500 10 13 8 13.500 2.500 9 5 5.500 10 5.500 15.500A6.500 6.500 0 0 0 12 22z"/><path d="M12 22a3 3 0 0 0 3-3c0-2-3-4-3-4s-3 2-3 4a3 3 0 0 0 3 3z"/>', wasser: '<path d="M12 2.500S5 10 5 15a7 7 0 0 0 14 0c0-5-7-12.500-7-12.500z"/><path d="M9 15.500a3 3 0 0 0 3 3"/>',
  home: '<path d="M3 11 12 3.500 21 11v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>', stat: '<path d="M4 20V11M10 20V4M16 20v-7M21 20H3"/>', more: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>', plus: '<path d="M12 5v14M5 12h14"/>', back: '<path d="M15 5l-7 7 7 7"/>', next: '<path d="M9 5l7 7-7 7"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>', edit: '<path d="M4 20h4L20 8l-4-4L4 16z"/>',
};
const ic = (n) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${P[n]}</svg>`;
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem("hv_" + k)) ?? d; } catch (x) { return d; } },
  set(k, v) { try { v === null ? localStorage.removeItem("hv_" + k) : localStorage.setItem("hv_" + k, JSON.stringify(v)); } catch (x) { /* voll oder gesperrt */ } },
};
let D = null, M = [], queue = store.get("queue", []), offline = false;
const st = { cat: "kosten", mode: "v", meter: 0, year: null };

// ── Server ───────────────────────────────────────────
class ApiError extends Error { constructor(m, code) { super(m); this.code = code; } }
async function api(a, body) {
  const r = await fetch("api/?a=" + a, body === undefined ? { credentials: "same-origin" } : { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  let j = null; try { j = await r.json(); } catch (x) { /* keine JSON-Antwort */ }
  if (!r.ok || !j) { if (r.status === 401 && a !== "login") gate("login"); throw new ApiError(j?.error || `Der Server antwortet nicht richtig (${r.status}).`, r.status); }
  return j;
}
function take(d) {
  D = d; store.set("data", { ...d, ha_token: "" });
  M = d.meters.map((m) => { const readings = d.readings.filter((r) => r.meter_id === m.id), last = readings.at(-1); return { ...m, readings, last, prices: d.prices.filter((p) => p.meter_id === m.id), cv: Calc.curve(readings), ago: last ? Calc.today() - Calc.day(last.date) : null }; });
  navigator.setAppBadge && (due().length ? navigator.setAppBadge(due().length) : navigator.clearAppBadge()).catch(() => {});
}
const due = () => M.filter((m) => m.remind_days && (m.ago === null || m.ago >= m.remind_days));
/* Ablesungen, die ohne Netz eingetragen wurden, sofort in die Anzeige übernehmen */
function withQueue(d) {
  for (const q of queue) { d.readings = d.readings.filter((r) => !(r.meter_id === q.meter_id && (r.date === q.date || r.date === q.old_date))); d.readings.push({ prev_end: null, note: "", source: "manuell", ...q }); }
  d.readings.sort((a, b) => a.meter_id - b.meter_id || (a.date < b.date ? -1 : 1)); return d;
}
async function flush() {
  while (queue.length) {
    try { await api("reading_save", queue[0]); } catch (x) { if (!(x instanceof ApiError) || x.code === 401 || x.code >= 500) throw x; toast("Eine Ablesung wurde abgelehnt: " + x.message); }
    queue.shift(); store.set("queue", queue);
  }
}
async function load() {
  try { await flush(); take(await api("data")); offline = false; } catch (x) { if (x instanceof ApiError) { if (x.code !== 401) toast(x.message); return; } offline = true; }
  if (D && !sheet.open) render();
}
let tt; function toast(m) { const t = $("#toast"); t.textContent = m; if (t.showPopover) { t.hidePopover(); t.showPopover(); } t.classList.add("on"); clearTimeout(tt); tt = setTimeout(() => { t.classList.remove("on"); t.hidePopover?.(); }, 4500); }

// ── Bausteine ────────────────────────────────────────
function counter(v, unit) {
  const dec = unit === "m³" && v % 1 ? 3 : 0, [a, b] = v.toFixed(dec).split("."), int = a.padStart(5, "0"), z = int.length - a.length;
  return `<span class="ctr" role="img" aria-label="${nf(v, 3, 0)} ${e(unit)}">${[...int].map((c, i) => `<i${i < z ? ' class="z"' : ""}>${c}</i>`).join("")}${b ? [...b].map((c) => `<i class="r">${c}</i>`).join("") : ""}</span><em>${e(unit)}</em>`;
}
const ago = (n) => (n <= 0 ? "heute" : n === 1 ? "gestern" : n < 60 ? `vor ${n} Tagen` : n < 730 ? `vor ${Math.round(n / 30.4)} Monaten` : `vor ${Math.round(n / 365)} Jahren`);
const badge = (m) => `<span class="badge" style="background:var(--${m.cat})">${ic(m.cat)}</span>`;
const head = (t, sub, back) => `<header class="hero slim"><div class="wrap">${back ? `<div class="top"><a class="icon" href="#start" aria-label="Zurück" style="margin-left:-12px">${ic("back")}</a></div>` : ""}<h1>${e(t)}</h1>${sub || ""}</div></header>`;
const opts = (o, sel) => Object.entries(o).map(([k, v]) => `<option value="${e(k)}"${String(sel) === k ? " selected" : ""}>${e(v)}</option>`).join("");
const seg = (act, items, sel) => `<div class="seg">${items.map(([k, l]) => `<button data-act="${act}" data-v="${e(k)}" aria-pressed="${String(k) === String(sel)}">${e(l)}</button>`).join("")}</div>`;

// ── Start ────────────────────────────────────────────
function vStart() {
  const now = Calc.today(), n = new Date(), y = n.getFullYear(), mo = n.getMonth(), a = Calc.monthStart(y, mo), b = Calc.monthStart(y, mo + 1);
  const per = { strom: 0, waerme: 0, wasser: 0 }; let open = 0, any = false, year = 0;
  for (const m of M) { const p = Calc.project(m, m.cv, m.prices, a, b, now); per[m.cat] += p.c; if (p.c) { any = true; open = Math.max(open, p.open); } year += Calc.cost(m, m.cv, m.prices, Calc.monthStart(y, 0), Calc.monthStart(y + 1, 0)); }
  const sum = per.strom + per.waerme + per.wasser, [i, d] = nf(sum, 2).split(","), pos = Object.entries(per).filter(([, v]) => v > 0), fall = due(), stale = M.filter((m) => m.ha_error);
  const hero = any ? `<div class="big">${i}<small>,${d} €</small></div><p>${open > 0 ? `voraussichtlich im ${MON[mo]}` : `im ${MON[mo]}`}${year > 0 ? `, ${eur(year, 0)} im Jahr ${y} erfasst` : ""}</p>
    <div class="split">${pos.map(([k, v]) => `<i style="flex:${v};background:var(--${k})"></i>`).join("")}</div><div class="keys">${Object.entries(per).filter(([k, v]) => v || M.some((m) => m.cat === k)).map(([k, v]) => `<span><i class="dot" style="background:var(--${k})"></i>${CAT[k]} <b class="num">${eur(v)}</b></span>`).join("")}</div>`
    : `<h1 style="margin:18px 0 8px">${M.length ? "Die Kosten kommen mit der nächsten Ablesung" : "Willkommen"}</h1><p>${M.length ? "Sobald ein Zähler zwei Stände und einen Preis hat, steht hier der laufende Monat." : "Leg deine Zähler an oder spiele eine Sicherung ein."}</p>`;
  return `<header class="hero"><div class="wrap"><div class="top"><b>${e(D.settings.home)}</b></div>${hero}</div></header><main class="wrap stack">
  ${offline ? `<div class="note">Kein Netz. Du siehst den letzten Stand${queue.length ? `, ${queue.length} Ablesung${queue.length > 1 ? "en werden" : " wird"} später übertragen` : ". Neue Ablesungen werden später übertragen"}.</div>` : ""}
  ${fall.length ? `<div class="note row"><div class="grow"><b>Zeit zum Ablesen</b><br>${fall.map((m) => e(m.name)).join(", ")}</div><button class="btn" data-act="read" data-id="${fall[0].id}">Ablesen</button></div>` : ""}
  ${stale.map((m) => `<div class="note bad"><b>Home Assistant, ${e(m.name)}</b><br>${e(m.ha_error)}</div>`).join("")}
  ${M.length ? `<div class="grid">${M.map(card).join("")}</div>` : `<div class="card stack"><button class="btn" data-act="meter-new">Zähler anlegen</button><button class="btn sec" data-act="restore">Sicherung einspielen</button></div>`}</main>`;
}
function card(m) {
  const r = Calc.rate(m.cv);
  return `<article class="card meter"><button class="open" data-act="go" data-v="zaehler-${m.id}">${badge(m)}<span class="grow"><h2>${e(m.name)}</h2><span class="small mut">${m.last ? `${m.last.source === "ha" ? "Home Assistant, " : ""}${ago(m.ago)}` : "Noch kein Stand"}</span></span>${ic("next")}</button>
  <div>${m.last ? counter(m.last.value, m.unit) : ""}</div><div class="row"><span class="grow small mut">${r !== null ? `Im Schnitt ${amount(r, m.unit)} am Tag` : ""}</span><button class="btn sec" data-act="read" data-id="${m.id}">Ablesen</button></div></article>`;
}

// ── Zähler im Detail ─────────────────────────────────
function vMeter(id) {
  const m = M.find((x) => x.id === id); if (!m) return location.hash = "start", "";
  const p = m.prices.length ? Calc.priceAt(m.prices, Calc.today()) : null, list = m.readings.slice().reverse(), lim = st.all === id ? list.length : 24;
  return head(m.name, `<p>${KIND[m.kind]}${m.number ? `, Nr. ${e(m.number)}` : ""}</p>`, true) + `<main class="wrap"><div class="cols"><section class="card stack">
  <div>${m.last ? counter(m.last.value, m.unit) : "Noch kein Stand"}</div>${m.last ? `<p class="mut">Abgelesen am ${dt(m.last.date)}, ${ago(m.ago)}</p>` : ""}
  <p>${p ? `${m.kind === "verbrauch" ? "Preis" : "Gutschrift"}: <b>${nf(p.work, 4, 2)} € je ${e(m.unit)}</b>${p.base ? `, Grundpreis ${eur(p.base)} im Monat` : ""}` : "Noch kein Preis hinterlegt."}</p>
  <button class="btn" data-act="read" data-id="${id}">Ablesen</button><button class="btn sec" data-act="meter-edit" data-id="${id}">Zähler und Preis bearbeiten</button></section>
  <section class="card"><h2>Ablesungen</h2><div class="list">${list.slice(0, lim).map((r, i) => { const v = list[i + 1], diff = v ? (r.prev_end ?? r.value) - v.value : null; return `<button data-act="reading-edit" data-id="${id}" data-date="${r.date}"><span class="grow"><b class="num">${nf(r.value, 3, 0)} ${e(m.unit)}</b><br><span class="small mut">${dt(r.date)}${r.source === "ha" ? ", Home Assistant" : ""}${r.prev_end !== null ? ", Zählerwechsel" : ""}${r.note ? ", " + e(r.note) : ""}</span></span><span class="num mut">${diff === null ? "" : "+" + amount(diff, m.unit)}</span></button>`; }).join("") || '<p class="mut">Noch keine.</p>'}</div>
  ${list.length > lim ? `<button class="btn sec wide" data-act="all" data-id="${id}">Alle ${list.length} zeigen</button>` : ""}</section></div></main>`;
}

// ── Statistik ────────────────────────────────────────
function vStat() {
  const cats = Object.keys(CAT).filter((c) => M.some((m) => m.cat === c)), years = M.flatMap((m) => (m.last ? [+m.readings[0].date.slice(0, 4), +m.last.date.slice(0, 4)] : []));
  if (!years.length || !M.some((m) => m.cv.length > 1)) return head("Statistik") + `<main class="wrap"><div class="card stack"><h2>Noch zu wenig Daten</h2><p class="mut">Für die Auswertung braucht ein Zähler mindestens zwei Ablesungen. Ältere Stände kannst du unter „Mehr“ aus einer CSV-Datei holen.</p></div></main>`;
  const lo = Math.min(...years), hi = Math.max(...years), y = st.year = Math.min(hi, Math.max(lo, st.year ?? hi));
  if (st.cat !== "kosten" && !cats.includes(st.cat)) st.cat = "kosten";
  return `<header class="hero slim"><div class="wrap stack"><div class="row"><h1 class="grow">Statistik</h1><button class="icon" data-act="year" data-v="-1" aria-label="Jahr zurück"${y <= lo ? " disabled style=opacity:.3" : ""}>${ic("back")}</button><b class="num" style="font-size:20px">${y}</b><button class="icon" data-act="year" data-v="1" aria-label="Jahr vor"${y >= hi ? " disabled style=opacity:.3" : ""}>${ic("next")}</button></div>${seg("cat", [["kosten", "Kosten"], ...cats.map((c) => [c, CAT[c]])], st.cat)}</div></header><main class="wrap stack" id="stat"></main>`;
}
const table = (h, rows) => `<details><summary>Als Tabelle</summary><div class="scroll"><table><thead><tr>${h.map((x) => `<th>${x}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((x) => `<td>${x}</td>`).join("")}</tr>`).join("")}</tbody></table></div></details>`;
const kpi = (l, v, s = "") => `<div class="card kpi"><span class="mut">${l}</span><b>${v}</b><span class="small mut">${s}</span></div>`;
const legend = (s) => `<div class="legend">${s.map((x) => `<span><i class="dot" style="background:var(--${x.color})"></i>${e(x.name)}</span>`).join("")}</div>`;
const axis = (v) => (v >= 10000 ? nf(v / 1000, 1, 0) + " Tsd." : nf(v, 2, 0));
/* Gleicher Zeitraum im Vorjahr, nur wenn dort durchgehend Stände vorliegen */
function versus(ms, y, f) {
  let now = 0, old = 0, n = 0;
  for (const m of ms) {
    const u = Calc.usage(m.cv, Calc.monthStart(y, 0), Calc.monthStart(y + 1, 0)); if (!u.days) continue;
    const back = (d) => { const t = new Date(d * 864e5); return Math.round(Date.UTC(t.getUTCFullYear() - 1, t.getUTCMonth(), t.getUTCDate()) / 864e5); }, a = Math.max(u.from, m.cv[0].d + 366), pa = back(a), pb = back(u.to);
    if (u.to - a < 28) return null;
    now += f(m, a, u.to); old += f(m, pa, pb); n++;
  }
  return n && old > 0 ? now / old - 1 : null;
}
const delta = (x) => (x === null ? "" : Math.abs(x) < .005 ? "wie im Vorjahr" : `${nf(Math.abs(x) * 100)} % ${x > 0 ? "mehr" : "weniger"} als im Vorjahr`);
function drawStat() {
  const el = $("#stat"); if (!el) return;
  const y = st.year, Y0 = Calc.monthStart(y, 0), Y1 = Calc.monthStart(y + 1, 0), cost = (m, a, b) => Calc.cost(m, m.cv, m.prices, a, b), use = (m, a, b) => Calc.usage(m.cv, a, b).v;
  const months = (ms, f, yy) => MO.map((_, i) => ms.reduce((s, m) => s + f(m, Calc.monthStart(yy, i), Calc.monthStart(yy, i + 1)), 0));
  const allYears = []; for (let k = Math.min(...M.filter((m) => m.last).map((m) => +m.readings[0].date.slice(0, 4))); k <= new Date().getFullYear(); k++) allYears.push(k);
  const proj = (ms, key) => ms.reduce((s, m) => s + Calc.project(m, m.cv, m.prices, Y0, Y1)[key], 0), current = y === new Date().getFullYear();
  const row = (c, n, v, f) => `<span><i class="dot" style="background:var(--${c})"></i>${n}: ${f(v)}</span>`;
  if (st.cat === "kosten") {
    const cs = Object.keys(CAT).filter((c) => M.some((m) => m.cat === c)), ser = cs.map((c) => ({ name: CAT[c], color: c, vals: months(M.filter((m) => m.cat === c), cost, y) })), tot = MO.map((_, i) => ser.reduce((s, x) => s + x.vals[i], 0)), sum = tot.reduce((a, b) => a + b, 0);
    if (!M.some((m) => m.prices.length)) return el.innerHTML = `<div class="card stack"><h2>Noch keine Preise</h2><p class="mut">Trag bei deinen Zählern den Preis ein, dann erscheinen hier die Kosten.</p></div>`;
    const ys = allYears.map((k) => M.reduce((s, m) => s + cost(m, Calc.monthStart(k, 0), Calc.monthStart(k + 1, 0)), 0)), covered = tot.filter((x) => x).length, late = current ? M.filter((m) => m.last && m.prices.length && m.ago > 31) : [];
    el.innerHTML = `<div class="kpis">${kpi(`Kosten ${y}`, eur(sum, 0), delta(versus(M.filter((m) => m.prices.length), y, cost)))}${kpi("Im Schnitt je Monat", eur(covered ? sum / covered : 0, 0), `aus ${covered} Monaten`)}${current ? kpi("Ganzes Jahr", eur(proj(M, "c"), 0), "voraussichtlich") : ""}</div>
    <section class="card"><h2>Kosten je Monat</h2>${legend(ser)}<div class="chart" id="c1"></div>${table(["Monat", ...cs.map((c) => CAT[c]), "Summe"], MON.map((n, i) => [n, ...ser.map((x) => eur(x.vals[i])), eur(tot[i])]))}${late.length ? `<p class="small mut">Noch nicht vollständig: ${late.map((m) => `${e(m.name)} ist nur bis ${dt(m.last.date)} erfasst`).join(", ")}.</p>` : ""}</section>
    ${allYears.length > 1 ? `<section class="card"><h2>Kosten je Jahr</h2><div class="chart" id="c2"></div></section>` : ""}`;
    Charts.bars($("#c1"), { labels: MO, series: ser, stacked: true, axis, alt: `Kosten je Monat ${y}`, tip: (i) => `<b>${MON[i]}: ${eur(tot[i])}</b>${ser.map((x) => row(x.color, x.name, x.vals[i], eur)).join("")}` });
    if ($("#c2")) Charts.bars($("#c2"), { labels: allYears, series: [{ name: "Kosten", color: "btn", vals: ys }], axis, alt: "Kosten je Jahr", tip: (i) => `<b>${allYears[i]}: ${eur(ys[i])}</b>` });
    return;
  }
  const inCat = M.filter((m) => m.cat === st.cat); let ms = inCat.filter((m) => m.id === st.meter);
  if (!ms.length) { st.meter = 0; const u = inCat.filter((m) => m.kind === "verbrauch"); ms = u.length ? u.filter((m) => m.unit === u[0].unit) : [inCat[0]]; }
  const unit = ms[0].unit, isCost = st.mode === "c", f = isCost ? cost : use, fmt = isCost ? (v) => eur(v) : (v) => amount(v, unit), sign = isCost && ms[0].kind !== "verbrauch" ? -1 : 1;
  const cur = months(ms, f, y).map((v) => v * sign), prev = months(ms, f, y - 1).map((v) => v * sign), hasPrev = prev.some((v) => v > 0);
  const total = ms.reduce((s, m) => s + use(m, Y0, Y1), 0), days = Math.max(0, ...ms.map((m) => Calc.usage(m.cv, Y0, Y1).days)), kosten = ms.reduce((s, m) => s + cost(m, Y0, Y1), 0), ys = allYears.map((k) => sign * ms.reduce((s, m) => s + f(m, Calc.monthStart(k, 0), Calc.monthStart(k + 1, 0)), 0));
  const ser = [...(hasPrev ? [{ name: String(y - 1), color: "prev", vals: prev }] : []), { name: String(y), color: st.cat, vals: cur }];
  const last = Math.max(...ms.map((m) => m.cv.at(-1)?.d ?? 0)), dayMs = ms.filter((m) => m.cv.filter((p) => p.d > last - 30).length > 14), dd = [...Array(30)].map((_, i) => last - 30 + i), dv = dd.map((d) => sign * dayMs.reduce((s, m) => s + f(m, d, d + 1), 0));
  const pp = st.cat === "wasser" && unit === "m³" && ms[0].kind === "verbrauch" && days ? `${nf(total / days / D.settings.persons * 1000)} Liter je Person` : "";
  el.innerHTML = `${inCat.length > 1 ? seg("meter", [[0, "Gesamt"], ...inCat.map((m) => [m.id, m.name])], st.meter) : ""}
  <div class="kpis">${kpi(`${ms[0].kind === "einspeisung" ? "Eingespeist" : "Verbrauch"} ${y}`, amount(total, unit), delta(versus(ms, y, use)))}${kpi(kosten < 0 ? `Gutschrift ${y}` : `Kosten ${y}`, eur(Math.abs(kosten), 0), "mit Grundpreis")}${kpi("Am Tag", amount(days ? total / days : 0, unit), pp)}${current ? kpi("Ganzes Jahr", amount(proj(ms, "v"), unit), "voraussichtlich") : ""}</div>
  <section class="card"><div class="row" style="flex-wrap:wrap"><h2 class="grow">Monate im Vergleich</h2>${seg("mode", [["v", unit], ["c", "€"]], st.mode)}</div>${ser.length > 1 ? legend(ser) : ""}<div class="chart" id="c1"></div>${table(["Monat", ...ser.map((x) => x.name)], MON.map((n, i) => [n, ...ser.map((x) => fmt(x.vals[i]))]))}</section>
  <div class="cols">${dayMs.length ? `<section class="card"><h2>Die letzten 30 Tage</h2><div class="chart" id="c3"></div></section>` : ""}${allYears.length > 1 ? `<section class="card"><h2>Jahre</h2><div class="chart" id="c2"></div></section>` : ""}</div>`;
  const cover = (i) => { const u = Math.max(...ms.map((m) => Calc.usage(m.cv, Calc.monthStart(y, i), Calc.monthStart(y, i + 1)).days)), all = Calc.monthStart(y, i + 1) - Calc.monthStart(y, i); return u && u < all ? `<span>${u} von ${all} Tagen erfasst</span>` : ""; };
  Charts.bars($("#c1"), { labels: MO, series: ser, axis, alt: `${CAT[st.cat]} je Monat ${y}`, tip: (i) => `<b>${MON[i]}</b>${ser.map((x) => row(x.color, x.name, x.vals[i], fmt)).join("")}${cover(i)}` });
  if ($("#c2")) Charts.bars($("#c2"), { labels: allYears, series: [{ name: "", color: st.cat, vals: ys }], axis, alt: `${CAT[st.cat]} je Jahr`, tip: (i) => `<b>${allYears[i]}</b>${fmt(ys[i])}` });
  if ($("#c3")) Charts.bars($("#c3"), { labels: dd.map((d) => dt(Calc.iso(d)).slice(0, 6)), every: 7, series: [{ name: "", color: st.cat, vals: dv }], axis, alt: "Verbrauch der letzten 30 Tage", tip: (i) => `<b>${dt(Calc.iso(dd[i]))}</b>${fmt(dv[i])}` });
}

// ── Mehr ─────────────────────────────────────────────
function yaml() {
  const url = new URL("api/?a=ingest", location.href.split("#")[0]).href, ms = M.filter((m) => m.ha_entity);
  return `rest_command:
  hausverbrauch_senden:
    url: "${url}"
    method: post
    content_type: "application/json"
    headers:
      X-Token: "${D.ha_token || "(nur mit Internetverbindung sichtbar)"}"
    payload: >-
      {{ {'readings': [
${ms.map((m) => `        {'meter': ${m.id}, 'value': states('${m.ha_entity}'), 'unit': state_attr('${m.ha_entity}', 'unit_of_measurement')}`).join(",\n")}
      ]} | to_json }}

automation hausverbrauch:
  - id: hausverbrauch_senden
    alias: Hausverbrauch senden
    triggers:
      - trigger: time_pattern
        minutes: 55
    actions:
      - action: rest_command.hausverbrauch_senden`;
}
function vMore() {
  const s = D.settings, ha = M.filter((m) => m.ha_entity), hours = Object.fromEntries([...Array(24)].map((_, i) => [i, `${i} Uhr`])), can = "Notification" in window && "serviceWorker" in navigator && "PushManager" in window;
  return head("Mehr") + `<main class="wrap"><div class="cols"><div class="stack">
  <section class="card stack"><h2>Erinnerungen</h2><p class="mut">Wie oft ein Zähler abgelesen werden soll, stellst du beim Zähler ein. Die Mitteilung kommt danach ab der Uhrzeit unten.</p>
  ${can ? `<button class="btn" data-act="push">${Notification.permission === "granted" && store.get("push") ? "Mitteilungen auf diesem Gerät ausschalten" : "Mitteilungen auf diesem Gerät einschalten"}</button><button class="btn sec" data-act="push-test">Probe schicken</button>` : `<p class="note">Dieser Browser kann keine Mitteilungen. Installiere die App über das Browsermenü auf dem Startbildschirm.</p>`}
  <p class="small mut">Zeitgeber zuletzt gelaufen: ${D.tick ? e(D.tick) : "noch nie. Er startet, sobald Home Assistant stündlich sendet oder in Plesk eine Aufgabe eingerichtet ist."}</p></section>
  <section class="card"><h2>Home Assistant</h2><form data-form="ha" class="stack" style="margin-top:12px"><p class="mut">Home Assistant schickt die Stände jede Stunde hierher. Dein Home Assistant muss dafür nicht aus dem Internet erreichbar sein. Trag die Entität des Gesamtzählers ein, nicht die aktuelle Leistung in Watt.</p>
  ${M.map((m) => `<label>${e(m.name)}<input id="ha-${m.id}" name="m${m.id}" value="${e(m.ha_entity)}" placeholder="sensor.…_total" autocapitalize="none" autocomplete="off" spellcheck="false"></label>`).join("")}<button class="btn">Entitäten speichern</button></form>
  ${ha.length ? `<div class="stack" style="margin-top:18px"><p>Diesen Block unten in die <b>configuration.yaml</b> einfügen und Home Assistant neu starten. Er enthält deinen geheimen Schlüssel.</p><pre id="yaml">${e(yaml())}</pre><button class="btn" data-act="copy">Block kopieren</button>
  ${ha.map((m) => `<p class="small mut">${e(m.name)}: ${m.ha_error ? e(m.ha_error) : m.ha_seen ? "zuletzt empfangen " + e(m.ha_seen) : "noch nichts empfangen"}</p>`).join("")}<button class="btn sec" data-act="token">Neuen Schlüssel erzeugen</button></div>` : ""}</section></div>
  <div class="stack"><section class="card"><h2>Zähler</h2><div class="list">${M.map((m) => `<button data-act="meter-edit" data-id="${m.id}">${badge(m)}<span class="grow">${e(m.name)}</span>${ic("edit")}</button>`).join("")}</div><button class="btn sec wide" data-act="meter-new" style="margin-top:8px">${ic("plus")} Zähler anlegen</button></section>
  <section class="card stack"><h2>Import und Sicherung</h2><button class="btn sec" data-act="csv">Ablesungen aus CSV-Datei holen</button><button class="btn sec" data-act="export-csv">Ablesungen als CSV speichern</button><button class="btn sec" data-act="backup">Sicherung speichern</button><button class="btn sec" data-act="restore">Sicherung einspielen</button></section>
  <section class="card"><h2>Haushalt</h2><form data-form="settings" class="stack" style="margin-top:12px"><label>Name<input name="home" value="${e(s.home)}" maxlength="40"></label><div class="two"><label>Personen<input name="persons" type="number" min="1" max="30" value="${s.persons}"></label><label>Erinnern ab<select name="remind_hour">${opts(hours, s.remind_hour)}</select></label></div><button class="btn">Speichern</button></form></section>
  <section class="card stack"><h2>Darstellung</h2>${seg("theme", [["", "Wie das Gerät"], ["light", "Hell"], ["dark", "Dunkel"]], document.documentElement.dataset.theme || "")}</section>
  <section class="card stack"><h2>Zugang</h2><button class="btn sec" data-act="password">Passwort ändern</button><button class="btn sec" data-act="logout">Abmelden</button></section></div></div></main>`;
}

// ── Eingabefenster ───────────────────────────────────
const sheetHead = (t) => `<div class="row"><h2 class="grow" style="font-size:22px">${e(t)}</h2><button type="button" class="icon" data-act="close" aria-label="Schließen">${ic("x")}</button></div>`;
function openSheet(html) { sheet.innerHTML = html; if (!sheet.open) sheet.showModal(); }
function ask(title, text, yes, fn) { openSheet(`<div class="in">${sheetHead(title)}<p>${e(text)}</p><button class="btn bad" id="yes">${e(yes)}</button><button class="btn sec" data-act="close">Abbrechen</button></div>`); $("#yes").onclick = async () => { sheet.close(); await run(fn); }; }
async function run(fn) { try { const r = await fn(); if (r?.meters) { take(withQueue(r)); render(); } return true; } catch (x) { toast(x instanceof ApiError ? x.message : "Das geht nur mit Internetverbindung."); return false; } }

function readSheet(id, date) {
  const m = M.find((x) => x.id === id) || due()[0] || M[0]; if (!m) return meterSheet();
  const old = date ? m.readings.find((r) => r.date === date) : null, today = Calc.iso(Calc.today());
  openSheet(`<form data-form="reading" data-id="${m.id}" data-old="${old ? old.date : ""}">${sheetHead(old ? "Ablesung ändern" : "Zähler ablesen")}
  ${old ? `<p class="mut">${e(m.name)}</p>` : `<label>Zähler<select name="meter" data-act="pick">${opts(Object.fromEntries(M.map((x) => [x.id, x.name])), m.id)}</select></label>`}
  <label><span>Stand in ${e(m.unit)}</span><input class="stand" name="value" inputmode="decimal" autocomplete="off" value="${old ? nf(old.value, 4, 0).replace(/\./g, "") : ""}" placeholder="${m.last ? nf(m.last.value, 3, 0).replace(/\./g, "") : "0"}"></label><div id="fb"></div>
  <label id="swap" class="check"${old?.prev_end != null ? "" : " hidden"}><input type="checkbox" name="swap"${old?.prev_end != null ? " checked" : ""}> Der Zähler wurde ausgetauscht</label>
  <label id="pe"${old?.prev_end != null ? "" : " hidden"}>Letzter Stand des alten Zählers<input name="prev_end" inputmode="decimal" autocomplete="off" value="${old?.prev_end != null ? nf(old.prev_end, 4, 0).replace(/\./g, "") : ""}"></label>
  <div class="two"><label>Datum<input type="date" name="date" max="${today}" value="${old ? old.date : today}"></label><label>Notiz<input name="note" maxlength="200" value="${e(old?.note)}"></label></div>
  <button class="btn" id="save">Speichern</button>${old ? `<button type="button" class="btn bad" data-act="reading-del" data-id="${m.id}" data-date="${old.date}">Löschen</button>` : ""}</form>`);
  check(); if (!old) $("input.stand", sheet).focus();
}
/* Sofortige Rückmeldung: Verbrauch seit der letzten Ablesung und Hinweis bei unplausiblen Werten */
function check() {
  const f = $("form[data-form=reading]", sheet), m = M.find((x) => x.id === +f.dataset.id), others = m.readings.filter((r) => r.date !== f.dataset.old && r.date !== f.date.value), prev = others.filter((r) => r.date < f.date.value).at(-1), next = others.find((r) => r.date > f.date.value);
  const v = Calc.num(f.value.value, prev?.value ?? null), swap = f.swap.checked, pe = swap ? Calc.num(f.prev_end.value, prev?.value ?? null) : null; let msg = "", bad = false, ok = !isNaN(v) && v >= 0 && !!f.date.value;
  $("#pe").hidden = !swap;
  if (ok && swap) { if (isNaN(pe) || (prev && pe < prev.value)) { ok = false; msg = `Bitte den letzten Stand des alten Zählers eintragen${prev ? `, mindestens ${nf(prev.value, 3, 0)}` : ""}.`; } }
  else if (ok && prev && v < prev.value) { ok = false; bad = true; $("#swap").hidden = false; msg = `Der Stand liegt unter der Ablesung vom ${dt(prev.date)} (${nf(prev.value, 3, 0)}). Tippfehler oder neuer Zähler?`; }
  else if (ok && next && next.prev_end === null && v > next.value) { ok = false; bad = true; msg = `Der Stand liegt über der späteren Ablesung vom ${dt(next.date)} (${nf(next.value, 3, 0)}).`; }
  let odd = false;
  if (ok && prev) {
    const d = (swap ? pe : v) - prev.value, n = Calc.day(f.date.value) - Calc.day(prev.date), r = Calc.rate(m.cv, Calc.day(prev.date)), p = m.prices.length ? Calc.priceAt(m.prices, Calc.day(f.date.value)) : null;
    msg = `<b>+${amount(d, m.unit)}</b> seit ${dt(prev.date)}, ${amount(d / n, m.unit)} am Tag${p ? `, ${eur(d * p.work)}` : ""}`;
    if (!f.dataset.old && r > 0 && d / n > r * 4 && d > (m.unit === "m³" ? 1 : 20)) { odd = true; msg += `<br>Das ist mehr als viermal so viel wie sonst. Stimmt die Kommastelle?`; }
  }
  $("#fb").innerHTML = msg ? `<p class="${bad || odd ? "note" : "mut"}">${msg}</p>` : ""; $("#save").disabled = !ok; $("#save").textContent = odd ? "Trotzdem speichern" : "Speichern";
  return { m, v, pe };
}
const priceRow = (p = {}) => `<div class="price stack" style="border-top:1px solid var(--line);padding-top:12px"><label>Gültig ab<input type="date" name="from" value="${p.valid_from || ""}"></label><div class="two"><label><span class="pl">Preis je Einheit in €</span><input name="work" inputmode="decimal" value="${p.work != null ? String(p.work).replace(".", ",") : ""}"></label><label>Grundpreis im Monat in €<input name="base" inputmode="decimal" value="${p.base ? String(p.base).replace(".", ",") : ""}"></label></div></div>`;
const EVERY = { 0: "Nicht erinnern", 7: "Jede Woche", 14: "Alle zwei Wochen", 30: "Jeden Monat", 91: "Alle drei Monate", 182: "Jedes halbe Jahr", 365: "Jedes Jahr" };
function meterSheet(id) {
  const m = M.find((x) => x.id === id) || { name: "", cat: "strom", kind: "verbrauch", unit: "kWh", number: "", remind_days: 30, ha_entity: "", prices: [] }, ev = m.remind_days in EVERY ? EVERY : { ...EVERY, [m.remind_days]: `Alle ${m.remind_days} Tage` };
  openSheet(`<form data-form="meter" data-id="${id || ""}">${sheetHead(id ? "Zähler bearbeiten" : "Zähler anlegen")}<label>Name<input name="name" required maxlength="60" value="${e(m.name)}" placeholder="z. B. Stromzähler"></label>
  <div class="two"><label>Bereich<select name="cat">${opts(CAT, m.cat)}</select></label><label>Einheit<select name="unit">${opts({ kWh: "kWh", MWh: "MWh", "m³": "m³", Einheiten: "Einheiten" }, m.unit)}</select></label></div>
  <label>Art<select name="kind">${opts({ verbrauch: "Verbrauch, kostet Geld", abzug: "Abzugszähler, z. B. Gartenwasser", einspeisung: "Einspeisung, bringt Geld" }, m.kind)}</select></label>
  <div class="two"><label>Zählernummer<input name="number" maxlength="40" value="${e(m.number)}"></label><label>Erinnern<select name="remind_days">${opts(ev, m.remind_days)}</select></label></div>
  <h2>Preise</h2><p class="small mut">Ändert sich der Preis, füge einen neuen hinzu. Alte Monate behalten dann ihren alten Preis. Bei Abzugszähler und Einspeisung ist es die Gutschrift. Zum Entfernen den Preis leeren.</p><div id="prices" class="stack">${(m.prices.length ? m.prices : [{ valid_from: `${new Date().getFullYear()}-01-01` }]).map(priceRow).join("")}</div><button type="button" class="btn sec" data-act="price-add">${ic("plus")} Neuer Preis</button>
  <button class="btn">Speichern</button>${id ? `<button type="button" class="btn bad" data-act="meter-del" data-id="${id}">Zähler löschen</button>` : ""}</form>`);
}
function csvSheet() {
  if (!M.length) return toast("Leg zuerst einen Zähler an.");
  openSheet(`<form data-form="csv">${sheetHead("Ablesungen importieren")}<p class="mut">Die Datei braucht eine Spalte mit Datum und eine mit dem Zählerstand. Excel-Dateien bitte vorher als CSV speichern.</p><label>Datei<input type="file" name="file" accept=".csv,.txt,text/csv,text/plain"></label><div id="prev" class="stack"></div><button class="btn" disabled>Importieren</button></form>`);
}
let parsed = null;
async function readCsv(file) {
  const buf = await file.arrayBuffer(); let t = new TextDecoder("utf-8").decode(buf); if (t.includes("\uFFFD")) t = new TextDecoder("windows-1252").decode(buf);
  parsed = Calc.csv(t); const box = $("#prev"), b = $("form .btn:last-child", sheet);
  if (parsed.error || !Object.keys(parsed.groups).length) { b.disabled = true; return box.innerHTML = `<p class="note bad">${e(parsed.error || "Keine Ablesungen gefunden.")}</p>`; }
  const list = { "": "Nicht importieren", ...Object.fromEntries(M.map((m) => [m.id, m.name])) };
  box.innerHTML = Object.entries(parsed.groups).map(([n, r], i) => { const hit = M.find((m) => m.name.toLowerCase() === n.toLowerCase()) || (n === "" ? null : undefined); return `<label><span>${n ? e(n) + ": " : ""}${r.length} Ablesungen<br><span class="small mut">${dt(r[0].date)}: ${nf(r[0].value, 3, 0)} bis ${dt(r.at(-1).date)}: ${nf(r.at(-1).value, 3, 0)}</span></span><select name="g${i}">${opts(list, hit ? hit.id : "")}</select></label>`; }).join("") + (parsed.skipped ? `<p class="small mut">${parsed.skipped} Zeilen ohne gültigen Stand werden übersprungen.</p>` : "") + `<p class="small mut">Bereits vorhandene Ablesungen am selben Tag werden ersetzt.</p>`; b.disabled = false;
}
const save = (name, text, type) => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); };

// ── Anmeldung ────────────────────────────────────────
function gate(kind, info) {
  nav.hidden = true; if (sheet.open) sheet.close(); D = null; const setup = kind === "setup";
  const problem = info?.missing.length ? `Dem Server fehlt: ${info.missing.join(", ")}.` : info && !info.writable ? "Der Datenordner ist nicht beschreibbar." : "";
  app.innerHTML = `<div class="gate"><form class="card" data-form="${kind}"><div><h1>${setup ? "Einrichten" : "Hausverbrauch"}</h1><p class="mut" style="margin-top:8px">${setup ? "Gib den Einrichtungscode ein und wähle ein Passwort für die App." : "Bitte melde dich an."}</p></div>${problem ? `<p class="note bad">${e(problem)}</p>` : ""}
  ${setup ? '<label>Einrichtungscode<input name="code" autocapitalize="characters" autocomplete="off" required></label>' : ""}<input name="username" autocomplete="username" value="Hausverbrauch" hidden><label>Passwort<input type="password" name="password" autocomplete="${setup ? "new-password" : "current-password"}" required${setup ? ' minlength="10"' : ""}></label>${setup ? '<p class="small mut">Mindestens 10 Zeichen. Die App ist aus dem Internet erreichbar, nimm also kein Passwort, das du schon woanders nutzt.</p>' : ""}<button class="btn">${setup ? "App einrichten" : "Anmelden"}</button></form></div>`;
}

// ── Ablauf ───────────────────────────────────────────
function render() {
  if (!D) return;
  const h = location.hash.slice(1) || "start", z = h.match(/^zaehler-(\d+)$/), tab = h === "statistik" ? "statistik" : h === "mehr" ? "mehr" : "start";
  app.innerHTML = z ? vMeter(+z[1]) : tab === "statistik" ? vStat() : tab === "mehr" ? vMore() : vStart();
  if (tab === "statistik") drawStat();
  nav.hidden = false; const l = (k, i, t) => `<a href="#${k}"${tab === k ? ' aria-current="page"' : ""}>${ic(i)}${t}</a>`;
  nav.innerHTML = l("start", "home", "Übersicht") + `<button data-act="read">${ic("plus")}Ablesen</button>` + l("statistik", "stat", "Statistik") + l("mehr", "more", "Mehr");
  if (h === "ablesen") { history.replaceState(null, "", "#start"); readSheet(due()[0]?.id); }
}
addEventListener("hashchange", () => { if (sheet.open) sheet.close(); render(); scrollTo(0, 0); });
addEventListener("online", load);
document.addEventListener("visibilitychange", () => { if (!document.hidden && D) load(); });

const acts = {
  go: (b) => { location.hash = b.dataset.v; }, close: () => sheet.close(), read: (b) => readSheet(+b.dataset.id || undefined),
  "reading-edit": (b) => readSheet(+b.dataset.id, b.dataset.date), all: (b) => { st.all = +b.dataset.id; render(); },
  "reading-del": (b) => ask("Ablesung löschen?", `Der Stand vom ${dt(b.dataset.date)} wird entfernt.`, "Löschen", () => api("reading_delete", { meter_id: +b.dataset.id, date: b.dataset.date })),
  "meter-new": () => meterSheet(), "meter-edit": (b) => meterSheet(+b.dataset.id),
  "meter-del": (b) => { const m = M.find((x) => x.id === +b.dataset.id); ask(`„${m.name}“ löschen?`, `Der Zähler und seine ${m.readings.length} Ablesungen werden endgültig gelöscht. Speichere vorher eine Sicherung, wenn du unsicher bist.`, "Endgültig löschen", async () => { const r = await api("meter_delete", { id: m.id }); if (location.hash.startsWith("#zaehler")) location.hash = "start"; return r; }); },
  "price-add": () => { $("#prices").insertAdjacentHTML("beforeend", priceRow({ valid_from: Calc.iso(Calc.today()) })); },
  year: (b) => { st.year += +b.dataset.v; render(); }, cat: (b) => { st.cat = b.dataset.v; st.meter = 0; render(); }, mode: (b) => { st.mode = b.dataset.v; drawStat(); }, meter: (b) => { st.meter = +b.dataset.v; drawStat(); },
  theme: (b) => { const v = b.dataset.v; if (v) document.documentElement.dataset.theme = v; else delete document.documentElement.dataset.theme; try { v ? localStorage.setItem("hv_theme", v) : localStorage.removeItem("hv_theme"); } catch (x) { /* gesperrt */ } render(); },
  csv: csvSheet,
  "export-csv": () => { const n = (v) => (v == null ? "" : String(v).replace(".", ",")), s = (x) => `"${String(x).replace(/"/g, '""')}"`; save(`hausverbrauch-${Calc.iso(Calc.today())}.csv`, "\uFEFFZähler;Datum;Stand;Endstand alter Zähler;Notiz\r\n" + M.flatMap((m) => m.readings.map((r) => [s(m.name), dt(r.date), n(r.value), n(r.prev_end), s(r.note)].join(";"))).join("\r\n"), "text/csv"); },
  backup: () => save(`hausverbrauch-sicherung-${Calc.iso(Calc.today())}.json`, JSON.stringify({ settings: D.settings, meters: D.meters, readings: D.readings, prices: D.prices }, null, 1), "application/json"),
  restore: () => openSheet(`<form data-form="restore">${sheetHead("Sicherung einspielen")}<p class="${M.length ? "note" : "mut"}">${M.length ? "Alle vorhandenen Zähler, Stände und Preise werden durch die Sicherung ersetzt." : "Wähle die Sicherungsdatei aus (endet auf .json)."}</p><label>Datei<input type="file" name="file" accept=".json,application/json" required></label><button class="btn">Einspielen</button></form>`),
  token: () => ask("Neuen Schlüssel erzeugen?", "Home Assistant kann erst wieder senden, wenn du den neuen Block eingefügt hast.", "Neu erzeugen", () => api("token_new", {})),
  copy: async () => { try { await navigator.clipboard.writeText(yaml()); toast("Kopiert"); } catch (x) { getSelection().selectAllChildren($("#yaml")); toast("Bitte den markierten Text kopieren"); } },
  password: () => openSheet(`<form data-form="password">${sheetHead("Passwort ändern")}<label>Bisheriges Passwort<input type="password" name="old" autocomplete="current-password" required></label><label>Neues Passwort<input type="password" name="password" autocomplete="new-password" minlength="10" required></label><p class="small mut">Alle anderen Geräte werden abgemeldet.</p><button class="btn">Ändern</button></form>`),
  logout: () => { const go = async () => { await pushOff().catch(() => {}); await api("logout", {}); store.set("data", null); store.set("queue", null); queue = []; history.replaceState(null, "", "#start"); gate("login"); }; queue.length ? ask("Abmelden?", "Noch nicht übertragene Ablesungen gehen verloren.", "Abmelden", go) : run(go); },
  push: () => run(async () => {
    if (store.get("push")) { await pushOff(); toast("Mitteilungen sind aus"); return render(); }
    if ((await Notification.requestPermission()) !== "granted") return toast("Mitteilungen sind im Browser gesperrt. Erlaube sie in den Einstellungen der Website.");
    const reg = await navigator.serviceWorker.ready, k = D.vapid.replace(/-/g, "+").replace(/_/g, "/"), key = Uint8Array.from(atob(k), (c) => c.charCodeAt(0));
    let s; try { s = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key }); } catch (x) { return toast("Der Browser konnte sich nicht für Mitteilungen anmelden."); }
    await api("push_on", { endpoint: s.endpoint }); store.set("push", 1); toast("Mitteilungen sind an"); render();
  }),
  "push-test": () => run(async () => { const n = (await api("push_test", {})).sent; toast(n ? "Probe ist unterwegs" : "Noch kein Gerät mit Mitteilungen"); }),
};
async function pushOff() { const s = await (await navigator.serviceWorker?.getRegistration())?.pushManager?.getSubscription(); if (s) { await api("push_off", { endpoint: s.endpoint }); await s.unsubscribe(); } store.set("push", null); }
document.addEventListener("click", (ev) => { const b = ev.target.closest("[data-act]"); if (b && b.tagName !== "SELECT") acts[b.dataset.act](b); else if (ev.target === sheet) sheet.close(); });
document.addEventListener("input", (ev) => { if (ev.target.closest("form[data-form=reading]") && ev.target.name !== "meter") check(); });
document.addEventListener("change", (ev) => { if (ev.target.dataset.act === "pick") readSheet(+ev.target.value); if (ev.target.name === "file" && ev.target.closest("[data-form=csv]") && ev.target.files[0]) readCsv(ev.target.files[0]); });

const forms = {
  setup: async (f) => { await api("setup", { code: f.code.value.trim(), password: f.password.value }); await start(); },
  login: async (f) => { await api("login", { password: f.password.value }); await start(); },
  password: async (f) => { await api("password", { old: f.old.value, password: f.password.value }); sheet.close(); toast("Passwort geändert"); },
  settings: async (f) => { const r = await api("settings_save", { home: f.home.value, persons: +f.persons.value, remind_hour: +f.remind_hour.value }); toast("Gespeichert"); return r; },
  async reading(f) {
    const { m, v, pe } = check(); if ($("#save").disabled) return;
    const body = { meter_id: m.id, date: f.date.value, value: v, prev_end: pe, note: f.note.value, old_date: f.dataset.old }; let r;
    try { r = await api("reading_save", body); } catch (x) { if (x instanceof ApiError) throw x; queue.push(body); store.set("queue", queue); offline = true; r = withQueue(D); toast("Kein Netz. Der Stand wird später übertragen."); }
    take(r); const next = f.dataset.old ? null : due().find((x) => x.id !== m.id);
    if (next) { render(); if (!offline) toast(`${m.name} gespeichert`); readSheet(next.id); } else { sheet.close(); if (!offline) toast("Gespeichert"); render(); }
  },
  async meter(f) {
    const prices = [...f.querySelectorAll(".price")].map((p) => { const g = (n) => $(`[name=${n}]`, p).value; return { valid_from: g("from"), work: g("work"), base: g("base") }; }).filter((p) => p.work.trim() || p.base.trim()).map((p) => ({ valid_from: p.valid_from, work: Calc.num(p.work.trim() || "0", 0), base: Calc.num(p.base.trim() || "0", 0) }));
    if (prices.some((p) => isNaN(p.work) || isNaN(p.base) || !p.valid_from)) return toast("Bitte Preis und Datum prüfen.");
    const old = M.find((x) => x.id === +f.dataset.id), r = await api("meter_save", { id: +f.dataset.id || 0, name: f.elements.name.value, cat: f.cat.value, unit: f.unit.value, kind: f.kind.value, number: f.number.value, remind_days: +f.remind_days.value, ha_entity: old?.ha_entity || "", prices });
    sheet.close(); toast("Gespeichert"); return r;
  },
  async ha(f) { let r = null; for (const m of M) { const v = f.elements["m" + m.id].value.trim(); if (v !== m.ha_entity) r = await api("meter_save", { ...m, readings: undefined, cv: undefined, last: undefined, prices: undefined, ha_entity: v }); } toast("Gespeichert"); return r; },
  async csv(f) { let r = null, n = 0; for (const [i, rows] of Object.values(parsed.groups).entries()) { const id = +f.elements["g" + i].value; if (id) { r = await api("import", { meter_id: id, rows }); n += rows.length; } } if (!r) return toast("Bitte einen Zähler auswählen."); sheet.close(); toast(`${n} Ablesungen importiert`); return r; },
  async restore(f) { let j; try { j = JSON.parse(await f.file.files[0].text()); } catch (x) { return toast("Die Datei ist keine Sicherung dieser App."); } const r = await api("restore", j); sheet.close(); toast("Sicherung eingespielt"); return r; },
};
document.addEventListener("submit", async (ev) => { ev.preventDefault(); const f = ev.target, b = $("button.btn:not([type=button])", f); if (b) b.disabled = true; await run(() => forms[f.dataset.form](f)); if (b?.isConnected) b.disabled = false; });

async function start() {
  let s; try { s = await api("status"); } catch (x) {
    const c = store.get("data"); if (c) { offline = true; take(withQueue(c)); return render(); }
    return app.innerHTML = `<div class="gate"><div class="card"><h1>Keine Verbindung</h1><p>Beim ersten Start braucht die App Internet.</p></div></div>`;
  }
  if (!s.setup || s.missing.length) return gate("setup", s);
  if (!s.auth) return gate("login");
  await load();
}
{ const c = store.get("data"); if (c) { take(withQueue(c)); render(); } }
start();
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").then(() => navigator.serviceWorker.ready).then((r) => r.active?.postMessage("pruefen")).catch(() => {});
}
