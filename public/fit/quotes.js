/* Todorotech Fit – täglicher Denkanstoß ganz oben auf „Heute“.
   Eigene Sprüche plus gemeinfreie Klassiker; jeden Tag ein anderer, antippen zeigt den nächsten. */
(() => {
  const F = window.FIT; if (!F) return;
  const Q = [
    ["Disziplin ist die Entscheidung, das zu tun, was du dir vorgenommen hast – auch wenn dir gerade nicht danach ist."],
    ["Du musst nicht motiviert sein. Du musst nur anfangen."],
    ["Der härteste Satz ist der, den du gar nicht erst beginnst."],
    ["Nicht der Tag entscheidet über dich, sondern die Summe deiner Tage."],
    ["Ein schlechtes Training ist immer noch besser als keins."],
    ["Fortschritt ist leise. Man hört ihn erst nach Monaten."],
    ["Wofür trainierst du eigentlich – für den Spiegel oder für das Leben mit 70?"],
    ["Dein Körper glaubt dir nicht, was du sagst. Er glaubt dir, was du tust."],
    ["Komfort ist schön. Wachstum wohnt woanders."],
    ["Die Ausrede klingt heute vernünftig. Morgen klingt sie wie eine Ausrede."],
    ["Was du heute für dich tust, ist ein Brief an dein zukünftiges Ich."],
    ["Pausen sind kein Rückschritt. Sie sind Teil des Plans."],
    ["Niemand bereut ein Training. Viele bereuen eins, das sie ausgelassen haben."],
    ["Stark wird man nicht an guten Tagen."],
    ["Frag dich nicht, ob du Lust hast. Frag dich, wer du sein willst."],
    ["Kleine Schritte sind auch Schritte – und sie tragen weiter als große Vorsätze."],
    ["Geduld ist die unterschätzteste Trainingsmethode."],
    ["Der Vergleich mit anderen kostet Energie. Der Vergleich mit dir selbst bringt sie zurück."],
    ["Müdigkeit ist manchmal ein Signal – und manchmal nur ein Gerücht. Lerne, den Unterschied zu hören."],
    ["Gewohnheiten sind Entscheidungen, die du nicht mehr jeden Tag neu treffen musst."],
    ["Es gibt kein perfektes Wetter für einen Lauf. Es gibt nur den Lauf."],
    ["Heute ist ein guter Tag, um eine Sache besser zu machen als gestern."],
    ["Wer langsam läuft, läuft trotzdem schneller als der, der auf dem Sofa sitzt."],
    ["Deine Zukunft wird heute in kleinen, unspektakulären Momenten gebaut."],
    ["Schmerz vergeht. Stolz bleibt. Aber Verletzungen auch – also hör auf deinen Körper."],
    ["Atme. Dann mach den nächsten Schritt."],
    ["Mut heißt nicht, keine Zweifel zu haben. Mut heißt, trotzdem loszugehen."],
    ["Was du misst, kannst du verbessern. Was du lebst, wirst du."],
    ["Der beste Zeitpunkt war gestern. Der zweitbeste ist jetzt."],
    ["Konstanz schlägt Intensität – jeden einzelnen Monat."],
    ["Dein Ziel ist nicht die Ziellinie, sondern der Mensch, der du auf dem Weg dorthin wirst."],
    ["Ruhetage machen dich nicht schwächer. Sie machen dich stärker, wenn du sie ernst nimmst."],
    ["Die Komfortzone ist ein schöner Ort – aber dort wächst nichts."],
    ["Was würdest du heute tun, wenn du wüsstest, dass es in einem Jahr zählt?"],
    ["Ein Nein zur Bequemlichkeit ist ein Ja zu dir selbst."],
    ["Du hast nicht keine Zeit. Du hast andere Prioritäten. Welche sind es heute?"],
    ["Sei heute der Grund, warum du morgen stolz auf dich bist."],
    ["Wer sich bewegt, bleibt beweglich – im Körper und im Kopf."],
    ["Ein Rückschlag ist ein Datenpunkt, kein Urteil."],
    ["Nicht schneller werden ist das Ziel. Länger dranbleiben ist es."],
    ["Die Stimme, die sagt ‚Hör auf‘, ist laut. Die, die sagt ‚Noch einer‘, ist ehrlicher."],
    ["Dankbarkeit für das, was dein Körper heute kann, ist der beste Start."],
    ["Schlaf ist kein Luxus. Er ist dein günstigstes Leistungsmittel."],
    ["Fang klein an, aber fang an."],
    ["Ziele geben die Richtung. Systeme bringen dich hin."],
    ["Es ist nicht genug zu wissen, man muss auch anwenden; es ist nicht genug zu wollen, man muss auch tun.", "Johann Wolfgang von Goethe"],
    ["Wer ein Warum zu leben hat, erträgt fast jedes Wie.", "Friedrich Nietzsche"],
    ["Was mich nicht umbringt, macht mich stärker.", "Friedrich Nietzsche"],
    ["Ich weiß nicht, ob es besser wird, wenn es anders wird. Aber es muss anders werden, wenn es gut werden soll.", "Georg Christoph Lichtenberg"],
    ["Was man von der Minute ausgeschlagen, gibt keine Ewigkeit zurück.", "Friedrich Schiller"],
    ["Habe Mut, dich deines eigenen Verstandes zu bedienen!", "Immanuel Kant"],
  ];
  // Spezialsammlung für Sevener – frech, aber mit Liebe 😄
  const SEVENER = [
    ["Sieben Tore kassiert – aber heute zählt nur eine Zahl: deine Liegestütze. Mach mehr als sieben."],
    ["Guten Morgen, Sevener! Heute gilt: Kalorien rein lassen ist okay. Bälle nicht."],
    ["Andere zählen Schafe zum Einschlafen. Dein Gegner zählt bis sieben."],
    ["Sieben auf einen Streich – beim tapferen Schneiderlein waren es Fliegen. Bei dir Tore."],
    ["Dein Ruhepuls ist niedrig. Deine Abwehr war es damals auch."],
    ["Heute 7 km laufen. Für jedes Tor einen. Das ist nur fair."],
    ["Wer sieben Tore fängt … ach nein, Moment. Wer sieben Tore kassiert, kann heute auch sieben Sätze machen."],
    ["Die Apple Watch misst deinen Puls. Zum Glück nicht deine Paraden."],
    ["Die Woche hat sieben Tage. Zufall? Trainiere an möglichst vielen davon."],
    ["Fun Fact: Der Ball war damals öfter im Netz als du heute im Gym. Ändere das."],
    ["Sevener, heute ist ein guter Tag, um etwas zu halten. Zum Beispiel deinen Trainingsplan."],
    ["Bleib heute standhaft. Das hat damals ja eher … nicht so geklappt."],
    ["Du hast schon Schlimmeres überlebt als ein Workout. Sieben Mal hintereinander."],
    ["Flexibilität ist wichtig. Aber nicht beim Torwartspiel, das haben wir gelernt."],
    ["Heute kein Gegentor: Lass den inneren Schweinehund nicht durch."],
    ["Dehnen nicht vergessen – für die nächste Flugparade, die diesmal vielleicht klappt."],
    ["Sieben ist eine Glückszahl. Nur halt nicht auf der Anzeigetafel."],
    ["Du hast den Namen nicht gewählt. Den Ehrgeiz schon. Los geht's."],
    ["Dein Schlaf-Score ist besser als deine Fangquote damals. Das ist doch ein Anfang."],
    ["Hydration! Trink heute sieben Gläser Wasser. Die Zahl kennst du ja gut."],
    ["Man sagt, das Netz vergisst nie. Deine Muskeln auch nicht – trainiere sie."],
    ["Legenden werden geboren. Andere kassieren sieben Tore. Du kannst heute beides umdrehen."],
    ["Heute reicht ein Satz mehr als gestern. Bei Toren war es leider umgekehrt."],
    ["Oliver hat Angst, dass du ihn überholst. Gib ihm einen Grund."],
    ["Aufwärmen ist wichtig. Das hätte damals vielleicht auch geholfen."],
    ["Sevener: Der einzige, der sieben Gegentore in eine Persönlichkeit verwandelt hat. Respekt."],
    ["Halte heute durch. Wenigstens eins von beiden: Ball oder Plan."],
    ["Das Gute an sieben Gegentoren: Ab jetzt kann es nur besser werden. Gilt auch fürs Training."],
  ];
  const pool = () => F.state.flavor === "sevener" || /seven/i.test(F.state.me || "") ? SEVENER : Q;
  const dayIdx = () => { const d = new Date(), s = new Date(d.getFullYear(), 0, 0); return Math.floor((d - s) / 864e5) + d.getFullYear() * 7; };
  // gemischte, aber feste Reihenfolge, damit sich Sprüche nicht in Blöcken wiederholen
  let offset = 0;
  const order = (L) => L.map((_, i) => i).sort((a, b) => ((a * 37) % 59) - ((b * 37) % 59));
  F.quoteOfDay = () => { const L = pool(), o = order(L); return L[o[(dayIdx() + offset) % L.length]]; };
  F.hook("heute-quote", (el) => {
    const draw = () => { const [t, a] = F.quoteOfDay();
      el.innerHTML = `<button class="quote" type="button" aria-label="Nächster Spruch"><span class="q-mark" aria-hidden="true">“</span><span class="q-t">${F.esc(t)}</span>${a ? `<span class="q-a">– ${F.esc(a)}</span>` : ""}</button>`;
      el.querySelector(".quote").onclick = () => { offset++; draw(); }; };
    draw();
  });
})();
