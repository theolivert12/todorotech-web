/* Todorotech Fit – Freunde einladen (Admin) und Apple Health über iPhone-Kurzbefehle */
(() => {
  const F = window.FIT; if (!F) return;
  const { api, esc, toast } = F;
  const $ = (s, r = document) => r.querySelector(s);
  const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const copy = (txt, msg = "Kopiert") => { navigator.clipboard?.writeText(txt).then(() => toast(msg, "ok")).catch(() => {}); };
  const dt = (s) => s ? new Date(s).toLocaleDateString("de-DE", { day: "numeric", month: "short" }) : "";
  const API = location.origin + "/fit/api/?r=ingest";

  /* ---------- Freunde einladen ---------- */
  F.hook("mehr", async (el) => {
    if (!F.state.admin) return;
    let d = { invites: [], accounts: [] };
    try { d = await api("invites"); } catch (e) { return; }
    const open = d.invites.filter((i) => !i.used_at && i.expires > new Date().toISOString());
    el.insertAdjacentHTML("beforeend", `<details class="card" id="c-invite"><summary><span class="sum-l"><span class="ico">${F.icon("target")}</span><span><h3>Freunde einladen</h3><span class="small muted">${d.accounts.length} ${d.accounts.length === 1 ? "Konto" : "Konten"}${open.length ? ` · ${open.length} offene Einladung${open.length > 1 ? "en" : ""}` : ""}</span></span></span></summary>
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
        const msg = `Hey! Hier ist dein Zugang zu meiner Fitness-App 💪\n\n1. Auf dem iPhone in Safari öffnen: ${r.link}\n2. Namen + Passwort festlegen (Code ist schon eingetragen: ${r.code})\n3. Teilen-Symbol → „Zum Home-Bildschirm“\n4. In der App: Menü → „Apple Health / iPhone“ für die Apple-Watch-Daten\n\nDer Code gilt bis ${dt(r.expires)} und nur einmal.`;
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
  F.hook("mehr", async (el) => {
    let info = { last: null, token: false };
    try { info = await api("ios_info"); } catch (e) {}
    const last = info.last;
    const sub = last ? `zuletzt ${new Date(last.at).toLocaleString("de-DE", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })} · ${last.got.length} Werte` : "noch nicht verbunden";
    const fields = [["steps", "Schritte", "Schritte", "Summe, heute"], ["restingHr", "Ruhepuls", "Ruheherzfrequenz", "Durchschnitt, heute"], ["hrv", "HRV", "Herzfrequenzvariabilität", "Durchschnitt, heute"],
      ["sleepH", "Schlaf (Stunden)", "Schlafanalyse", "Dauer, letzte Nacht – optional"], ["weight", "Gewicht", "Gewicht", "letzter Wert – optional"],
      ["exerciseMin", "Trainingsminuten", "Trainingsminuten", "Summe, heute – optional"], ["activeKcal", "Aktive Kalorien", "Aktive Energie", "Summe, heute – optional"],
      ["bpSys", "Blutdruck oben", "Blutdruck systolisch", "optional"], ["bpDia", "Blutdruck unten", "Blutdruck diastolisch", "optional"]];
    el.insertAdjacentHTML(isIOS ? "afterbegin" : "beforeend", `<details class="card" id="c-ios" ${isIOS && !last ? "open" : ""}><summary><span class="sum-l"><span class="ico">${F.icon("heart")}</span><span><h3>Apple Health / Apple Watch</h3><span class="small muted">${sub}</span></span></span></summary>
      <p class="small muted">Apple erlaubt Web-Apps keinen direkten Zugriff auf Health. Die Lösung ist ein <b>Kurzbefehl</b> auf dem iPhone, der einmal am Tag die Werte deiner Apple Watch hierher schickt – automatisch, ohne zusätzliche App. Läufe und Workouts kommen am besten über <b>Strava</b> (Apple Watch → Strava → hier).</p>
      <div class="steps-ios">
        <p><b>1 · Zugangsschlüssel</b><br><span class="small muted">Erzeuge deinen persönlichen Schlüssel. Er ist wie ein Passwort – nicht weitergeben.</span></p>
        <div class="btns"><button class="btn small" id="iosTok">${info.token ? "Neuen Schlüssel erzeugen" : "Schlüssel erzeugen"}</button></div><div id="iosTokOut"></div>
        <p><b>2 · Kurzbefehl anlegen</b><br><span class="small muted">App <b>Kurzbefehle</b> öffnen → <b>+</b> → Name „Fit Sync“. Dann diese Aktionen hinzufügen:</span></p>
        <ol class="small muted" style="padding-left:18px;margin:0 0 6px">
          <li>Für jeden Wert die Aktion <b>„Health-Samples suchen“</b> (bzw. „Gesundheitsdaten suchen“): Typ wählen, <i>Startdatum ist heute</i>, gruppiert nach <i>Tag</i>, Ergebnis wie unten. Mindestens Schritte und Ruhepuls.</li>
          <li>Aktion <b>„Inhalte von URL abrufen“</b>:<br>URL: <code class="tap" data-copy="${esc(API)}">${esc(API)}</code> (antippen = kopieren)<br>Methode: <b>POST</b> · Anfragetext: <b>JSON</b></li>
          <li>Unter <b>Header</b> zwei Einträge: <code>X-Fit</code> = <code>1</code> und <code>X-Fit-Token</code> = dein Schlüssel aus Schritt 1.</li>
          <li>Unter <b>JSON</b> für jeden gesuchten Wert ein Feld (Typ <i>Zahl</i>) mit genau diesem Namen anlegen und die passende Variable einsetzen:</li>
        </ol>
        <div class="list ios-fields">${fields.map(([k, l, h, how]) => `<div class="li"><span><code class="tap" data-copy="${k}">${k}</code> <span class="t">${l}</span><br><span class="s">Health: „${h}“ · ${how}</span></span></div>`).join("")}</div>
        <p><b>3 · Testen</b><br><span class="small muted">Kurzbefehl einmal antippen. Beim ersten Mal fragt das iPhone nach Health-Zugriff → erlauben. Danach erscheint hier „zuletzt …“.</span></p>
        <p><b>4 · Automatisch jeden Tag</b><br><span class="small muted">Kurzbefehle → <b>Automation</b> → <b>+</b> → <b>Tageszeit</b> (z. B. 21:30, täglich) → „Sofort ausführen“ → Kurzbefehl „Fit Sync“ wählen. Gern eine zweite um 8:00 für Schlaf und Ruhepuls.</span></p>
        <p class="small muted">Tipp: Werte vom selben Tag werden überschrieben, nicht doppelt gezählt – der Kurzbefehl darf also beliebig oft laufen.</p>
      </div>
      <details class="sub"><summary class="small">Für Profis: so sieht die Übertragung aus</summary><pre class="small" style="white-space:pre-wrap;font-family:var(--mono);font-size:.72rem">POST ${esc(API)}
X-Fit: 1
X-Fit-Token: fitdev_…
{"date":"2026-12-22","steps":9432,"restingHr":54,"hrv":61,"sleepH":7.4}</pre></details>
      ${isIOS ? `<p class="small muted" style="margin-top:8px"><b>iPhone-Hinweise:</b> Bewegungssensoren fragen beim ersten Training nach Erlaubnis; Bluetooth-Brustgurte funktionieren in Safari nicht (Apple-Einschränkung) – nutze stattdessen die Apple Watch. Benachrichtigungen gibt es, wenn die App über „Zum Home-Bildschirm“ installiert ist (iOS 16.4+).</p>` : ""}
    </details>`);
    const card = $("#c-ios", el);
    card.querySelectorAll("[data-copy]").forEach((c) => c.onclick = () => copy(c.dataset.copy));
    $("#iosTok", card).onclick = async () => {
      if (info.token && !confirm("Neuer Schlüssel – ein bereits eingerichteter Kurzbefehl bzw. die Android-App braucht dann den neuen. Fortfahren?")) return;
      try {
        const r = await api("device_token", {}); info.token = true;
        $("#iosTokOut", card).innerHTML = `<p class="hint">Dein Schlüssel (wird nur jetzt angezeigt – antippen zum Kopieren):<br><input readonly value="${esc(r.token)}" style="font-family:var(--mono);font-size:.74rem;margin-top:6px" id="iosTokF"></p>`;
        $("#iosTokF", card).onclick = (e) => { e.target.select(); copy(e.target.value, "Schlüssel kopiert – jetzt im Kurzbefehl einfügen"); };
      } catch (e) { toast(e.message, "err"); }
    };
  });
})();
