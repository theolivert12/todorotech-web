/* Todorotech Fit – Lauf-Leistung
   Zoombare Diagramme · Lauf-Detailseite · Effizienz-Trends · Fitness-Kurve · Bestzeiten · Teilen-Bilder */
(() => {
  "use strict";
  const F = window.FIT; if (!F) return;
  const { $, $$, esc, fmt, pad, toast, dayKey, today, addDays, dateDE, tsNum, isRun } = F;
  const E = () => F.state.entries;
  const avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
  const pace = (sPerKm) => (sPerKm && isFinite(sPerKm) ? `${Math.floor(sPerKm / 60)}:${pad(Math.round(sPerKm % 60) % 60)}` : "–");
  const hms = (s) => { s = Math.round(s); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60; return h ? `${h}:${pad(m)}:${pad(x)}` : `${m}:${pad(x)}`; };
  const BEST_L = { 400: "400 m", 1000: "1 km", 1609: "1 Meile", 5000: "5 km", 10000: "10 km", 21097: "Halbmarathon", 42195: "Marathon" };

  /* =====================================================================
     Zoombares Diagramm (Pinch-Zoom, Scrubben, Antippen, Doppeltipp = zurücksetzen)
     panels: [{ title, unit, fmt(v), invert, target, height, series: [{ name, color, kind: line|area|dots|bars, pts: [[x,y,meta]] }] }]
     ===================================================================== */
  function zchart(el, cfg) {
    const W = el.clientWidth || 360, PAD_L = 44, PAD_R = 10;
    const allX = cfg.panels.flatMap((p) => p.series.flatMap((s) => s.pts.map((q) => q[0])));
    if (!allX.length) { el.innerHTML = `<div class="empty">Noch keine Daten.</div>`; return; }
    const X0 = Math.min(...allX), X1 = Math.max(...allX) === X0 ? X0 + 1 : Math.max(...allX);
    let v0 = X0, v1 = X1, cross = null;
    const dateAxis = !cfg.xfmt, xfmt = cfg.xfmt || ((x) => F.dayLabel(x));
    el.classList.add("zc");
    el.innerHTML = `<div class="zc-read"></div><div class="zc-panels"></div><div class="zc-bar"><span class="zc-range"></span><span><button data-z="out" aria-label="Herauszoomen">−</button><button data-z="in" aria-label="Hineinzoomen">+</button><button data-z="reset" aria-label="Zurücksetzen">↺</button></span></div>`;
    const P = $(".zc-panels", el), R = $(".zc-read", el), RG = $(".zc-range", el);
    const near = (pts, x) => { let lo = 0, hi = pts.length - 1; if (hi < 0) return null; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (pts[m][0] < x) lo = m; else hi = m; } return Math.abs(pts[lo][0] - x) <= Math.abs(pts[hi][0] - x) ? pts[lo] : pts[hi]; };
    const IN = cfg.panels.some((p) => p.series.some((s) => s.kind === "bars")) ? 11 : 0, sx = (x) => PAD_L + IN + ((x - v0) / (v1 - v0)) * (W - PAD_L - PAD_R - 2 * IN);
    const ix = (px) => v0 + ((px - PAD_L - IN) / (W - PAD_L - PAD_R - 2 * IN)) * (v1 - v0);
    function draw() {
      P.innerHTML = cfg.panels.map((p, pi) => {
        const last_ = pi === cfg.panels.length - 1, H = (p.height || 140) + 22 + (last_ ? 16 : 0), top = 14, bot = last_ ? 38 : 10, kopf = `${esc(p.title)}${p.unit && !p.title.includes(p.unit) ? `, ${esc(p.unit)}` : ""}`;
        const vis = p.series.map((s) => s.pts.filter((q) => q[0] >= v0 - (v1 - v0) * 0.02 && q[0] <= v1 + (v1 - v0) * 0.02));
        let ys = vis.flat().map((q) => q[1]).filter((y) => y != null && isFinite(y)); if (p.target != null) ys.push(p.target);
        if (!ys.length) return `<div class="zc-p"><span class="zc-t">${kopf}</span><div class="empty small">keine Werte im Ausschnitt</div></div>`;
        let y0 = Math.min(...ys), y1 = Math.max(...ys); const nul = p.zero || p.series.some((s) => s.kind === "bars"), pos = y0 >= 0; if (nul) { y0 = Math.min(0, y0); y1 = Math.max(0, y1); } const pad_ = (y1 - y0) * 0.1 || Math.abs(y1) * 0.05 || 1; y0 -= pad_; y1 += pad_; if (nul && pos) y0 = 0;
        const sy = (y) => { const r = (y - y0) / (y1 - y0); return top + (p.invert ? r : 1 - r) * (H - top - bot); };
        const T = p.invert || /pace/.test(String(p.fmt)) ? [0, 0.33, 0.67, 1].map((r) => y0 + (y1 - y0) * r) : F.niceTicks(y0, y1, H < 130 ? 2 : 4).t; if (!p.invert && T.length > 1) { y0 = T[0]; y1 = T[T.length - 1]; }
        const grid = T.map((y) => { return `<line x1="${PAD_L}" x2="${W - PAD_R}" y1="${sy(y)}" y2="${sy(y)}" class="zc-g"/><text x="${PAD_L - 6}" y="${sy(y) + 3}" text-anchor="end" class="zc-l">${(p.fmt || ((v) => fmt(v, 0)))(y)}</text>`; }).join("");
        const ser = p.series.map((s, si) => {
          const pts = vis[si].filter((q) => q[1] != null && isFinite(q[1])); if (!pts.length) return "";
          if (s.kind === "bars") { const bw = Math.max(2, Math.min(18, ((W - PAD_L - PAD_R) / Math.max(1, pts.length)) * 0.7)); return pts.map((q) => `<rect x="${sx(q[0]) - bw / 2}" y="${Math.min(sy(q[1]), sy(Math.max(0, y0)))}" width="${bw}" height="${Math.max(1, Math.abs(sy(Math.max(0, y0)) - sy(q[1])))}" rx="2" fill="${s.color}" opacity=".85"/>`).join(""); }
          if (pts.length === 1) return `<circle cx="${sx(pts[0][0])}" cy="${sy(pts[0][1])}" r="5" fill="${s.color}"/>`; // einzelner Messwert
          if (s.kind === "dots") return pts.map((q) => `<circle cx="${sx(q[0])}" cy="${sy(q[1])}" r="${pts.length > 60 ? 3 : 4.5}" fill="${s.color}" opacity=".9"/>`).join("");
          const d = pts.map((q, i) => `${i ? "L" : "M"}${sx(q[0]).toFixed(1)} ${sy(q[1]).toFixed(1)}`).join(" ");
          return (s.kind === "area" ? `<path d="${d} L${sx(pts[pts.length - 1][0])} ${H - bot} L${sx(pts[0][0])} ${H - bot}Z" fill="${s.color}" opacity=".15"/>` : "") + `<path d="${d}" fill="none" stroke="${s.color}" stroke-width="${s.width || 2}" stroke-linejoin="round" stroke-linecap="round" ${s.dash ? 'stroke-dasharray="5 4"' : ""}/>`;
        }).join("");
        const tgt = p.target != null ? `<line x1="${PAD_L}" x2="${W - PAD_R}" y1="${sy(p.target)}" y2="${sy(p.target)}" class="zc-tg"/>${p.target ? `<text x="${PAD_L + 4}" y="${sy(p.target) - 5}" class="ct" font-size="11">Ziel ${(p.fmt || ((v) => fmt(v, 0)))(p.target)}</text>` : ""}` : "";
        const tk = dateAxis ? F.dayTicks(v0, v1) : null, ev = tk ? Math.max(1, Math.ceil(tk.length / 7)) : 1;
        const xl = pi !== cfg.panels.length - 1 ? "" : tk ? tk.map((t) => (t.strong ? `<line x1="${sx(t.x)}" x2="${sx(t.x)}" y1="${top}" y2="${H - bot}" class="zc-g" opacity=".5"/>` : "")).join("") + F.axisLabels(tk, sx, PAD_L, W - PAD_R).map((t) => `<text x="${t.px}" y="${H - bot + 15}" text-anchor="${t.a}" class="zc-l"${t.strong ? ' font-weight="700"' : ""}>${esc(t.l)}</text>`).join("") : [0, 0.5, 1].map((r) => { const x = v0 + (v1 - v0) * r; return `<text x="${sx(x)}" y="${H - bot + 15}" text-anchor="${r === 0 ? "start" : r === 1 ? "end" : "middle"}" class="zc-l">${esc(xfmt(x))}</text>`; }).join("");
        // Zahlen am letzten, höchsten und tiefsten Wert; beim Ablesen mit dem Finger ausgeblendet
        const zahlen = () => { const used = []; return p.series.map((s, si) => { if (s.name === "Trend" || s.name === "Plan") return ""; const q = vis[si].filter((z) => z[1] != null && isFinite(z[1])); if (!q.length) return ""; const f = p.fmt || ((v) => fmt(v, 0)), v = q.map((z) => z[1]); return (p.series.length > 1 && s.kind !== "dots" && s.kind !== "bars" ? [q.length - 1] : F.labelIdx(v, s.kind !== "bars")).map((i) => (s.kind === "bars" && !(v[i] > 0) ? "" : F.putLabel(used, sx(q[i][0]), sy(v[i]), f(v[i]), { l: PAD_L, r: W, top: 2, bot: H - bot }))).join(""); }).join(""); };
        const cx = cross != null ? `<line x1="${sx(cross)}" x2="${sx(cross)}" y1="${top}" y2="${H - bot}" class="zc-x"/>` + p.series.map((s) => { const q = near(s.pts, cross); return q && q[1] != null && q[0] >= v0 && q[0] <= v1 ? `<circle cx="${sx(q[0])}" cy="${sy(q[1])}" r="5" fill="${s.color}" stroke="#0B1120" stroke-width="2"/>` : ""; }).join("") : "";
        return `<div class="zc-p"><span class="zc-t">${kopf}</span><svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${grid}${tgt}${ser}${xl}${last_ ? `<text x="${(PAD_L + W - PAD_R) / 2}" y="${H - 4}" text-anchor="middle" class="ct" font-size="11">${esc(cfg.xname || (dateAxis ? "Datum" : "Kilometer"))}</text>` : ""}${cx || zahlen()}</svg></div>`;
      }).join("");
      RG.textContent = `${xfmt(v0)} – ${xfmt(v1)}${v0 > X0 || v1 < X1 ? " · gezoomt" : ""}`;
      if (cross != null) {
        R.innerHTML = `<b>${esc(xfmt(cross))}</b>` + cfg.panels.flatMap((p) => p.series.map((s) => { const q = near(s.pts, cross); return q && q[1] != null ? `<span style="--c:${s.color}">${esc(s.name || p.title)} <b>${(p.fmt || ((v) => fmt(v, 1)))(q[1])}</b>${p.unit ? " " + esc(p.unit) : ""}</span>` : ""; })).join("");
      } else R.innerHTML = (cfg.panels.some((p) => p.series.length > 1) ? cfg.panels.flatMap((p) => (p.series.length > 1 ? p.series.map((s) => `<span style="--c:${s.color}">${esc(s.name || p.title)}</span>`) : [])).join("") : "") + `<span class="muted small zc-hint">${cfg.hint || "Finger ziehen = Werte ablesen · zwei Finger = zoomen · doppelt tippen = zurück"}</span>`;
    }
    const clamp = () => { const span = Math.max((X1 - X0) / 200, v1 - v0); if (span >= X1 - X0) { v0 = X0; v1 = X1; return; } v1 = v0 + span; if (v0 < X0) { v1 += X0 - v0; v0 = X0; } if (v1 > X1) { v0 -= v1 - X1; v1 = X1; } };
    const zoom = (f, cx) => { cx = cx ?? (v0 + v1) / 2; v0 = cx - (cx - v0) * f; v1 = cx + (v1 - cx) * f; clamp(); draw(); };
    $$(".zc-bar button", el).forEach((b) => b.onclick = () => { const z = b.dataset.z; if (z === "reset") { v0 = X0; v1 = X1; cross = null; draw(); } else zoom(z === "in" ? 0.6 : 1.6, cross); });
    // Gesten
    const pts = new Map(); let pinch = null, tapStart = null, lastTap = 0;
    const lx = (e) => e.clientX - P.getBoundingClientRect().left;
    P.style.touchAction = "pan-y";
    P.addEventListener("pointerdown", (e) => { P.setPointerCapture(e.pointerId); pts.set(e.pointerId, lx(e));
      if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = { d: Math.abs(a - b) || 1, c: ix((a + b) / 2), v0, v1 }; cross = null; }
      else { tapStart = { x: lx(e), y: e.clientY, t: Date.now() }; cross = ix(lx(e)); draw(); } });
    P.addEventListener("pointermove", (e) => { if (!pts.has(e.pointerId)) { if (e.pointerType === "mouse") { cross = ix(lx(e)); draw(); } return; } pts.set(e.pointerId, lx(e));
      if (pinch && pts.size >= 2) { const [a, b] = [...pts.values()]; const f = pinch.d / (Math.abs(a - b) || 1), mid = (a + b) / 2;
        const span = (pinch.v1 - pinch.v0) * f; const frac = (mid - PAD_L) / (W - PAD_L - PAD_R); v0 = pinch.c - span * frac; v1 = v0 + span; clamp(); draw(); }
      else { cross = ix(lx(e)); draw(); } });
    const up = (e) => { pts.delete(e.pointerId); if (pts.size < 2) pinch = null;
      if (tapStart && Math.abs(lx(e) - tapStart.x) < 8 && Math.abs(e.clientY - tapStart.y) < 8 && Date.now() - tapStart.t < 350) {
        if (Date.now() - lastTap < 320) { v0 = X0; v1 = X1; cross = null; draw(); lastTap = 0; }
        else { lastTap = Date.now(); if (cfg.onPick) { const p0 = cfg.panels[0].series.map((s) => near(s.pts.filter((q) => q[0] >= v0 && q[0] <= v1), ix(lx(e)))).find(Boolean); if (p0?.[2] != null) setTimeout(() => { if (lastTap && Date.now() - lastTap >= 300) cfg.onPick(p0[2]); }, 330); } }
      } tapStart = null; };
    P.addEventListener("pointerup", up); P.addEventListener("pointercancel", up);
    P.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") { cross = null; draw(); } });
    P.addEventListener("wheel", (e) => { e.preventDefault(); zoom(e.deltaY > 0 ? 1.25 : 0.8, ix(lx(e))); }, { passive: false });
    draw();
  }
  F.zchart = zchart;

  /* =====================================================================
     Daten: Lauf-Details vom Server
     ===================================================================== */
  let RUNS = null, fetching = false;
  async function runs(force) {
    if (RUNS && !force) return RUNS;
    const r = await F.api("runs"); const byExt = new Map(r.runs.map((x) => [x.ext_id, x.m]));
    const list = E().filter((e) => isRun(e)).map((e) => ({ e, m: byExt.get(e.ext_id) || null })).sort((a, b) => (a.e.ts < b.e.ts ? -1 : 1));
    RUNS = { list, pending: r.pending }; return RUNS;
  }
  async function ensureDetails(onDone) {
    const R = await runs(); if (!R.pending || fetching) return R;
    fetching = true;
    try { let n = 0; for (let i = 0; i < 6; i++) { const x = await F.api("runs_fetch", {}); n += x.fetched || 0; if (!x.fetched) break; } await F.loadData(); RUNS = null; if (n) toast(`✓ Details für ${n} Läufe geladen`, "ok"); }
    catch (e) { toast("Strava-Details: " + e.message, "err"); } finally { fetching = false; }
    onDone?.(); return runs();
  }
  const hasM = (x) => x.m && !x.m.none;

  /* =====================================================================
     Fitness-Kurve (Banister: Fitness 42 Tage, Ermüdung 7 Tage, Form = Differenz)
     ===================================================================== */
  async function fitnessCurve() {
    const prof = F.hrProfile ? F.hrProfile((await F.kv()).profile || {}) : { max: 185, rest: 55 };
    const mx = prof?.max || 185, rs = prof?.rest || 55;
    const load = new Map();
    E().filter((e) => e.type === "activity").forEach((e) => {
      const min = e.v2 || 0; if (!min) return; let tr;
      if (e.v3) { const r = Math.max(0, Math.min(1, (e.v3 - rs) / (mx - rs))); tr = min * r * 0.64 * Math.exp(1.92 * r); } else tr = min * (isRun(e) ? 1.1 : 0.6);
      const d = dayKey(e.ts); load.set(d, (load.get(d) || 0) + tr);
    });
    E().filter((e) => e.type === "strength").forEach((e) => { const d = dayKey(e.ts); load.set(d, (load.get(d) || 0) + 3 * (e.v3 || 1)); });
    if (!load.size) return null;
    const yearAgo = addDays(today(), -365), firstRecent = [...load.keys()].filter((d) => d >= yearAgo).sort()[0] || yearAgo, first = [...load.keys()].sort()[0];
    const from = addDays(firstRecent, -7) > yearAgo ? addDays(firstRecent, -7) : yearAgo;
    let ctl = 0, atl = 0; const out = [];
    for (let d = addDays(from, -60) < first ? first : addDays(from, -60), i = 0; d <= today() && i < 900; d = addDays(d, 1), i++) {
      const l = load.get(d) || 0; ctl += (l - ctl) / 42; atl += (l - atl) / 7; if (d >= from) out.push([tsNum(d), ctl, atl, ctl - atl]);
    }
    return out;
  }

  /* =====================================================================
     Lauf-Detailseite #run/<entryId>
     ===================================================================== */
  function decodePoly(str) { if (!str) return []; let i = 0, lat = 0, lng = 0; const out = []; while (i < str.length) { for (const k of [0, 1]) { let b, s = 0, r = 0; do { b = str.charCodeAt(i++) - 63; r |= (b & 31) << s; s += 5; } while (b >= 32); const d = r & 1 ? ~(r >> 1) : r >> 1; if (k === 0) lat += d; else lng += d; } out.push([lat / 1e5, lng / 1e5]); } return out; }
  function routeSvg(poly, w = 320, h = 200, color = "#F97316", stroke = 4) {
    const p = decodePoly(poly); if (p.length < 2) return "";
    const midLat = avg(p.map((q) => q[0])) * Math.PI / 180, xs = p.map((q) => q[1] * Math.cos(midLat)), ys = p.map((q) => -q[0]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), s = Math.min((w - 20) / (x1 - x0 || 1), (h - 20) / (y1 - y0 || 1));
    const ox = (w - (x1 - x0) * s) / 2, oy = (h - (y1 - y0) * s) / 2;
    const d = xs.map((x, i) => `${i ? "L" : "M"}${(ox + (x - x0) * s).toFixed(1)} ${(oy + (ys[i] - y0) * s).toFixed(1)}`).join(" ");
    return { d, svg: `<svg class="route" viewBox="0 0 ${w} ${h}"><path d="${d}" fill="none" stroke="${color}" stroke-opacity=".25" stroke-width="${stroke * 3}" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="${color}" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round"/></svg>` };
  }
  F.ROUTES.run = { tab: "verlauf", title: () => "Lauf", render: async (root, id) => {
    const e = E().find((x) => String(x.id) === String(id)); if (!e) { root.innerHTML = `<div class="empty">Lauf nicht gefunden.</div>`; return; }
    root.innerHTML = `<div class="empty">Lade Laufdaten …</div>`;
    let d = await F.api("run&ext=" + encodeURIComponent(e.ext_id || "")).catch(() => ({}));
    if (!d.m && e.source === "strava") { await ensureDetails(); d = await F.api("run&ext=" + encodeURIComponent(e.ext_id)).catch(() => ({})); }
    const m = d.m && !d.m.none ? d.m : null, S = d.s || {};
    const R = await runs(); const all = R.list.filter(hasM);
    const paceS = e.v1 ? (e.v2 * 60) / e.v1 : null;
    // Vergleich mit ähnlichem früheren Lauf (±25 % Distanz)
    const prev = all.filter((x) => x.e.ts < e.ts && Math.abs(x.e.v1 - e.v1) / e.v1 <= 0.25).pop();
    // Bestzeiten: neue PRs in diesem Lauf?
    const prs = m ? Object.entries(m.best || {}).filter(([k, t]) => !all.some((x) => x.e.ts < e.ts && x.m.best?.[k] && x.m.best[k] <= t)) : [];
    const z = m?.zones || [], zt = z.reduce((s, x) => s + x, 0) || 1, ZC = ["#64748B", "#38BDF8", "#34D399", "#FBBF24", "#FB3B63"], ZN = ["Z1 Erholung", "Z2 Grundlage", "Z3 Tempo", "Z4 Schwelle", "Z5 Maximal"];
    const rt = routeSvg(e.meta?.poly);
    const kpi = (l, v, u = "", sub = "") => `<div><span class="l">${l}</span><b>${v}<small>${u}</small></b>${sub ? `<span class="s">${sub}</span>` : ""}</div>`;
    const cmp = (a, b, dec, better = 1, unit = "") => a != null && b != null ? F.deltaHTML ? F.deltaHTML(a - b, dec, unit, better) : "" : "";
    root.innerHTML = `
      <section class="run-hero">${rt ? rt.svg : ""}<div><span class="l">${dateDE(e.ts)} · ${String(e.ts).slice(11, 16)} · ${esc(e.meta?.sport || "Lauf")}</span><h2>${esc(e.note || "Lauf")}</h2></div>
        <button class="btn ghost small" id="rShare">${F.ic("share", "inl")} Teilen</button></section>
      <section class="stats">
        ${kpi("Distanz", fmt(e.v1, 2), " km")}${kpi("Zeit", hms(e.v2 * 60))}${kpi("Tempo", pace(paceS), " /km")}
        ${kpi("Ø Puls", e.v3 ? fmt(e.v3) : "–", " bpm", e.meta?.max_hr ? `max ${fmt(e.meta.max_hr)}` : "")}${kpi("Höhenmeter", fmt(m?.gain ?? e.meta?.elev ?? 0), " m")}${kpi("Kadenz", m?.cad ? fmt(m.cad) : "–", " spm")}
      </section>
      ${m ? `<section class="card"><h2>Effizienz</h2><div class="stats inner">
          ${kpi("Meter pro Herzschlag", m.mPerBeat ? fmt(m.mPerBeat, 2) : "–", " m", prev && hasM(prev) && m.mPerBeat && prev.m.mPerBeat ? `vs. ${dateDE(prev.e.ts)}: ${(m.mPerBeat - prev.m.mPerBeat >= 0 ? "+" : "−") + fmt(Math.abs(m.mPerBeat - prev.m.mPerBeat), 2)}` : "")}
          ${kpi("Schritte pro Herzschlag", m.stepsPerBeat ? fmt(m.stepsPerBeat, 2) : "–", "")}
          ${kpi("Schrittlänge", m.stride ? fmt(m.stride, 2) : "–", " m")}
          ${kpi("Watt pro Herzschlag", m.wPerBeat ? fmt(m.wPerBeat, 2) : "–", m.wPerBeat ? " W" : "", m.watts ? `Ø ${fmt(m.watts)} W` : "kein Leistungsmesser")}
          ${kpi("Entkopplung", m.decoupling != null ? fmt(m.decoupling, 1) : "–", m.decoupling != null ? " %" : "", m.decoupling != null ? (m.decoupling < 5 ? "stabil 👍" : "Puls driftet") : "")}
          ${kpi("Tempo bei 140–149", m.speedAtHr?.[140] ? pace(1000 / m.speedAtHr[140]) : "–", m.speedAtHr?.[140] ? " /km" : "")}
        </div><p class="small muted" style="margin:0">Mehr Meter pro Herzschlag bei gleichem Puls = bessere Grundlagenausdauer. Entkopplung unter 5 % heißt: dein Puls blieb bei gleichem Tempo stabil.</p></section>` : `<section class="card"><p class="small muted">Für diesen Lauf gibt es keine Detaildaten (Puls/Tempo-Verlauf) – z. B. bei manuell eingetragenen Läufen.</p></section>`}
      ${prs.length ? `<section class="card prcard"><h2>Neue Bestzeit${prs.length > 1 ? "en" : ""}</h2>${prs.map(([k, t]) => `<div class="li"><span>${BEST_L[k]}</span><b class="mono">${hms(t)}</b></div>`).join("")}</section>` : ""}
      ${S.distance ? `<section class="card"><h2>Verlauf</h2><div id="rz"></div></section>` : ""}
      ${m && zt > 1 ? `<section class="card"><h2>Pulszonen</h2><div class="zbar">${z.map((v, i) => v ? `<i style="flex:${v};background:${ZC[i]}" title="${ZN[i]}"></i>` : "").join("")}</div>
        <div class="list">${z.map((v, i) => `<div class="li"><span><i class="zdot" style="background:${ZC[i]}"></i>${ZN[i]}</span><span class="mono">${hms(v)} · ${Math.round((v / zt) * 100)} %</span></div>`).join("")}</div></section>` : ""}
      ${m && Object.keys(m.best || {}).length ? `<section class="card"><h2>Schnellste Abschnitte</h2><div class="list">${Object.entries(m.best).map(([k, t]) => `<div class="li"><span>${BEST_L[k]}</span><span class="mono">${hms(t)} · ${pace(t / (k / 1000))} /km</span></div>`).join("")}</div></section>` : ""}
      ${prev ? `<section class="card"><h2>Vergleich mit ${dateDE(prev.e.ts)}</h2><p class="small" style="margin:0">${esc(prev.e.note || "Lauf")} · ${fmt(prev.e.v1, 1)} km · ${pace((prev.e.v2 * 60) / prev.e.v1)} /km${prev.e.v3 ? ` · ${fmt(prev.e.v3)} bpm` : ""}</p>
        <p class="small" style="margin:6px 0 0">${(() => { const a = paceS, b = (prev.e.v2 * 60) / prev.e.v1, dh = e.v3 && prev.e.v3 ? e.v3 - prev.e.v3 : null; const ds = Math.round(b - a);
          return `${ds >= 0 ? `${ds} s/km schneller` : `${-ds} s/km langsamer`}${dh != null ? ` bei ${dh >= 0 ? "+" : "−"}${fmt(Math.abs(dh))} bpm Puls` : ""}.${dh != null && ds > 0 && dh <= 0 ? " Schneller und entspannter – echte Verbesserung! 💪" : ""}`; })()}</p>
        <a class="small" href="#run/${prev.e.id}">Lauf ansehen →</a></section>` : ""}`;
    if (S.distance) {
      const km = S.distance.map((x) => x / 1000), mk = (arr, f) => arr ? km.map((x, i) => [x, arr[i] == null ? null : f(arr[i])]) : null;
      const cadF = S.cadence && avg(S.cadence) < 120 ? 2 : 1;
      const panels = [];
      if (S.velocity_smooth) panels.push({ title: "Tempo", unit: "/km", invert: true, fmt: (v) => pace(v), height: 130, series: [{ name: "Tempo", color: "#F97316", kind: "area", pts: mk(S.velocity_smooth, (v) => (v > 0.8 ? 1000 / v : null)) }] });
      if (S.heartrate) panels.push({ title: "Puls", unit: "bpm", fmt: (v) => fmt(v), height: 110, series: [{ name: "Puls", color: "#FB3B63", kind: "line", pts: mk(S.heartrate, (v) => v) }] });
      if (S.cadence) panels.push({ title: "Kadenz", unit: "spm", fmt: (v) => fmt(v), height: 90, series: [{ name: "Kadenz", color: "#34D399", kind: "line", pts: mk(S.cadence, (v) => (v > 20 ? v * cadF : null)) }] });
      if (S.watts) panels.push({ title: "Leistung", unit: "W", fmt: (v) => fmt(v), height: 90, series: [{ name: "Watt", color: "#FBBF24", kind: "line", pts: mk(S.watts, (v) => v) }] });
      if (S.altitude) panels.push({ title: "Höhe", unit: "m", fmt: (v) => fmt(v), height: 80, series: [{ name: "Höhe", color: "#94A3B8", kind: "area", pts: mk(S.altitude, (v) => v) }] });
      zchart($("#rz", root), { panels, xfmt: (x) => `${fmt(x, 1)} km` });
    }
    $("#rShare", root).onclick = () => shareRun(e, m);
  } };

  /* =====================================================================
     Analyse → „Leistung“: Trends über alle Läufe
     ===================================================================== */
  F.VIEWS.leistung = { label: "Leistung", render: async (root) => {
    root.innerHTML = `<div class="empty">Lade Laufdaten …</div>`;
    let R = await runs(true);
    const draw = async () => {
      const L = R.list.filter(hasM), band = F.state.hrBand || 140;
      const pick = (id) => { location.hash = "#run/" + id; };
      const series = (f) => L.map((x) => [tsNum(dayKey(x.e.ts)), f(x.m, x.e), x.e.id]).filter((p) => p[1] != null && isFinite(p[1]));
      const trend = (pts) => pts.map((p, i) => { const w = pts.slice(Math.max(0, i - 4), i + 1); return [p[0], avg(w.map((q) => q[1]))]; });
      const ef = series((m) => m.mPerBeat), spb = series((m) => m.stepsPerBeat), dec = series((m) => m.decoupling), cad = series((m) => m.cad), wpb = series((m) => m.wPerBeat);
      const pab = series((m) => (m.speedAtHr?.[band] ? 1000 / m.speedAtHr[band] : null));
      const recent = (pts, days = 42) => avg(pts.filter((p) => p[0] >= tsNum(addDays(today(), -days))).map((p) => p[1])), before = (pts, days = 42) => avg(pts.filter((p) => p[0] < tsNum(addDays(today(), -days))).map((p) => p[1]));
      const verdict = (pts, better, dec2, unit, fmtF = (v) => fmt(v, dec2)) => { const a = recent(pts), b = before(pts); if (a == null || b == null) return `<span class="muted small">noch zu wenige Läufe für einen Vergleich</span>`;
        const dlt = a - b, good = dlt * better > 0; return `<span class="small">${fmtF(b)} → <b>${fmtF(a)}</b>${unit} <span class="delta ${good ? "up" : "down"}">${good ? "▲ besser" : "▼ schlechter"}</span></span>`; };
      // Bestzeiten
      const best = {}; L.forEach((x) => Object.entries(x.m.best || {}).forEach(([k, t]) => { if (!best[k] || t < best[k].t) best[k] = { t, e: x.e }; }));
      const fc = await fitnessCurve(), last = fc?.[fc.length - 1], ago = fc?.find((p) => p[0] >= tsNum(addDays(today(), -28)));
      root.innerHTML = `
        ${R.pending ? `<section class="card"><p class="small" style="margin:0">⏳ Detaildaten für ${R.pending} Lauf/Läufe werden von Strava geladen …</p></section>` : ""}
        ${!L.length && !R.pending ? `<section class="card"><p class="empty">Noch keine Läufe mit Puls-/Tempodaten. Sobald Strava-Läufe mit Pulsuhr da sind, erscheinen hier deine Trends.</p></section>` : ""}
        ${fc ? `<section class="card"><div class="card-head"><h2>Fitness & Form</h2><span class="small muted">Trainingslast</span></div>
          <div class="stats inner"><div><span class="l">Fitness</span><b>${fmt(last[1], 0)}</b><span class="s">${ago ? `${last[1] - ago[1] >= 0 ? "+" : "−"}${fmt(Math.abs(last[1] - ago[1]), 0)} in 4 Wochen` : ""}</span></div>
            <div><span class="l">Ermüdung</span><b>${fmt(last[2], 0)}</b></div><div><span class="l">Form</span><b>${last[3] >= 0 ? "+" : ""}${fmt(last[3], 0)}</b><span class="s">${last[3] > 10 ? "frisch – bereit für Bestleistung" : last[3] > -10 ? "ausgewogen" : last[3] > -30 ? "produktive Belastung" : "Achtung, hohe Ermüdung"}</span></div></div>
          <div id="zFit"></div><p class="small muted" style="margin:0">Fitness = Trainingslast der letzten ~6 Wochen, Ermüdung = letzte Woche, Form = Fitness − Ermüdung (Banister-Modell, Schätzung).</p></section>` : ""}
        ${L.length ? `
        <section class="card"><div class="card-head"><h2>Meter pro Herzschlag</h2></div>${verdict(ef, 1, 2, " m")}<div id="zEf"></div>
          <p class="small muted" style="margin:0">Dein wichtigster Ausdauer-Wert: wie weit du mit einem Herzschlag kommst. Steigt er, wird dein Herz effizienter. Punkt antippen = Lauf öffnen.</p></section>
        <section class="card"><div class="card-head"><h2>Tempo bei gleichem Puls</h2></div>
          <div class="seg" id="hrb">${[120, 130, 140, 150, 160, 170].map((b) => `<button data-b="${b}" class="${b === band ? "on" : ""}">${b}–${b + 9}</button>`).join("")}</div>
          ${verdict(pab, -1, 0, " /km", (v) => pace(v))}<div id="zPab"></div><p class="small muted" style="margin:0">Wie schnell du im Pulsbereich ${band}–${band + 9} bpm läufst. Niedriger = schneller = fitter.</p></section>
        <section class="card"><div class="card-head"><h2>Schritte pro Herzschlag & Kadenz</h2></div>${verdict(spb, 1, 2, "")}<div id="zSpb"></div></section>
        <section class="card"><div class="card-head"><h2>Entkopplung</h2></div>${verdict(dec, -1, 1, " %")}<div id="zDec"></div><p class="small muted" style="margin:0">Wie stark der Puls in der zweiten Laufhälfte bei gleichem Tempo steigt. Unter 5 % = solide Grundlage.</p></section>
        ${wpb.length ? `<section class="card"><div class="card-head"><h2>Watt pro Herzschlag</h2></div>${verdict(wpb, 1, 2, " W")}<div id="zW"></div></section>` : ""}
        <section class="card"><h2>Bestzeiten</h2>${Object.keys(best).length ? `<div class="list">${Object.entries(best).map(([k, b]) => `<a class="li" href="#run/${b.e.id}"><span><span class="t">${BEST_L[k]}</span><br><span class="s">${dateDE(b.e.ts)} · ${esc(b.e.note || "")}</span></span><span class="mono">${hms(b.t)} · ${pace(b.t / (k / 1000))}</span></a>`).join("")}</div>` : `<p class="small muted">Noch keine.</p>`}
          <p class="small muted" style="margin:0">Schnellste Abschnitte aus all deinen Läufen (aus den GPS-Daten berechnet).</p></section>
        <section class="card"><h2>Alle Läufe</h2><div class="list">${[...R.list].reverse().slice(0, 30).map((x) => `<a class="li" href="#run/${x.e.id}"><span><span class="t">${esc(x.e.note || "Lauf")}</span><br><span class="s">${dateDE(x.e.ts)} · ${fmt(x.e.v1, 1)} km · ${pace((x.e.v2 * 60) / x.e.v1)} /km${x.e.v3 ? ` · ${fmt(x.e.v3)} bpm` : ""}</span></span><span class="mono">${hasM(x) && x.m.mPerBeat ? `${fmt(x.m.mPerBeat, 2)} m/♥` : ""}</span></a>`).join("")}</div></section>` : ""}`;
      const mount = (id, panels, opts = {}) => { const el = $("#" + id, root); if (el) zchart(el, { panels, onPick: pick, ...opts }); };
      if (fc) mount("zFit", [{ title: "Fitness / Ermüdung", fmt: (v) => fmt(v), height: 140, series: [{ name: "Fitness", color: "#38BDF8", kind: "area", pts: fc.map((p) => [p[0], p[1]]) }, { name: "Ermüdung", color: "#FB3B63", kind: "line", pts: fc.map((p) => [p[0], p[2]]) }] },
        { title: "Form", fmt: (v) => fmt(v), height: 90, target: 0, series: [{ name: "Form", color: "#FBBF24", kind: "line", pts: fc.map((p) => [p[0], p[3]]) }] }], { onPick: null });
      if (L.length) {
        mount("zEf", [{ title: "m pro Herzschlag", fmt: (v) => fmt(v, 2), series: [{ name: "Lauf", color: "#F97316", kind: "dots", pts: ef }, { name: "Trend", color: "#FDBA74", kind: "line", pts: trend(ef) }] }]);
        mount("zPab", [{ title: `Tempo bei ${band}–${band + 9} bpm`, invert: true, fmt: (v) => pace(v), series: [{ name: "Lauf", color: "#38BDF8", kind: "dots", pts: pab }, { name: "Trend", color: "#7DD3FC", kind: "line", pts: trend(pab) }] }]);
        mount("zSpb", [{ title: "Schritte pro Herzschlag", fmt: (v) => fmt(v, 2), height: 110, series: [{ name: "Schritte/Schlag", color: "#34D399", kind: "dots", pts: spb }, { name: "Trend", color: "#6EE7B7", kind: "line", pts: trend(spb) }] },
          { title: "Kadenz (spm)", fmt: (v) => fmt(v), height: 90, series: [{ name: "Kadenz", color: "#A78BFA", kind: "dots", pts: cad }] }]);
        mount("zDec", [{ title: "Entkopplung %", fmt: (v) => fmt(v, 1), target: 5, series: [{ name: "Lauf", color: "#FB3B63", kind: "bars", pts: dec }] }]);
        if (wpb.length) mount("zW", [{ title: "Watt pro Herzschlag", fmt: (v) => fmt(v, 2), series: [{ name: "Lauf", color: "#FBBF24", kind: "dots", pts: wpb }, { name: "Trend", color: "#FDE68A", kind: "line", pts: trend(wpb) }] }]);
      }
      $$("#hrb button", root).forEach((b) => b.onclick = () => { F.state.hrBand = Number(b.dataset.b); draw(); });
    };
    await draw();
    if (R.pending) { R = await ensureDetails(); if (document.body.contains(root)) await draw(); }
  } };

  /* =====================================================================
     Neue Bestzeiten feiern (einmal pro Bestzeit)
     ===================================================================== */
  async function checkPRs() {
    try {
      const R = await runs(); const L = R.list.filter(hasM); let seen = {}; try { seen = JSON.parse(localStorage.getItem("fit_prs") || "{}"); } catch (e) {}
      const first = !Object.keys(seen).length, best = {};
      L.forEach((x) => Object.entries(x.m.best || {}).forEach(([k, t]) => { if (!best[k] || t < best[k].t) best[k] = { t, e: x.e }; }));
      const fresh = Object.entries(best).filter(([k, b]) => seen[k] !== b.t && (!seen[k] || b.t < seen[k]) && ["1000", "5000", "10000", "21097", "42195"].includes(k));
      Object.entries(best).forEach(([k, b]) => seen[k] = b.t); localStorage.setItem("fit_prs", JSON.stringify(seen));
      if (!first && fresh.length) { const [k, b] = fresh[0]; F.celebrate?.(`Neue Bestzeit ${BEST_L[k]}: ${hms(b.t)}!`); }
    } catch (e) {}
  }

  /* =====================================================================
     Teilen als Bild (WhatsApp, Instagram …)
     ===================================================================== */
  const C = { bg: "#090B0E", card: "#14181E", fg: "#F4F6F8", mut: "#A7B0BC", red: "#FF3D67", org: "#F97316", grn: "#34D399", blu: "#38BDF8", yel: "#FBBF24" };
  function canvas(w = 1080, h = 1350) { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; }
  function bg(ctx, w, h, accent) {
    ctx.fillStyle = C.bg; ctx.fillRect(0, 0, w, h);
    const g = ctx.createRadialGradient(w * 0.15, h * 0.05, 10, w * 0.15, h * 0.05, w * 1.1); g.addColorStop(0, accent + "55"); g.addColorStop(1, "transparent"); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    const g2 = ctx.createRadialGradient(w, h, 10, w, h, w * 0.9); g2.addColorStop(0, C.blu + "22"); g2.addColorStop(1, "transparent"); ctx.fillStyle = g2; ctx.fillRect(0, 0, w, h);
  }
  const font = (wt, px, fam = "Barlow Condensed") => `${wt} ${px}px "${fam}", system-ui, sans-serif`;
  function brand(ctx, w, h) { ctx.fillStyle = C.mut; ctx.font = font(500, 30, "Barlow"); ctx.textAlign = "left"; ctx.fillText("Todo", 80, h - 70); const a = ctx.measureText("Todo").width; ctx.fillStyle = C.red; ctx.fillText("rotech", 80 + a, h - 70); const b = ctx.measureText("rotech").width; ctx.fillStyle = C.mut; ctx.fillText(" Fit", 80 + a + b, h - 70); }
  function statGrid(ctx, items, x, y, cols, cw, ch) {
    items.forEach(([l, v, u], i) => { const cx = x + (i % cols) * cw, cy = y + Math.floor(i / cols) * ch;
      ctx.fillStyle = C.mut; ctx.font = font(600, 26, "Barlow"); ctx.textAlign = "left"; ctx.fillText(l.toUpperCase(), cx, cy);
      ctx.fillStyle = C.fg; ctx.font = font(600, 68); ctx.fillText(v, cx, cy + 74); const vw = ctx.measureText(v).width; if (u) { ctx.fillStyle = C.mut; ctx.font = font(500, 30); ctx.fillText(u, cx + vw + 8, cy + 74); } });
  }
  async function shareCanvas(c, name, text) {
    const blob = await new Promise((r) => c.toBlob(r, "image/png")); const file = new File([blob], name, { type: "image/png" });
    try { if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], text }); return; } } catch (e) { if (e.name === "AbortError") return; }
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; a.click(); toast("Bild gespeichert – jetzt in WhatsApp anhängen");
  }
  async function previewAndShare(c, name, text) {
    const d = document.createElement("dialog"); d.className = "sheet"; d.innerHTML = `<form method="dialog"><div class="sheet-head"><h2>Teilen</h2><button class="x" value="x" aria-label="Schließen">✕</button></div>
      <img class="shareprev" src="${c.toDataURL("image/png")}" alt="Vorschau"><div class="btns"><button type="button" class="btn" id="doShare">${F.ic("share")}Teilen</button><button class="btn ghost" value="x">Abbrechen</button></div></form>`;
    document.body.appendChild(d); d.showModal(); d.addEventListener("close", () => d.remove());
    $("#doShare", d).onclick = async () => { await shareCanvas(c, name, text); d.close(); };
  }
  async function shareRun(e, m) {
    await document.fonts?.ready; const c = canvas(), ctx = c.getContext("2d"), W = c.width, H = c.height; bg(ctx, W, H, C.org);
    ctx.fillStyle = C.org; ctx.font = font(700, 30, "Barlow"); ctx.textAlign = "left"; ctx.fillText(`LAUF · ${dateDE(e.ts)}`, 80, 120);
    ctx.fillStyle = C.fg; ctx.font = font(600, 64); ctx.fillText((e.note || "Lauf").slice(0, 26), 80, 200);
    const rt = routeSvg(e.meta?.poly, 920, 520, C.org, 10);
    if (rt) { const p = new Path2D(rt.d); ctx.save(); ctx.translate(80, 240); ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.strokeStyle = C.org + "40"; ctx.lineWidth = 30; ctx.stroke(p); ctx.strokeStyle = C.org; ctx.lineWidth = 10; ctx.stroke(p); ctx.restore(); }
    else { ctx.fillStyle = C.org; ctx.font = font(700, 220); ctx.fillText(fmt(e.v1, 1), 80, 560); const bw = ctx.measureText(fmt(e.v1, 1)).width; ctx.fillStyle = C.mut; ctx.font = font(500, 60); ctx.fillText("km", 80 + bw + 20, 560); }
    const p = e.v1 ? (e.v2 * 60) / e.v1 : null;
    statGrid(ctx, [["Distanz", fmt(e.v1, 2), "km"], ["Zeit", hms(e.v2 * 60), ""], ["Tempo", pace(p), "/km"], ["Ø Puls", e.v3 ? fmt(e.v3) : "–", "bpm"], ["Höhenmeter", fmt(m?.gain ?? e.meta?.elev ?? 0), "m"], ["Meter/Herzschlag", m?.mPerBeat ? fmt(m.mPerBeat, 2) : "–", "m"]], 80, 850, 3, 320, 170);
    brand(ctx, W, H);
    await previewAndShare(c, `lauf-${dayKey(e.ts)}.png`, `${fmt(e.v1, 1)} km in ${hms(e.v2 * 60)} (${pace(p)} /km) 🏃`);
  }
  function ringsCanvas(ctx, cx, cy, pcts, R = 200, sw = 44) { const cols = [C.red, C.grn, C.blu]; pcts.forEach((p, i) => { const r = R - i * (sw + 10); ctx.lineCap = "round"; ctx.lineWidth = sw; ctx.strokeStyle = cols[i] + "33"; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke(); if (p > 0) { ctx.strokeStyle = cols[i]; ctx.beginPath(); ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, p)); ctx.stroke(); } }); }
  async function shareDay() {
    await document.fonts?.ready; const g = F.state._daily || { pushups: 100, activeMin: 30 };
    const t = today(), L = E().filter((e) => dayKey(e.ts) === t), [cd, cm] = F.checksToday(); // dieselbe Zählung wie auf „Heute“
    const push = L.filter((e) => e.type === "pushups").reduce((s, e) => s + (e.v1 || 0), 0), km = L.filter(isRun).reduce((s, e) => s + (e.v1 || 0), 0);
    const min = Math.round(L.filter((e) => e.type === "activity").reduce((s, e) => s + (e.v2 || 0), 0) + L.filter((e) => ["pushups", "strength"].includes(e.type)).length * 2);
    const steps = Math.max(0, ...L.filter((e) => e.type === "steps").map((e) => e.v1 || 0)), sets = L.filter((e) => e.type === "strength").length;
    const c = canvas(), ctx = c.getContext("2d"), W = c.width, H = c.height; bg(ctx, W, H, C.red);
    ctx.fillStyle = C.red; ctx.font = font(700, 30, "Barlow"); ctx.textAlign = "left"; ctx.fillText(`MEIN TAG · ${dateDE(t)}`, 80, 120);
    ringsCanvas(ctx, 300, 420, [push / (g.pushups || 100), min / (g.activeMin || 30), ...(cm ? [0.0001 + cd / cm] : [])]);
    ctx.font = font(600, 34, "Barlow"); [["KRAFT", `${fmt(push)}/${fmt(g.pushups)}`, C.red], ["BEWEGUNG", `${fmt(min)}/${fmt(g.activeMin)} min`, C.grn], ...(cm ? [["CHECK-IN", `${cd}/${cm}`, C.blu]] : [])].forEach(([l, v, col], i) => { ctx.fillStyle = col; ctx.font = font(700, 26, "Barlow"); ctx.fillText(l, 580, 300 + i * 120); ctx.fillStyle = C.fg; ctx.font = font(600, 58); ctx.fillText(v, 580, 360 + i * 120); });
    statGrid(ctx, [["Liegestütze", fmt(push), ""], ["Laufen", fmt(km, 1), "km"], ["Schritte", steps ? fmt(steps) : "–", ""], ["Kraftsätze", fmt(sets), ""]], 80, 800, 2, 480, 190);
    brand(ctx, W, H); await previewAndShare(c, `tag-${t}.png`, `Mein Tag: ${fmt(push)} Liegestütze${km ? `, ${fmt(km, 1)} km gelaufen` : ""} 💪`);
  }
  async function shareWeek() {
    await document.fonts?.ready; const t = today(), ws = addDays(t, -((new Date().getDay() + 6) % 7)), days = [...Array(7)].map((_, i) => addDays(ws, i));
    const In = (e) => dayKey(e.ts) >= ws, L = E().filter(In);
    const km = L.filter(isRun).reduce((s, e) => s + (e.v1 || 0), 0), runsN = L.filter(isRun).length, push = L.filter((e) => e.type === "pushups").reduce((s, e) => s + (e.v1 || 0), 0);
    const tdays = new Set(L.filter((e) => ["pushups", "strength", "activity", "hold"].includes(e.type)).map((e) => dayKey(e.ts))).size, sets = L.filter((e) => e.type === "strength").length;
    const c = canvas(), ctx = c.getContext("2d"), W = c.width, H = c.height; bg(ctx, W, H, C.blu);
    ctx.fillStyle = C.blu; ctx.font = font(700, 30, "Barlow"); ctx.textAlign = "left"; ctx.fillText(`MEINE WOCHE · ${dateDE(ws).slice(0, 6)} – ${dateDE(addDays(ws, 6))}`, 80, 120);
    ctx.fillStyle = C.fg; ctx.font = font(700, 200); ctx.fillText(fmt(km, 1), 80, 360); const kw = ctx.measureText(fmt(km, 1)).width; ctx.fillStyle = C.mut; ctx.font = font(500, 56); ctx.fillText("km gelaufen", 100 + kw, 360);
    const vals = days.map((d) => E().filter((e) => isRun(e) && dayKey(e.ts) === d).reduce((s, e) => s + e.v1, 0)), mx = Math.max(1, ...vals);
    days.forEach((d, i) => { const h = (vals[i] / mx) * 260, x = 80 + i * 132; ctx.fillStyle = C.card; ctx.fillRect(x, 440, 100, 260); ctx.fillStyle = vals[i] ? C.blu : C.card; ctx.fillRect(x, 700 - h, 100, h); ctx.fillStyle = C.mut; ctx.font = font(600, 28, "Barlow"); ctx.textAlign = "center"; ctx.fillText(["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"][i], x + 50, 745); });
    ctx.textAlign = "left"; statGrid(ctx, [["Läufe", fmt(runsN), ""], ["Trainingstage", `${tdays}/7`, ""], ["Liegestütze", fmt(push), ""], ["Kraftsätze", fmt(sets), ""]], 80, 840, 2, 480, 190);
    brand(ctx, W, H); await previewAndShare(c, `woche-${ws}.png`, `Meine Woche: ${fmt(km, 1)} km, ${fmt(push)} Liegestütze, ${tdays} Trainingstage 🔥`);
  }
  F.share = { run: shareRun, day: shareDay, week: shareWeek };
  F.ROUTES.teilen = { tab: "heute", title: () => "Teilen", render: async (root) => {
    const lastRun = E().filter(isRun)[0];
    root.innerHTML = `<p class="small muted">Erstellt ein Bild deiner Stats – zum Teilen per WhatsApp, Instagram oder Signal.</p>
      <div class="tpls"><button class="tpl" data-s="day"><b>${F.ic("target", "inl")} Mein Tag</b><span class="s">Ringe, Liegestütze, Schritte</span></button><button class="tpl" data-s="week"><b>${F.ic("calendar", "inl")} Meine Woche</b><span class="s">Kilometer, Trainingstage</span></button>
      ${lastRun ? `<button class="tpl" data-s="run"><b>${F.ic("run", "inl")} Letzter Lauf</b><span class="s">${dateDE(lastRun.ts)} · ${fmt(lastRun.v1, 1)} km</span></button>` : ""}<a class="tpl" href="#rueckblick"><b>${F.ic("trophy", "inl")} Jahresrückblick</b><span class="s">öffnen und dort teilen</span></a></div>`;
    $$("[data-s]", root).forEach((b) => b.onclick = async () => { const s = b.dataset.s; if (s === "day") { location.hash = "#heute"; setTimeout(shareDay, 900); } else if (s === "week") shareWeek(); else shareRun(lastRun, (await F.api("run&ext=" + encodeURIComponent(lastRun.ext_id || "")).catch(() => ({}))).m); });
  } };
  // Der Jahresrückblick (rueckblick.js) nutzt dieselben Zeichen-Helfer
  F.shareKit = { canvas, font, brand, C, shareCanvas }; F.routeSvg = routeSvg;

  /* Startseite: Teilen-Knopf an der Ring-Karte, Lauf-Kacheln öffnen den letzten Lauf, Bestzeiten prüfen */
  F.hook("heute-mid", async (el) => {
    const lr = E().filter(isRun)[0];
    if (F.LEAN) { el.innerHTML = ""; checkPRs(); return; }
    el.innerHTML = `<section class="quick two"><a class="qa" href="#teilen"><span>📤</span>Stats teilen</a>${lr ? `<a class="qa" href="#run/${lr.id}"><span>🏃</span>Letzter Lauf · ${fmt(lr.v1, 1)} km</a>` : `<a class="qa" href="#verlauf"><span>📈</span>Analyse</a>`}<a class="qa" href="#leistung"><span>⚡</span>Lauf-Leistung</a></section>`;
    $('[href="#leistung"]', el).onclick = (ev) => { ev.preventDefault(); F.state.aview = "leistung"; location.hash = "#verlauf"; };
    checkPRs();
  });
  F.deltaHTML = (d, dec = 0, unit = "", better = 1) => d == null || !isFinite(d) ? "" : `<span class="delta ${d * better > 0 ? "up" : d * better < 0 ? "down" : ""}">${d > 0 ? "▲" : d < 0 ? "▼" : "±"} ${fmt(Math.abs(d), dec)}${unit}</span>`;
})();
