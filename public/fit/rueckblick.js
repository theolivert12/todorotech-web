/* Todorotech Fit – Jahresrückblick als Bilderstrecke (#rueckblick oder #rueckblick/<Jahr>)
   Eine große Zahl pro Seite: tippen oder wischen zum Blättern, am Ende ein Bild zum Teilen.
   Gewicht, Schlaf, Supplements und Laufstrecken (Wohnort!) stehen nie im geteilten Bild. */
(() => {
  "use strict";
  const F = window.FIT; if (!F || !F.shareKit) return;
  const { esc, fmt, dayKey, today, addDays, dateDE, isRun, exKey, isoLocal } = F;
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const MON = [...Array(12)].map((_, i) => new Date(2026, i, 15).toLocaleDateString("de-DE", { month: "long" }));
  const day = (k) => `${Number(k.slice(8, 10))}. ${MON[Number(k.slice(5, 7)) - 1]}`;
  const hms = (s) => { s = Math.round(s); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60, p = (n) => String(n).padStart(2, "0"); return h ? `${h}:${p(m)}:${p(x)}` : `${m}:${p(x)}`; };
  const sum = (L, f) => L.reduce((n, e) => n + (f(e) || 0), 0), pl = (n, a, b) => `${fmt(n)} ${n === 1 ? a : b}`;
  // Im Januar geht es noch um das vergangene Jahr
  const defYear = () => { const t = today(); return t.slice(5, 7) === "01" ? String(+t.slice(0, 4) - 1) : t.slice(0, 4); };
  F.reviewYear = defYear;

  function collect(y) {
    const L = F.state.entries.filter((e) => dayKey(e.ts).slice(0, 4) === y), mi = (e) => Number(dayKey(e.ts).slice(5, 7)) - 1;
    const isPush = (e) => e.type === "pushups" || (e.type === "strength" && exKey(e) === "pushups"), reps = (e) => (e.v1 || 0) * (e.type === "strength" ? e.v3 || 1 : 1);
    const runs = L.filter(isRun), push = L.filter(isPush), lift = L.filter((e) => e.type === "strength" && !isPush(e));
    const byM = (A, f) => { const m = Array(12).fill(0); A.forEach((e) => (m[mi(e)] += f(e) || 0)); return m; };
    const act = new Map(); // Tag → Trainingsumfang (für das Jahresraster)
    const hit = (k, v) => act.set(k, (act.get(k) || 0) + v);
    L.forEach((e) => { const k = dayKey(e.ts); if (isPush(e)) hit(k, reps(e) / 60); else if (e.type === "strength") hit(k, (e.v3 || 1) / 8); else if (e.type === "activity") hit(k, Math.max(0.5, (e.v2 || 0) / 30)); else if (e.type === "hold" || e.type === "mobility") hit(k, 0.3); });
    let streak = 0, best = 0, prev = null; [...act.keys()].sort().forEach((k) => { streak = prev && addDays(prev, 1) === k ? streak + 1 : 1; best = Math.max(best, streak); prev = k; });
    const pd = new Map(); push.forEach((e) => pd.set(dayKey(e.ts), (pd.get(dayKey(e.ts)) || 0) + reps(e)));
    const days = Array(12).fill(0); act.forEach((v, k) => days[Number(k.slice(5, 7)) - 1]++);
    const orm = new Map(); lift.forEach((e) => { const v = e.meta?.e1rm || ((e.v2 || 0) > 0 && e.v1 ? (e.v1 === 1 ? e.v2 : e.v2 * (1 + e.v1 / 30)) : 0), n = e.note || ""; if (v && n && v > (orm.get(n) || 0)) orm.set(n, v); });
    const W = L.filter((e) => e.type === "weight" && e.v1).sort((a, b) => (a.ts < b.ts ? -1 : 1)), sl = L.filter((e) => e.type === "sleep" && e.v1);
    return { y, L, runs, act, streak: best, days, km: sum(runs, (e) => e.v1), runMin: sum(runs, (e) => e.v2), kmM: byM(runs, (e) => e.v1),
      long: runs.reduce((b, e) => (!b || (e.v1 || 0) > (b.v1 || 0) ? e : b), null),
      push: sum(push, reps), pushM: byM(push, reps), pushDay: [...pd].sort((a, b) => b[1] - a[1])[0], pushSet: Math.max(0, ...push.map((e) => e.v1 || 0)),
      sets: sum(lift, (e) => e.v3 || 1), vol: sum([...lift, ...push], F.moved), orm: [...orm].sort((a, b) => b[1] - a[1]).slice(0, 4),
      W, sleep: sl.length >= 14 ? sum(sl, (e) => e.v1) / sl.length : null, supp: new Set(L.filter((e) => e.type === "supp").map((e) => dayKey(e.ts))).size };
  }
  const lvl = (v) => (!v ? 0 : v < 0.8 ? 1 : v < 2 ? 2 : 3);
  const top = (a) => a.indexOf(Math.max(...a));
  const bars = (a, unit) => { const mx = Math.max(1, ...a), t = top(a); return `<div class="rb-bars" role="img" aria-label="${esc(a.map((v, i) => (v ? `${MON[i]} ${fmt(v)}${unit}` : "")).filter(Boolean).join(", "))}">${a.map((v, i) => `<span class="${i === t && v ? "hi" : ""}"><em>${i === t && v ? fmt(v) : ""}</em><i style="height:${(v / mx) * 100}%"></i><small>${MON[i][0]}</small></span>`).join("")}</div>`; };
  const grid = (d) => `<div class="rb-grid" role="img" aria-label="${d.act.size} Trainingstage im Jahr">${MON.map((m, i) => { const n = new Date(+d.y, i + 1, 0).getDate(); return `<div><small>${m.slice(0, 3)}</small>${[...Array(31)].map((_, k) => `<i class="${k < n ? "l" + lvl(d.act.get(`${d.y}-${String(i + 1).padStart(2, "0")}-${String(k + 1).padStart(2, "0")}`)) : "no"}"></i>`).join("")}</div>`; }).join("")}</div>`;

  function slides(d, best) {
    const S = [], big = (n, u = "") => `<b class="rb-n${String(n).length > 5 ? " s" : ""}">${n}${u ? `<small>${u}</small>` : ""}</b>`, now = d.y === today().slice(0, 4);
    const add = (h, body) => S.push(`<h2>${h}</h2>${body}`);
    S.push(`<p class="rb-k">${F.state.me ? esc(F.state.me.charAt(0).toUpperCase() + F.state.me.slice(1)) + ", dein" : "Dein"} Jahr</p><b class="rb-y">${d.y}</b><p class="rb-p">${now ? `Stand ${day(today())}. ` : ""}Tippe rechts zum Weiterblättern, links geht es zurück.</p>`);
    add("Trainingstage", `${big(fmt(d.act.size))}${grid(d)}<p class="rb-p">${d.streak > 1 ? `Längste Serie: ${d.streak} Tage am Stück.` : ""}</p>`);
    if (d.km >= 1) add("Gelaufen", `${big(fmt(d.km), "km")}${bars(d.kmM, " km")}<p class="rb-p">${pl(d.runs.length, "Lauf", "Läufe")} in ${pl(Math.round(d.runMin / 60), "Stunde", "Stunden")}.${d.km >= 84 ? ` Das sind ${fmt(Math.floor(d.km / 42.195))} Marathons.` : ""}</p>`);
    if (d.long && d.long.v1 >= 3) { const rt = d.long.meta?.poly ? F.routeSvg?.(d.long.meta.poly, 320, 210, "var(--accent2)", 5) : null;
      add("Längster Lauf", `${big(fmt(d.long.v1, 1), "km")}${rt ? `<svg class="rb-route" viewBox="0 0 320 210" role="img" aria-label="Streckenverlauf"><path d="${rt.d}"/></svg>` : ""}<p class="rb-p">${day(dayKey(d.long.ts))}${d.long.v2 ? `, ${hms(d.long.v2 * 60)} Stunden`.replace(/^(, \d+:\d\d) Stunden$/, "$1 Minuten") : ""}${d.long.note ? `<br>${esc(d.long.note)}` : ""}</p>`); }
    if (best.length) add("Schnellste Zeiten", `<div class="rb-list">${best.map(([l, t, k]) => `<div><span>${l}<small>${day(k)}</small></span><b>${hms(t)}</b></div>`).join("")}</div>`);
    if (d.push) add("Liegestütze", `${big(fmt(d.push))}${bars(d.pushM, "")}<p class="rb-p">${d.pushDay ? `Bester Tag: ${fmt(d.pushDay[1])} am ${day(d.pushDay[0])}.` : ""}${d.pushSet ? ` Bester Satz: ${fmt(d.pushSet)}.` : ""}</p>`);
    if (d.sets || d.vol) add(d.vol ? "Gewicht bewegt" : "Kraftsätze", `${d.vol >= 1000 ? big(fmt(d.vol / 1000, 1), "t") : d.vol ? big(fmt(d.vol), "kg") : big(fmt(d.sets))}${d.orm.length ? `<div class="rb-list"><p>Stärkste Übungen, geschätztes Maximum</p>${d.orm.map(([n, v]) => `<div><span>${esc(n)}</span><b>${fmt(v)} kg</b></div>`).join("")}</div>` : ""}${F.vergleich(d.vol) ? `<p class="rb-p">${F.vergleich(d.vol).replace(/^./, (c) => c.toUpperCase())}.</p>` : ""}<p class="rb-p">${d.push && d.vol ? "Mit Liegestützen, Körpergewicht anteilig mitgerechnet. " : ""}${d.sets ? `${pl(d.sets, "Satz", "Sätze")} im Krafttraining.` : ""}</p>`);
    if (d.act.size >= 10) { const t = top(d.days); add("Stärkster Monat", `<b class="rb-m">${MON[t]}</b><div class="rb-list"><div><span>Trainingstage</span><b>${d.days[t]}</b></div>${d.kmM[t] >= 1 ? `<div><span>Gelaufen</span><b>${fmt(d.kmM[t])} km</b></div>` : ""}${d.pushM[t] ? `<div><span>Liegestütze</span><b>${fmt(d.pushM[t])}</b></div>` : ""}</div>`); }
    const own = [d.W.length > 1 ? ["Gewicht", `${fmt(d.W[0].v1, 1)} → ${fmt(d.W[d.W.length - 1].v1, 1)} kg`] : null, d.sleep ? ["Schlaf im Schnitt", `${fmt(d.sleep, 1)} Std.`] : null, d.supp ? ["Supplements genommen", pl(d.supp, "Tag", "Tage")] : null].filter(Boolean);
    if (own.length) add("Nur für dich", `<div class="rb-list">${own.map(([l, v]) => `<div><span>${l}</span><b>${v}</b></div>`).join("")}</div><p class="rb-p">Diese Seite kommt nicht ins Bild zum Teilen.</p>`);
    return S;
  }

  // Werte, die ins geteilte Bild dürfen
  const shareItems = (d, best) => [["Trainingstage", fmt(d.act.size), ""], d.km >= 1 && ["Gelaufen", fmt(d.km), "km"], d.push && ["Liegestütze", fmt(d.push), ""], d.vol >= 1000 && ["Gewicht bewegt", fmt(d.vol / 1000, 1), "t"], d.long && d.long.v1 >= 3 && ["Längster Lauf", fmt(d.long.v1, 1), "km"],
    d.streak > 2 && ["Längste Serie", fmt(d.streak), "Tage"], ...best.slice(0, 2).map(([l, t]) => [`Schnellste ${l}`, hms(t), ""]), d.pushSet && ["Bester Satz", fmt(d.pushSet), "Liegestütze"]].filter(Boolean);
  async function image(d, items) {
    const { canvas, font, brand, C } = F.shareKit; await Promise.all([document.fonts.load('700 100px "Barlow Condensed"'), document.fonts.load('500 40px "Barlow"')]).catch(() => {});
    const W = 1080, H = 1920, c = canvas(W, H), x = c.getContext("2d"), T = (t, px, py, f, col) => { x.font = f; x.fillStyle = col; x.fillText(t, px, py); };
    x.fillStyle = C.bg; x.fillRect(0, 0, W, H); x.textAlign = "left";
    T("Mein Fitness-Jahr", 80, 200, font(500, 52, "Barlow"), C.mut);
    x.font = font(700, 470); const yw = x.measureText(d.y).width; x.save(); x.translate(72, 590); x.scale(Math.min(1.25, 936 / yw), 1); T(d.y, 0, 0, font(700, 470), C.red); x.restore();
    items.slice(0, 6).forEach(([l, v, u], i) => { const px = 80 + (i % 2) * 480, py = 740 + Math.floor(i / 2) * 230; x.fillStyle = "#2A313B"; x.fillRect(px, py - 50, 440, 3);
      T(v, px, py + 92, font(700, 140), C.fg); const vw = x.measureText(v).width; if (u) T(u, px + vw + 14, py + 92, font(500, 44, "Barlow"), C.mut); T(l, px, py + 144, font(500, 38, "Barlow"), C.mut); });
    const gy = 1440, cw = 27.2, ch = 25, col = ["#1C2128", "#7A2338", "#C22B4E", C.red];
    for (let m = 0; m < 12; m++) { T(MON[m].slice(0, 3), 80, gy + m * ch + 17, font(500, 20, "Barlow"), C.mut); const n = new Date(+d.y, m + 1, 0).getDate(); for (let k = 0; k < n; k++) { x.fillStyle = col[lvl(d.act.get(`${d.y}-${String(m + 1).padStart(2, "0")}-${String(k + 1).padStart(2, "0")}`))]; x.fillRect(155 + k * cw, gy + m * ch, cw - 5, ch - 5); } }
    brand(x, W, H); return c;
  }

  F.ROUTES.rueckblick = { tab: "ziele", title: (y) => `Rückblick ${y || defYear()}`, render: async (root, arg) => {
    const y = /^\d{4}$/.test(arg || "") ? arg : defYear(), d = collect(y);
    const years = [...new Set(F.state.entries.map((e) => dayKey(e.ts).slice(0, 4)))].filter((k) => k <= today().slice(0, 4) && k > "2000").sort().reverse().slice(0, 4);
    const yearRow = years.length > 1 ? `<div class="rb-years">${years.map((k) => `<a href="#rueckblick/${k}" class="${k === y ? "on" : ""}">${k}</a>`).join("")}</div>` : "";
    if (!d.act.size) { root.innerHTML = `<section class="card"><h2>${y}</h2><p class="muted">Für dieses Jahr gibt es noch keine Trainings.</p>${yearRow}</section>`; return; }
    root.innerHTML = `<p class="muted center">Dein Jahr wird zusammengestellt …</p>`;
    let best = [];
    if (d.runs.length) { try { // Bestzeiten stecken in den Lauf-Details; ohne Netz einfach weglassen
      const r = await Promise.race([F.api("runs"), new Promise((_, no) => setTimeout(() => no(new Error("zu langsam")), 5000))]), by = new Map(r.runs.map((q) => [q.ext_id, q.m])), B = {};
      d.runs.forEach((e) => Object.entries(by.get(e.ext_id)?.best || {}).forEach(([k, t]) => { if (t && (!B[k] || t < B[k][0])) B[k] = [t, dayKey(e.ts)]; }));
      best = [["42195", "Marathon"], ["21097", "Halbmarathon"], ["10000", "10 km"], ["5000", "5 km"], ["1000", "1 km"]].filter(([k]) => B[k]).map(([k, l]) => [l, B[k][0], B[k][1]]).slice(0, 4);
    } catch (e) {} }
    if (!root.isConnected) return;
    const items = shareItems(d, best), on = new Set(items.slice(0, 6).map((_, i) => i));
    const S = slides(d, best); S.push("end"); let i = 0;
    root.innerHTML = `<section class="rb" tabindex="-1"><div class="rb-seg" aria-hidden="true">${S.map(() => "<i></i>").join("")}</div>
      <header><span>${y}</span><span class="rb-c" aria-live="polite"></span><button data-x aria-label="Rückblick schließen">✕</button></header><div class="rb-s"></div>
      <footer><button data-p aria-label="Zurück">‹ Zurück</button><button data-n>Weiter ›</button></footer></section>`;
    const el = $(".rb", root), box = $(".rb-s", root);
    const endHtml = () => `<h2>Dein Bild zum Teilen</h2><div class="rb-prev"><img alt="Vorschau: Mein Fitness-Jahr ${y}"></div><p class="rb-p">Bis zu 6 Werte auswählen:</p><div class="rb-pick">${items.map(([l], k) => `<button data-i="${k}" aria-pressed="${on.has(k)}" class="${on.has(k) ? "on" : ""}">${esc(l)}</button>`).join("")}</div>${yearRow}`;
    let seq = 0;
    const draw = async () => { const my = ++seq, c = await image(d, items.filter((_, k) => on.has(k))), im = $(".rb-prev img", box); if (my === seq && im) im.src = c.toDataURL("image/png"); return c; };
    const show = () => {
      const end = S[i] === "end"; box.className = "rb-s" + (i ? "" : " cover") + (end ? " end" : ""); box.innerHTML = `<div class="rb-in">${end ? endHtml() : S[i] + (i ? "" : yearRow)}</div>`; box.scrollTop = 0;
      $$(".rb-seg i", el).forEach((s, k) => s.classList.toggle("on", k <= i)); $(".rb-c", el).textContent = `${i + 1} von ${S.length}`;
      $("[data-p]", el).disabled = !i; const nb = $("[data-n]", el); nb.textContent = end ? "Bild teilen" : "Weiter ›"; nb.className = end ? "btn" : ""; $("footer", el).classList.toggle("end", end);
      // große Zahl immer in die Breite einpassen
      $$(".rb-n,.rb-y,.rb-m", box).forEach((b) => { const w = b.scrollWidth, max = b.parentElement.clientWidth; if (w > max) b.style.fontSize = `${Math.floor(parseFloat(getComputedStyle(b).fontSize) * max / w * 0.985)}px`; });
      if (end) { draw(); $$("[data-i]", box).forEach((b) => b.onclick = () => { const k = +b.dataset.i; if (on.has(k)) { if (on.size > 1) on.delete(k); } else if (on.size >= 6) return F.toast("Höchstens 6 Werte – erst einen abwählen"); else on.add(k); b.classList.toggle("on", on.has(k)); b.setAttribute("aria-pressed", on.has(k)); draw(); }); }
    };
    const go = (n) => { i = Math.max(0, Math.min(S.length - 1, n)); show(); };
    const share = async () => F.shareKit.shareCanvas(await draw(), `fitness-jahr-${y}.png`, `Mein Fitness-Jahr ${y}`);
    $("[data-x]", el).onclick = () => { location.hash = "#erfolge"; };
    $("[data-p]", el).onclick = () => go(i - 1); $("[data-n]", el).onclick = () => (S[i] === "end" ? share() : go(i + 1));
    let p0 = null, moved = false;
    box.addEventListener("touchstart", (e) => { p0 = [e.touches[0].clientX, e.touches[0].clientY]; moved = false; }, { passive: true });
    box.addEventListener("touchend", (e) => { if (!p0) return; const dx = e.changedTouches[0].clientX - p0[0], dy = e.changedTouches[0].clientY - p0[1]; p0 = null; moved = Math.hypot(dx, dy) > 12; if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.5) { if (dx < 0 && i < S.length - 1) go(i + 1); else if (dx > 0) go(i - 1); } }, { passive: true });
    box.addEventListener("click", (e) => { if (moved) { moved = false; return; } if (e.target.closest("a,button") || S[i] === "end") return; go(i + (e.clientX < innerWidth * 0.33 ? -1 : 1)); });
    el.addEventListener("keydown", (e) => { if (e.key === "ArrowRight" && i < S.length - 1) go(i + 1); if (e.key === "ArrowLeft") go(i - 1); });
    show(); el.focus({ preventScroll: true });
  } };

  // Startseite: Hinweis vom 15. Dezember bis 10. Januar, wegtippbar
  F.hook("heute-alert", (el) => {
    const md = today().slice(5), y = defYear(); if (!(md >= "12-15" || md <= "01-10")) return;
    let hid = ""; try { hid = localStorage.getItem("fitReviewHide"); } catch (e) {}
    if (hid === y || F.state.entries.filter((e) => dayKey(e.ts).slice(0, 4) === y && ["pushups", "strength", "activity"].includes(e.type)).length < 5) return;
    el.innerHTML = `<div class="rb-teaser"><a href="#rueckblick/${y}"><b>Dein Jahr ${y}</b><span>Rückblick ansehen und teilen</span></a><button aria-label="Hinweis ausblenden">✕</button></div>`;
    $("button", el).onclick = () => { try { localStorage.setItem("fitReviewHide", y); } catch (e) {} el.innerHTML = ""; };
  });
})();
