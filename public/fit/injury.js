/* Todorotech Fit – Verletzungen & Beschwerden
   Gespeichert im Speicher "injuries": [{id, area, side, start, end, pauses[], note, log:[{d, pain, note}]}].
   Andere Module fragen über F.injuryBlock(key) / F.injuryFor(muskeln) nach, was gerade pausiert. */
(() => {
  const F = window.FIT; if (!F) return;
  const { esc, fmt, toast, today, addDays, dateDE } = F;
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];

  // Körperregion → Name, Symbol, betroffene Muskeln (Kraft-Logger), Vorschlag was pausiert wird
  const AREAS = {
    schulter: ["Schulter", ["Schultern", "Brust", "Trizeps"], ["pushups", "upper"]],
    nacken: ["Nacken", ["Schultern", "Rücken"], ["pushups", "upper"]],
    ellenbogen: ["Ellenbogen", ["Bizeps", "Trizeps", "Unterarme"], ["pushups", "upper"]],
    handgelenk: ["Handgelenk", ["Unterarme"], ["pushups", "upper"]],
    brust: ["Brust / Rippen", ["Brust"], ["pushups", "upper", "core"]],
    ruecken: ["Oberer Rücken", ["Rücken"], ["upper"]],
    lws: ["Unterer Rücken", ["Unterer Rücken", "Gesäß", "Beinbeuger"], ["lower", "core"]],
    bauch: ["Bauch / Leiste", ["Bauch"], ["core"]],
    huefte: ["Hüfte", ["Gesäß", "Quadrizeps"], ["run", "lower"]],
    oberschenkel: ["Oberschenkel", ["Quadrizeps", "Beinbeuger"], ["run", "lower"]],
    knie: ["Knie", ["Quadrizeps", "Beinbeuger"], ["run", "lower"]],
    wade: ["Wade / Achilles", ["Waden"], ["run"]],
    fuss: ["Sprunggelenk / Fuß", ["Waden"], ["run"]],
    sonst: ["Sonstiges", [], []],
    krank: ["Erkältung / krank", [], ["all"]],
  };
  const PAUSES = { pushups: "Liegestütze", upper: "Oberkörper-Kraft", lower: "Beine-Kraft", core: "Rumpf / Bauch", run: "Laufen", all: "Komplettpause" };
  const SIDES = { "": "–", links: "links", rechts: "rechts", beide: "beidseitig" };

  let LIST = [];
  const load = async () => { LIST = (await F.kv()).injuries || []; return LIST; };
  const save = async () => { await F.kvSet("injuries", LIST); };
  const label = (i) => `${AREAS[i.area]?.[0] || "Beschwerde"}${SIDES[i.side] && i.side ? " " + SIDES[i.side] : ""}`;
  const pausesOf = (i) => (i.pauses || []).filter((k) => PAUSES[k]);
  const active = (day = today()) => LIST.filter((i) => i.start <= day && (!i.end || i.end >= day));
  const lastPain = (i) => i.log?.length ? i.log[i.log.length - 1].pain : null;
  const daysSince = (d) => Math.round((new Date(today() + "T12:00") - new Date(d + "T12:00")) / 864e5);
  // Schnittstellen für andere Module (synchron, nutzt den geladenen Stand)
  const block = (key, day) => { const i = active(day).find((x) => (x.pauses || []).includes(key) || (x.pauses || []).includes("all")); return i ? { ...i, label: label(i) } : null; };
  F.injuryBlock = (key) => { ensure(); return block(key); };
  F.injuryBlockOn = (day, key) => block(key, day);
  F.injuryFor = (muscles) => { ensure(); const i = active().find((x) => (AREAS[x.area]?.[1] || []).some((m) => muscles.includes(m)) || (x.pauses || []).includes("all")); return i ? { ...i, label: label(i) } : null; };
  F.injuryBanner = (...keys) => { ensure(); const L = active().filter((i) => keys.some((k) => (i.pauses || []).includes(k)) || (i.pauses || []).includes("all"));
    return L.length ? `<a class="card injbanner" href="#verletzung"><b>${L.map((i) => esc(label(i))).join(", ")}</b><span class="s">Pausiert: ${[...new Set(L.flatMap(pausesOf))].map((p) => PAUSES[p]).join(", ")}. Betroffene Übungen sind im Training markiert.</span></a>` : ""; };
  // vor dem ersten Zeichnen laden, damit Heute/Training Bescheid wissen
  let readyP = null, first = true;
  const ensure = () => readyP || (readyP = load().then(() => { if (first && LIST.some((i) => !i.end)) { first = false; F.render(); } }).catch(() => { readyP = null; }));
  F.hook("heute-hero", async () => { await ensure(); });

  const painColor = (p) => p == null ? "currentColor" : p <= 2 ? "var(--ok, #22c55e)" : p <= 5 ? "#f59e0b" : "var(--accent)";
  function spark(i) {
    const L = (i.log || []).slice(-30); if (L.length < 2) return "";
    const W = 260, H = 50, d0 = new Date(L[0].d).getTime(), d1 = Math.max(d0 + 864e5, new Date(L[L.length - 1].d).getTime());
    const pts = L.map((l) => [((new Date(l.d).getTime() - d0) / (d1 - d0)) * W, H - (l.pain / 10) * H]);
    return `<svg viewBox="-4 -4 ${W + 8} ${H + 8}" class="injspark" aria-label="Schmerzverlauf"><polyline points="${pts.map((p) => p.join(",")).join(" ")}" fill="none" stroke="var(--accent)" stroke-width="2.5" stroke-linejoin="round"/>${pts.map((p, k) => `<circle cx="${p[0]}" cy="${p[1]}" r="3" fill="${painColor(L[k].pain)}"/>`).join("")}</svg>`;
  }

  /* ---------- Seite #verletzung ---------- */
  F.ROUTES.verletzung = { tab: "heute", title: () => "Verletzungen & Beschwerden", render: async (root, arg) => {
    await load();
    const act = LIST.filter((i) => !i.end).sort((a, b) => (a.start < b.start ? 1 : -1)), past = LIST.filter((i) => i.end).sort((a, b) => (a.end < b.end ? 1 : -1));
    const edit = arg ? LIST.find((i) => i.id === arg) : null;
    const form = (i) => { const area = i?.area || "schulter";
      return `<form id="injForm" class="injform">
        <label>Wo?</label><div class="chips injareas">${Object.entries(AREAS).map(([k, [n]]) => `<button type="button" class="chip ${k === area ? "on" : ""}" data-area="${k}">${n}</button>`).join("")}</div>
        <div class="row" style="gap:10px;margin-top:10px"><label style="flex:1">Seite<select name="side">${Object.entries(SIDES).map(([k, v]) => `<option value="${k}" ${(i?.side || "") === k ? "selected" : ""}>${v}</option>`).join("")}</select></label>
          <label style="flex:1">Seit<input type="date" name="start" value="${esc(i?.start || today())}" max="${today()}" required></label></div>
        ${i ? "" : `<label><span>Schmerz jetzt: <b id="injPv">3</b>/10</span><input type="range" name="pain" min="0" max="10" value="3" id="injP"></label>`}
        <label>Was ist passiert? (optional)<input name="note" maxlength="140" value="${esc(i?.note || "")}" placeholder="z. B. beim Bankdrücken gezogen, stechend bei Überkopf"></label>
        <label>Was pausieren?</label><div class="chips">${Object.entries(PAUSES).map(([k, n]) => `<button type="button" class="chip ${(i?.pauses || AREAS[area][2]).includes(k) ? "on" : ""}" data-pause="${k}">${n}</button>`).join("")}</div>
        <p class="small muted" style="margin:8px 0 0">Die App blendet pausierte Ziele aus, schickt keine Erinnerungen dafür und markiert betroffene Übungen im Training.</p>
        <div class="btns" style="margin-top:14px"><button class="btn">${i ? "Speichern" : "Eintragen"}</button>${i ? `<a class="btn ghost" href="#verletzung">Abbrechen</a>` : ""}</div>
      </form>`; };

    root.innerHTML = edit ? `<section class="card"><h2>${esc(label(edit))} bearbeiten</h2>${form(edit)}</section>` : `
      ${act.map((i) => { const p = lastPain(i), todayLog = (i.log || []).find((l) => l.d === today());
        return `<section class="card injcard">
          <div class="card-head"><h2>${esc(label(i))}</h2><a class="small" href="#verletzung/${i.id}">Bearbeiten</a></div>
          <p class="small muted" style="margin:0">seit ${dateDE(i.start)} · Tag ${daysSince(i.start) + 1}${i.note ? ` · ${esc(i.note)}` : ""}</p>
          <div class="injrow"><div class="injpain" style="color:${painColor(p)}"><b>${p ?? "–"}</b><span>/10</span></div>${spark(i)}</div>
          ${pausesOf(i).length ? `<div class="chips" style="margin:6px 0 0">${pausesOf(i).map((k) => `<span class="chip on sm">Pause: ${PAUSES[k]}</span>`).join("")}</div>` : ""}
          <div class="injtoday"><span class="small">${todayLog ? `Heute eingetragen: ${todayLog.pain}/10 – ändern:` : "Wie ist es heute?"}</span>
            <div class="painscale">${[...Array(11)].map((_, n) => `<button data-pain="${n}" data-id="${i.id}" class="${todayLog?.pain === n ? "on" : ""}" style="--c:${painColor(n)}">${n}</button>`).join("")}</div></div>
          <div class="btns"><button class="btn small" data-heal="${i.id}">✓ Wieder fit</button><button class="btn ghost danger small" data-del="${i.id}">Löschen</button></div>
        </section>`; }).join("")}
      <details class="card" ${act.length ? "" : "open"}><summary><span class="sum-l"><span class="ico">${F.ic("cross")}</span><span><h3>${act.length ? "Weitere Beschwerde eintragen" : "Verletzung oder Beschwerde eintragen"}</h3><span class="small muted">z. B. Schulterschmerzen, Knie, Rücken, Erkältung</span></span></span></summary>${form(null)}</details>
      ${past.length ? `<section class="card"><h2>Verlauf</h2><div class="list">${past.map((i) => `<div class="li"><span><span class="t">${esc(label(i))}</span><br><span class="s">${dateDE(i.start)} – ${dateDE(i.end)} · ${daysSince(i.start) - daysSince(i.end) + 1} Tage${i.note ? " · " + esc(i.note) : ""}</span></span><button class="x" data-del="${i.id}" aria-label="Löschen">✕</button></div>`).join("")}</div></section>` : ""}
      <p class="small muted" style="padding:0 6px">Ärztlich abklären bei starken oder zunehmenden Schmerzen, Schwellung, Taubheit oder Kribbeln, Instabilität oder wenn es nach 1–2 Wochen nicht besser wird.</p>`;

    // Formular
    const f = $("#injForm", root);
    if (f) {
      let area = edit?.area || "schulter", pauses = new Set(edit?.pauses || AREAS[area][2]);
      const syncP = () => $$("[data-pause]", f).forEach((b) => b.classList.toggle("on", pauses.has(b.dataset.pause)));
      $$("[data-area]", f).forEach((b) => b.onclick = () => { area = b.dataset.area; $$("[data-area]", f).forEach((x) => x.classList.toggle("on", x === b)); if (!edit) { pauses = new Set(AREAS[area][2]); syncP(); } });
      $$("[data-pause]", f).forEach((b) => b.onclick = () => { pauses.has(b.dataset.pause) ? pauses.delete(b.dataset.pause) : pauses.add(b.dataset.pause); syncP(); });
      $("#injP", f) && ($("#injP", f).oninput = (e) => { $("#injPv", f).textContent = e.target.value; });
      f.onsubmit = async (ev) => { ev.preventDefault(); const d = new FormData(f);
        if (edit) Object.assign(edit, { area, side: d.get("side"), start: d.get("start"), note: d.get("note"), pauses: [...pauses] });
        else LIST.push({ id: Math.random().toString(36).slice(2, 10), area, side: d.get("side"), start: d.get("start"), end: null, note: d.get("note"), pauses: [...pauses], log: [{ d: today(), pain: +d.get("pain") }] });
        await save(); toast(edit ? "Gespeichert ✓" : `${label({ area, side: d.get("side") })} eingetragen – gute Besserung!`, "ok");
        if (edit) location.hash = "#verletzung"; else F.render(); };
    }
    $$("[data-pain]", root).forEach((b) => b.onclick = async () => { const i = LIST.find((x) => x.id === b.dataset.id); i.log = (i.log || []).filter((l) => l.d !== today()); i.log.push({ d: today(), pain: +b.dataset.pain }); await save(); toast("Notiert ✓", "ok"); F.render(); });
    $$("[data-heal]", root).forEach((b) => b.onclick = async () => { const i = LIST.find((x) => x.id === b.dataset.heal); i.end = today(); await save(); toast("Schön, dass du wieder fit bist! 💪 Langsam wieder einsteigen.", "ok"); F.render(); });
    $$("[data-del]", root).forEach((b) => b.onclick = async () => { if (!confirm("Eintrag löschen?")) return; LIST = LIST.filter((x) => x.id !== b.dataset.del); await save(); F.render(); });
  } };

  /* ---------- Heute: Hinweis bei aktiver Verletzung ---------- */
  F.hook("heute-mid", async (el) => {
    await ensure(); const A = LIST.filter((i) => !i.end); if (!A.length) return;
    el.insertAdjacentHTML("afterbegin", A.map((i) => { const logged = (i.log || []).some((l) => l.d === today());
      return `<a class="card injmini" href="#verletzung"><span class="ic">${F.ic("cross")}</span><span><b>${esc(label(i))} · Tag ${daysSince(i.start) + 1}</b><span class="s">${pausesOf(i).length ? "Pausiert: " + pausesOf(i).map((k) => PAUSES[k]).join(", ") : "wird beobachtet"}${logged ? "" : " · Wie geht's heute? →"}</span></span>${lastPain(i) != null ? `<span class="injpain sm" style="color:${painColor(lastPain(i))}"><b>${lastPain(i)}</b>/10</span>` : ""}</a>`; }).join(""));
  });
})();
