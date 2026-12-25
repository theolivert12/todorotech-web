/* Todorotech Fit – Lean
   Menü mit allen Bereichen · „+“-Schnellerfassung · schlanke Startseite */
(() => {
  "use strict";
  const F = window.FIT; if (!F) return;
  const { $, $$, esc, fmt, today, dayKey } = F;
  F.LEAN = true;
  const E = () => F.state.entries;
  const go = (hash, after) => { closeAll(); if (F.nav) F.nav.go(hash); else if (location.hash === hash) F.render(); else location.hash = hash; if (after) setTimeout(after, 550); };
  const openCard = (id) => () => { let n = 0; const t = setInterval(() => { const d = document.getElementById(id); if (d || ++n > 20) { clearInterval(t); if (d) { (d.closest("details") || d).open = true; d.scrollIntoView({ block: "start", behavior: "smooth" }); } } }, 150); };
  F.openCard = openCard;

  let menu = null, sheet = null;
  function closeAll() { [menu, sheet].forEach((d) => { if (d?.open) d.close(); }); }
  const mkSheet = (cls) => { const d = document.createElement("dialog"); d.className = "sheet " + cls; document.body.appendChild(d); d.addEventListener("click", (e) => { if (e.target === d) d.close(); }); return d; };

  /* ---------------- Menü (Blatt von unten, passt ohne Scrollen) ---------------- */
  // Regel: Jeder Bereich steht genau einmal. Heute, Analyse und Ziele liegen unten in der Leiste, Werte eintragen unter „+“,
  // Geräte, Benachrichtigungen, Freunde, Darstellung und Abmelden in den Einstellungen.
  const I = (n) => F.ic(n);
  const MENU = [
    ["Training", [["dumbbell", "Krafttraining", "#w"], ["scan", "Zähler", "#erfassen", openCard("c-train")], ["route", "Laufplan", "#lauf"], ["posture", "Haltung", "#haltung"]]],
    ["Gesundheit", [["utensils", "Ernährung", "#ernaehrung"], ["timer", "Fasten", "#fasten"], ["pill", "Supplements", "#supps"], ["wind", "Atemübung", "#atem"], ["cross", "Verletzungen", "#verletzung"]]],
    ["Motivation", [["flame", "Ansporn", "#ansporn"], ["flag", "Wettbewerbe", "#wettbewerbe"], ["share", "Teilen", "#teilen"]]],
  ];
  function openMenu() {
    if (!menu) menu = mkSheet("menusheet");
    const xp = F.levelInfo ? F.levelInfo() : null;
    menu.innerHTML = `<nav class="addwrap mn" aria-label="Menü">
      <div class="sheet-head"><h2>Menü</h2><button class="x" data-x aria-label="Menü schließen">✕</button></div>
      <button class="mn-lvl" data-h="#erfolge">${xp ? `<span class="lvl-badge">${xp.n}</span>` : `<span class="ic">${I("trophy")}</span>`}<span><b>Erfolge & Rückblick</b>${xp ? `<span class="s">Level ${xp.n} · ${esc(xp.name)} · ${fmt(xp.cur)} / ${fmt(xp.need)} XP</span><span class="bar"><i style="width:${(xp.cur / xp.need) * 100}%"></i></span>` : ""}</span></button>
      ${MENU.map(([g, items], gi) => `<div class="mn-g"><h3>${g}</h3><div>${items.map(([ic, l], ii) => `<button class="mn-i" data-i="${gi}:${ii}"><span class="ic">${I(ic)}</span>${esc(l)}</button>`).join("")}</div></div>`).join("")}
      <button class="mn-i mn-set" data-h="#einstellungen"><span class="ic">${I("sliders")}</span>Einstellungen<span class="s">Konto, Geräte, Benachrichtigungen</span></button>
    </nav>`;
    $("[data-x]", menu).onclick = () => menu.close();
    $$("[data-h]", menu).forEach((b) => b.onclick = () => go(b.dataset.h));
    $$("[data-i]", menu).forEach((b) => b.onclick = () => { const [gi, ii] = b.dataset.i.split(":").map(Number), [, , h, fn] = MENU[gi][1][ii]; go(h, fn); });
    menu.showModal();
  }

  /* ---------------- „+“ Schnellerfassung ---------------- */
  const ADD = [
    ["pulse", "Liegestütze", "#q/push"], ["scale", "Gewicht", "#q/weight"], ["run", "Lauf", "#q/run"], ["utensils", "Mahlzeit", "#fasten"],
    ["heart", "Ruhepuls", "#q/hr"], ["cross", "Blutdruck", "#q/bp"], ["moon", "Schlaf", "#q/sleep"], ["smile", "Check-in", "#q/mood"],
  ];
  function openSheet() {
    if (!sheet) sheet = mkSheet("addsheet");
    const groups = (F.state._supps?.groups || F.DEF_SUPPS?.groups || []).filter((g) => g.items?.length);
    const taken = (g) => E().some((e) => e.type === "supp" && e.meta?.group === g.id && dayKey(e.ts) === today());
    sheet.innerHTML = `<div class="addwrap"><div class="sheet-head"><h2>Eintragen</h2><button class="x" data-x aria-label="Schließen">✕</button></div>
      ${groups.length ? `<div class="add-supp">${groups.map((g) => `<button class="chip ${taken(g) ? "on" : ""}" data-sg="${esc(g.id)}">${taken(g) ? "✓ " : ""}${esc(g.name)}</button>`).join("")}</div>` : ""}
      <div class="addgrid">${ADD.map(([ic, l], i) => `<button class="add-i" data-a="${i}"><span>${I(ic)}</span>${esc(l)}</button>`).join("")}</div>
      <button class="mn-i mn-set" data-all><span class="ic">${I("plus")}</span>Alle Eingaben<span class="s">Schritte, Kraftsatz, Messgerät …</span></button></div>`;
    $("[data-all]", sheet).onclick = () => go("#erfassen");
    $("[data-x]", sheet).onclick = () => sheet.close();
    $$("[data-a]", sheet).forEach((b) => b.onclick = () => { const [, , h, fn] = ADD[Number(b.dataset.a)]; go(h, fn); });
    $$("[data-sg]", sheet).forEach((b) => b.onclick = async () => { const g = groups.find((x) => x.id === b.dataset.sg); b.disabled = true; try { await F.toggleSupp(g); openSheet(); } catch (e) { F.toast(e.message, "err"); b.disabled = false; } });
    sheet.showModal();
  }

  document.addEventListener("click", (e) => {
    if (e.target.closest("[data-menu]")) { e.preventDefault(); openMenu(); }
    else if (e.target.closest("[data-add]")) { e.preventDefault(); openSheet(); }
  });
  addEventListener("hashchange", closeAll);

  /* ---------------- Fühlbare Rückmeldung ---------------- */
  // Kurzer Impuls bei Navigation und Umschaltern. Abschaltbar unter Einstellungen → Darstellung (nur Geräte mit Vibration, iPhones können das im Browser nicht).
  const hOn = () => { try { return localStorage.getItem("fitHaptik") !== "0"; } catch (e) { return true; } };
  F.haptik = { can: typeof navigator.vibrate === "function" && matchMedia("(pointer: coarse)").matches, on: hOn, set: (v) => { try { localStorage.setItem("fitHaptik", v ? "1" : "0"); } catch (e) {} } };
  const LIGHT = ".btn, .ringcard, .tabs a, .tab-btn, .mn-i, .mn-lvl, .navrow, details.card > summary, .seg button, .theme-seg button, .chip, .back, .add-i, a.tile, input[type=checkbox]";
  document.addEventListener("click", (e) => {
    if (!F.haptik.can || !hOn() || e.target.closest(".counter, .wfs")) return;
    const strong = e.target.closest(".tab-add, button.todo-i"), light = strong || e.target.closest(LIGHT);
    if (light) { try { navigator.vibrate(strong ? 18 : 8); } catch (err) {} }
  }, true);
})();
