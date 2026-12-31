/* Hausverbrauch – Oberfläche */
{
const $ = (s, r = document) => r.querySelector(s), app = $("#app"), nav = $("#nav"), sheet = $("#sheet"), cam = $("#scan");
const e = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const plain = (v, d = 4) => v.toLocaleString("de-DE", { maximumFractionDigits: d, useGrouping: false });
const nf = (v, d = 0, min = d) => v.toLocaleString("de-DE", { maximumFractionDigits: d, minimumFractionDigits: min });
const eur = (v, d = 2) => nf(v, d) + " €";
const amount = (v, unit) => nf(v, Math.abs(v) < 100 ? (unit === "m³" ? 2 : 1) : 0, 0) + " " + unit;
const dt = (s) => s.split("-").reverse().join(".");
const MON = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"], MO = MON.map((m) => m.slice(0, 3));
const CAT = { strom: "Strom", waerme: "Wärme", wasser: "Wasser" }, KIND = { verbrauch: "Verbrauch", abzug: "Abzugszähler", einspeisung: "Einspeisung", erzeugung: "Erzeugung" };
const TITLE = { strom: "Stromverbrauch", waerme: "Heizung", wasser: "Wassernutzung" };
const P = {
  strom: '<path d="M13 2 5 13.5h6L10 22l9-12h-6.5z"/>', waerme: '<path d="M12 22a6.5 6.5 0 0 0 6.500-6.500C18.500 10 13 8 13.500 2.500 9 5 5.500 10 5.500 15.500A6.500 6.500 0 0 0 12 22z"/><path d="M12 22a3 3 0 0 0 3-3c0-2-3-4-3-4s-3 2-3 4a3 3 0 0 0 3 3z"/>', wasser: '<path d="M12 2.500S5 10 5 15a7 7 0 0 0 14 0c0-5-7-12.500-7-12.500z"/><path d="M9 15.500a3 3 0 0 0 3 3"/>',
  home: '<path d="M3 11 12 3.500 21 11v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>', stat: '<path d="M4 20V11M10 20V4M16 20v-7M21 20H3"/>', more: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>', plus: '<path d="M12 5v14M5 12h14"/>', back: '<path d="M15 5l-7 7 7 7"/>', next: '<path d="M9 5l7 7-7 7"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>', edit: '<path d="M4 20h4L20 8l-4-4L4 16z"/>', meters: '<rect x="4" y="4" width="7" height="7"/><rect x="4" y="15" width="7" height="5"/><rect x="15" y="4" width="5" height="5"/><rect x="15" y="13" width="5" height="7"/>', trend: '<path d="M3 17l6-6 4 4 8-9"/><path d="M16 6h5v5"/>', flat: '<path d="M3 11l6-5 6 5v9H3zM8 20v-5h2v5M15 8V4h6v16h-6M18 8v0M18 12v0M18 16v0"/>', tips: '<path d="M4 4h16v13H9l-5 4zM8 8.500h8M8 12.500h5"/>', gear: '<circle cx="12" cy="12" r="3.200"/><path d="M10.200 3h3.600l.6 2.700 1.800 1 2.600-.9 1.800 3.100-2 1.900v2.400l2 1.900-1.800 3.100-2.600-.9-1.800 1-.6 2.700h-3.600l-.6-2.700-1.800-1-2.600.9-1.800-3.100 2-1.900v-2.400l-2-1.900 1.800-3.100 2.600.9 1.800-1z"/>', bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.500 2h-15zM10 21h4"/>', sync: '<path d="M5 9a7.500 7.500 0 0 1 13-2l2 2M20 4v5h-5M19 15a7.500 7.500 0 0 1-13 2l-2-2M4 20v-5h5"/>', io: '<path d="M8 20V5M4 9l4-4 4 4M16 4v15M12 15l4 4 4-4"/>', sun: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.500 5.500 7 7M17 17l1.500 1.500M18.500 5.500 17 7M7 17l-1.500 1.500"/>', lock: '<rect x="5" y="10" width="14" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>', cam: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.500"/>', img: '<rect x="4" y="5" width="16" height="14" rx="2"/><path d="M4 16l5-5 4 4 3-3 4 4M15 9v0"/>', light: '<path d="M9 21h6M10 17c0-3-4-4-4-9a6 6 0 0 1 12 0c0 5-4 6-4 9z"/>',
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
  if (D && !sheet.open && !cam.open) render();
}
let tt; function toast(m) { const t = $("#toast"); t.textContent = m; if (t.showPopover) { t.hidePopover(); t.showPopover(); } t.classList.add("on"); clearTimeout(tt); tt = setTimeout(() => { t.classList.remove("on"); t.hidePopover?.(); }, 4500); }

// ── Bausteine ────────────────────────────────────────
function counter(v, unit) {
  const dec = unit === "m³" && v % 1 ? 3 : 0, [a, b] = v.toFixed(dec).split("."), int = a.padStart(5, "0"), z = int.length - a.length;
  return `<span class="ctr" role="img" aria-label="${nf(v, 3, 0)} ${e(unit)}">${[...int].map((c, i) => `<i${i < z ? ' class="z"' : ""}>${c}</i>`).join("")}${b ? [...b].map((c) => `<i class="r">${c}</i>`).join("") : ""}</span><em>${e(unit)}</em>`;
}
const ago = (n) => (n <= 0 ? "heute" : n === 1 ? "gestern" : n < 60 ? `vor ${n} Tagen` : n < 730 ? `vor ${Math.round(n / 30.4)} Monaten` : `vor ${Math.round(n / 365)} Jahren`);
const colorOf = (m) => (m.kind === "einspeisung" || m.kind === "erzeugung" ? "pv" : m.cat), picOf = (m) => (colorOf(m) === "pv" ? "pv" : m.kind === "abzug" && m.cat === "wasser" ? "garten" : m.cat);
const badge = (m) => Art.pic(picOf(m), "pic");
const opts = (o, sel) => Object.entries(o).map(([k, v]) => `<option value="${e(k)}"${String(sel) === k ? " selected" : ""}>${e(v)}</option>`).join("");
const seg = (act, items, sel) => `<div class="seg">${items.map(([k, l]) => `<button type="button" data-act="${act}" data-v="${e(k)}" aria-pressed="${String(k) === String(sel)}">${e(l)}</button>`).join("")}</div>`;
const gear = () => `<a class="icon" href="#einstellungen" aria-label="Einstellungen">${ic("gear")}</a>`, back = (to) => `<a class="icon lead" href="#${to}" aria-label="Zurück">${ic("back")}</a>`;
const head = (t, sub, o = {}) => `<header class="hero"><div class="wrap"><div class="top">${o.back ? back(o.back) : ""}${o.right || ""}${o.back ? "" : gear()}</div><h1>${e(t)}</h1>${sub ? `<p>${sub}</p>` : ""}${o.below || ""}</div></header>`;
const price = (m, p) => (m.unit === "kWh" ? `${nf(p.work * 100, 2)} Cent/kWh` : `${nf(p.work, 4, 2)} €/${e(m.unit)}`);
const nowPrice = (m) => (m.prices.length ? Calc.priceAt(m.prices, Calc.today()) : null);
const contract = (m) => D.contracts?.find((c) => c.meter_id === m.id) || { provider: "", advance: 0, ends: null, notice_days: 0, note: "" };
const until = (c) => (c.ends ? Calc.iso(Calc.day(c.ends) - c.notice_days) : null);
const dueContracts = () => M.filter((m) => { const u = until(contract(m)), t = Calc.today(); return u && Calc.day(u) >= t && Calc.day(u) <= t + 30; });

// ── Zähler ───────────────────────────────────────────
function vStart() {
  const n = new Date(), y = n.getFullYear(), mo = n.getMonth(), a = Calc.monthStart(y, mo), b = Calc.monthStart(y, mo + 1), per = { strom: 0, wasser: 0, waerme: 0 }; let open = 0, any = false;
  for (const m of M) { const p = Calc.project(m, m.cv, m.prices, a, b); per[m.cat] += p.c; if (p.c) { any = true; open = Math.max(open, p.open); } }
  const pos = Object.entries(per).filter(([, v]) => v > 0), bell = due().length + dueContracts().length, stale = M.filter((m) => m.ha_error);
  return `<header class="scene">${Art.scene}<div class="wrap"><div class="top"><button class="icon" data-act="meter-new" aria-label="Zähler anlegen">${ic("plus")}</button><button class="icon bell" data-act="bell" aria-label="Erinnerungen${bell ? `, ${bell} offen` : ""}">${ic("bell")}${bell ? `<b>${bell}</b>` : ""}</button>${gear()}</div></div><div class="low"><div class="wrap"><h1>${e(D.settings.home)}</h1><p class="mut">Zähler</p></div></div></header><main class="wrap stack">
  ${offline ? `<div class="note">Kein Netz. Du siehst den letzten Stand${queue.length ? `, ${queue.length} Ablesung${queue.length > 1 ? "en werden" : " wird"} später übertragen` : ". Neue Ablesungen werden später übertragen"}.</div>` : ""}
  ${stale.map((m) => `<div class="note bad"><b>Home Assistant, ${e(m.name)}</b><br>${e(m.ha_error)}</div>`).join("")}
  ${M.length ? `<div class="grid">${M.map(card).join("")}</div>` : `<div class="card stack"><h2>Willkommen</h2><p class="mut">Lege deinen ersten Zähler an oder hole deine Daten aus einer Datei.</p><button class="btn" data-act="meter-new">Zähler anlegen</button><button class="btn sec" data-act="import">Datei einlesen</button></div>`}
  ${any ? `<section class="card month"><p class="mut">Kosten im ${MON[mo]}${open > 0 ? ", voraussichtlich" : ""}</p><div class="big">${eur(per.strom + per.wasser + per.waerme)}</div><div class="split">${pos.map(([k, v]) => `<i style="flex:${v};background:var(--${k})"></i>`).join("")}</div><div class="keys">${Object.entries(per).filter(([, v]) => v).map(([k, v]) => `<span><i class="dot" style="background:var(--${k})"></i>${CAT[k]} <b class="num">${eur(v)}</b></span>`).join("")}</div></section>` : ""}</main>`;
}
function card(m) {
  return `<article class="card edge" style="--c:var(--${colorOf(m)})"><button class="main" data-act="go" data-v="zaehler-${m.id}">${Art.pic(picOf(m))}<h2>${e(m.name)}</h2><span class="facts"><span><b>${m.last ? `${nf(m.last.value, m.unit === "m³" ? 3 : 0, 0)} ${e(m.unit)}` : "Kein Stand"}</b>Zählerstand</span><span>${m.number || !m.room ? `<b>${e(m.number) || "–"}</b>Zählernummer` : `<b>${e(m.room)}</b>Raum`}</span><span class="all">${m.last ? `Aktualisiert ${ago(m.ago)}${m.last.source === "ha" ? ", Home Assistant" : ""}` : "Noch nicht abgelesen"}</span></span></button><button class="add" data-act="read" data-id="${m.id}" aria-label="${e(m.name)} ablesen">${ic("plus")}</button></article>`;
}
function bellSheet() {
  const d = due(), c = dueContracts();
  openSheet(`<div class="in">${sheetHead("Erinnerungen")}<div class="list">${d.map((m) => `<button data-act="read" data-id="${m.id}">${badge(m)}<span class="grow"><b>${e(m.name)} ablesen</b><br><span class="small mut">${m.last ? "Zuletzt " + ago(m.ago) : "Noch nie abgelesen"}</span></span>${ic("next")}</button>`).join("")}${c.map((m) => `<button data-act="contract" data-id="${m.id}">${badge(m)}<span class="grow"><b>${e(contract(m).provider || m.name)}</b><br><span class="small mut">Kündbar bis ${dt(until(contract(m)))}</span></span>${ic("next")}</button>`).join("")}</div>${d.length + c.length ? "" : '<p class="mut">Gerade ist nichts fällig.</p>'}<button class="btn sec" data-act="go" data-v="mitteilungen">Erinnerungen einstellen</button></div>`);
}

// ── Zähler im Detail ─────────────────────────────────
function vMeter(id) {
  const m = M.find((x) => x.id === id); if (!m) return location.hash = "start", "";
  const p = nowPrice(m), r = Calc.rate(m.cv), list = m.readings.slice().reverse(), lim = st.all === id ? list.length : 24;
  return head(m.name, [KIND[m.kind], m.number && "Nr. " + e(m.number), e(m.room)].filter(Boolean).join(", "), { back: "start", right: `<button class="icon" data-act="meter-edit" data-id="${id}" aria-label="Zähler bearbeiten">${ic("edit")}</button>` }) + `<main class="wrap"><div class="cols"><section class="card stack">
  <div>${m.last ? counter(m.last.value, m.unit) : "Noch kein Stand"}</div>${m.last ? `<p class="mut">Abgelesen am ${dt(m.last.date)}, ${ago(m.ago)}${r !== null ? `. Im Schnitt ${amount(r, m.unit)} am Tag.` : ""}</p>` : ""}
  <div class="two"><button class="btn" data-act="read" data-id="${id}">Ablesen</button><button class="btn sec" data-act="scan-new" data-id="${id}">${ic("cam")} Kamera</button></div>
  ${m.kind === "erzeugung" ? "" : `<button class="btn sec" data-act="contract" data-id="${id}">${p ? "Vertrag: " + price(m, p) : "Preis eintragen"}</button>`}</section>
  <section class="card"><h2>Ablesungen</h2><div class="list">${list.slice(0, lim).map((r, i) => { const v = list[i + 1], diff = v ? (r.prev_end ?? r.value) - v.value : null; return `<button data-act="reading-edit" data-id="${id}" data-date="${r.date}"><span class="grow"><b class="num">${nf(r.value, 3, 0)} ${e(m.unit)}</b><br><span class="small mut">${dt(r.date)}${r.source === "ha" ? ", Home Assistant" : ""}${r.prev_end !== null ? ", Zählerwechsel" : ""}${r.note ? ", " + e(r.note) : ""}</span></span><span class="num mut">${diff === null ? "" : "+" + amount(diff, m.unit)}</span></button>`; }).join("") || '<p class="mut">Noch keine.</p>'}</div>
  ${list.length > lim ? `<button class="btn sec wide" data-act="all" data-id="${id}">Alle ${list.length} zeigen</button>` : ""}</section></div></main>`;
}

// ── Statistik ────────────────────────────────────────
const cats = () => ["strom", "waerme", "wasser"].filter((c) => M.some((m) => m.cat === c));
/* Übersicht: je Bereich eine Kurve über zwölf Monate, Vorjahr gepunktet, Außentemperatur dahinter */
function vStat() {
  return head(D.settings.home, "Statistiken") + `<main class="wrap"><div class="two-col">${[...cats(), "kosten"].map((c) => `<section class="part"><div class="row"><h2 class="grow">${TITLE[c] || "Kosten"}</h2><a class="go" href="#statistik-${c}" aria-label="${TITLE[c] || "Kosten"} im Detail"><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h16M13 5l7 7-7 7"/></svg></a></div><p>${say(c)}</p><div class="chart" data-line="${c}"></div><div data-leg="${c}"></div></section>`).join("")}</div>
  ${D.weather?.length ? '<p class="small mut">Die Fläche zeigt die mittleren Tiefst- und Höchsttemperaturen. Wetterdaten: <a href="https://open-meteo.com/" rel="noopener" target="_blank">Open-Meteo.com</a></p>' : `<div class="card row"><span class="grow">Mit deinem Ort zeigen die Kurven auch die Außentemperatur.</span><button class="btn" data-act="place">Ort wählen</button></div>`}</main>`;
}
/* Letzte zwölf Monate bis zur jüngsten Ablesung, verglichen mit dem Durchschnitt */
function year12(ms) { let v = 0, days = 0; for (const m of ms) { if (m.cv.length < 2) continue; const z = m.cv.at(-1).d, u = Calc.usage(m.cv, z - 365, z); v += u.v; days = Math.max(days, u.days); } return { v, days }; }
const mainMeters = (c) => { const u = M.filter((m) => m.cat === c && m.kind === "verbrauch"); return u.filter((m) => m.unit === u[0].unit); };
const pct = (a, b) => { const p = Math.round((a / b - 1) * 100); return p === 0 ? "genau so viel wie" : `${Math.abs(p)} % ${p > 0 ? "mehr" : "weniger"} als`; };
function say(c) {
  if (c === "kosten") return M.some((m) => m.prices.length) ? "Was Strom, Wärme und Wasser im Monat zusammen kosten." : "Trag unter „Objekt“ deine Preise ein, dann siehst du hier die Kosten.";
  const ms = mainMeters(c), { v, days } = year12(ms), n = D.settings.persons, unit = ms[0]?.unit, who = `${n} ${n === 1 ? "Person" : "Personen"}`;
  if (days < 28) return "Ab zwei Ablesungen im Abstand von einem Monat erscheint hier dein Verlauf.";
  if (c === "wasser" && unit === "m³") { const l = v / days / n * 1000; return `Pro Person sind das etwa ${nf(l)} Liter am Tag (≈ ${nf(v / days * 30.4, 1)} m³ im Monat). Das ist ${pct(l, Avg.water)} der Durchschnitt von ${Avg.water} Litern.`; }
  if (c === "strom" && unit === "kWh") { const j = v / days * 365, a = Avg.power(n, D.settings.house); return days < 300 ? `Bisher im Schnitt ${nf(v / days, 1)} kWh am Tag. Für den Vergleich fehlen noch Monate, weil der Verbrauch übers Jahr schwankt.` : `${nf(j)} kWh in zwölf Monaten. Das ist ${pct(j, a)} der Durchschnitt für ${who} ${D.settings.house ? "im Einfamilienhaus" : "in einer Wohnung"} (${nf(a)} kWh ohne elektrisches Warmwasser).`; }
  if (c === "waerme" && unit === "kWh" && days >= 300 && D.settings.area) { const q = v / days * 365 / D.settings.area; return `${nf(q)} kWh je m² in zwölf Monaten. Bis etwa ${Avg.heat} kWh gelten bei Fernwärme mit Warmwasser noch als mittel.`; }
  return `${nf(v, v < 100 ? 1 : 0)} ${e(unit)} in ${days >= 360 ? "zwölf Monaten" : `den letzten ${days} Tagen`}.`;
}
function drawLines() {
  const n = new Date(), y = n.getFullYear(), m0 = n.getMonth() - 11, keys = [...Array(12)].map((_, i) => Calc.iso(Calc.monthStart(y, m0 + i)).slice(0, 7)), labels = keys.map((k) => `${+k.slice(5)}/${k.slice(2, 4)}`), names = keys.map((k) => `${MON[+k.slice(5) - 1]} ${k.slice(0, 4)}`);
  const w = Object.fromEntries((D.weather || []).map((x) => [x.m, x])), lo = keys.map((k) => w[k]?.lo ?? null), hi = keys.map((k) => w[k]?.hi ?? null), band = lo.filter((x) => x !== null).length > 1 ? { lo, hi } : null;
  for (const el of document.querySelectorAll("[data-line]")) {
    const c = el.dataset.line, cost = c === "kosten", key = cost ? "c" : "v", ser = [];
    const add = (name, color, ms) => { const get = (yy) => { const all = ms.map((m) => Calc.months(m, m.cv, m.prices, yy, m0, 12)); return labels.map((_, i) => { const h = all.map((a) => a[i]).filter(Boolean); return h.length ? { v: h.reduce((s, x) => s + x[key], 0), est: h.some((x) => x.est) } : null; }); }, cur = get(y), old = get(y - 1), val = (a) => a.map((x) => (x ? Math.max(0, x.v) : null)); if (old.some(Boolean)) ser.push({ name, color, dash: 1, raw: old, vals: val(old) }); if (cur.some(Boolean)) ser.push({ name, color, raw: cur, vals: val(cur) }); };
    if (cost) for (const k of cats()) add(CAT[k], k, M.filter((m) => m.cat === k && m.prices.length)); else { const g = mainMeters(c); if (g.length) add(g.length > 1 ? "Verbrauch" : g[0].name, c, g); for (const m of M.filter((m) => m.cat === c && m.kind !== "verbrauch" && (!g.length || m.unit === g[0].unit) && m.kind !== "abzug")) add(m.name, "pv", [m]); }
    const unit = cost ? "€" : (mainMeters(c)[0] || M.find((m) => m.cat === c)).unit, f = (v) => (cost ? eur(v) : amount(v, unit));
    const ref = c === "wasser" && unit === "m³" && ser.length ? { v: Avg.water * D.settings.persons * 30.4 / 1000, name: "Durchschnitt" } : null;
    Charts.lines(el, { labels, series: ser, band, ref, axis, alt: `${TITLE[c] || "Kosten"} der letzten zwölf Monate`, tip: (i) => `<b>${names[i]}</b>${ser.map((s) => (s.raw[i] ? `<span><i class="dot" style="background:var(--${s.color});${s.dash ? "opacity:.5" : ""}"></i>${e(s.name)}${s.dash ? " Vorjahr" : ""}: ${f(s.raw[i].v)}${s.raw[i].est ? ", geschätzt" : ""}</span>` : "")).join("")}${ref ? `<span>${ref.name}: ${f(ref.v)}</span>` : ""}${band && lo[i] !== null ? `<span>${nf(lo[i])} bis ${nf(hi[i])} °C</span>` : ""}` });
    const once = ser.filter((s) => !s.dash);
    $(`[data-leg=${c}]`).innerHTML = ser.length ? `<div class="legend">${once.map((s) => `<span><i class="l" style="border-color:var(--${s.color})"></i>${e(s.name)}</span>`).join("")}${ser.some((s) => s.dash) ? `<span><i class="l d" style="border-color:var(--mut)"></i>Vorjahr</span>` : ""}${ref ? `<span>- - Durchschnitt für ${D.settings.persons} ${D.settings.persons === 1 ? "Person" : "Personen"}</span>` : ""}<span>${cost ? "Euro" : e(unit)} im Monat</span></div>` : "";
  }
}
/* Einzelansicht mit Jahreswahl */
function vDetail(c) {
  st.cat = c; const all = ["kosten", ...cats()], years = M.flatMap((m) => (m.last ? [+m.readings[0].date.slice(0, 4), +m.last.date.slice(0, 4)] : []));
  if (!all.includes(c) || !years.length || !M.some((m) => m.cv.length > 1)) return head("Statistik", "", { back: "statistik" }) + `<main class="wrap"><div class="card stack"><h2>Noch zu wenig Daten</h2><p class="mut">Für die Auswertung braucht ein Zähler mindestens zwei Ablesungen. Ältere Stände kannst du aus einer Datei oder aus Home Assistant holen.</p><button class="btn" data-act="import">Datei einlesen</button></div></main>`;
  const lo = Math.min(...years), hi = Math.max(...years), y = st.year = Math.min(hi, Math.max(lo, st.year ?? hi));
  return head(TITLE[c] || "Kosten", "", { back: "statistik", right: `<button class="icon" data-act="year" data-v="-1" aria-label="Jahr zurück"${y <= lo ? " disabled style=opacity:.3" : ""}>${ic("back")}</button><b class="num" style="font-size:20px">${y}</b><button class="icon" data-act="year" data-v="1" aria-label="Jahr vor"${y >= hi ? " disabled style=opacity:.3" : ""}>${ic("next")}</button>`, below: `<div style="margin-top:14px">${seg("cat", all.map((k) => [k, CAT[k] || "Kosten"]), c)}</div>` }) + `<main class="wrap stack" id="stat"></main>`;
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
    const cs = ["strom", "wasser", "waerme"].filter((c) => M.some((m) => m.cat === c)), ser = cs.map((c) => ({ name: CAT[c], color: c, vals: months(M.filter((m) => m.cat === c), cost, y) })), tot = MO.map((_, i) => ser.reduce((s, x) => s + x.vals[i], 0)), sum = tot.reduce((a, b) => a + b, 0);
    if (!M.some((m) => m.prices.length)) return el.innerHTML = `<div class="card stack"><h2>Noch keine Preise</h2><p class="mut">Trag bei deinen Zählern den Preis ein, dann erscheinen hier die Kosten.</p></div>`;
    const ys = allYears.map((k) => M.reduce((s, m) => s + cost(m, Calc.monthStart(k, 0), Calc.monthStart(k + 1, 0)), 0)), covered = tot.filter((x) => x).length, late = current ? M.filter((m) => m.last && m.prices.length && m.ago > 31) : [];
    el.innerHTML = `<div class="kpis">${kpi(`Kosten ${y}`, eur(sum, 0), delta(versus(M.filter((m) => m.prices.length), y, cost)))}${kpi("Im Schnitt je Monat", eur(covered ? sum / covered : 0, 0), `aus ${covered} Monaten`)}${current ? kpi("Ganzes Jahr", eur(proj(M, "c"), 0), "voraussichtlich") : ""}</div>
    <section class="card"><h2>Kosten je Monat</h2>${legend(ser)}<div class="chart" id="c1"></div>${table(["Monat", ...cs.map((c) => CAT[c]), "Summe"], MON.map((n, i) => [n, ...ser.map((x) => eur(x.vals[i])), eur(tot[i])]))}${late.length ? `<p class="small mut">Noch nicht vollständig: ${late.map((m) => `${e(m.name)} ist nur bis ${dt(m.last.date)} erfasst`).join(", ")}.</p>` : ""}</section>
    ${allYears.length > 1 ? `<section class="card"><h2>Kosten je Jahr</h2><div class="chart" id="c2"></div></section>` : ""}`;
    Charts.bars($("#c1"), { labels: MO, series: ser, stacked: true, axis, alt: `Kosten je Monat ${y}`, tip: (i) => `<b>${MON[i]}: ${eur(tot[i])}</b>${ser.map((x) => row(x.color, x.name, x.vals[i], eur)).join("")}` });
    if ($("#c2")) Charts.bars($("#c2"), { labels: allYears, series: [{ name: "Kosten", color: "btn", vals: ys }], axis, alt: "Kosten je Jahr", tip: (i) => `<b>${allYears[i]}: ${eur(ys[i])}</b>` });
    return;
  }
  const inCat = M.filter((m) => m.cat === st.cat), col = () => colorOf(ms[0]); let ms = inCat.filter((m) => m.id === st.meter);
  if (!ms.length) { st.meter = 0; const u = inCat.filter((m) => m.kind === "verbrauch"); ms = u.length ? u.filter((m) => m.unit === u[0].unit) : [inCat[0]]; }
  const unit = ms[0].unit, isCost = st.mode === "c", f = isCost ? cost : use, fmt = isCost ? (v) => eur(v) : (v) => amount(v, unit), sign = isCost && ms[0].kind !== "verbrauch" ? -1 : 1;
  const cur = months(ms, f, y).map((v) => v * sign), prev = months(ms, f, y - 1).map((v) => v * sign), hasPrev = prev.some((v) => v > 0);
  const total = ms.reduce((s, m) => s + use(m, Y0, Y1), 0), days = Math.max(0, ...ms.map((m) => Calc.usage(m.cv, Y0, Y1).days)), kosten = ms.reduce((s, m) => s + cost(m, Y0, Y1), 0), ys = allYears.map((k) => sign * ms.reduce((s, m) => s + f(m, Calc.monthStart(k, 0), Calc.monthStart(k + 1, 0)), 0));
  const ser = [...(hasPrev ? [{ name: String(y - 1), color: "prev", vals: prev }] : []), { name: String(y), color: col(), vals: cur }];
  const last = Math.max(...ms.map((m) => m.cv.at(-1)?.d ?? 0)), dayMs = ms.filter((m) => m.cv.filter((p) => p.d > last - 30).length > 14), dd = [...Array(30)].map((_, i) => last - 30 + i), dv = dd.map((d) => sign * dayMs.reduce((s, m) => s + f(m, d, d + 1), 0));
  const pp = st.cat === "wasser" && unit === "m³" && ms[0].kind === "verbrauch" && days ? `${nf(total / days / D.settings.persons * 1000)} Liter je Person` : "";
  /* Solarbilanz, wenn Bezug, Erzeugung und Einspeisung vorhanden sind */
  const by = (k) => inCat.filter((m) => m.kind === k).reduce((s, m) => s + use(m, Y0, Y1), 0), gen = by("erzeugung"), own = gen - by("einspeisung"), sun = gen > 0 && own > 0 ? `<div class="kpis">${kpi("Selbst genutzter Solarstrom", amount(own, "kWh"), `${nf(own / gen * 100)} % der Erzeugung`)}${kpi("Autarkie", `${nf(own / (own + by("verbrauch")) * 100)} %`, "Anteil am ganzen Verbrauch")}</div>` : "";
  el.innerHTML = `${inCat.length > 1 ? seg("meter", [[0, "Gesamt"], ...inCat.map((m) => [m.id, m.name])], st.meter) : ""}
  <div class="kpis">${kpi(`${ms[0].kind === "einspeisung" ? "Eingespeist" : ms[0].kind === "erzeugung" ? "Erzeugt" : "Verbrauch"} ${y}`, amount(total, unit), delta(versus(ms, y, use)))}${kpi(kosten < 0 ? `Gutschrift ${y}` : `Kosten ${y}`, eur(Math.abs(kosten), 0), "mit Grundpreis")}${kpi("Am Tag", amount(days ? total / days : 0, unit), pp)}${current ? kpi("Ganzes Jahr", amount(proj(ms, "v"), unit), "voraussichtlich") : ""}</div>${sun}
  <section class="card"><div class="row" style="flex-wrap:wrap"><h2 class="grow">Monate im Vergleich</h2>${seg("mode", [["v", unit], ["c", "€"]], st.mode)}</div>${ser.length > 1 ? legend(ser) : ""}<div class="chart" id="c1"></div>${table(["Monat", ...ser.map((x) => x.name)], MON.map((n, i) => [n, ...ser.map((x) => fmt(x.vals[i]))]))}</section>
  <div class="cols">${dayMs.length ? `<section class="card"><h2>Die letzten 30 Tage</h2><div class="chart" id="c3"></div></section>` : ""}${allYears.length > 1 ? `<section class="card"><h2>Jahre</h2><div class="chart" id="c2"></div></section>` : ""}</div>`;
  const cover = (i) => { const u = Math.max(...ms.map((m) => Calc.usage(m.cv, Calc.monthStart(y, i), Calc.monthStart(y, i + 1)).days)), all = Calc.monthStart(y, i + 1) - Calc.monthStart(y, i); return u && u < all ? `<span>${u} von ${all} Tagen erfasst</span>` : ""; };
  Charts.bars($("#c1"), { labels: MO, series: ser, axis, alt: `${CAT[st.cat]} je Monat ${y}`, tip: (i) => `<b>${MON[i]}</b>${ser.map((x) => row(x.color, x.name, x.vals[i], fmt)).join("")}${cover(i)}` });
  if ($("#c2")) Charts.bars($("#c2"), { labels: allYears, series: [{ name: "", color: col(), vals: ys }], axis, alt: `${CAT[st.cat]} je Jahr`, tip: (i) => `<b>${allYears[i]}</b>${fmt(ys[i])}` });
  if ($("#c3")) Charts.bars($("#c3"), { labels: dd.map((d) => dt(Calc.iso(d)).slice(0, 6)), every: 7, series: [{ name: "", color: col(), vals: dv }], axis, alt: "Verbrauch der letzten 30 Tage", tip: (i) => `<b>${dt(Calc.iso(dd[i]))}</b>${fmt(dv[i])}` });
}

// ── Objekt ───────────────────────────────────────────
function vObject() {
  const s = D.settings, acts = D.activities || [];
  return head(s.home, "", { right: `<button class="icon" data-act="object" aria-label="Objekt bearbeiten">${ic("edit")}</button>` }) + `<main class="wrap"><div class="two-col"><section class="part"><div class="row"><h2 class="grow">Meine Aktivitäten</h2><button class="go" data-act="activity" aria-label="Aktivität anlegen">${ic("plus")}</button></div>
  ${acts.length ? "" : '<p>Miss, was eine Wäsche, ein Bad oder das Backen verbraucht: Stand vorher, Stand nachher, fertig.</p>'}<div class="stack" style="margin-top:12px">${acts.map((a) => {
    const all = D.runs.filter((r) => r.activity_id === a.id), open = all.find((r) => !r.ended), done = all.filter((r) => r.ended), avg = done.length ? done.reduce((q, r) => q + runCost(r), 0) / done.length : null;
    return `<article class="card edge" style="--c:var(--line)"><button class="main" data-act="activity" data-id="${a.id}">${Art.pic("lauf")}<h2>${e(a.name)}</h2><span class="facts"><span class="all">${open ? `Läuft seit ${open.started.slice(11)} Uhr` : done.length ? `Zuletzt ${runText(done[0])}` : "Noch nicht gemessen"}</span>${avg !== null ? `<span><b>${eur(avg)}</b>im Schnitt</span><span><b>${done.length}</b>${done.length === 1 ? "Messung" : "Messungen"}</span>` : ""}</span></button><button class="btn wide${open ? "" : " sec"}" style="margin-top:12px" data-act="run" data-id="${a.id}">${open ? "Messung beenden" : "Messung starten"}</button></article>`; }).join("")}</div></section>
  <section class="part"><h2>Verträge</h2><div class="stack" style="margin-top:12px">${M.filter((m) => m.kind !== "erzeugung").map((m) => {
    const c = contract(m), p = nowPrice(m), y = new Date().getFullYear(), full = c.advance && m.readings.length > 1 && m.readings[0].date <= `${y}-01-31`, diff = full ? Calc.project(m, m.cv, m.prices, Calc.monthStart(y, 0), Calc.monthStart(y + 1, 0)).c - c.advance * 12 : null;
    return `<article class="card edge" style="--c:var(--${colorOf(m)})"><button class="main" data-act="contract" data-id="${m.id}">${Art.pic(picOf(m))}<h2>${e(c.provider || m.name)}</h2><span class="facts"><span class="all">${p ? price(m, p) : m.kind === "verbrauch" ? "Kein Preis hinterlegt" : "Keine Gutschrift hinterlegt"}${p?.base ? `, ${eur(p.base)} Grundpreis` : ""}</span>${c.advance ? `<span><b>${eur(c.advance, 0)}</b>Abschlag im Monat</span>` : ""}${diff !== null ? `<span><b>${eur(Math.abs(diff), 0)}</b>${diff > 0 ? "Nachzahlung" : "Guthaben"} ${y}, geschätzt</span>` : ""}${c.ends ? `<span class="all mut">Endet am ${dt(c.ends)}, kündbar bis ${dt(until(c))}</span>` : ""}</span></button></article>`; }).join("") || '<p class="mut">Lege zuerst einen Zähler an.</p>'}</div></section></div>
  <section class="part"><h2>Haushalt</h2><p>${s.persons} ${s.persons === 1 ? "Person" : "Personen"}${s.area ? `, ${s.area} m²` : ""}, ${s.house ? "Einfamilienhaus" : "Wohnung"}${s.place ? `, ${e(s.place)}` : ""}</p><div class="row" style="margin-top:12px;flex-wrap:wrap"><button class="btn sec" data-act="object">Bearbeiten</button><button class="btn sec" data-act="place">${s.place ? "Ort ändern" : "Ort für Außentemperatur"}</button></div></section></main>`;
}
function objectSheet() {
  const s = D.settings;
  openSheet(`<form data-form="settings">${sheetHead("Objekt bearbeiten")}<label>Name<input name="home" value="${e(s.home)}" maxlength="40"></label><div class="two"><label>Personen<input name="persons" type="number" inputmode="numeric" min="1" max="30" value="${s.persons}"></label><label>Wohnfläche in m²<input name="area" type="number" inputmode="numeric" min="0" max="2000" value="${s.area || ""}"></label></div><label>Art<select name="house">${opts({ 0: "Wohnung", 1: "Einfamilienhaus" }, s.house ? 1 : 0)}</select></label><button class="btn">Speichern</button></form>`);
}
function placeSheet() {
  openSheet(`<form data-form="place">${sheetHead("Ort für die Außentemperatur")}<p class="mut">Dein Ort geht auf rund 10 km gerundet an den Wetterdienst Open-Meteo, sonst nichts.</p><label>Ort oder Postleitzahl<input name="q" required minlength="2" maxlength="60" autocomplete="address-level2"></label><button class="btn">Suchen</button><div class="list" id="places"></div>${D.settings.place ? '<button type="button" class="btn sec" data-act="place-off">Außentemperatur ausschalten</button>' : ""}</form>`);
}

// ── Tipps ────────────────────────────────────────────
function vTips() {
  const mine = cats().filter((c) => year12(mainMeters(c)).days >= 28).map((c) => [c, TITLE[c], say(c)]);
  const one = ([p, t, x, src, url]) => `<article class="card tip-card">${Art.pic(p, "pic")}<h2 style="align-self:center">${t}</h2><p>${x}${url ? ` <a href="${url}" target="_blank" rel="noopener">Quelle: ${src}</a>` : ""}</p></article>`;
  return head("Tipps") + `<main class="wrap">${mine.length ? `<section class="part"><h2>Dein Haushalt im Vergleich</h2><div class="grid" style="margin-top:12px">${mine.map(one).join("")}</div></section>` : ""}<section class="part"><h2>Weniger verbrauchen</h2><div class="grid" style="margin-top:12px">${TIPS.map(one).join("")}</div></section></main>`;
}

// ── Einstellungen ────────────────────────────────────
function vSettings() {
  const r = (h, i, t, s, act) => `<${act ? `button class="r" data-act="${act}"` : `a href="#${h}"`}><span class="o">${ic(i)}</span><span class="grow">${t}${s ? `<small>${s}</small>` : ""}</span>${ic("next")}</${act ? "button" : "a"}>`;
  return head("Einstellungen", "", { back: "start" }) + `<main class="wrap stack"><div class="card set">${r("", "sync", "Synchronisieren", offline ? "Gerade kein Netz" : queue.length ? `${queue.length} Ablesungen warten` : "Läuft von selbst auf allen Geräten", "sync")}${r("import-export", "io", "Import/Export", "CSV, Excel, JSON, Sicherung")}${r("home-assistant", "home", "Home Assistant", "Stände und Verlauf übernehmen")}${r("mitteilungen", "bell", "Ableseerinnerungen / Benachrichtigungen")}</div>
  <h2 class="h">Darstellung</h2>${seg("theme", [["", "Wie das Gerät"], ["light", "Hell"], ["dark", "Dunkel"]], document.documentElement.dataset.theme || "")}
  <h2 class="h">Zugang</h2><div class="card set">${r("", "lock", "Passwort ändern", "", "password")}${r("", "back", "Abmelden", "", "logout")}</div></main>`;
}
const SETTINGS = {
  mitteilungen() {
    const can = "Notification" in window && "serviceWorker" in navigator && "PushManager" in window, hours = Object.fromEntries([...Array(24)].map((_, i) => [i, `${i} Uhr`]));
    return head("Erinnerungen", "", { back: "einstellungen" }) + `<main class="wrap"><div class="cols"><section class="card stack"><h2>Mitteilungen</h2>${can ? `<button class="btn" data-act="push">${Notification.permission === "granted" && store.get("push") ? "Auf diesem Gerät ausschalten" : "Auf diesem Gerät einschalten"}</button><button class="btn sec" data-act="push-test">Probe schicken</button>` : `<p class="note">Dieser Browser kann keine Mitteilungen. Installiere die App über das Browsermenü auf dem Startbildschirm.</p>`}
    <form data-form="settings" class="stack"><label>Erinnern ab<select name="remind_hour">${opts(hours, D.settings.remind_hour)}</select></label><button class="btn sec">Uhrzeit speichern</button></form><p class="small mut">Zeitgeber zuletzt gelaufen: ${D.tick ? e(D.tick) : "noch nie. Er startet, sobald Home Assistant stündlich sendet oder in Plesk eine Aufgabe eingerichtet ist."}</p></section>
    <section class="card"><h2>Wie oft ablesen?</h2><div class="list">${M.map((m) => `<button data-act="meter-edit" data-id="${m.id}">${badge(m)}<span class="grow">${e(m.name)}<br><span class="small mut">${EVERY[m.remind_days] || `Alle ${m.remind_days} Tage`}</span></span>${ic("edit")}</button>`).join("")}</div></section></div></main>`;
  },
  "import-export": () => head("Import/Export", "", { back: "einstellungen" }) + `<main class="wrap"><div class="cols"><section class="card stack"><h2>Einlesen</h2><p class="mut">Holt Ablesungen aus CSV, Excel (.xlsx) und JSON oder spielt eine Sicherung dieser App ein. Neue Zähler lassen sich dabei gleich anlegen.</p><button class="btn" data-act="import">Datei wählen</button><a class="btn sec" href="#home-assistant">Aus Home Assistant holen</a></section><section class="card stack"><h2>Speichern</h2><p class="mut">Die CSV-Datei öffnet sich direkt in Excel. Die Sicherung enthält alles: Zähler, Stände, Verträge und Aktivitäten.</p><button class="btn sec" data-act="export-csv">Ablesungen als CSV</button><button class="btn sec" data-act="backup">Sicherung</button></section></div></main>`,
  "home-assistant"() {
    const ha = M.filter((m) => m.ha_entity);
    return head("Home Assistant", "", { back: "einstellungen" }) + `<main class="wrap"><div class="cols"><section class="card"><form data-form="ha" class="stack"><h2>1. Sensoren zuordnen</h2><p class="mut">Trag die Entität des Gesamtzählers ein, nicht die aktuelle Leistung in Watt. Du findest sie in Home Assistant unter Entwicklerwerkzeuge, Zustände. Felder ohne Sensor bleiben leer.</p>
    ${M.map((m) => `<label>${e(m.name)}<input name="m${m.id}" value="${e(m.ha_entity)}" placeholder="sensor.…" autocapitalize="none" autocomplete="off" spellcheck="false"></label>`).join("")}<button class="btn">Speichern</button></form></section>
    ${ha.length ? `<div class="stack"><section class="card stack"><h2>2. Block in Home Assistant einfügen</h2><p>Unten in die <b>configuration.yaml</b> einfügen und Home Assistant neu starten. Steht dort schon <b>rest_command:</b>, füge die beiden Einträge dort ein. Der Block enthält deinen geheimen Schlüssel.</p><pre id="yaml">${e(yaml())}</pre><button class="btn" data-act="copy">Block kopieren</button>
    ${ha.map((m) => `<p class="small mut">${e(m.name)}: ${m.ha_error ? e(m.ha_error) : m.ha_seen ? "zuletzt empfangen " + e(m.ha_seen) : "noch nichts empfangen"}</p>`).join("")}<button class="btn sec" data-act="token">Neuen Schlüssel erzeugen</button></section>
    <section class="card stack"><h2>3. Verlauf holen</h2><p>Führe in Home Assistant einmal das Skript <b>Hausverbrauch Verlauf senden</b> aus (Einstellungen, Automatisierungen & Szenen, Skripte). Es schickt den Stand jedes Tages seit 2020, soweit vorhanden. Von Hand eingetragene Tage bleiben, wie sie sind.</p><p class="small mut">Danach laufen neue Stände stündlich von selbst ein. Home Assistant muss dafür nicht aus dem Internet erreichbar sein.</p></section></div>` : ""}</div></main>`;
  },
};
function yaml() {
  const url = new URL("api/?a=ingest", location.href.split("#")[0]).href, ms = M.filter((m) => m.ha_entity), token = D.ha_token || "(nur mit Internetverbindung sichtbar)", u = (m) => ({ kWh: "kWh", MWh: "kWh", "m³": "m³" })[m.unit] || "";
  const cmd = (name, payload) => `  ${name}:
    url: "${url}"
    method: post
    timeout: 60
    content_type: "application/json"
    headers:
      X-Token: "${token}"
    payload: >-
${payload}`;
  return `rest_command:
${cmd("hausverbrauch_senden", `      {{ {'readings': [
${ms.map((m) => `        {'meter': ${m.id}, 'value': states('${m.ha_entity}'), 'unit': state_attr('${m.ha_entity}', 'unit_of_measurement')}`).join(",\n")}
      ]} | to_json }}`)}
${cmd("hausverbrauch_verlauf", "      {{ {'history': [{'meter': meter, 'unit': einheit, 'starts': starts, 'werte': werte}]} | to_json }}")}

automation hausverbrauch:
  - id: hausverbrauch_senden
    alias: Hausverbrauch senden
    triggers:
      - trigger: time_pattern
        minutes: 55
    actions:
      - action: rest_command.hausverbrauch_senden

script hausverbrauch:
  hausverbrauch_verlauf:
    alias: Hausverbrauch Verlauf senden
    sequence:
      - action: recorder.get_statistics
        data:
          statistic_ids:
${ms.map((m) => `            - ${m.ha_entity}`).join("\n")}
          start_time: "2020-01-01 00:00:00"
          period: day
          types:
            - state
          units:
            energy: kWh
            volume: m³
        response_variable: verlauf
${ms.map((m) => `      - action: rest_command.hausverbrauch_verlauf
        data:
          meter: ${m.id}
          einheit: "${u(m)}"
          starts: "{{ verlauf.statistics.get('${m.ha_entity}', []) | map(attribute='start') | list }}"
          werte: "{{ verlauf.statistics.get('${m.ha_entity}', []) | map(attribute='state') | list }}"`).join("\n")}`;
}

// ── Eingabefenster ───────────────────────────────────
const sheetHead = (t) => `<div class="row"><h2 class="grow" style="font-size:22px">${e(t)}</h2><button type="button" class="icon" data-act="close" aria-label="Schließen">${ic("x")}</button></div>`;
function openSheet(html) { sheet.innerHTML = html; if (!sheet.open) sheet.showModal(); }
function ask(title, text, yes, fn) { openSheet(`<div class="in">${sheetHead(title)}<p>${e(text)}</p><button class="btn bad" id="yes">${e(yes)}</button><button class="btn sec" data-act="close">Abbrechen</button></div>`); $("#yes").onclick = async () => { sheet.close(); await run(fn); }; }
async function run(fn) { try { const r = await fn(); if (r?.meters) { take(withQueue(r)); render(); } return true; } catch (x) { toast(x instanceof ApiError ? x.message : "Das geht nur mit Internetverbindung."); return false; } }

function readSheet(id, date, scan) {
  const m = M.find((x) => x.id === id) || due()[0] || M[0]; if (!m) return meterSheet();
  const old = date ? m.readings.find((r) => r.date === date) : null, today = Calc.iso(Calc.today());
  openSheet(`<form data-form="reading" data-id="${m.id}" data-old="${old ? old.date : ""}">${sheetHead(old ? "Ablesung ändern" : "Zähler ablesen")}
  ${old ? `<p class="mut">${e(m.name)}</p>` : `<label>Zähler<select name="meter" data-act="pick">${opts(Object.fromEntries(M.map((x) => [x.id, x.name])), m.id)}</select></label>`}
  <div id="strip">${scan ? `<img class="strip" alt="Aufnahme des Zählers" src="${scan.img}"><p class="small ${scan.weak ? "note" : "mut"}" style="margin-top:8px">${scan.weak ? `Bei der ${scan.weak} bin ich unsicher. ` : ""}Bitte vergleiche die Zahl mit dem Bild.</p>` : ""}</div>
  <label><span>Stand in ${e(m.unit)}</span><input class="stand" name="value" inputmode="decimal" autocomplete="off" value="${scan ? scan.text : old ? plain(old.value) : ""}" placeholder="${m.last ? plain(m.last.value, 3) : "0"}"></label><div id="fb"></div>
  ${old ? "" : `<div class="two"><button type="button" class="btn sec" data-act="scan" data-id="${m.id}">${ic("cam")} Kamera</button><button type="button" class="btn sec" data-act="scan-photo" data-id="${m.id}">${ic("img")} Foto</button></div>`}
  <label id="swap" class="check"${old?.prev_end != null ? "" : " hidden"}><input type="checkbox" name="swap"${old?.prev_end != null ? " checked" : ""}> Der Zähler wurde ausgetauscht</label>
  <label id="pe"${old?.prev_end != null ? "" : " hidden"}>Letzter Stand des alten Zählers<input name="prev_end" inputmode="decimal" autocomplete="off" value="${old?.prev_end != null ? plain(old.prev_end) : ""}"></label>
  <div class="two"><label>Datum<input type="date" name="date" max="${today}" value="${old ? old.date : today}"></label><label>Notiz<input name="note" maxlength="200" value="${e(old?.note)}"></label></div>
  <button class="btn" id="save">Speichern</button>${old ? `<button type="button" class="btn bad" data-act="reading-del" data-id="${m.id}" data-date="${old.date}">Löschen</button>` : ""}</form>`);
  check(); if (!old && !scan) $("input.stand", sheet).focus();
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
/* Preise werden bei kWh in Cent eingegeben, sonst in Euro */
const cent = (m) => m.unit === "kWh", comma = (v) => String(+v.toFixed(6)).replace(".", ",");
const priceRow = (m, p = {}) => `<div class="price stack" style="border-top:1px solid var(--line);padding-top:12px"><label>Gültig ab<input type="date" name="from" value="${p.valid_from || ""}"></label><div class="two"><label>Preis in ${cent(m) ? "Cent je kWh" : `€ je ${e(m.unit)}`}<input name="work" inputmode="decimal" value="${p.work != null ? comma(p.work * (cent(m) ? 100 : 1)) : ""}"></label><label>Grundpreis in € im Monat<input name="base" inputmode="decimal" value="${p.base ? comma(p.base) : ""}"></label></div></div>`;
function contractSheet(id) {
  const m = M.find((x) => x.id === id), c = contract(m), nd = { 0: "Keine", 14: "2 Wochen", 30: "1 Monat", 42: "6 Wochen", 90: "3 Monate" }; if (!(c.notice_days in nd)) nd[c.notice_days] = `${c.notice_days} Tage`;
  openSheet(`<form data-form="contract" data-id="${id}">${sheetHead("Vertrag")}<p class="mut">${e(m.name)}</p><label>Anbieter<input name="provider" maxlength="60" value="${e(c.provider)}" placeholder="z. B. Stadtwerke"></label>
  <div class="two"><label>Abschlag in € im Monat<input name="advance" inputmode="decimal" value="${c.advance ? comma(c.advance) : ""}"></label><label>Kündigungsfrist<select name="notice_days">${opts(nd, c.notice_days)}</select></label></div><label>Vertrag endet am<input type="date" name="ends" value="${c.ends || ""}"></label>
  <h2>${m.kind === "verbrauch" ? "Preise" : "Gutschrift"}</h2><p class="small mut">Ändert sich der Preis, füge einen neuen hinzu. Alte Monate behalten ihren alten Preis. Zum Entfernen die Felder leeren.</p><div id="prices" class="stack">${(m.prices.length ? m.prices : [{ valid_from: `${new Date().getFullYear()}-01-01` }]).map((p) => priceRow(m, p)).join("")}</div><button type="button" class="btn sec" data-act="price-add" data-id="${id}">${ic("plus")} Neuer Preis</button>
  <label>Notiz<input name="note" maxlength="200" value="${e(c.note)}"></label><button class="btn">Speichern</button></form>`);
}
function activitySheet(id) {
  const a = D.activities.find((x) => x.id === id) || { name: "", meters: [] }, runs = D.runs.filter((r) => r.activity_id === id && r.ended);
  openSheet(`<form data-form="activity" data-id="${id || ""}">${sheetHead(id ? a.name : "Aktivität anlegen")}<label>Name<input name="name" required maxlength="40" value="${e(a.name)}" placeholder="z. B. Waschen, Duschen, Backen"></label><div><b>Zähler</b>${M.map((m) => `<label class="check"><input type="checkbox" name="m" value="${m.id}"${a.meters.includes(m.id) ? " checked" : ""}> ${e(m.name)}</label>`).join("")}</div><button class="btn">Speichern</button>
  ${runs.length ? `<h2>Messungen</h2><div class="list">${runs.slice(0, 30).map((r) => `<button type="button" data-act="run-del" data-id="${r.id}"><span class="grow">${runText(r)}<br><span class="small mut">${dt(r.started.slice(0, 10))}, ${r.started.slice(11)} bis ${r.ended.slice(11)} Uhr</span></span><b class="num">${eur(runCost(r))}</b>${ic("x")}</button>`).join("")}</div>` : ""}${id ? `<button type="button" class="btn bad" data-act="activity-del" data-id="${id}">Aktivität löschen</button>` : ""}</form>`);
}
const runUse = (r) => Object.entries(r.end_values || {}).map(([k, v]) => [M.find((m) => m.id === +k), v - (r.start_values[k] ?? v)]).filter(([m]) => m);
const runText = (r) => runUse(r).map(([m, v]) => `${nf(v, 3, 0)} ${e(m.unit)}`).join(", ");
const runCost = (r) => runUse(r).reduce((s, [m, v]) => { const p = m.prices.length ? Calc.priceAt(m.prices, Calc.day(r.started.slice(0, 10))) : null; return s + (p ? v * p.work : 0); }, 0);
function runSheet(aid) {
  const a = D.activities.find((x) => x.id === aid), run = D.runs.find((r) => r.activity_id === aid && !r.ended), ms = M.filter((m) => (run ? run.start_values[m.id] != null : a.meters.includes(m.id)));
  openSheet(`<form data-form="run" data-id="${aid}" data-run="${run?.id || ""}">${sheetHead(run ? `${a.name} beenden` : `${a.name} messen`)}<p class="mut">${run ? `Gestartet am ${dt(run.started.slice(0, 10))} um ${run.started.slice(11)} Uhr. Trag jetzt die Stände danach ein.` : "Trag die Stände vor dem Start ein. Nach dem Ende trägst du sie noch einmal ein."}</p>${ms.map((m) => `<label>${e(m.name)} in ${e(m.unit)}<input name="v${m.id}" inputmode="decimal" autocomplete="off" required value="${run ? "" : m.last && m.ago <= 0 ? plain(m.last.value) : ""}" placeholder="${plain(run ? run.start_values[m.id] : m.last?.value ?? 0, 3)}"></label>`).join("")}<button class="btn">${run ? "Beenden" : "Starten"}</button>${run ? `<button type="button" class="btn sec" data-act="run-del" data-id="${run.id}">Messung verwerfen</button>` : ""}</form>`);
}
const EVERY = { 0: "Nicht erinnern", 7: "Jede Woche", 14: "Alle zwei Wochen", 30: "Jeden Monat", 91: "Alle drei Monate", 182: "Jedes halbe Jahr", 365: "Jedes Jahr" };
function meterSheet(id) {
  const m = M.find((x) => x.id === id) || { name: "", cat: "strom", kind: "verbrauch", unit: "kWh", number: "", remind_days: 30, ha_entity: "", room: "", prices: [] }, ev = m.remind_days in EVERY ? EVERY : { ...EVERY, [m.remind_days]: `Alle ${m.remind_days} Tage` };
  openSheet(`<form data-form="meter" data-id="${id || ""}">${sheetHead(id ? "Zähler bearbeiten" : "Zähler anlegen")}<label>Name<input name="name" required maxlength="60" value="${e(m.name)}" placeholder="z. B. Stromzähler"></label>
  <div class="two"><label>Bereich<select name="cat">${opts(CAT, m.cat)}</select></label><label>Einheit<select name="unit">${opts({ kWh: "kWh", MWh: "MWh", "m³": "m³", Einheiten: "Einheiten" }, m.unit)}</select></label></div>
  <label>Art<select name="kind">${opts({ verbrauch: "Verbrauch, kostet Geld", abzug: "Abzugszähler, z. B. Gartenwasser", einspeisung: "Einspeisung, bringt Geld", erzeugung: "Solarstrom, erzeugt" }, m.kind)}</select></label>
  <div class="two"><label>Zählernummer<input name="number" maxlength="40" value="${e(m.number)}"></label><label>Raum<input name="room" maxlength="40" value="${e(m.room)}"></label></div><label>Ans Ablesen erinnern<select name="remind_days">${opts(ev, m.remind_days)}</select></label>
  <button class="btn">Speichern</button>${id ? `<button type="button" class="btn bad" data-act="meter-del" data-id="${id}">Zähler löschen</button>` : ""}</form>`);
}
function importSheet() {
  openSheet(`<form data-form="import">${sheetHead("Datei einlesen")}<p class="mut">CSV, Excel (.xlsx) oder JSON, zum Beispiel der Export einer anderen Zähler-App, der Verlauf aus Home Assistant oder eine Sicherung dieser App. Du siehst vor dem Speichern, was erkannt wurde.</p><label>Datei<input type="file" name="file" accept=".csv,.txt,.json,.xlsx,text/csv,text/plain,application/json,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"></label><div id="prev" class="stack"></div><button class="btn" disabled>Einlesen</button></form>`);
}
let parsed = null;
async function readFile(file) {
  const box = $("#prev"), b = $("form .btn:last-child", sheet), buf = await file.arrayBuffer(), title = file.name.replace(/\.\w+$/, ""), bad = (m) => { b.disabled = true; box.innerHTML = `<p class="note bad">${e(m)}</p>`; }; parsed = null;
  try {
    if (/\.xls$/i.test(file.name)) return bad("Das alte Excel-Format .xls geht nicht. Speichere die Datei in Excel als .xlsx oder CSV.");
    if (new Uint8Array(buf, 0, Math.min(2, buf.byteLength)).join() === "80,75") {
      parsed = { groups: {}, skipped: 0 }; let err = ""; const sheets = await Xlsx.read(buf);
      for (const s of sheets) { const r = Calc.table(s.rows, s.name); if (r.error) { err ||= r.error; continue; } parsed.skipped += r.skipped; for (const [k, v] of Object.entries(r.groups)) parsed.groups[k in parsed.groups ? `${s.name}: ${k}` : k] = v; }
      if (!Object.keys(parsed.groups).length) return bad(err || "Keine Ablesungen gefunden.");
    } else {
      let t = new TextDecoder("utf-8").decode(buf); if (t.includes("\uFFFD")) t = new TextDecoder("windows-1252").decode(buf);
      if (/^\s*[[{]/.test(t)) { const j = JSON.parse(t); if (Array.isArray(j.meters) && Array.isArray(j.readings) && Array.isArray(j.prices)) { parsed = { restore: j }; b.disabled = false; return box.innerHTML = `<p class="note">Das ist eine Sicherung dieser App mit ${j.meters.length} Zählern und ${j.readings.length} Ablesungen. ${M.length ? "Beim Einlesen ersetzt sie alles, was jetzt in der App steht." : ""}</p>`; } parsed = Calc.json(j); } else parsed = Calc.csv(t, title);
    }
  } catch (x) { return bad("Die Datei lässt sich nicht lesen. " + (x instanceof SyntaxError ? "Sie ist kein gültiges JSON." : x.message)); }
  if (parsed.error || !Object.keys(parsed.groups).length) return bad(parsed.error || "Keine Ablesungen gefunden.");
  const norm = (x) => x.toLowerCase().replace(/[^a-zäöüß0-9]/g, "").replace("zähler", "");
  box.innerHTML = Object.entries(parsed.groups).map(([n, r], i) => { const hit = M.find((m) => m.name.toLowerCase() === n.toLowerCase() || (m.ha_entity && m.ha_entity === n)) || M.find((m) => norm(m.name) && norm(n) && (norm(n).includes(norm(m.name)) || norm(m.name).includes(norm(n)))); return `<label><span>${n ? e(n) + ": " : ""}${r.length} ${r.length === 1 ? "Ablesung" : "Ablesungen"}<br><span class="small mut">${dt(r[0].date)}: ${nf(r[0].value, 3, 0)} bis ${dt(r.at(-1).date)}: ${nf(r.at(-1).value, 3, 0)}</span></span><select name="g${i}">${opts({ "": "Nicht einlesen", ...Object.fromEntries(M.map((m) => [m.id, "in " + m.name])), new: "Als neuen Zähler anlegen" }, hit ? hit.id : M.length ? "" : "new")}</select></label>`; }).join("") + (parsed.skipped ? `<p class="small mut">${parsed.skipped} Zeilen ohne gültigen Stand werden übersprungen.</p>` : "") + `<p class="small mut">Ablesungen am selben Tag werden ersetzt.</p>`; b.disabled = false;
}
/* Bereich und Einheit für einen neuen Zähler aus dem Namen raten */
function guess(name) { const w = /wasser|water|garten/i.test(name), h = /heiz|wärme|waerme|heat|gas|therm/i.test(name); return { cat: w ? "wasser" : h ? "waerme" : "strom", unit: w || /gas/i.test(name) ? "m³" : "kWh", kind: /garten|abzug/i.test(name) ? "abzug" : /einspeis|feed/i.test(name) ? "einspeisung" : "verbrauch" }; }

const save = (name, text, type) => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); };

// ── Kamera ───────────────────────────────────────────
let sc = null;
function scanClose() { if (!sc) return; sc.stream?.getTracks().forEach((t) => t.stop()); clearTimeout(sc.timer); cancelAnimationFrame(sc.raf); sc = null; if (cam.open) cam.close(); }
cam.addEventListener("close", scanClose);
function scanPhoto(id) { const i = document.createElement("input"); i.type = "file"; i.accept = "image/*"; i.onchange = () => i.files[0] && scanOpen(id, i.files[0]); i.click(); }
async function scanOpen(id, file) {
  const m = M.find((x) => x.id === id), last = m.last?.value ?? null, [a, b = ""] = last === null ? ["00000"] : String(+last.toFixed(3)).split("."), saved = store.get("scan_" + id);
  scanClose(); const me = sc = { m, n: saved?.n || Math.max(5, a.length) + (m.unit === "m³" && b ? 3 : 0), dec: saved?.dec ?? (m.unit === "m³" && b ? 3 : 0), z: 1, x: 0, y: 0, P: null, src: null };
  const step = (k, l) => `<div class="step grow">${l}<button data-scan="${k}-" aria-label="${l} weniger">−</button><b id="s-${k}"></b><button data-scan="${k}+" aria-label="${l} mehr">+</button></div>`;
  cam.innerHTML = `<div class="stage"><canvas></canvas><div class="frame"></div><div class="out" aria-live="polite"></div></div><div class="bar t"><button class="round" data-scan="x" aria-label="Schließen">${ic("x")}</button><p>${file ? "Schiebe und vergrößere das Foto" : "Halte das Handy so"}, dass jede Ziffer in einem Feld steht.</p><button class="round" data-scan="torch" aria-label="Licht" hidden>${ic("light")}</button></div>
  <div class="foot"><input type="range" min="-1.6" max="2.2" step=".02" value="0" aria-label="Vergrößern"><div class="row" style="flex-wrap:wrap">${step("n", "Ziffern")}${step("dec", "davon rot")}</div><button class="btn" data-scan="ok" disabled>Übernehmen</button></div>`;
  cam.showModal(); scanLayout();
  try {
    const net = Scan.load();
    if (file) { me.src = await createImageBitmap(file); me.w = me.src.width; me.h = me.src.height; const t = $(".stage", cam), k = Math.min(t.clientWidth / me.w, t.clientHeight / me.h) / Math.max(t.clientWidth / me.w, t.clientHeight / me.h); $("input[type=range]", cam).value = Math.log2(k); me.z = 2 ** +$("input[type=range]", cam).value; }
    else {
      const v = document.createElement("video"); v.playsInline = true; v.muted = true;
      const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1080 } } }); if (sc !== me) return s.getTracks().forEach((t) => t.stop());
      me.stream = s; v.srcObject = s; await v.play(); me.src = v; me.track = s.getVideoTracks()[0]; if (me.track.getCapabilities?.().torch) $("[data-scan=torch]", cam).hidden = false;
    }
    await net; if (sc !== me) return;
  } catch (x) {
    if (sc !== me) return; scanClose();
    return toast(file ? "Das Foto lässt sich nicht öffnen." : x.name === "NotAllowedError" ? "Die Kamera ist für diese Seite gesperrt. Erlaube sie in den Website-Einstellungen oder wähle ein Foto." : "Hier ist keine Kamera verfügbar. Wähle stattdessen ein Foto.");
  }
  const cv = $("canvas", cam), paint = () => { if (sc !== me) return; if (me.stream) { me.w = me.src.videoWidth; me.h = me.src.videoHeight; } const r = Math.min(2, devicePixelRatio), W = cv.clientWidth, H = cv.clientHeight; if (cv.width !== Math.round(W * r) || cv.height !== Math.round(H * r)) { cv.width = Math.round(W * r); cv.height = Math.round(H * r); scanLayout(); } const c = cv.getContext("2d"); c.setTransform(1, 0, 0, 1, 0, 0); c.fillRect(0, 0, cv.width, cv.height); const t = scanView(); c.setTransform(r * t.s, 0, 0, r * t.s, r * t.x, r * t.y); c.drawImage(me.src, 0, 0); me.raf = requestAnimationFrame(paint); };
  paint();
  const loop = () => { if (sc !== me) return; const g = scanStrip(me.n * 40), P = Scan.read(g.gray, g.w, g.h, me.n, !!file); me.P = me.P && me.P.length === me.n && me.stream ? me.P.map((p, i) => p.map((q, k) => .6 * q + .4 * P[i][k])) : P; const d = me.d = Scan.decide(me.P, me.dec, me.m.last?.value ?? null); $(".out", cam).innerHTML = [...d.text].map((c, i) => `<b style="width:${me.f.w / me.n}px" class="${d.conf[i] < .75 ? "u" : ""}">${c}</b>`).join(""); $("[data-scan=ok]", cam).disabled = false; me.timer = setTimeout(loop, 220); };
  loop();
}
/* Lage des Bildes auf der Bühne: füllend, dann Zoom um den Rahmen und Verschiebung */
function scanView() { const cv = $("canvas", cam), W = cv.clientWidth, H = cv.clientHeight, s = Math.max(W / sc.w, H / sc.h) * sc.z, cx = sc.f.x + sc.f.w / 2, cy = sc.f.y + sc.f.h / 2; return { s, x: cx + sc.x * sc.z - sc.w * s / 2, y: cy + sc.y * sc.z - sc.h * s / 2 }; }
function scanLayout() {
  if (!sc) return; const st = $(".stage", cam), W = st.clientWidth, H = st.clientHeight, foot = $(".foot", cam).offsetHeight, w = Math.min(W * .92, 560, (H - foot) * .3 / 1.6 * sc.n), h = w / sc.n * 1.6;
  sc.f = { x: (W - w) / 2, y: Math.max(110, (H - foot) * .42 - h / 2), w, h }; const f = $(".frame", cam); f.style.cssText = `left:${sc.f.x}px;top:${sc.f.y}px;width:${w}px;height:${h}px`; f.innerHTML = [...Array(sc.n)].map((_, i) => `<i${i >= sc.n - sc.dec ? ' class="r"' : ""}></i>`).join("");
  $(".out", cam).style.cssText = `left:${sc.f.x}px;width:${w}px;right:auto;top:${sc.f.y + h + 10}px`; $("#s-n").textContent = sc.n; $("#s-dec").textContent = sc.dec;
}
function scanStrip(w) {
  const h = Math.round(w / sc.n * 1.6), c = document.createElement("canvas"); c.width = w; c.height = h; const x = c.getContext("2d", { willReadFrequently: true }), t = scanView(), k = w / sc.f.w; x.imageSmoothingQuality = "high"; x.setTransform(k * t.s, 0, 0, k * t.s, k * (t.x - sc.f.x), k * (t.y - sc.f.y)); x.drawImage(sc.src, 0, 0);
  const d = x.getImageData(0, 0, w, h).data, gray = new Float32Array(w * h); for (let i = 0; i < gray.length; i++) gray[i] = .299 * d[4 * i] + .587 * d[4 * i + 1] + .114 * d[4 * i + 2]; return { gray, w, h, c };
}
cam.addEventListener("input", (ev) => { if (sc && ev.target.type === "range") { sc.z = 2 ** +ev.target.value; sc.P = null; } });
cam.addEventListener("pointerdown", (ev) => { if (!sc || !ev.target.closest(".stage")) return; const p = { x: ev.clientX, y: ev.clientY, a: sc.x, b: sc.y }; const mv = (q) => { if (!sc) return; sc.x = p.a + (q.clientX - p.x) / sc.z; sc.y = p.b + (q.clientY - p.y) / sc.z; sc.P = null; }, up = () => { removeEventListener("pointermove", mv); removeEventListener("pointerup", up); removeEventListener("pointercancel", up); }; addEventListener("pointermove", mv); addEventListener("pointerup", up); addEventListener("pointercancel", up); });
cam.addEventListener("click", async (ev) => {
  const k = ev.target.closest("[data-scan]")?.dataset.scan; if (!k || !sc) return;
  if (k === "x") return scanClose();
  if (k === "torch") { sc.torch = !sc.torch; ev.target.closest("button").classList.toggle("on", sc.torch); return sc.track.applyConstraints({ advanced: [{ torch: sc.torch }] }).catch(() => {}); }
  if (k === "ok") {
    const big = scanStrip(Math.min(1200, sc.n * 120)), g = scanStrip(sc.n * 40), P = Scan.read(g.gray, g.w, g.h, sc.n, true).map((p, i) => p.map((q, j) => (sc.P?.[i] ? (q + sc.P[i][j]) / 2 : q))), { m, n, dec } = sc, d = Scan.decide(P, dec, m.last?.value ?? null), weak = d.conf.map((c, i) => (c < .75 ? i + 1 : 0)).filter(Boolean);
    store.set("scan_" + m.id, { n, dec }); const img = big.c.toDataURL("image/jpeg", .85); scanClose();
    return readSheet(m.id, null, { img, text: plain(d.value), weak: weak.length ? `${weak.join(". und ")}. Ziffer` : "" });
  }
  const s = k.endsWith("+") ? 1 : -1; if (k.startsWith("n")) sc.n = Math.min(10, Math.max(3, sc.n + s)); else sc.dec = Math.min(4, Math.max(0, sc.dec + s)); sc.dec = Math.min(sc.dec, sc.n - 1); sc.P = null; scanLayout();
});


// ── Anmeldung ────────────────────────────────────────
function gate(kind, info) {
  nav.hidden = true; scanClose(); if (sheet.open) sheet.close(); D = null; const setup = kind === "setup";
  const problem = info?.missing.length ? `Dem Server fehlt: ${info.missing.join(", ")}.` : info && !info.writable ? "Der Datenordner ist nicht beschreibbar." : "";
  app.innerHTML = `<div class="gate"><form class="card" data-form="${kind}"><div><h1>${setup ? "Einrichten" : "Hausverbrauch"}</h1><p class="mut" style="margin-top:8px">${setup ? "Gib den Einrichtungscode ein und wähle ein Passwort für die App." : "Bitte melde dich an."}</p></div>${problem ? `<p class="note bad">${e(problem)}</p>` : ""}
  ${setup ? '<label>Einrichtungscode<input name="code" autocapitalize="characters" autocomplete="off" required></label>' : ""}<input name="username" autocomplete="username" value="Hausverbrauch" hidden><label>Passwort<input type="password" name="password" autocomplete="${setup ? "new-password" : "current-password"}" required${setup ? ' minlength="10"' : ""}></label>${setup ? '<p class="small mut">Mindestens 10 Zeichen. Die App ist aus dem Internet erreichbar, nimm also kein Passwort, das du schon woanders nutzt.</p>' : ""}<button class="btn">${setup ? "App einrichten" : "Anmelden"}</button></form></div>`;
}

// ── Ablauf ───────────────────────────────────────────
function render() {
  if (!D) return;
  const h = location.hash.slice(1) || "start", z = h.match(/^zaehler-(\d+)$/), d = h.match(/^statistik-(\w+)$/), set = SETTINGS[h];
  const tab = h.startsWith("statistik") ? "statistik" : h === "objekt" ? "objekt" : h === "tipps" ? "tipps" : set || h === "einstellungen" ? "" : "start";
  document.querySelector('meta[name="theme-color"]').content = tab === "start" && !z ? (matchMedia("(prefers-color-scheme: dark)").matches && document.documentElement.dataset.theme !== "light" || document.documentElement.dataset.theme === "dark" ? "#0d0d0d" : "#e9e4db") : "#874300";
  app.innerHTML = z ? vMeter(+z[1]) : d ? vDetail(d[1]) : set ? set() : h === "einstellungen" ? vSettings() : { statistik: vStat, objekt: vObject, tipps: vTips }[tab]?.() ?? vStart();
  if (d) drawStat(); else if (tab === "statistik") drawLines();
  nav.hidden = false; const l = (k, i, t) => `<a href="#${k}"${tab === k ? ' aria-current="page"' : ""}>${ic(i)}${t}</a>`;
  nav.innerHTML = l("start", "meters", "Zähler") + l("statistik", "trend", "Statistiken") + l("objekt", "flat", "Objekt") + l("tipps", "tips", "Tipps");
  if (h === "ablesen") { history.replaceState(null, "", "#start"); readSheet(due()[0]?.id); }
}
addEventListener("hashchange", () => { scanClose(); if (sheet.open) sheet.close(); render(); scrollTo(0, 0); });
addEventListener("online", load);
document.addEventListener("visibilitychange", () => { if (!document.hidden && D) load(); });

const acts = {
  go: (b) => { if (sheet.open) sheet.close(); location.hash = b.dataset.v; }, bell: bellSheet, contract: (b) => contractSheet(+b.dataset.id), import: importSheet, place: placeSheet, object: objectSheet,
  "place-pick": (b) => run(async () => { const p = st.places[+b.dataset.v]; const r = await api("place_save", p); sheet.close(); toast(r.weather.length ? "Ort gespeichert" : "Ort gespeichert. Der Wetterdienst antwortet gerade nicht, die Kurve kommt später."); return r; }),
  "place-off": () => run(async () => { const r = await api("place_save", {}); sheet.close(); return r; }),
  sync: async () => { await load(); toast(offline ? "Kein Netz" : "Alles auf dem neuesten Stand"); },
  scan: (b) => scanOpen(+b.dataset.id), "scan-new": (b) => { readSheet(+b.dataset.id); scanOpen(+b.dataset.id); }, "scan-photo": (b) => scanPhoto(+b.dataset.id),
  activity: (b) => activitySheet(+b.dataset.id || undefined), run: (b) => runSheet(+b.dataset.id),
  "activity-del": (b) => ask("Aktivität löschen?", "Alle Messungen dieser Aktivität werden mit gelöscht.", "Löschen", () => api("activity_delete", { id: +b.dataset.id })),
  "run-del": (b) => ask("Messung löschen?", "Die Zählerstände selbst bleiben erhalten.", "Löschen", () => api("run_delete", { id: +b.dataset.id })), close: () => sheet.close(), read: (b) => readSheet(+b.dataset.id || undefined),
  "reading-edit": (b) => readSheet(+b.dataset.id, b.dataset.date), all: (b) => { st.all = +b.dataset.id; render(); },
  "reading-del": (b) => ask("Ablesung löschen?", `Der Stand vom ${dt(b.dataset.date)} wird entfernt.`, "Löschen", () => api("reading_delete", { meter_id: +b.dataset.id, date: b.dataset.date })),
  "meter-new": () => meterSheet(), "meter-edit": (b) => meterSheet(+b.dataset.id),
  "meter-del": (b) => { const m = M.find((x) => x.id === +b.dataset.id); ask(`„${m.name}“ löschen?`, `Der Zähler und seine ${m.readings.length} Ablesungen werden endgültig gelöscht. Speichere vorher eine Sicherung, wenn du unsicher bist.`, "Endgültig löschen", async () => { const r = await api("meter_delete", { id: m.id }); if (location.hash.startsWith("#zaehler")) location.hash = "start"; return r; }); },
  "price-add": (b) => { $("#prices").insertAdjacentHTML("beforeend", priceRow(M.find((m) => m.id === +b.dataset.id), { valid_from: Calc.iso(Calc.today()) })); },
  year: (b) => { st.year += +b.dataset.v; render(); }, cat: (b) => { st.meter = 0; history.replaceState(null, "", "#statistik-" + b.dataset.v); render(); }, mode: (b) => { st.mode = b.dataset.v; drawStat(); }, meter: (b) => { st.meter = +b.dataset.v; drawStat(); },
  theme: (b) => { const v = b.dataset.v; if (v) document.documentElement.dataset.theme = v; else delete document.documentElement.dataset.theme; try { v ? localStorage.setItem("hv_theme", v) : localStorage.removeItem("hv_theme"); } catch (x) { /* gesperrt */ } render(); },
  "export-csv": () => { const n = (v) => (v == null ? "" : String(v).replace(".", ",")), s = (x) => `"${String(x).replace(/"/g, '""')}"`; save(`hausverbrauch-${Calc.iso(Calc.today())}.csv`, "\uFEFFZähler;Datum;Stand;Endstand alter Zähler;Notiz\r\n" + M.flatMap((m) => m.readings.map((r) => [s(m.name), dt(r.date), n(r.value), n(r.prev_end), s(r.note)].join(";"))).join("\r\n"), "text/csv"); },
  backup: () => save(`hausverbrauch-sicherung-${Calc.iso(Calc.today())}.json`, JSON.stringify({ settings: D.settings, meters: D.meters, readings: D.readings, prices: D.prices, contracts: D.contracts, activities: D.activities, runs: D.runs }, null, 1), "application/json"),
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
document.addEventListener("change", (ev) => { if (ev.target.dataset.act === "pick") readSheet(+ev.target.value); if (ev.target.name === "file" && ev.target.closest("[data-form=import]") && ev.target.files[0]) readFile(ev.target.files[0]); });

