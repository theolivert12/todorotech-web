/* Todorotech Fit – Benachrichtigungen an einem Ort: alles an/aus, Ruhezeit, je Rubrik und je Nachricht.
   Wo ein Bereich schon eigene Einstellungen hat (Coach, Fasten, Ernährung, Haltung, Wochenbericht, Erinnerungen),
   schreibt der Schalter direkt dorthin – es gibt also nur eine Wahrheit. Der Rest liegt im Speicher „notify“,
   den der Server vor jedem Versand prüft (notify_allowed). */
(() => {
  const F = window.FIT; if (!F) return;
  const { api, esc, toast } = F;
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const ic = (n) => (F.ic ? F.ic(n) : "");
  const tg = (id, on, dis) => `<label class="tg"><input type="checkbox" data-t="${id}" ${on ? "checked" : ""} ${dis ? "disabled" : ""}><i></i></label>`;
  const row = (id, title, sub, on, dis) => `<div class="nrow${dis ? " dis" : ""}"><span><b>${title}</b>${sub ? `<span class="small muted">${sub}</span>` : ""}</span>${tg(id, on, dis)}</div>`;

  F.ROUTES.benachrichtigungen = { tab: "einstellungen", title: () => "Benachrichtigungen", render: async (root) => {
    root.innerHTML = `<div class="small muted" style="padding:8px">Lade…</div>`;
    const kv = await F.kv(); const pk = await api("push_key").catch(() => ({}));
    const n = { all: true, cat: {}, off: [], quiet: { on: false, from: "22:00", to: "07:00" }, ...(kv.notify || {}) }; n.cat = n.cat || {}; n.off = n.off || []; n.quiet = { on: false, from: "22:00", to: "07:00", ...(n.quiet || {}) };
    const coach = { enabled: true, ...(kv.coach || {}) }, fast = kv.fasting || {}, fr = { open: true, closeSoon: true, close: false, goal: true, milestones: true, ...(fast.remind || {}) };
    const nut = kv.nutrition, pos = kv.posture || {}, rep = { push: true, ...(kv.report || {}) }, prof = kv.profile?.notify || {};
    const cat = (k) => n.cat[k] !== false, sub = (k) => !n.off.includes(k);
    const perm = "Notification" in window ? Notification.permission : "unsupported";
    const devOk = perm === "granted" && pk.count;
    const groups = [
      ["coach", "pulse", "Coach & Tagesziele", "Meldet sich nur, wenn heute noch etwas fehlt", coach.enabled !== false, "#einstellungen/c-coach", [
        ["coach-morning", "Morgens: Gewicht", "", sub("coach-morning")], ["coach-evening", "Abends: Liegestütze & Serie", "", sub("coach-evening")],
        ["coach-late", "Später Aufruf (21 Uhr)", "nur wenn noch etwas fehlt", sub("coach-late")], ["coach-mood", "Stimmungs-Check-in", "", sub("coach-mood")]]],
      ["supps", "pill", "Supplements", "Zu den Zeiten deiner Gruppen", cat("supps"), "#supps"],
      ["fasting", "timer", "Fasten", fast.active ? "Fasten-Tracker ist aktiv" : "Fasten-Tracker ist aus", cat("fasting"), "#fasten", fast.active ? [
        ["f:open", "Essensfenster öffnet", "", fr.open], ["f:closeSoon", "30 Min. vor Fensterende", "", fr.closeSoon], ["f:close", "Fastenzeit beginnt", "", fr.close],
        ["f:goal", "Fastenziel erreicht", "", fr.goal], ["f:milestones", "Meilensteine & Rekorde", "3, 6, 12, 18 … Stunden", fr.milestones !== false]] : null],
      ["nutrition", "utensils", "Ernährungsplan", nut?.active ? "zu jeder geplanten Mahlzeit" : "kein Ernährungsplan aktiv", !!(nut?.active && nut.remind), "#ernaehrung", null, !nut?.active],
      ["posture", "posture", "Haltung im Büro", pos.remind ? `${esc(pos.from || "09:00")}–${esc(pos.to || "17:00")} Uhr, alle ${pos.every || 60} Min.` : "Zeiten unter Haltung & Mobilität", !!pos.remind, "#haltung"],
      ["events", "flag", "Wettbewerbe", "", cat("events"), "#wettbewerbe", [
        ["ev-invite", "Einladungen zu neuen Wettbewerben", "", sub("ev-invite")], ["ev-join", "Jemand macht bei deinem mit", "", sub("ev-join")],
        ["ev-overtake", "Du wurdest überholt", "höchstens alle 2 Stunden", sub("ev-overtake")], ["ev-result", "Ergebnis am Ende", "", sub("ev-result")]]],
      ["crew", "users", "Kumpels", "", cat("crew"), "#ansporn", [
        ["crew-done", "Jemand hat heute trainiert", "je Person höchstens einmal am Tag", sub("crew-done")], ["crew-got", "Du wirst angefeuert", "", sub("crew-got")], ["crew-invite", "Einladungen", "", sub("crew-invite")]]],
      ["report", "chart", "Wochenbericht", "montags ab 7 Uhr", rep.push !== false, null],
      ["reminders", "calendar", "Erinnerungen", "Morgenmessung, Trainingsplan, Wiegen, Blutdruck-Protokoll", cat("reminders"), null, [
        ["p:morning", `Morgenmessung (Puls/HRV) <input type="time" id="nMt" value="${esc(prof.morningTime || "07:00")}">`, "", !!prof.morning], ["p:plans", "Trainingsplan-Tage", "", prof.plans !== false],
        ["p:weekly", "Sonntags: Wochenbericht ansehen", "19 Uhr", prof.weekly !== false], ["p:weigh", "Montags wiegen", "", !!prof.weigh]]],
    ];
    root.innerHTML = `
      <section class="card nmaster">
        <div class="nrow"><span><b>Benachrichtigungen</b><span class="small muted">${devOk ? `auf ${pk.count} Gerät(en) eingerichtet` : perm === "denied" ? "im Browser/Handy blockiert – in den App-Einstellungen erlauben" : perm === "unsupported" ? "hier nicht möglich – App über „Zum Home-Bildschirm“ installieren" : "auf diesem Gerät noch nicht erlaubt"}</span></span>${tg("all", n.all !== false)}</div>
        <div class="btns">${!devOk && perm !== "denied" && perm !== "unsupported" ? `<button class="btn" id="nOn">Auf diesem Gerät erlauben</button>` : ""}${devOk ? `<button class="btn ghost small" id="nTest">Test senden</button>` : ""}</div>
        <div class="nrow qrow"><span><b>Ruhezeit</b><span class="small muted">in dieser Zeit kommt nichts</span></span><span class="nq"><input type="time" id="qF" value="${esc(n.quiet.from)}"><span>–</span><input type="time" id="qT" value="${esc(n.quiet.to)}">${tg("quiet", n.quiet.on)}</span></div>
      </section>
      <div class="sgrp-b ngroups ${n.all === false ? "muted-all" : ""}">${groups.map(([k, i, t, s, on, link, subs, dis]) => `<section class="card ngrp" data-g="${k}">
        <div class="nrow head"><span class="ico">${ic(i)}</span><span><b>${t}</b>${s ? `<span class="small muted">${s}</span>` : ""}</span>${tg("c:" + k, on, dis)}</div>
        ${subs || link ? `<div class="nfoot">${subs ? `<details><summary>Einzeln wählen</summary><div class="nsubs ${on ? "" : "off"}">${subs.map(([id, tt, ss, o]) => row(id, tt, ss, o)).join("")}</div></details>` : ""}${link ? `<a href="${link}">${dis ? "Einrichten" : ["events", "crew"].includes(k) ? "Öffnen" : "Zeiten"} ›</a>` : ""}</div>` : ""}
      </section>`).join("")}</div>
      <div data-hook="notify"></div>
      <p class="small muted">Gilt für dein Konto auf allen Geräten. Einzelne Benachrichtigungen lassen sich auch direkt am Handy über die App-Einstellungen stummschalten.</p>`;

    const save = async (k, v) => { try { await F.kvSet(k, v); } catch (e) { toast(e.message, "err"); } };
    const setN = (fn) => { fn(n); return save("notify", n); };
    $$("[data-t]", root).forEach((inp) => inp.onchange = async () => {
      const id = inp.dataset.t, on = inp.checked;
      if (id === "all") { await setN((x) => (x.all = on)); $(".ngroups", root).classList.toggle("muted-all", !on); return toast(on ? "Benachrichtigungen an" : "Alle Benachrichtigungen stumm", "ok"); }
      if (id === "quiet") return setN((x) => (x.quiet = { from: $("#qF", root).value, to: $("#qT", root).value, on }));
      if (id.startsWith("c:")) {
        const k = id.slice(2); inp.closest(".ngrp").querySelector(".nsubs")?.classList.toggle("off", !on);
        if (k === "coach") return save("coach", { ...coach, enabled: on });
        if (k === "nutrition") return save("nutrition", { ...nut, remind: on });
        if (k === "posture") return save("posture", { from: "09:00", to: "17:00", every: 60, days: [1, 2, 3, 4, 5], ...pos, remind: on });
        if (k === "report") return save("report", { ...rep, ...((await F.kv()).report || {}), push: on });
        return setN((x) => (x.cat[k] = on));
      }
      if (id.startsWith("f:")) { fr[id.slice(2)] = on; return save("fasting", { ...fast, remind: fr }); }
      if (id.startsWith("p:")) { prof[id.slice(2)] = on; await save("profile", { ...(kv.profile || {}), notify: { ...prof, morningTime: $("#nMt", root)?.value || "07:00" } }); return F.syncReminders?.(); }
      return setN((x) => { x.off = x.off.filter((t) => t !== id); if (!on) x.off.push(id); });
    });
    ["#qF", "#qT"].forEach((s) => $(s, root).onchange = () => setN((x) => (x.quiet = { ...x.quiet, from: $("#qF", root).value, to: $("#qT", root).value })));
    $("#nMt", root) && ($("#nMt", root).onchange = async () => { prof.morningTime = $("#nMt", root).value; await save("profile", { ...(kv.profile || {}), notify: prof }); F.syncReminders?.(); });
    $("#nMt", root)?.addEventListener("click", (e) => e.stopPropagation());
    $("#nOn", root) && ($("#nOn", root).onclick = async () => { try { await F.enablePush(); await F.syncReminders?.(); await api("push_test", {}); toast("Benachrichtigungen aktiv ✓", "ok"); F.render(); } catch (e) { toast(e.message, "err"); } });
    $("#nTest", root) && ($("#nTest", root).onclick = async () => { const r = await api("push_test", {}); toast(r.results.every((c) => c >= 200 && c < 300) ? "Test gesendet ✓" : "Fehler: " + r.results.join(", "), "ok"); });
  } };
})();
