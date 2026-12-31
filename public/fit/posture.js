/* Todorotech Fit – Haltung & Mobilität
   Geführte Routinen (Timer, Ansage, Seitenwechsel), wöchentlicher Selbsttest, Arbeitsplatz-Tipps,
   Erinnerungen während der Arbeitszeit (Server: posture_messages). Einträge: Typ "mobility" (v1 = Minuten). */
(() => {
  const F = window.FIT; if (!F) return;
  const { esc, fmt, toast, isoLocal, dayKey, today, addDays } = F;
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const E = () => F.state.entries || [];

  // Übungen: Name, Sekunden, beidseitig?, Bereich, Hinweise, Takt (optional)
  // Takt: { reps, hold, rest, parts, words } – Sekunden = Teile × Wiederholungen × (hold + rest)
  const X = {
    chin: ["Kinn-Rückzug", 30, 0, "Nacken", ["Kopf waagerecht nach hinten schieben – als wolltest du ein Doppelkinn machen.", "Blick bleibt geradeaus, 2 Sekunden halten, lösen, wiederholen."]],
    scap: ["Schulterblätter zusammen", 30, 0, "oberer Rücken", ["Schultern nach hinten und unten ziehen.", "Schulterblätter zueinander drücken, 3 Sekunden halten, lösen."]],
    chest: ["Brustöffner", 40, 0, "Brust & Schultern", ["Hände hinter dem Kopf, Ellbogen weit nach hinten.", "Brustbein nach vorne-oben schieben, ruhig atmen."]],
    seatrot: ["Rotation im Sitzen", 40, 1, "Brustwirbelsäule", ["Aufrecht sitzen, Arme vor der Brust verschränken.", "Oberkörper langsam zur Seite drehen – das Becken bleibt ruhig."]],
    standhip: ["Hüftbeuger im Stehen", 60, 1, "Hüfte", ["Großer Ausfallschritt, hinteres Knie leicht gebeugt.", "Po des hinteren Beins fest anspannen und Becken sanft nach vorne schieben."]],
    reach: ["Großer Strecker", 20, 0, "ganzer Körper", ["Arme weit über den Kopf, Finger verschränken.", "Lang machen, tief ein- und ausatmen."]],
    kneelhip: ["Kniender Hüftbeuger-Stretch", 90, 1, "Hüfte", ["Ein Knie auf einer weichen Unterlage, anderer Fuß vorne.", "Po anspannen, Becken aufrichten, Oberkörper bleibt gerade – kein Hohlkreuz."]],
    ninety: ["90/90-Wechsel", 60, 0, "Hüftrotation", ["Im Sitzen beide Beine im 90-Grad-Winkel zur Seite ablegen.", "Knie langsam auf die andere Seite kippen – Oberkörper aufrecht."]],
    pigeon: ["Taube", 90, 1, "Gesäß & Hüfte", ["Vorderes Bein angewinkelt vor dem Körper, hinteres Bein lang.", "Becken gerade halten, Oberkörper langsam nach vorne sinken lassen."]],
    frog: ["Frosch", 45, 0, "Adduktoren", ["Vierfüßlerstand, Knie weit auseinander.", "Po langsam nach hinten schieben, bis es an den Innenschenkeln zieht."]],
    squat: ["Tiefe Hocke", 60, 0, "Hüfte & Sprunggelenke", ["Füße schulterbreit, Zehen leicht nach außen, tief in die Hocke.", "Ellbogen drücken die Knie sanft auseinander, Brust aufrecht. Fersen ggf. unterlegen."]],
    bridge: ["Beckenheben", 45, 0, "Gesäß", ["Rückenlage, Füße aufgestellt.", "Becken heben, oben den Po 2 Sekunden fest anspannen, langsam ablegen."]],
    butterfly: ["Schmetterling", 45, 0, "Innenschenkel", ["Sitzen, Fußsohlen aneinander.", "Rücken lang, Knie sanft Richtung Boden sinken lassen."]],
    wallangel: ["Wand-Engel", 45, 0, "Schultern & oberer Rücken", ["Rücken, Hinterkopf und Unterarme an der Wand.", "Arme langsam hoch- und runterschieben, ohne den Kontakt zu verlieren."]],
    ytw: ["Y-T-W in Bauchlage", 60, 0, "oberer Rücken", ["Bauchlage, Stirn auf einem Handtuch.", "Arme als Y, T und W abheben – je 3 Sekunden halten, Schulterblätter zusammen."]],
    deadbug: ["Dead Bug", 45, 0, "Rumpf", ["Rückenlage, Arme und Beine angewinkelt in der Luft.", "Gegengleich Arm und Bein strecken – der untere Rücken bleibt am Boden."]],
    birddog: ["Bird Dog", 60, 1, "Rücken & Rumpf", ["Vierfüßlerstand, Rücken gerade wie ein Tisch.", "Gegenüberliegenden Arm und Bein lang strecken, 3 Sekunden halten."]],
    plank: ["Unterarmstütz", 40, 0, "Rumpf", ["Ellbogen unter den Schultern, Körper eine Linie.", "Po und Bauch fest, ruhig weiteratmen."]],
    catcow: ["Katze-Kuh", 45, 0, "Wirbelsäule", ["Vierfüßlerstand.", "Im Wechsel Rücken rund machen und sanft durchhängen lassen – mit dem Atem."]],
    needle: ["Faden einfädeln", 60, 1, "Brustwirbelsäule", ["Vierfüßlerstand, einen Arm unter dem Körper durchschieben.", "Schulter und Kopf ablegen, dann den Arm weit nach oben aufdrehen."]],
    openbook: ["Offenes Buch", 60, 1, "Brustwirbelsäule", ["Seitlage, Knie angewinkelt, Arme gestreckt aufeinander.", "Oberen Arm im Bogen zur anderen Seite öffnen, Blick folgt der Hand."]],
    child: ["Kindhaltung", 45, 0, "Rücken", ["Knie auseinander, Po Richtung Fersen.", "Arme lang nach vorne, Stirn ablegen, in den Rücken atmen."]],
    chairext: ["Streckung über die Stuhllehne", 40, 0, "Brustwirbelsäule", ["Auf einem Stuhl mit niedriger Lehne sitzen, Hände hinter dem Kopf.", "Oberen Rücken sanft über die Lehne nach hinten strecken – nicht ins Hohlkreuz."]],
    nchin: ["Kinn zurückziehen", 70, 0, "Nacken", ["Aufrecht sitzen, Blick geradeaus. Kinn waagerecht nach hinten schieben, wie bei einem Doppelkinn.", "10-mal, je 5 Sekunden halten. Den Kopf dabei nicht in den Nacken legen."], { reps: 10, hold: 5, rest: 2 }],
    nnod: ["Kopfnicken im Liegen", 80, 0, "tiefe Nackenmuskeln", ["Rückenlage, Knie aufgestellt. Ganz klein nicken, als würdest du leise Ja sagen.", "Der Hinterkopf bleibt liegen und gleitet nur. Der Hals bleibt vorne locker, ruhig weiteratmen.", "10-mal, je 5 Sekunden halten."], { reps: 10, hold: 5, rest: 3 }],
    niso: ["Nacken gegen die Hand", 140, 0, "Nacken", ["Mit wenig Kraft gegen die eigene Hand drücken. Der Kopf bewegt sich dabei nicht.", "Je Richtung 5-mal, je 5 Sekunden halten. Nicht die Luft anhalten."], { reps: 5, hold: 5, rest: 2, parts: ["Hand an die Stirn", "Hand an den Hinterkopf", "Hand an die linke Seite", "Hand an die rechte Seite"] }],
    nscap: ["Schulterblätter nach hinten unten", 75, 0, "oberer Rücken", ["Schulterblätter sanft nach hinten und unten ziehen, Schultern weg von den Ohren.", "15-mal, je 3 Sekunden halten."], { reps: 15, hold: 3, rest: 2 }],
    next: ["Strecken über die Stuhllehne", 60, 0, "Brustwirbelsäule", ["Hände stützen den Hinterkopf. Den oberen Rücken sanft über die Lehne strecken.", "10-mal. Der Kopf bleibt in Verlängerung der Wirbelsäule und fällt nicht nach hinten."], { reps: 10, hold: 3, rest: 3, words: ["Strecken", "Zurück"] }],
    nrot: ["Kopf langsam drehen", 80, 0, "Nacken", ["Aufrecht sitzen, Kopf langsam nach links und rechts drehen.", "10-mal je Seite, nur so weit, wie es ohne Schmerzen geht."], { reps: 10, hold: 4, rest: 4, words: ["Nach links", "Nach rechts"] }],
  };
  const R = {
    neck: { n: "Nacken und Haltung", ic: "posture", cat: "neck", d: "Kräftigt die tiefen Nackenmuskeln und richtet den oberen Rücken auf. Einmal am Tag.", ex: ["nrot", "nchin", "nscap", "next", "niso", "nnod"],
      note: "Alles langsam und mit wenig Kraft. Leichtes Ziehen ist in Ordnung, Schmerz nicht. Strahlt es in den Arm aus oder kribbelt es stärker: Übung abbrechen. Bei neuer Schwäche, nachlassender Griffkraft oder unsicherem Gang sofort ärztlich abklären lassen." },
    reset: { n: "Büro-Reset", ic: "posture", d: "Am Schreibtisch, ohne Umziehen – ideal 2–3× am Tag.", ex: ["chin", "scap", "chest", "seatrot", "standhip", "reach"] },
    hips: { n: "Hüften öffnen", ic: "run", d: "Gegen steife Hüften vom vielen Sitzen. Am besten abends.", ex: ["kneelhip", "ninety", "pigeon", "frog", "squat", "butterfly", "bridge"] },
    upright: { n: "Aufrecht – Kraft", ic: "dumbbell", d: "Kräftigt Rücken, Schultern und Rumpf, damit die gute Haltung von allein hält. 3× pro Woche.", ex: ["wallangel", "ytw", "deadbug", "birddog", "bridge", "plank"] },
    back: { n: "Rücken & Brustwirbelsäule", ic: "wind", d: "Macht den oberen Rücken beweglich – gegen den Rundrücken am Bildschirm.", ex: ["catcow", "needle", "openbook", "chairext", "child"] },
  };
  const TRANS = 8; // Sekunden Übergang
  const mins = (k) => Math.ceil((R[k].ex.reduce((s, x) => s + X[x][1], 0) + TRANS * (R[k].ex.length - 1)) / 60);

  // Selbsttest: 0 = schwierig, 1 = teilweise, 2 = gut
  const TESTS = [
    ["Wand-Test", "Fersen, Po und Schulterblätter an die Wand. Berührt der Hinterkopf die Wand, ohne dass du das Kinn hebst?"],
    ["Arme an die Wand", "Gleiche Position, Arme gestreckt über den Kopf. Berühren die Daumen die Wand, ohne dass ein Hohlkreuz entsteht?"],
    ["Tiefe Hocke", "Schaffst du 30 Sekunden tiefe Hocke mit den Fersen am Boden und aufrechter Brust?"],
    ["Hüftbeuger", "Rückenlage auf der Bettkante, ein Knie zur Brust ziehen. Bleibt der andere Oberschenkel auf der Matratze liegen?"],
  ];
  const DEF = { remind: false, from: "09:00", to: "17:00", every: 60, days: [1, 2, 3, 4, 5], checks: [] };
  // Tägliche Routinen stehen auf „Heute“ unter „Heute zu tun“. Jeder schaltet das selbst ein; nur im Hauptkonto ist es voreingestellt.
  const isDaily = (c, k) => c.daily?.[k] ?? (k === "neck" && !!F.state.admin);
  const doneOn = (k, d) => E().some((e) => e.type === "mobility" && e.meta?.routine === k && e.source !== "notification" && dayKey(e.ts) === d); // „Gemacht“ in der Büro-Erinnerung ist nur eine kurze Pause, keine ganze Routine
  F.dailyRoutines = async () => { if (F.injuryBlock?.("all")) return []; const c = await cfg();
    return Object.keys(R).filter((k) => isDaily(c, k)).map((k) => { const ok = doneOn(k, today()); return [ok, esc(R[k].n), ok ? "erledigt" : `${R[k].ex.length} Übungen · ${mins(k)} Min.`, `#haltung/${k}`]; }); };
  async function cfg() { return { ...DEF, ...((await F.kv()).posture || {}) }; }

  const mobIn = (from) => E().filter((e) => e.type === "mobility" && dayKey(e.ts) >= from);
  const sumMin = (L) => L.reduce((s, e) => s + (e.v1 || 0), 0);
  function streak() { let n = 0; for (let d = today(); ; d = addDays(d, -1)) { if (E().some((e) => e.type === "mobility" && dayKey(e.ts) === d)) n++; else if (d !== today()) break; if (n > 999) break; } return n; }
  const weekStart = () => addDays(today(), -((new Date().getDay() + 6) % 7));

  /* ---------- Seite #haltung ---------- */
  F.ROUTES.haltung = { tab: "heute", title: (k) => (k && R[k] ? R[k].n : "Haltung & Mobilität"), render: async (root, k) => {
    if (k && R[k]) return player(root, k);
    const c = await cfg(), tMin = sumMin(mobIn(today())), wMin = sumMin(mobIn(weekStart())), st = streak();
    const last = c.checks[c.checks.length - 1], prev = c.checks[c.checks.length - 2];
    const score = (x) => x ? x.r.reduce((a, b) => a + b, 0) : null;
    const due = !last || last.d <= addDays(today(), -7);
    const rows = (f) => Object.entries(R).filter(([, r]) => f(r)).map(([key, r]) => `<div class="pritem"><a class="prout" href="#haltung/${key}"><span class="ic">${F.ic(r.ic)}</span><span><b>${esc(r.n)}</b><span class="s">${mins(key)} Min. · ${r.ex.length} Übungen</span><span class="d">${esc(r.d)}</span></span><span class="go">›</span></a><label class="pdaily"><span>Jeden Tag machen</span><input type="checkbox" data-daily="${key}" ${isDaily(c, key) ? "checked" : ""}></label></div>`).join("");
    root.innerHTML = `
      <section class="card phero">
        <div class="ph-stats"><div><b>${fmt(tMin)}</b><span>Min. heute</span></div><div><b>${fmt(wMin)}</b><span>Min. diese Woche</span></div><div><b>${st}</b><span>${st === 1 ? "Tag" : "Tage"} in Folge</span></div></div>
        <p class="small muted" style="margin:10px 0 0">Faustregel bei Büroarbeit: alle 45–60 Minuten kurz aufstehen, täglich 1–2 Resets, 2–3× pro Woche Kraft für Rücken und Rumpf.</p>
      </section>
      <section class="card"><h2>Nacken und Haltung</h2><div class="proutines">${rows((r) => r.cat === "neck")}</div>
        <p class="small muted" style="margin:10px 0 0">Mit Haken steht eine Routine jeden Tag auf „Heute“ unter „Heute zu tun“.</p></section>
      <section class="card"><h2>Weitere Routinen</h2><div class="proutines">${rows((r) => !r.cat)}</div></section>
      <details class="card" ${due ? "open" : ""}><summary><span class="sum-l"><span class="ico">${F.ic("target")}</span><span><h3>Haltungs-Check</h3><span class="small muted">${last ? `zuletzt ${score(last)}/8 Punkte${prev ? ` (vorher ${score(prev)})` : ""}` : "1× pro Woche, 2 Minuten"}</span></span></span></summary>
        <p class="small muted" style="margin:4px 0 10px">Ehrlich einschätzen – der Vergleich über die Wochen zeigt deinen Fortschritt.</p>
        ${TESTS.map(([n, d], i) => `<div class="ptest"><b>${esc(n)}</b><span class="small muted">${esc(d)}</span><div class="seg eq" data-t="${i}"><button data-v="0">Schwierig</button><button data-v="1">Teilweise</button><button data-v="2">Gut</button></div></div>`).join("")}
        <div class="btns"><button class="btn block" id="pChk">Ergebnis speichern</button></div>
        ${c.checks.length > 1 ? `<div class="pchist">${c.checks.slice(-8).map((x) => `<div><i style="height:${(score(x) / 8) * 100}%"></i><span>${x.d.slice(8, 10)}.${x.d.slice(5, 7)}.</span></div>`).join("")}</div>` : ""}
      </details>
      <details class="card"><summary><span class="sum-l"><span class="ico">${F.ic("sliders")}</span><span><h3>Arbeitsplatz einrichten</h3><span class="small muted">6 Punkte, die sofort helfen</span></span></span></summary>
        <ul class="ptips">
          <li><b>Bildschirm:</b> Oberkante auf Augenhöhe, eine Armlänge entfernt. Laptop erhöhen, separate Tastatur nutzen.</li>
          <li><b>Stuhl:</b> Becken ganz hinten an der Lehne, Füße flach am Boden, Knie etwa auf Hüfthöhe.</li>
          <li><b>Arme:</b> Ellbogen locker etwa im rechten Winkel, Schultern unten – Tisch ggf. absenken.</li>
          <li><b>Wechseln:</b> Die beste Haltung ist die nächste. Alle 30–45 Minuten Position ändern, wenn möglich zwischendurch stehen.</li>
          <li><b>Handy:</b> auf Augenhöhe heben statt den Kopf zu senken.</li>
          <li><b>Telefonate:</b> im Stehen oder Gehen führen – das bringt Bewegung ohne Extra-Zeit.</li>
        </ul></details>
      <details class="card" id="pCfg"><summary><span class="sum-l"><span class="ico">${F.ic("timer")}</span><span><h3>Erinnerung im Büro</h3><span class="small muted">${c.remind ? `an · alle ${c.every} Min. ${c.from}–${c.to}` : "aus"}</span></span></span></summary>
        <label class="li" style="padding:0 0 10px"><span>Haltungs-Check per Push<br><span class="s">mit Tipp und Knopf „Gemacht“</span></span><input type="checkbox" id="pOn" ${c.remind ? "checked" : ""} style="width:auto"></label>
        <div class="row" style="gap:10px"><label style="flex:1">Von<input type="time" id="pFrom" value="${esc(c.from)}"></label><label style="flex:1">Bis<input type="time" id="pTo" value="${esc(c.to)}"></label>
          <label style="flex:1">Alle<select id="pEvery">${[45, 60, 90, 120].map((m) => `<option value="${m}" ${+c.every === m ? "selected" : ""}>${m} Min.</option>`).join("")}</select></label></div>
        <div class="fdays" style="margin-top:10px">${["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"].map((d, i) => `<button class="chip ${c.days.includes(i + 1) ? "on" : ""}" data-d="${i + 1}">${d}</button>`).join("")}</div>
        <div class="btns" style="margin-top:12px"><button class="btn block" id="pSave">Speichern</button></div></details>
      <p class="small muted" style="padding:0 6px">Dehnen soll ziehen, aber nicht schmerzen. Bei ausstrahlenden Schmerzen, Taubheit oder Kribbeln aufhören und ärztlich abklären lassen.</p>`;

    const rate = {};
    $$(".ptest .seg", root).forEach((seg) => $$("button", seg).forEach((b) => b.onclick = () => { rate[seg.dataset.t] = +b.dataset.v; $$("button", seg).forEach((x) => x.classList.toggle("on", x === b)); }));
    $("#pChk", root).onclick = async () => {
      if (Object.keys(rate).length < TESTS.length) return toast("Bitte alle vier Tests bewerten.", "err");
      const nc = await cfg(); nc.checks = [...nc.checks.filter((x) => x.d !== today()), { d: today(), r: TESTS.map((_, i) => rate[i]) }].slice(-52);
      await F.kvSet("posture", nc); const s = nc.checks[nc.checks.length - 1].r.reduce((a, b) => a + b, 0);
      toast(`Haltungs-Check: ${s}/8 Punkte gespeichert`, "ok"); F.render();
    };
    $$("[data-daily]", root).forEach((b) => b.onchange = async () => { const on = b.checked, k = b.dataset.daily, nc = await cfg(); nc.daily = { ...(nc.daily || {}), [k]: on };
      try { await F.kvSet("posture", nc); toast(on ? `${R[k].n}: jeden Tag auf „Heute“ ✓` : `${R[k].n}: nicht mehr täglich`, "ok"); } catch (e) { b.checked = !on; toast(e.message, "err"); } });
    let days = [...c.days];
    $$("[data-d]", root).forEach((b) => b.onclick = () => { const d = +b.dataset.d; days = days.includes(d) ? days.filter((x) => x !== d) : [...days, d].sort(); b.classList.toggle("on"); });
    $("#pSave", root).onclick = async () => {
      const nc = { ...(await cfg()), remind: $("#pOn", root).checked, from: $("#pFrom", root).value, to: $("#pTo", root).value, every: +$("#pEvery", root).value, days };
      if (nc.from >= nc.to) return toast("„Bis“ muss nach „Von“ liegen.", "err");
      if (nc.remind && "Notification" in window && Notification.permission !== "granted") { try { await F.enablePush(); } catch (e) {} }
      await F.kvSet("posture", nc); toast(nc.remind ? `Erinnerung alle ${nc.every} Min. aktiv ✓` : "Gespeichert ✓", "ok"); F.render();
    };
  } };

  /* ---------- Geführter Player ---------- */
  function player(root, key) {
    const r = R[key], keys = r.ex, list = keys.map((x) => X[x]);
    let voice = (() => { try { return localStorage.getItem("fitMobVoice") !== "0"; } catch (e) { return true; } })();
    const speak = (t) => { if (!voice || !("speechSynthesis" in window)) return; try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t); u.lang = "de-DE"; u.rate = 1.05; speechSynthesis.speak(u); } catch (e) {} };
    let i = 0, phase = "ready", left = 0, total = 0, paused = false, timer = null, startedAt = 0, sideSaid = false, beat = "";
    // Takt: welcher Teil, welche Wiederholung, halten oder lösen?
    const pace = (x) => { const o = x[5]; if (!o) return null; const cyc = o.hold + o.rest, el = Math.max(0, Math.min(x[1] - 0.01, x[1] - left)), n = Math.floor(el / cyc);
      return { part: o.parts?.[Math.floor(n / o.reps)] || "", rep: (n % o.reps) + 1, reps: o.reps, on: el % cyc < o.hold, word: (o.words || ["Halten", "Lösen"])[el % cyc < o.hold ? 0 : 1] }; };
    const dose = (x) => { const o = x[5]; return !o ? `${x[1]} s${x[2] ? " · je Seite " + x[1] / 2 + " s" : ""}` : `${o.parts ? o.parts.length + " × " : ""}${o.reps}-mal${o.words ? "" : ` ${o.hold} s halten`}`; };
    root.innerHTML = `<section class="card pplay">
        <div class="pp-bar"><i id="ppBar"></i></div>
        <span class="small muted" id="ppStep"></span>
        <div class="pp-fig" id="ppFig"></div>
        <h2 id="ppName"></h2><span class="pill" id="ppFocus"></span>
        <div class="pp-time" id="ppTime"></div>
        <p class="pp-pace" id="ppPace" hidden></p>
        <ul class="pp-cues" id="ppCues"></ul>
        <p class="small muted" id="ppNext"></p>
        <div class="btns pp-btns"><button class="btn" id="ppGo">Start</button><button class="btn ghost" id="ppSkip">Überspringen</button><button class="btn ghost" id="ppVoice">${voice ? "Ansage an" : "Ansage aus"}</button></div>
      </section>
      <section class="card"><h3>Ablauf · ${mins(key)} Min.</h3><ol class="pp-list">${list.map((x, k) => `<li><span class="pp-mini">${F.exFig ? F.exFig(keys[k], { size: 64, anim: false }) : ""}</span><span>${esc(x[0])}<br><span class="muted small">${dose(x)} · ${esc(x[3])}</span></span></li>`).join("")}</ol>${r.note ? `<p class="small muted" style="margin:12px 0 0">${esc(r.note)}</p>` : ""}</section>`;
    const show = () => {
      const x = list[i], tr = phase === "trans";
      $("#ppStep", root).textContent = tr ? "Gleich geht's weiter" : `Übung ${i + 1} von ${list.length}`;
      if ($("#ppFig", root).dataset.k !== keys[i]) { $("#ppFig", root).dataset.k = keys[i]; $("#ppFig", root).innerHTML = F.exFig ? F.exFig(keys[i], { size: 240 }) : ""; }
      $("#ppName", root).textContent = x[0]; $("#ppFocus", root).textContent = x[3];
      $("#ppCues", root).innerHTML = x[4].map((c) => `<li>${esc(c)}</li>`).join("");
      $("#ppTime", root).textContent = phase === "ready" ? `${x[1]} s` : `${Math.max(0, Math.ceil(left))}`;
      $("#ppNext", root).textContent = x[2] && phase === "work" ? (left > x[1] / 2 ? "Erste Seite" : "Zweite Seite") : (list[i + 1] ? `Danach: ${list[i + 1][0]}` : "Letzte Übung");
      const pc = phase === "work" ? pace(x) : null, pe = $("#ppPace", root); pe.hidden = !pc;
      if (pc) pe.innerHTML = `${pc.part ? `<span>${esc(pc.part)}</span>` : ""}<b class="${pc.on ? "on" : ""}">${esc(pc.word)}</b><span>${pc.rep} von ${pc.reps}</span>`;
      const done = i + (phase === "work" ? 1 - left / x[1] : 0);
      $("#ppBar", root).style.width = `${(done / list.length) * 100}%`;
      $$(".pp-list li", root).forEach((li, k) => li.classList.toggle("on", k === i));
    };
    let finishing = false;
    const finish = async (early) => {
      clearInterval(timer); timer = null; F.keepAwake?.(false);
      const m = Math.max(1, Math.round((Date.now() - startedAt) / 60000));
      if (!startedAt || finishing) return; finishing = true;
      try { await F.addEntries([{ type: "mobility", ts: isoLocal(), v1: m, source: "manual", meta: { routine: key, name: r.n } }]); } catch (e) { finishing = false; return toast(e.message, "err"); }
      speak(early ? "Gut gemacht." : "Geschafft. Super gemacht!"); F.beep?.(1320, 180);
      root.innerHTML = `<section class="card pdone"><span class="ic">${F.ic("star")}</span><h2>${early ? "Gespeichert" : "Geschafft!"}</h2><p>${esc(r.n)} · ${m} Min.</p>
        <div class="btns"><a class="btn" href="#haltung">Zur Übersicht</a><a class="btn ghost" href="#heute">Heute</a></div></section>`;
    };
    const startEx = () => { phase = "work"; left = list[i][1]; sideSaid = false; beat = ""; speak(`${list[i][0]}. ${list[i][4][0]}`); F.beep?.(880, 120); };
    const tick = () => {
      if (paused) return; left -= 0.25;
      const x = list[i];
      if (phase === "work" && x[2] && !sideSaid && left <= x[1] / 2) { sideSaid = true; speak("Seite wechseln"); F.beep?.(660, 150); }
      if (phase === "work" && x[5] && left > 0) { const p = pace(x), b = p.part + p.rep + p.on; if (beat && b !== beat) { if (p.part && !beat.startsWith(p.part)) speak(p.part); F.beep?.(p.on ? 880 : 587, 90); } beat = b; }
      if (phase === "work" && !x[5] && left <= 3 && left > 2.75) F.beep?.(740, 60);
      if (left <= 0) {
        if (phase === "work") { if (i >= list.length - 1) return finish(false); i++; phase = "trans"; left = TRANS; speak(`Pause. Gleich: ${list[i][0]}`); }
        else startEx();
      }
      show();
    };
    $("#ppGo", root).onclick = () => {
      if (!timer) { if (!startedAt) startedAt = Date.now(); F.keepAwake?.(true); startEx(); timer = setInterval(() => { if (!root.isConnected) { clearInterval(timer); F.keepAwake?.(false); try { speechSynthesis.cancel(); } catch (e) {} return; } tick(); }, 250); $("#ppGo", root).textContent = "Pause"; return show(); }
      paused = !paused; $("#ppGo", root).textContent = paused ? "Weiter" : "Pause"; if (paused) try { speechSynthesis.cancel(); } catch (e) {}
    };
    $("#ppSkip", root).onclick = () => { if (!timer) return; if (i >= list.length - 1) return finish(true); i++; phase = "trans"; left = 2; show(); };
    $("#ppVoice", root).onclick = (ev) => { voice = !voice; try { localStorage.setItem("fitMobVoice", voice ? "1" : "0"); } catch (e) {} ev.target.textContent = voice ? "Ansage an" : "Ansage aus"; if (!voice) try { speechSynthesis.cancel(); } catch (e) {} };
    show();
  }

  /* ---------- Heute: kompakte Karte ---------- */
  F.hook("heute-mid", async (el) => {
    const c = await cfg(); const w = mobIn(weekStart()); if (!c.remind && !w.length) return;
    const t = sumMin(mobIn(today()));
    el.insertAdjacentHTML("beforeend", `<a class="card nnext" href="#haltung/reset"><span class="ic">${F.ic("posture")}</span><span><b>Haltung · ${t ? `${fmt(t)} Min. heute` : "heute noch nichts"}</b><span class="s">Büro-Reset starten · ${mins("reset")} Min.</span></span><span class="muted">›</span></a>`);
  });
})();