const forms = {
  setup: async (f) => { await api("setup", { code: f.code.value.trim(), password: f.password.value }); await start(); },
  login: async (f) => { await api("login", { password: f.password.value }); await start(); },
  password: async (f) => { await api("password", { old: f.old.value, password: f.password.value }); sheet.close(); toast("Passwort geändert"); },
  settings: async (f) => { const r = await api("settings_save", { ...D.settings, ...(f.home ? { home: f.home.value, persons: +f.persons.value, area: +f.area.value || 0, house: f.house.value === "1" } : { remind_hour: +f.remind_hour.value }) }); if (sheet.open) sheet.close(); toast("Gespeichert"); return r; },
  async reading(f) {
    const { m, v, pe } = check(); if ($("#save").disabled) return;
    const body = { meter_id: m.id, date: f.date.value, value: v, prev_end: pe, note: f.note.value, old_date: f.dataset.old }; let r;
    try { r = await api("reading_save", body); } catch (x) { if (x instanceof ApiError) throw x; queue.push(body); store.set("queue", queue); offline = true; r = withQueue(D); toast("Kein Netz. Der Stand wird später übertragen."); }
    take(r); const next = f.dataset.old ? null : due().find((x) => x.id !== m.id);
    if (next) { render(); if (!offline) toast(`${m.name} gespeichert`); readSheet(next.id); } else { sheet.close(); if (!offline) toast("Gespeichert"); render(); }
  },
  async meter(f) {
    const old = M.find((x) => x.id === +f.dataset.id), v = (n) => f.elements[n].value, r = await api("meter_save", { id: +f.dataset.id || 0, name: v("name"), cat: v("cat"), unit: v("unit"), kind: v("kind"), number: v("number"), room: v("room"), remind_days: +v("remind_days"), ha_entity: old?.ha_entity || "" });
    sheet.close(); toast(old ? "Gespeichert" : "Zähler angelegt. Den Preis trägst du unter „Objekt“ ein."); return r;
  },
  async contract(f) {
    const m = M.find((x) => x.id === +f.dataset.id), k = cent(m) ? 100 : 1, n = (x) => (x.trim() ? Calc.num(x, 0) : 0);
    const prices = [...f.querySelectorAll(".price")].map((p) => { const g = (q) => $(`[name=${q}]`, p).value; return { valid_from: g("from"), work: g("work"), base: g("base") }; }).filter((p) => p.work.trim() || p.base.trim()).map((p) => ({ valid_from: p.valid_from, work: +(n(p.work) / k).toFixed(8), base: n(p.base) })), advance = n(f.advance.value);
    if (isNaN(advance) || prices.some((p) => isNaN(p.work) || isNaN(p.base) || !p.valid_from)) return toast("Bitte Beträge und Datum prüfen.");
    const r = await api("contract_save", { meter_id: m.id, provider: f.provider.value, advance, ends: f.ends.value, notice_days: +f.notice_days.value, note: f.note.value, prices }); sheet.close(); toast("Gespeichert"); return r;
  },
  async activity(f) { const r = await api("activity_save", { id: +f.dataset.id || 0, name: f.elements.name.value, meters: [...f.querySelectorAll("[name=m]:checked")].map((x) => +x.value) }); sheet.close(); toast("Gespeichert"); return r; },
  async run(f) {
    const open = D.runs.find((r) => r.id === +f.dataset.run), values = {};
    for (const i of f.querySelectorAll("input[name^=v]")) { const id = +i.name.slice(1), m = M.find((x) => x.id === id), base = open ? open.start_values[id] : m.last?.value ?? null, v = Calc.num(i.value, base); if (isNaN(v)) return toast(`Bitte den Stand von ${m.name} prüfen.`); if (open && v < base) return toast(`${m.name}: Der Stand liegt unter dem Startwert ${nf(base, 3, 0)}.`); values[id] = v; }
    const r = open ? await api("run_end", { id: open.id, values }) : await api("run_start", { activity_id: +f.dataset.id, values }); sheet.close(); toast(open ? `Fertig: ${eur(runCost({ ...open, end_values: values }))}` : "Messung läuft"); return r;
  },
  async place(f) { const r = await api("place_search", { name: f.q.value }); st.places = r.places; $("#places").innerHTML = r.places.map((p, i) => `<button type="button" data-act="place-pick" data-v="${i}"><span class="grow">${e(p.name)}<br><span class="small mut">${e(p.region)} ${e(p.country)}</span></span>${ic("next")}</button>`).join("") || '<p class="mut">Nichts gefunden.</p>'; },
  async ha(f) { let r = null; for (const m of M) { const v = f.elements["m" + m.id].value.trim(); if (v !== m.ha_entity) r = await api("meter_save", { ...m, readings: undefined, cv: undefined, last: undefined, prices: undefined, ha_entity: v }); } toast("Gespeichert"); return r; },
  async import(f) {
    if (parsed.restore) { const r = await api("restore", parsed.restore); sheet.close(); toast("Sicherung eingelesen"); return r; }
    let r = null, n = 0;
    for (const [i, [name, rows]] of Object.entries(parsed.groups).entries()) {
      let id = f.elements["g" + i].value; if (!id) continue;
      if (id === "new") { r = await api("meter_save", { name: name || "Neuer Zähler", ...guess(name), number: "", remind_days: 30 }); id = Math.max(...r.meters.map((m) => m.id)); }
      r = await api("import", { meter_id: +id, rows }); n += rows.length;
    }
    if (!r) return toast("Bitte einen Zähler auswählen."); sheet.close(); toast(`${n} Ablesungen eingelesen`); return r;
  },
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
