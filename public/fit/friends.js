/* Todorotech Fit – Freunde einladen (Admin) und Apple Health über iPhone-Kurzbefehle */
(() => {
  const F = window.FIT; if (!F) return;
  const { api, esc, toast } = F;
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const copy = (txt, msg = "Kopiert") => { navigator.clipboard?.writeText(txt).then(() => toast(msg, "ok")).catch(() => {}); };
  const dt = (s) => s ? new Date(s).toLocaleDateString("de-DE", { day: "numeric", month: "short" }) : "";

  /* ---------- Freunde einladen ---------- */
  F.hook("freunde", async (el) => {
    if (!F.state.admin) return;
    let d = { invites: [], accounts: [] };
    try { d = await api("invites"); } catch (e) { return; }
    const open = d.invites.filter((i) => !i.used_at && i.expires > new Date().toISOString());
    el.insertAdjacentHTML("beforeend", `<details class="card" id="c-invite" open><summary><span class="sum-l"><span class="ico">${F.ic("users")}</span><span><h3>Freunde einladen</h3><span class="small muted">${d.accounts.length} ${d.accounts.length === 1 ? "Konto" : "Konten"}${open.length ? ` · ${open.length} offene Einladung${open.length > 1 ? "en" : ""}` : ""}</span></span></span></summary>
      <p class="small muted">Jede eingeladene Person bekommt einen eigenen, komplett getrennten Bereich mit eigener Datenbank. Du siehst ihre Daten nicht – sie deine auch nicht. Ein Code gilt 7 Tage und nur einmal.</p>
      <div class="row" style="gap:8px;align-items:end"><label style="flex:1">Für wen? (nur zur Übersicht)<input id="invNote" placeholder="z. B. Max" maxlength="40"></label><button class="btn small" id="invNew">Code erzeugen</button></div>
      <div id="invOut"></div>
      ${d.invites.length ? `<h4 style="margin:14px 0 6px">Einladungen</h4><div class="list">${d.invites.map((i) => `<div class="li"><span><span class="t">${esc(i.note || "Einladung")}</span><br><span class="s">${i.used_at ? `eingelöst von <b>${esc(i.used_by || "?")}</b> am ${dt(i.used_at)}` : i.expires < new Date().toISOString() ? "abgelaufen" : `offen bis ${dt(i.expires)}`}</span></span>${i.used_at ? "" : `<button class="x" data-invdel="${i.id}" aria-label="Einladung löschen">✕</button>`}</div>`).join("")}</div>` : ""}
      <h4 style="margin:14px 0 6px">Konten</h4><div class="list">${d.accounts.map((a) => `<div class="li"><span><span class="t">${esc(a.name)}${a.admin ? " · Admin" : ""}</span><br><span class="s">seit ${dt(a.created)}</span></span>${a.admin ? "" : `<label class="small" style="display:flex;gap:6px;align-items:center;margin-right:8px;white-space:nowrap"><input type="checkbox" data-flav="${a.id}" ${a.flavor === "sevener" ? "checked" : ""} style="width:auto">Sevener-Sprüche</label><button class="x" data-accdel="${a.id}" data-n="${esc(a.name)}" aria-label="Konto löschen">✕</button>`}</div>`).join("")}</div>
    </details>`);
    const card = $("#c-invite", el);
    $("#invNew", card).onclick = async () => {
      try {
        const r = await api("invite", { note: $("#invNote", card).value });
        const msg = `Hey! Hier ist dein Zugang zu meiner Fitness-App 💪\n\n1. Auf dem iPhone in Safari öffnen: ${r.link}\n2. Namen + Passwort festlegen (Code ist schon eingetragen: ${r.code})\n3. Teilen-Symbol → „Zum Home-Bildschirm“\n4. In der App: Menü → „Geräte verbinden“ für die Apple-Watch-Daten\n\nDer Code gilt bis ${dt(r.expires)} und nur einmal.`;
        $("#invOut", card).innerHTML = `<div class="hint" style="margin-top:10px"><b>Einladungscode</b> (wird nur jetzt angezeigt):
          <div class="invcode" id="invCode">${esc(r.code)}</div>
          <div class="btns"><button class="btn small" id="invShare">Per WhatsApp &amp; Co. senden</button><button class="btn ghost small" id="invCopy">Nachricht kopieren</button></div></div>`;
        $("#invCode", card).onclick = () => copy(r.code, "Code kopiert");
        $("#invCopy", card).onclick = () => copy(msg, "Nachricht kopiert");
        $("#invShare", card).onclick = async () => { if (navigator.share) { try { await navigator.share({ title: "Todorotech Fit – Einladung", text: msg }); } catch (e) {} } else copy(msg, "Nachricht kopiert"); };
      } catch (e) { toast(e.message, "err"); }
    };
    card.querySelectorAll("[data-invdel]").forEach((b) => b.onclick = async () => { await api("invite_delete", { id: +b.dataset.invdel }); F.render(); });
    card.querySelectorAll("[data-flav]").forEach((c) => c.onchange = async () => { try { await api("account_flavor", { id: +c.dataset.flav, flavor: c.checked ? "sevener" : null }); toast(c.checked ? "Sevener-Sprüche an 😄" : "Normale Sprüche", "ok"); } catch (e) { toast(e.message, "err"); } });
    card.querySelectorAll("[data-accdel]").forEach((b) => b.onclick = async () => {
      if (!confirm(`Konto „${b.dataset.n}“ mit allen Daten endgültig löschen?`)) return;
      try { await api("account_delete", { id: +b.dataset.accdel }); toast("Konto gelöscht", "ok"); F.render(); } catch (e) { toast(e.message, "err"); }
    });
  });

  /* ---------- Apple Health / iPhone ---------- */
  F.hook("geraete", async (el) => {
    let info = { last: null, token: false };
    try { info = await api("ios_info"); } catch (e) {}
    const last = info.last;
    const sub = last ? `✓ verbunden · zuletzt ${new Date(last.at).toLocaleString("de-DE", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}` : "noch nicht verbunden";
    let mode = "sc";
    if (isIOS) el.style.cssText = "display:grid;order:-1"; // am iPhone zuerst
    el.insertAdjacentHTML("beforeend", `<details class="card" id="c-ios" ${isIOS && !last ? "open" : ""}><summary><span class="sum-l"><span class="ico">${F.icon("heart")}</span><span><h3>Apple Health / Apple Watch</h3><span class="small muted">${sub}</span></span></span></summary>
      <div class="seg eq" id="iosSeg" style="margin:12px 0 10px"><button data-mode="sc" class="on">Automatisch</button><button data-mode="exp">Datei-Import</button><button data-mode="app">App (Abo)</button></div>
      <div id="iosExp" hidden>
        <p class="small muted" style="margin:0 0 8px">Kostenlos, ohne Zusatz-App. Am besten einmal pro Woche – bereits importierte Tage werden nur aktualisiert, nicht doppelt gezählt.</p>
        <div class="ios-step"><span class="ios-n">1</span><div>iPhone: App <b>Health</b> → oben rechts dein <b>Profilbild</b> → ganz unten <b>„Alle Gesundheitsdaten exportieren“</b> → <b>Exportieren</b>. Dauert je nach Datenmenge ein bis zwei Minuten.</div></div>
        <div class="ios-step"><span class="ios-n">2</span><div>Im Teilen-Menü <b>„In Dateien sichern“</b> wählen (oder direkt hier unten auswählen, wenn du die App am iPhone offen hast).</div></div>
        <div class="ios-step"><span class="ios-n">3</span><div><b>Datei „Export.zip“ hier auswählen:</b>
          <div class="row" style="gap:8px;margin-top:8px;align-items:center;flex-wrap:wrap"><select id="iosSince" style="width:auto"><option value="90">letzte 3 Monate</option><option value="365" selected>letztes Jahr</option></select>
          <label class="btn small" style="cursor:pointer">Datei wählen<input type="file" id="iosFile" accept=".zip,.xml,application/zip,text/xml" hidden></label></div>
          <div id="iosProg" class="small muted" style="margin-top:8px"></div></div></div>
        <p class="small muted" style="margin:8px 0 0">Die Datei wird nur auf deinem Gerät ausgewertet. Übertragen werden nur Tageswerte: Schritte, Ruhepuls, HRV, Schlaf, Gewicht, Blutdruck${"\u00A0"}– und Workouts, falls kein Strava verbunden ist.</p>
      </div>
      <div id="iosLink"><div class="ios-step"><span class="ios-n">1</span><div><b>Deinen persönlichen Link holen</b>
        <div class="btns" style="margin-top:8px"><button class="btn small" id="iosTok">${info.token ? "Neuen Link erzeugen" : "Link erzeugen"}</button></div><div id="iosOut"></div>
        <p class="small muted" style="margin:6px 0 0">Der Link ist wie ein Passwort – nicht weitergeben.</p></div></div></div>
      <div id="iosApp" hidden>
        <div class="ios-step"><span class="ios-n">2</span><div><b>App laden:</b> <a href="https://apps.apple.com/app/id1115567069" target="_blank" rel="noopener">„Health Auto Export“</a> installieren, öffnen, Health-Zugriff erlauben (alles an).</div></div>
        <div class="ios-step"><span class="ios-n">3</span><div><b>Automations</b> (unten) → <b>+</b> → Typ <b>REST API</b> → bei <b>URL</b> deinen Link einfügen.</div></div>
        <div class="ios-step"><span class="ios-n">4</span><div><b>Health Metrics</b> auswählen: Schritte, Ruhepuls, Herzfrequenzvariabilität, Schlafanalyse, Gewicht${"\u00A0"}– <b>Export Format: JSON</b>, <b>Summarize Data: an</b>, Zeitraum <b>Tag</b>.</div></div>
        <div class="ios-step"><span class="ios-n">5</span><div>Automation <b>einschalten</b> und einmal <b>„Manual Export“</b> antippen. Fertig – hier steht dann „✓ verbunden“.</div></div>
        <p class="small muted" style="margin:8px 0 0">Automatische Übertragung braucht dort das Premium-Abo (7 Tage gratis testbar). Läufe kommen weiter über Strava${"\u00A0"}– ohne Strava übernimmt die App auch Workouts.</p>
      </div>
      <div id="iosSc">
        <p class="small muted" style="margin:0 0 8px">Nur 2 Bausteine, einmal 5 Minuten – danach läuft es von allein. Die Begriffe unten heißen genau so auf dem iPhone.</p>
        <div class="ios-step"><span class="ios-n">2</span><div><b>Kurzbefehl anlegen</b>
          <ol class="ios-sub"><li>App <b>Kurzbefehle</b> öffnen → oben rechts <b>+</b>.</li>
          <li>Unten ins Suchfeld <b>Health</b> tippen → <b>„Health-Messungen suchen“</b> antippen.</li>
          <li>Im Baustein auf das blaue <b>Typ</b> tippen → <b>Schritte</b>. Dann <b>„Filter hinzufügen“</b> → <b>Startdatum</b> → <b>ist heute</b>.</li>
          <li>Darunter <b>„Gruppieren nach“</b> → <b>Tag</b>.</li></ol></div></div>
        <div class="ios-step"><span class="ios-n">3</span><div><b>An die App schicken</b>
          <ol class="ios-sub"><li>Wieder ins Suchfeld: <b>URL</b> → <b>„Inhalte von URL abrufen“</b> antippen.</li>
          <li>Auf das blaue <b>URL</b> tippen und deinen Link aus Schritt 1 einfügen.</li>
          <li>Auf <b>›</b> (mehr anzeigen) tippen: <b>Methode</b> → <b>POST</b>. <b>Haupttext anfordern</b> → <b>JSON</b>.</li>
          <li><b>„Neues Feld hinzufügen“</b> → <b>Nummer</b>. Links (Schlüssel): <code class="tap" data-copy="steps">steps</code> · rechts (Wert): lange drücken → <b>Variable auswählen</b> → <b>Health-Messungen</b>.</li></ol></div></div>
        <div class="ios-step"><span class="ios-n">4</span><div><b>Testen</b>: unten rechts <b>▶︎</b>. Health-Zugriff <b>erlauben</b>. Dann hier „Verbindung prüfen“ – es sollte „✓ verbunden“ stehen.</div></div>
        <div class="ios-step"><span class="ios-n">5</span><div><b>Automatisch machen</b>
          <ol class="ios-sub"><li>Unten <b>Automation</b> → <b>+</b> (oder „Neue Automation“).</li>
          <li><b>App</b> → <b>Auswählen</b> → z.&nbsp;B. <b>WhatsApp</b> → <b>Wird geöffnet</b>.</li>
          <li><b>Sofort ausführen</b> wählen → <b>Weiter</b> → deinen Kurzbefehl antippen. Fertig.</li></ol>
          <p class="small muted" style="margin:6px 0 0">Bei jedem WhatsApp-Öffnen gehen die Schritte still rüber. Eine feste Uhrzeit klappt oft nicht, weil iOS bei gesperrtem iPhone keine Health-Daten herausgibt.</p></div></div>
        <details class="small" style="margin-top:8px"><summary class="muted">Optional: Ruhepuls auch übertragen</summary>
          <p class="muted" style="margin:6px 0 0">In Schritt 2 einen zweiten Baustein „Health-Messungen suchen“ mit Typ <b>Ruheherzfrequenz</b> hinzufügen. In Schritt 3 ein zweites Feld <b>Nummer</b>: <code class="tap" data-copy="restingHr">restingHr</code> → Variable <b>Health-Messungen</b> (die zweite). Ebenso möglich: <code>hrv</code>, <code>sleepH</code>, <code>weight</code>.</p></details>
      </div>
      <div class="btns" id="iosChkW" style="margin-top:12px"><button class="btn ghost small" id="iosChk">Verbindung prüfen</button></div>
      ${isIOS ? `<p class="small muted" style="margin-top:8px">iPhone-Hinweise: Bluetooth-Brustgurte gehen in Safari nicht (Apple-Einschränkung) – nimm die Apple Watch. Benachrichtigungen gibt es nur, wenn die App über „Teilen → Zum Home-Bildschirm“ installiert ist.</p>` : ""}
    </details>`);
    const card = $("#c-ios", el);
    $$("#iosSeg button", card).forEach((b) => b.onclick = () => { mode = b.dataset.mode; $$("#iosSeg button", card).forEach((x) => x.classList.toggle("on", x === b)); $("#iosApp", card).hidden = mode !== "app"; $("#iosSc", card).hidden = mode !== "sc"; $("#iosExp", card).hidden = mode !== "exp"; $("#iosLink", card).hidden = $("#iosChkW", card).hidden = mode === "exp"; });
    const prog = $("#iosProg", card);
    $("#iosFile", card).onchange = async (e) => {
      const file = e.target.files[0]; e.target.value = ""; if (!file) return;
      if (!F.appleImport) return toast("Import nicht geladen – Seite neu laden.", "err");
      const since = F.addDays(F.today(), -(+$("#iosSince", card).value));
      const mb = (file.size / 1048576).toFixed(0);
      prog.innerHTML = `Lese ${esc(file.name)} (${mb} MB)…`;
      try {
        const r = await F.appleImport(file, since, (p) => { prog.innerHTML = p.upload != null ? `Speichere ${p.days} Tage…` : `Lese… ${Math.round(p.pct * 100)} % · ${p.days} Tage · ${p.workouts} Workouts gefunden`; });
        prog.innerHTML = `<b>Fertig:</b> ${r.days} Tage (${F.dateDE ? F.dateDE(r.from) : r.from} – ${F.dateDE ? F.dateDE(r.to) : r.to})${r.workouts ? `, ${r.workouts} Workouts` : ""} · ${r.saved} neu, ${r.updated} aktualisiert.`;
        toast("Apple-Health-Daten importiert", "ok");
      } catch (err) { prog.innerHTML = ""; toast(err.message || "Import fehlgeschlagen", "err"); }
    };
    card.querySelectorAll("[data-copy]").forEach((c) => c.onclick = () => copy(c.dataset.copy));
    $("#iosTok", card).onclick = async () => {
      if (info.token && !confirm("Neuer Link – der alte funktioniert dann nicht mehr. Fortfahren?")) return;
      try {
        const r = await api("ios_token", {}); info.token = true;
        $("#iosOut", card).innerHTML = `<div class="hint" style="margin-top:8px"><input readonly value="${esc(r.url)}" id="iosUrl" style="font-family:var(--mono);font-size:.7rem">
          <div class="btns" style="margin-top:8px"><button class="btn small" id="iosCopy">Link kopieren</button>${navigator.share ? `<button class="btn ghost small" id="iosShare">Teilen…</button>` : ""}</div></div>`;
        $("#iosCopy", card).onclick = () => copy(r.url, "Link kopiert – jetzt in der App einfügen");
        $("#iosUrl", card).onclick = (e) => e.target.select();
        $("#iosShare", card) && ($("#iosShare", card).onclick = () => navigator.share({ text: r.url }).catch(() => {}));
      } catch (e) { toast(e.message, "err"); }
    };
    $("#iosChk", card).onclick = async () => { const i = await api("ios_info").catch(() => ({}));
      toast(i.last ? `✓ Verbunden – zuletzt ${new Date(i.last.at).toLocaleString("de-DE")} (${(i.last.got || []).join(", ")})` : "Noch keine Daten angekommen. Schritt 5 (Manual Export) schon gemacht?", i.last ? "ok" : "err"); };
  });
})();
