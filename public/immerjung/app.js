/* Immerjung – Grundgerüst: Daten, Speichern, Navigation, Anmeldung, Seite „Heute“ */
(() => {
  const $ = (s, r = document) => r.querySelector(s), app = $("#app"), { ic } = B;
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const p2 = (n) => String(n).padStart(2, "0");
  const iso = (d = new Date()) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}T${p2(d.getHours())}:${p2(d.getMinutes())}:${p2(d.getSeconds())}`;
  const day = (o = 0, from) => { const d = from ? new Date(from + "T12:00:00") : new Date(); d.setDate(d.getDate() + o); return iso(d).slice(0, 10); };
  const num = (n, k = 0) => Number(n).toLocaleString("de-DE", { maximumFractionDigits: k, minimumFractionDigits: 0 });
  const dt = (s, o) => new Date(s.length === 10 ? s + "T12:00:00" : s).toLocaleDateString("de-DE", o);
  const when = (s) => { const d = s.slice(0, 10); return d === day() ? `heute, ${s.slice(11, 16)} Uhr` : d === day(-1) ? `gestern, ${s.slice(11, 16)} Uhr` : `${dt(s, { weekday: "short", day: "numeric", month: "long" })}`; };
  const rid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2)).replace(/-/g, "").slice(0, 20);
  const store = { get(k, d) { try { const v = localStorage.getItem("ij." + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { const w = () => localStorage.setItem("ij." + k, JSON.stringify(v)); try { w(); } catch (e) { if (k === "queue") try { localStorage.removeItem("ij.data"); w(); } catch (x) {} } }, del(k) { try { localStorage.removeItem("ij." + k); } catch (e) {} } };

  const S = { d: null, off: false };
  const V = {}, A = {}; // Seiten und Knopf-Aktionen
  const SLOT = { morgens: "am Morgen", mittags: "am Mittag", abends: "am Abend", nachts: "zur Nacht" };

  /* ---------- Server ---------- */
  class NetErr extends Error {}
  async function api(r, body, opt = {}) {
    let res; const c = new AbortController(), t = setTimeout(() => c.abort(), opt.wait || 15000);
    try {
      res = await fetch("api/?r=" + r, { method: body === undefined ? "GET" : "POST", credentials: "same-origin", keepalive: !!opt.bleibt, signal: c.signal, headers: body === undefined ? {} : { "Content-Type": opt.type || "application/json", "X-IJ": "1" }, body: body === undefined ? undefined : opt.type ? body : JSON.stringify(body) });
    } catch (e) { throw new NetErr("Keine Verbindung zum Internet."); } finally { clearTimeout(t); }
    let j; try { j = await res.json(); } catch (e) { throw new NetErr("Der Server antwortet gerade nicht."); }
    if (res.status === 401) { S.d = null; store.del("data"); go("anmelden"); throw new Error(j.error || "Bitte anmelden."); }
    if (res.status >= 500) throw new NetErr("Der Server hat gerade ein Problem.");
    if (!res.ok) throw new Error(j.error || "Das hat nicht geklappt.");
    return j;
  }
  const me = () => S.d?.people.find((p) => p.id === S.d.me.id);
  const partner = () => S.d?.people.find((p) => p.id !== S.d.me.id);
  const isKid = () => S.d?.me.role === "kind";

  /* Einträge: sofort sichtbar, landen in der Warteschlange und werden mit fester Kennung (ext_id) gesendet. Doppeltes Senden zählt nie doppelt. */
  const queue = () => store.get("queue", []);
  const put = (list) => { const m = me(); if (!m) return; for (const e of list) { m.entries = m.entries.filter((x) => x.ext_id !== e.ext_id); m.entries.unshift({ ...e }); } m.entries.sort((a, b) => (a.ts < b.ts ? 1 : -1)); };
  const unterwegs = new Map(); // ext_id => laufendes Senden
  const raus = (items) => store.set("queue", queue().filter((q) => !items.includes(JSON.stringify(q))));
  /** Erst auf dem Handy sichern, dann senden: So geht nichts verloren, wenn die App gleich nach dem Antippen geschlossen wird. */
  async function save(items, msg) {
    items = [].concat(items).map((e) => ({ ts: iso(), source: "app", ext_id: `${e.type}:${rid()}`, ...e }));
    const ids = items.map((i) => i.ext_id), txt = items.map((i) => JSON.stringify(i)); store.set("queue", [...queue().filter((q) => !ids.includes(q.ext_id)), ...items]);
    const p = api("entries", { items }, { bleibt: txt.join("").length < 5e4 }); ids.forEach((i) => unterwegs.set(i, p));
    try { await p; raus(txt); if (msg) toast(msg); }
    catch (e) {
      if (!(e instanceof NetErr)) { raus(txt); throw e; }
      S.off = true; toast("Gespeichert. Wird gesendet, sobald du Internet hast.");
    } finally { ids.forEach((i) => { if (unterwegs.get(i) === p) unterwegs.delete(i); }); }
    put(items); if (!S.off) await load(true); return items;
  }
  let flushing = null;
  const flush = () => (flushing ||= (async () => {
    const l = queue().filter((q) => !unterwegs.has(q.ext_id)); if (!l.length) return; const txt = l.map((i) => JSON.stringify(i));
    try { await api("entries", { items: l }); } catch (e) { if (e instanceof NetErr || !S.d) throw e; } // vom Server abgelehnt: nicht ewig wiederholen
    raus(txt);
  })().finally(() => { flushing = null; }));
  async function remove(e) { await unterwegs.get(e.ext_id)?.catch(() => {}); store.set("queue", queue().filter((q) => q.ext_id !== e.ext_id)); await api("entry_delete", { ext_id: e.ext_id }); await load(true); }
  async function setKv(k, v, id) { await api("kv", id ? { k, v, id } : { k, v }); if (!id && me()) me().kv[k] = v; await load(true); }

  let seq = 0;
  async function load(quiet) {
    const n = ++seq;
    try { await flush(); const d = await api("data"); if (n !== seq) return; S.d = d; S.off = false; S.at = Date.now(); store.set("data", S.d); put(queue()); }
    catch (e) { if (!(e instanceof NetErr)) throw e; S.off = true; if (!S.d) { S.d = store.get("data", null); if (S.d) put(queue()); } if (!S.d && !quiet) throw e; }
  }

  /* ---------- Rückmeldung ---------- */
  let tt; function toast(m, bad) { const t = $("#toast"); t.textContent = m; t.className = "on" + (bad ? " bad" : ""); clearTimeout(tt); tt = setTimeout(() => { t.className = ""; }, bad ? 5500 : 3200); if (navigator.vibrate) navigator.vibrate(bad ? [60, 60, 60] : 35); }
  /** Nachfrage in großer Schrift. Liefert den Wert des gewählten Knopfs oder null. */
  function ask(title, text, buttons) {
    const d = $("#dlg"); d.innerHTML = `<div class="col"><h2>${esc(title)}</h2>${text ? `<p>${text}</p>` : ""}${buttons.map(([v, l, c]) => `<button class="btn ${c || ""}" value="${esc(v)}">${esc(l)}</button>`).join("")}</div>`;
    return new Promise((ok) => { d.onclick = (e) => { const b = e.target.closest("button"); if (b) d.close(b.value); else if (e.target === d) d.close(""); }; d.onclose = () => ok(d.returnValue || null); d.returnValue = ""; d.showModal(); });
  }

  /* ---------- Navigation ---------- */
  const TABS = [["heute", "home", "Heute"], ["bewegen", "walk", "Bewegen"], ["familie", "heart", "Familie"], ["vorsorge", "shield", "Vorsorge"]];
  const KTABS = [["heute", "eye", "Überblick"], ["aktivitaet", "uhr", "Aktivität"], ["gruss", "pen", "Schreiben"], ["geschichten", "mic", "Erzählt"], ["einrichten", "gear", "Einrichten"]];
  const go = (h) => { if (location.hash === "#" + h) render(); else location.hash = h; };
  let cur = null;
  function render(keep) {
    const [n, ...rest] = decodeURIComponent(location.hash.slice(1)).split("/"), arg = rest.join("/");
    let name = n || "heute";
    if (!S.d && !["anmelden", "start", "einrichtung"].includes(name)) name = "anmelden";
    if (S.d && ["anmelden", "einrichtung"].includes(name)) name = "heute";
    if (S.d && !isKid() && name !== "start" && name !== "willkommen" && !me().kv.start) name = "willkommen";
    if (isKid() && V["kind_" + name]) name = "kind_" + name;
    if (!V[name] || (isKid() && !V[name].kid)) name = isKid() ? "kind_heute" : "heute";
    const y = keep ? scrollY : 0; if (cur?.leave && !keep) cur.leave();
    const v = V[name](arg); cur = { ...v, name };
    document.documentElement.classList.toggle("kid", isKid()); // kompakte Ansicht für das Kind
    const tabs = $("#tabs"), show = !!S.d && !v.bare; tabs.hidden = !show; document.body.classList.toggle("notabs", !show);
    app.innerHTML = (v.title ? `<header class="hd">${v.back ? `<a class="ib bk" href="#${v.back}" aria-label="Zurück">${ic("back", 34, 2.5)}</a>` : ""}<h1>${esc(v.title)}</h1>${v.right || ""}</header>` : "") + (S.off && S.d ? `<p class="off">Gerade ohne Internet. Eintragen geht trotzdem.</p>` : "") + v.html;
    if (show) {
      const T = isKid() ? KTABS : TABS, act = v.tab || "heute", nw = (S.d.messages || []).filter((m) => m.to_uid === S.d.me.id && !m.heart && m.id > store.get("gelesen", 0)).length;
      tabs.innerHTML = T.map(([h, i, l]) => `<a href="#${h}"${h === act ? ' aria-current="page"' : ""}>${ic(i, 30, h === act ? 2.8 : 2)}${l}${(h === "familie" || (isKid() && h === "gruss")) && nw ? `<span class="bdg" aria-label="${nw} neu">${nw}</span>` : ""}</a>`).join("");
    }
    if (v.on) v.on(app); scrollTo(0, y);
  }
  addEventListener("hashchange", () => render());
  document.addEventListener("click", async (ev) => {
    const b = ev.target.closest("[data-a]"); if (!b || b.dataset.busy) return; ev.preventDefault();
    b.dataset.busy = 1; const dis = "disabled" in b && !b.closest(".pad"); if (dis) b.disabled = true; // gegen doppeltes Tippen
    try { await A[b.dataset.a](b.dataset, b); } catch (e) { toast(e.message || "Das hat nicht geklappt.", true); }
    finally { delete b.dataset.busy; if (dis) b.disabled = false; }
  });
  const formData = (f) => Object.fromEntries(new FormData(f).entries());

  /* ---------- Anmeldung ---------- */
  V.anmelden = () => ({ bare: true, title: "Immerjung", html: S.setup ? V.einrichtung().html : `
    <p>Du hast einen persönlichen Link bekommen? Dann tippe ihn einfach noch einmal an.</p>
    <form class="card" data-f="code"><h2>Mit Code anmelden</h2><label class="f">Dein Code<input class="in" name="code" autocomplete="off" autocapitalize="characters" placeholder="ABCD-EFGH-JKLM" required></label><button class="btn">Anmelden</button></form>
    <form class="card" data-f="login"><h2>Mit Passwort anmelden</h2><label class="f">Name<input class="in" name="name" autocomplete="username" required></label><label class="f">Passwort<input class="in" type="password" name="password" autocomplete="current-password" required></label><button class="btn o">Anmelden</button></form>` });
  V.einrichtung = () => ({ bare: true, title: "Immerjung", html: `
    <p>Einmal einrichten: Du legst dein eigenes Konto an. Die Konten für deinen Vater und deine Mutter entstehen gleich mit. Sie brauchen kein Passwort, du schickst ihnen danach nur einen Link.</p>
    <form class="card" data-f="setup"><label class="f">Einrichtungscode<input class="in" name="code" autocomplete="off" autocapitalize="characters" required></label>
    <label class="f">Dein Name<input class="in" name="name" autocomplete="username" maxlength="20" required></label><label class="f">Dein Passwort<small>mindestens 12 Zeichen</small><input class="in" type="password" name="password" autocomplete="new-password" minlength="12" required></label>
    <label class="f">So heißt der Vater in der App<input class="in" name="papa" value="Papa" maxlength="20" required></label><label class="f">So heißt die Mutter in der App<input class="in" name="mama" value="Mama" maxlength="20" required></label><button class="btn">Einrichten</button></form>` });
  V.start = (code) => ({ bare: true, title: "Willkommen", html: `<div class="card" id="st"><p>Einen Moment …</p></div>`, on: async () => {
    try { const r = await api("start", { code, peek: true }); $("#st").innerHTML = `<h2>Bist du ${esc(r.name)}?</h2><p>Mit einem Tipp geht es los. Danach bleibst du auf diesem Handy angemeldet.</p><button class="btn big" data-a="start" data-code="${esc(code)}">Ja, los geht’s</button>`; }
    catch (e) { $("#st").innerHTML = `<h2>Link nicht mehr gültig</h2><p>${esc(e.message)}</p><a class="btn o" href="#heute">Weiter zur App</a>`; }
  } });
  V.start.kid = true;
  A.start = async (d) => { await api("start", { code: d.code }); store.del("data"); store.del("queue"); S.d = null; await load(); history.replaceState(null, "", "#heute"); render(); };
  const F = { // Formulare
    code: async (d) => A.start({ code: d.code }), login: async (d) => { await api("login", d); await load(); go("heute"); },
    setup: async (d) => { await api("setup", d); S.setup = false; await load(); go("einrichten"); },
  };
  document.addEventListener("submit", async (ev) => {
    const f = ev.target.closest("[data-f]"); if (!f) return; ev.preventDefault(); if (f.dataset.busy) return; f.dataset.busy = 1; const b = $("button:not([type=button])", f); if (b) b.disabled = true;
    try { await F[f.dataset.f](formData(f), f); } catch (e) { toast(e.message, true); } finally { delete f.dataset.busy; if (b) b.disabled = false; }
  });

  /* ---------- Heute ---------- */
  const on = (type, d = day()) => (me()?.entries || []).filter((e) => e.type === type && e.ts.startsWith(d));
  const stepsOf = (p, d = day()) => Math.max(0, ...(p?.entries || []).filter((e) => e.type === "steps" && e.ts.startsWith(d)).map((e) => +e.v1));
  const slots = (p = me()) => Object.keys(SLOT).filter((s) => p.slots?.[s]).map((s) => ({ k: s, ...p.slots[s] }));
  /** Tabletten-Plan, der an einem Tag galt: Eine Änderung zählt erst ab dem Tag der Änderung (plan_alt vom Server). */
  const planAm = (p, d) => (p.plan_alt || []).find((x) => x.bis >= d)?.s || p.slots || {};
  /** Tageszeiten eines Tages, ohne solche, deren Tabletten erst später dazukamen */
  const slotsAm = (p, d) => { const P = planAm(p, d); return Object.keys(SLOT).filter((s) => P[s] && (!P[s].drugs?.length || P[s].drugs.some((x) => (x.from || "") <= d))).map((s) => ({ k: s, ...P[s] })); };
  /** 0,5 → ½, 1,5 → 1½ */
  const frac = (n) => { n = +n || 0; const g = Math.floor(n), r = { 0.25: "¼", 0.5: "½", 0.75: "¾" }[Math.round((n - g) * 100) / 100]; return r ? (g || "") + r : num(n, 2); };
  const amount = (n, name) => `${frac(n)} ${/kreatin|pulver/i.test(name || "") ? (n > 1 ? "Portionen" : "Portion") : n > 1 ? "Tabletten" : "Tablette"}`;
  /* Tabletten: je Tablette ein eigener Haken (tabl:Tag:Zeit:ID). Ohne Tablettenliste gilt ein gemeinsamer Haken (tabl:Tag:Zeit). */
  const entry = (x, p = me()) => p.entries.find((e) => e.ext_id === x);
  const names = (p) => (p.kv?.tabletten || p.tabletten || {}).drugs || [];
  function pills(s, d = day(), p = me()) {
    const whole = entry(`tabl:${d}:${s}`, p), l = (planAm(p, d)[s]?.drugs || []).filter((x) => (x.from || "") <= d).map((x) => { const i = names(p).find((y) => y.id === x.id); return { id: x.id, name: i?.name || "", n: i?.n?.[s], e: entry(`tabl:${d}:${s}:${x.id}`, p) || whole }; });
    const total = l.length || 1, n = whole ? total : l.filter((x) => x.e).length, last = l.map((x) => x.e?.ts || "").sort().pop() || whole?.ts || "";
    return { l, whole, total, n, all: n >= total, last };
  }
  /** Haken setzen oder entfernen, id leer = gemeinsamer Haken */
  async function pillToggle(d, s, id, ts, source = "app") {
    const P = pills(s, d), x = id && P.l.find((y) => y.id === id), e = id ? x?.e : P.whole; if (id && !x) return;
    if (!e) return save({ type: "tabl", source, ts: ts || iso(), meta: id ? { slot: s, id, name: x.name, n: x.n } : { slot: s }, ext_id: `tabl:${d}:${s}${id ? ":" + id : ""}` }).then(() => 1);
    if (id && P.whole) { const o = P.l.filter((y) => y.id !== id).map((y) => ({ type: "tabl", source: P.whole.source || "app", ts: P.whole.ts, meta: { slot: s, id: y.id, name: y.name, n: y.n }, ext_id: `tabl:${d}:${s}:${y.id}` })); if (o.length) await save(o); await remove(P.whole); const z = entry(`tabl:${d}:${s}:${id}`); if (z) await remove(z); return 0; }
    await remove(e); return 0;
  }
  /** Nachgetragener Haken: zählt als genommen, seine Uhrzeit ist aber nicht echt */
  const nachg = (e) => e?.type === "tabl" && (e.source === "kind" || e.source === "nachtrag");
  /** Rückfrage vor dem Entfernen. „Behalten“ steht zuerst, damit niemand die Haken für die nächste Einnahme oder den nächsten Tag leer räumt. */
  const pillWeg = async (name, ts, heute) => (await ask("Schon abgehakt", `<b>${esc(name)}</b>${ts ? ` um ${esc(ts.slice(11, 16))} Uhr` : ""}. ${heute ? "Lass den Haken stehen. Die Liste wird jeden Tag von selbst wieder leer." : "Lass den Haken stehen, wenn du die Tablette genommen hast."}`, [["", "Haken behalten"], ["ja", "Nicht genommen, Haken entfernen", "o"]])) === "ja";
  // Nach Mitternacht (bis 4 Uhr) gehört die Abend- und Nachttablette noch zum Vortag
  const slotDay = (s) => (new Date().getHours() < 4 && (s === "abends" || s === "nachts") ? day(-1) : day());
  const bpDay = () => { const p = me().kv.bpplan || {}, m = p.mode || "woche"; if (m === "aus") return 0; if (m === "immer") return -1; const n = new Date().getDate() - (p.day || 1) + 1; return n >= 1 && n <= 7 ? n : 0; };
  const CALLS = ["Wie wäre es mit einem alten Freund?", "Wer hat lange nichts gehört?", "Nachbarn zählen auch.", "Ein kurzer Anruf reicht.", "Oder jemanden treffen."];
  function tasks() {
    const m = me(), sl = slots(), T = [];
    if (!sl.length) T.push({ g: "pill", i: "pill", t: "Tabletten einrichten", s: "Uhrzeiten festlegen, dann erinnert dich die App", h: "tabletten", ok: false });
    for (const s of sl) {
      const P = pills(s.k, slotDay(s.k)), at = `um ${s.time} Uhr${s.note ? ", " + s.note : ""}`;
      if (!P.l.length) T.push({ g: "pill", i: "pill", t: `Tabletten ${SLOT[s.k]}`, s: P.all ? `Genommen um ${P.last.slice(11, 16)} Uhr` : at, ok: P.all, a: `data-a="pill" data-slot="${s.k}"` });
      else T.push({ g: "pill", ok: P.all, html: `<section class="task tabs${P.all ? " on" : ""}"><div class="th">${ic("pill", 34)}<span><b>Tabletten ${SLOT[s.k]}</b><small>${P.all ? "Alle genommen" : P.n ? `${P.n} von ${P.total} genommen` : esc(at)}</small></span></div>${P.l.map((x) => `<button class="tb${x.e ? " on" : ""}" aria-pressed="${!!x.e}" data-a="pill" data-slot="${s.k}" data-id="${esc(x.id)}"><span><b>${esc(x.name || "Tablette")}</b><small>${x.e ? (nachg(x.e) ? "Nachgetragen" : `Genommen um ${x.e.ts.slice(11, 16)} Uhr`) : amount(x.n, x.name)}</small></span><span class="dot">${ic("tick", 30, 3.4)}</span></button>`).join("")}</section>` });
    }
    const n = bpDay(), b = on("bp"); if (n) T.push({ g: "bp", i: "bp", t: "Blutdruck messen", s: b.length >= 2 ? `Zuletzt ${num(b[0].v1)} zu ${num(b[0].v2)}` : `${n > 0 ? `Messwoche, Tag ${n} von 7` : "Jeden Tag"}${b.length ? ", noch einmal messen" : ""}`, ok: b.length >= 2, h: "blutdruck" });
    const st = stepsOf(m), w = [...on("walk"), ...on("act")], tz = IJ.tagZiel(m); T.push({ g: "walk", i: "walk", t: "Spazieren gehen", s: st >= m.goals.steps ? `Schritte-Ziel erreicht, ${num(tz.n)} von ${num(tz.z)} Minuten` : tz.n ? `${num(tz.n)} von ${num(tz.z)} Minuten in Bewegung` : `Tagesziel: ${num(tz.z)} Minuten Bewegung`, ok: st >= m.goals.steps || w.length > 0, h: "runde" });
    const ex = new Set(on("ex").map((e) => e.meta?.ex)).size; T.push({ g: "move", i: "move", t: "Drei Übungen", s: ex >= 3 ? "Alle drei gemacht" : ex ? `${ex} von 3 gemacht` : `Heute: ${IJ.tour().n}, etwa 3 Minuten`, ok: ex >= 3, h: "bewegen" });
    const c = on("call")[0] || on("treff")[0]; T.push({ g: "call", i: "call", t: "Jemanden anrufen", s: c ? "Schön, dass ihr geredet habt" : CALLS[new Date().getDate() % CALLS.length], ok: !!c, a: 'data-a="call"' });
    return T;
  }
  const taskHtml = (t) => { if (t.html) return t.html; const x = `${ic(t.i, 34)}<span><b>${esc(t.t)}</b><small>${esc(t.s)}</small></span><span class="dot${t.h && !t.ok ? " go" : ""}">${ic(t.h && !t.ok ? "next" : "tick", 30, 3.4)}</span>`; return t.h ? `<a class="task${t.ok ? " on" : ""}" href="#${t.h}" style="color:inherit;text-decoration:none;font-weight:400">${x}</a>` : `<button class="task${t.ok ? " on" : ""}" aria-pressed="${t.ok}" ${t.a}>${x}</button>`; };
  V.heute = () => {
    const m = me(), T = tasks(), G = [...new Set(T.map((t) => t.g))], n = G.filter((g) => T.filter((t) => t.g === g).every((t) => t.ok)).length, h = new Date().getHours(), gd = m.haus === "g", w = gd ? "Garten" : "Haus";
    const X = IJ.MORE.filter((x) => [...(m.kv.extras || []), ...IJ.auto()].includes(x[0]) && !(x[0] === "blutdruck" && G.includes("bp"))).map(([k, i, t, s, ok]) => ({ i, t, s: s(), h: k, ok: !!ok?.() }));
    const nt = (S.d.messages || []).find((x) => x.to_uid === m.id && !x.heart && x.id > store.get("gelesen", 0));
    return { tab: "heute", html: `<header class="hd"><div style="flex:1"><p class="mut">${dt(day(), { weekday: "long", day: "numeric", month: "long" })}</p><h1>${h < 11 ? "Guten Morgen" : h < 18 ? "Hallo" : "Guten Abend"}, ${esc(m.name)}</h1></div><a class="ib" href="#lupe" aria-label="Lupe">${ic("lupe", 36)}</a><a class="ib" href="#einstellungen" aria-label="Einstellungen">${ic("gear", 34)}</a></header>
      ${IJ.stepCard(m)}
      <p class="spruch">${esc(IJ.spruch())}</p>${IJ.hilfeBtn()}
      ${nt ? `<a class="card yl" href="#familie" style="text-decoration:none;color:inherit;font-weight:400"><b>Neue Post von ${esc(nameOf(nt.from_uid))}</b>${nt.text ? `<span>„${esc(nt.text.slice(0, 90))}“</span>` : "<span>Ein Foto ist da.</span>"}</a>` : ""}
      ${IJ.bitteCard(m)}
      <a class="hero hl" href="#haus"><span><b>${n} von ${G.length}</b>${n === G.length ? `Alles geschafft! Dein ${w} wächst.` : n ? `geschafft. Dein ${w} wächst mit jedem Haken.` : `Jeder Haken lässt dein ${w} wachsen.`}</span>${B.brickCard(n, G.length)}</a>
      ${IJ.dupCard(m.kv.tabletten)}${IJ.senkCard()}<h2>Das steht heute an</h2><div class="col">${T.map(taskHtml).join("")}</div>${X.length ? `<h2>Außerdem</h2><div class="col">${X.map(taskHtml).join("")}</div>` : ""}<a class="btn o" href="#mehr">${ic("plus", 28, 2.6)}Mehr eintragen</a>` };
  };
  const nameOf = (id) => S.d.people.find((p) => p.id === id)?.name || (S.d.child?.id === id ? S.d.child.name : "der Familie");
  A.pill = async (d) => {
    const sd = slotDay(d.slot), P = pills(d.slot, sd), x = P.l.find((y) => y.id === d.id), e = d.id ? x?.e : P.whole;
    if (e && !(await pillWeg(x?.name || "Tabletten " + SLOT[d.slot], e.ts, true))) return;
    if (await pillToggle(sd, d.slot, d.id)) { if (!S.off) toast(pills(d.slot, sd).all ? `Tabletten ${SLOT[d.slot]}: alles genommen` : "Abgehakt"); } render(true);
  };
  A.call = async () => { const e = on("call")[0]; if (e) { if (await ask("Haken entfernen?", "", [["ja", "Entfernen", "o"], ["", "So lassen"]])) { await remove(e); render(true); } return; } await save({ type: "call", ext_id: `call:${day()}` }, "Schön, dass ihr geredet habt."); render(true); };
  V.haus = () => { const m = me(), t = m.bricks.total, n = t && t % 100 === 0 ? 100 : t % 100, fin = Math.floor((t - 1) / 100), g = m.haus === "g", nx = B.next(n, g), D = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"], wd = (new Date().getDay() + 6) % 7;
    return { title: g ? "Mein Garten" : "Mein Haus", back: "heute", html: `${g ? B.garten(n) : B.haus(n)}<div><h2>${num(t)} ${g ? (t === 1 ? "Blume" : "Blumen") : t === 1 ? "Stein" : "Steine"} insgesamt</h2><p>${nx ? `Noch ${nx[0]}, dann ${esc(nx[1])}.` : "Fertig! Mit dem nächsten Haken fängst du das nächste an."}${fin > 0 ? ` Schon fertig: ${fin}.` : ""}</p></div>
      <section class="card"><h2>Diese Woche</h2><div class="week">${D.map((x, i) => { const c = m.bricks.days[day(i - wd)] || 0; return `<span><i class="${c >= 4 ? "s2" : c ? "s1" : ""}">${i > wd ? "" : c || "–"}</i>${x}</span>`; }).join("")}</div><p class="mut sm">Ein ruhiger Tag ist kein Problem. Was gebaut ist, bleibt stehen.</p></section>
      <section class="col"><h2>Was möchtest du wachsen sehen?</h2><div class="seg"><button data-a="haus" data-v="h" aria-pressed="${!g}">Ein Haus</button><button data-a="haus" data-v="g" aria-pressed="${g}">Einen Garten</button></div></section>` }; };
  A.reload = async () => location.reload();
  A.haus = async (d) => { await setKv("haus", d.v); render(true); };

  window.IJ = { frac, $, esc, iso, day, num, dt, when, rid, store, S, V, A, F, api, me, partner, isKid, save, remove, setKv, load, toast, ask, go, render, on, stepsOf, slots, slotsAm, pills, pillToggle, pillWeg, nachg, bpDay, nameOf, SLOT, ic, app };

  /* ---------- Start ---------- */
  if (store.get("xl", false)) document.documentElement.classList.add("xl");
  addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); IJ.inst = e; });
  if ("serviceWorker" in navigator) { navigator.serviceWorker.register("sw.js").catch(() => {}); navigator.serviceWorker.addEventListener("message", (e) => { if (e.data === "neu") refresh(true); }); }
  const LIVE = ["heute", "kind_heute", "familie", "zuzweit", "bewegen", "schritte", "reise", "challenges", "aktivitaet", "statistik", "tag"];
  async function refresh(force) { if (!S.d || document.hidden || (!force && Date.now() - (S.at || 0) < 60000)) return; await load(true).catch(() => {}); if (cur && LIVE.includes(cur.name) && !cur.busy?.() && !$("#dlg").open) render(true); }
  document.addEventListener("visibilitychange", () => refresh()); addEventListener("online", () => refresh(true)); setInterval(refresh, 120000);
  document.addEventListener("DOMContentLoaded", async () => {
    if (location.hash.startsWith("#start/")) { S.d = null; return render(); }
    S.d = store.get("data", null); if (S.d) { put(queue()); render(); }
    try { const s = await api("status"); S.setup = s.setup_needed; if (s.me) await load(); else { S.d = null; store.del("data"); } } catch (e) { S.off = true; if (!S.d) { app.innerHTML = `<h1>Immerjung</h1><p>${esc(e.message)}</p><button class="btn" data-a="reload">Noch einmal versuchen</button>`; return; } }
    render(true);
  });
})();
