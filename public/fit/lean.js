/* Todorotech Fit – Lean
   Seitenmenü (Hamburger) mit allen Bereichen · „+“-Schnellerfassung · schlanke Startseite */
(() => {
  "use strict";
  const F = window.FIT; if (!F) return;
  const { $, $$, esc, fmt, today, dayKey } = F;
  F.LEAN = true;
  const E = () => F.state.entries;
  const go = (hash, after) => { closeAll(); if (location.hash === hash) F.render(); else location.hash = hash; if (after) setTimeout(after, 450); };
  const openCard = (id) => () => { let n = 0; const t = setInterval(() => { const d = document.getElementById(id); if (d || ++n > 20) { clearInterval(t); if (d) { d.open = true; d.scrollIntoView({ block: "start", behavior: "smooth" }); } } }, 150); };
  const view = (v) => () => { F.state.aview = v; };

  let drawer = null, sheet = null;
  function closeAll() { [drawer, sheet].forEach((d) => { if (d?.open) d.close(); }); }

  /* ---------------- Seitenmenü ---------------- */
  // Aufgeräumt: Analyse bündelt Verlauf, Lauf-Leistung, Rekorde, Wochenbericht · Erfolge bündelt Level, Challenges, Rückblick · Teilen hat eine eigene Seite
  const I = (n) => F.ic(n);
  const MENU = [
    ["Training", [
      ["dumbbell", "Krafttraining", "#w"], ["route", "Laufplan", "#lauf"], ["posture", "Haltung & Mobilität", "#haltung"], ["scan", "Kamera- & Sensor-Zähler", "#erfassen", openCard("c-cam")]]],
    ["Fortschritt", [
      ["chart", "Analyse", "#verlauf", view(null)], ["target", "Ziele & Pläne", "#ziele"], ["trophy", "Erfolge & Rückblick", "#erfolge"], ["flag", "Wettbewerbe", "#wettbewerbe"], ["share", "Teilen", "#teilen"]]],
    ["Gesundheit", [
      ["utensils", "Ernährung", "#ernaehrung"], ["timer", "Fasten", "#fasten"], ["pill", "Supplements", "#supps"],
      ["heart", "Blutdruck", "#erfassen", openCard("c-bp")], ["cross", "Verletzungen", "#verletzung"], ["wind", "Atemübung", "#atem"]]],
    ["Konto", [["sliders", "Einstellungen", "#einstellungen"], ["watch", "Geräte verbinden", "#einstellungen", openCard(/iPhone|iPad/.test(navigator.userAgent) ? "c-ios" : "c-dev")],
      ["users", "Freunde einladen", "#einstellungen", openCard("c-invite"), "admin"]]],
  ];
  function buildDrawer() {
    drawer = document.createElement("dialog"); drawer.className = "drawer";
    document.body.appendChild(drawer);
    drawer.addEventListener("click", (e) => { if (e.target === drawer) drawer.close(); });
  }
  function openDrawer() {
    if (!drawer) buildDrawer();
    const xp = F.levelInfo ? F.levelInfo() : null;
    drawer.innerHTML = `<nav class="dr">
      <div class="dr-head"><span class="wm"><img src="icons/icon.svg" class="wm-logo" alt="" width="28" height="28"><span>Todo<b>rotech</b> Fit</span></span><button class="x" data-x aria-label="Menü schließen">✕</button></div>
      ${xp ? `<a class="dr-lvl" href="#erfolge" data-i="lvl"><span class="lvl-badge">${xp.n}</span><span><b>Level ${xp.n} · ${esc(xp.name)}</b><span class="bar"><i style="width:${(xp.cur / xp.need) * 100}%"></i></span><span class="s">${fmt(xp.cur)} / ${fmt(xp.need)} XP</span></span></a>` : ""}
      ${MENU.map(([g, items], gi) => `<div class="dr-g"><span class="dr-gt">${g}</span>${items.map(([ic, l, h, fn, only], ii) => only === "admin" && !F.state.admin ? "" : `<button class="dr-i" data-i="${gi}:${ii}"><span class="ic">${I(ic)}</span>${esc(l)}</button>`).join("")}</div>`).join("")}
      <div class="dr-g"><span class="dr-gt">Darstellung</span><div class="theme-seg">${[["auto", "auto", "Auto"], ["light", "sun", "Hell"], ["dark", "moon", "Dunkel"]].map(([k, i, l]) => `<button data-theme-set="${k}" class="${F.theme?.get() === k ? "on" : ""}">${I(i)}${l}</button>`).join("")}</div></div>
      <button class="dr-i muted" data-logout><span class="ic">${I("logout")}</span>Abmelden${F.state.me ? ` <span class="s" style="margin-left:auto">${esc(F.state.me)}</span>` : ""}</button>
    </nav>`;
    $("[data-x]", drawer).onclick = () => drawer.close();
    $$("[data-i]", drawer).forEach((b) => b.onclick = (ev) => {
      if (b.dataset.i === "lvl") { ev.preventDefault(); return go("#erfolge"); }
      const [gi, ii] = b.dataset.i.split(":").map(Number), [, , h, fn] = MENU[gi][1][ii];
      if (!h) { closeAll(); fn?.(); return; }
      if (h === "#verlauf") { fn?.(); go(h); } else go(h, fn);
    });
    $$("[data-theme-set]", drawer).forEach((b) => b.onclick = () => { F.theme.set(b.dataset.themeSet); $$("[data-theme-set]", drawer).forEach((x) => x.classList.toggle("on", x === b)); });
    $("[data-logout]", drawer).onclick = async () => { if (!confirm("Abmelden?")) return; await F.api("logout", {}).catch(() => {}); location.reload(); };
    drawer.showModal();
  }

  /* ---------------- „+“ Schnellerfassung ---------------- */
  const ADD = [
    ["pulse", "Liegestütze", "#q/push"], ["scale", "Gewicht", "#q/weight"], ["dumbbell", "Krafttraining", "#w"],
    ["run", "Lauf", "#q/run"], ["heart", "Ruhepuls", "#q/hr"], ["cross", "Blutdruck", "#q/bp"],
    ["smile", "Check-in", "#q/mood"], ["moon", "Schlaf", "#q/sleep"], ["utensils", "Mahlzeit", "#fasten"],
    ["posture", "Haltung", "#haltung"], ["wind", "Atmen", "#atem"], ["plus", "Alles", "#erfassen"],
  ];
  function openSheet() {
    if (!sheet) { sheet = document.createElement("dialog"); sheet.className = "sheet addsheet"; document.body.appendChild(sheet); sheet.addEventListener("click", (e) => { if (e.target === sheet) sheet.close(); }); }
    const groups = (F.state._supps?.groups || F.DEF_SUPPS?.groups || []).filter((g) => g.items?.length);
    const taken = (g) => E().some((e) => e.type === "supp" && e.meta?.group === g.id && dayKey(e.ts) === today());
    sheet.innerHTML = `<div class="addwrap"><div class="sheet-head"><h2>Eintragen</h2><button class="x" data-x aria-label="Schließen">✕</button></div>
      ${groups.length ? `<div class="add-supp">${groups.map((g) => `<button class="chip ${taken(g) ? "on" : ""}" data-sg="${esc(g.id)}">${taken(g) ? "✓ " : ""}${esc(g.name)}</button>`).join("")}</div>` : ""}
      <div class="addgrid">${ADD.map(([ic, l], i) => `<button class="add-i" data-a="${i}"><span>${I(ic)}</span>${esc(l)}</button>`).join("")}</div></div>`;
    $("[data-x]", sheet).onclick = () => sheet.close();
    $$("[data-a]", sheet).forEach((b) => b.onclick = () => { const [, , h, fn] = ADD[Number(b.dataset.a)]; go(h, fn); });
    $$("[data-sg]", sheet).forEach((b) => b.onclick = async () => { const g = groups.find((x) => x.id === b.dataset.sg); b.disabled = true; try { await F.toggleSupp(g); openSheet(); } catch (e) { F.toast(e.message, "err"); b.disabled = false; } });
    sheet.showModal();
  }

  document.addEventListener("click", (e) => {
    if (e.target.closest("[data-menu]")) { e.preventDefault(); openDrawer(); }
    else if (e.target.closest("[data-add]")) { e.preventDefault(); openSheet(); }
  });
  addEventListener("hashchange", closeAll);
  // Wischen vom linken Rand öffnet das Menü
  let sx = null; addEventListener("touchstart", (e) => { const t = e.touches[0]; sx = t.clientX < 18 ? [t.clientX, t.clientY] : null; }, { passive: true });
  addEventListener("touchend", (e) => { if (!sx) return; const t = e.changedTouches[0]; if (t.clientX - sx[0] > 70 && Math.abs(t.clientY - sx[1]) < 60 && F.state.logged) openDrawer(); sx = null; }, { passive: true });
})();
