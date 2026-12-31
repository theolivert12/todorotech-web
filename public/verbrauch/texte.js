/* Zeichnungen, Vergleichswerte und Tipps. Alles selbst gezeichnet und formuliert. */
const Art = (() => {
  const S = 'fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"', box = (c, x = 4, y = 20, w = 40, h = 36) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6" fill="var(--${c})"/>`;
  const pics = {
    waerme: box("waerme", 5, 26, 44, 30) + `<g ${S}><rect x="12" y="24" width="8" height="30" rx="4"/><rect x="24" y="24" width="8" height="30" rx="4"/><rect x="36" y="24" width="8" height="30" rx="4"/><path d="M8 32h4M8 46h4M20 32h4M20 46h4M32 32h4M32 46h4M44 32h6M44 46h6"/><path d="M17 16c-3-3 3-5 0-9M29 16c-3-3 3-5 0-9M41 16c-3-3 3-5 0-9"/></g>`,
    wasser: box("wasser", 5, 24, 36, 28) + `<g ${S}><path d="M8 22h22c12 0 20 6 20 18v2H40v-2c0-4-3-6-8-6H8z"/><path d="M22 22v-8M14 12h16M4 18v20"/></g><path d="M45 47c3 4 4 5 4 7a4 4 0 0 1-8 0c0-2 1-3 4-7z" fill="currentColor"/>`,
    strom: box("strom", 14, 6, 34, 42) + `<g ${S}><path d="M22 18V7M38 18V7M15 18h30v9a15 15 0 0 1-30 0z"/><path d="M30 42v7c0 4-3 6-7 6h-9"/></g>`,
    pv: box("pv", 8, 28, 42, 26) + `<g ${S}><path d="M14 30h32l6 24H8zM11 42h38M25 30l-3 24M36 30l3 24"/><circle cx="30" cy="13" r="5"/><path d="M30 3v1M18 13h1M41 13h1M22 5l1 1M38 5l-1 1"/></g>`,
    garten: box("wasser", 12, 28, 30, 26) + `<g ${S}><path d="M14 28h26v24a3 3 0 0 1-3 3H17a3 3 0 0 1-3-3z"/><path d="M40 44 54 27M50 24l8 6M18 28c0-12 18-12 18 0"/></g><g fill="currentColor"><circle cx="50" cy="17" r="2"/><circle cx="57" cy="19" r="2"/><circle cx="55" cy="11" r="2"/></g>`,
    haus: box("waerme", 12, 28, 36, 28) + `<g ${S}><path d="M5 30 30 8l25 22M12 25v31h36V25M25 56V41h10v15"/></g>`,
    lauf: box("strom", 8, 16, 44, 40) + `<g ${S}><rect x="11" y="8" width="38" height="48" rx="5"/><circle cx="30" cy="35" r="12"/><path d="M18 17h6M36 17h6M21 36c5-4 9 4 18-1"/></g>`,
  };
  const pic = (n, cls = "") => `<svg viewBox="0 0 60 60" class="${cls}" aria-hidden="true">${pics[n]}</svg>`;
  const win = (x, y, on) => `<rect x="${x}" y="${y}" width="13" height="17" rx="1.500" fill="${on ? "#ffc46b" : "light-dark(#fff,#2a2b2d)"}" stroke="light-dark(#8b857b,#77797c)" stroke-width="2"/>`;
  const scene = `<svg viewBox="0 0 420 150" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
<path d="M0 118c60-34 120-30 180-8s140 14 240-16v56H0z" fill="light-dark(#d6d9b8,#1a1f10)"/>
<circle cx="66" cy="36" r="15" fill="light-dark(#f5a33c,#e9e2d2)"/><circle cx="73" cy="31" r="14" fill="light-dark(#f5a33c,#0d0d0d)"/>
<g stroke="light-dark(#8b857b,#77797c)" stroke-width="2.500" stroke-linejoin="round" stroke-linecap="round">
<path d="M352 132V62M338 72h28M342 82h20" fill="none"/><path d="M0 60q190 34 340 12M366 72q30 4 60-6" fill="none" stroke-width="1.200"/>
<path d="M128 132V74h84v58z" fill="light-dark(#fffdf9,#3a3b3e)"/><path d="M118 76 170 36l52 40z" fill="#c9671a"/><path d="M194 54V38h11v24" fill="light-dark(#d9d3c8,#4a4b4e)"/>
<path d="M136 68l16-13 14 0-17 13z" fill="#d15fb0" stroke-width="1.500"/>
<path d="M226 132V88h52v44z" fill="light-dark(#fffdf9,#323336)"/><path d="M220 90l32-22 32 22z" fill="#7f9a1f"/>
<path d="M162 132v-26h16v26z" fill="#2f9fb5"/><path d="M96 132v-22" fill="none"/><path d="M96 78c16 12 17 34 0 34s-16-22 0-34z" fill="#7f9a1f"/><path d="M306 132v-14" fill="none"/><path d="M306 92c13 9 14 28 0 28s-13-19 0-28z" fill="#93ad36"/></g>
${win(138, 84, 1)}${win(188, 84, 0)}${win(138, 108, 0)}${win(188, 108, 1)}${win(235, 100, 1)}${win(256, 100, 0)}
<path d="M0 132h420v18H0z" fill="light-dark(#d9d3c8,#161718)"/><path d="M0 132h420" stroke="light-dark(#8b857b,#77797c)" stroke-width="2.500"/></svg>`;
  return { pic, scene };
})();
/* Quellen: Stromspiegel (co2online), Umweltbundesamt, Heizspiegel 2026 */
const Avg = {
  strom: { flat: [1200, 1900, 2400, 2600, 3100], house: [1800, 2700, 3500, 3800, 4500] },
  power: (n, house) => { const a = Avg.strom[house ? "house" : "flat"]; return a[Math.min(n, 5) - 1]; },
  water: 126, heat: 90,
};
const TIPS = [
  ["waerme", "Ein Grad kühler", "Ein Grad weniger Raumtemperatur spart rund 6 % Heizenergie. Im Wohnzimmer reichen meist 19 bis 20 °C, im Schlafzimmer etwa 17 °C.", "co2online", "https://www.co2online.de/energie-sparen/heizenergie-sparen/heizkosten-sparen/richtig-heizen-die-10-besten-tipps/"],
  ["waerme", "Stufe 3 ist kein Tempo", "Ein Thermostat regelt die Temperatur, nicht die Geschwindigkeit. Stufe 3 bedeutet etwa 20 °C. Auf Stufe 5 wird es nicht schneller warm, nur zu warm."],
  ["waerme", "Fenster abdichten", "Dichtungsband kostet wenige Euro je Fenster und hält die Wärme im Raum. Halte ein Blatt Papier in den geschlossenen Rahmen: Lässt es sich leicht herausziehen, ist die Dichtung müde."],
  ["wasser", "Leck in fünf Minuten finden", "Schreib abends den Wasserstand auf und lies morgens vor dem ersten Hahn noch einmal ab. Hat sich etwas bewegt, läuft irgendwo Wasser, oft im Spülkasten."],
  ["wasser", "Kürzer und sparsamer duschen", "Gut ein Drittel des Trinkwassers geht in die Körperpflege, ein gutes Viertel in die Toilettenspülung. Ein Sparduschkopf spart Wasser und die Wärme gleich mit.", "Umweltbundesamt", "https://www.umweltbundesamt.de/node/21909"],
  ["garten", "Gartenwasser abziehen lassen", "Wasser, das im Garten versickert, wird vielerorts nicht als Abwasser berechnet. Dafür braucht es einen geeichten Gartenzähler. Melde den Stand rechtzeitig bei deiner Gemeinde."],
  ["strom", "Grundlast messen", "Miss mit einer Aktivität über Nacht, was der Haushalt im Schlaf verbraucht. Was dann läuft, läuft das ganze Jahr: 50 Watt sind rund 440 kWh im Jahr."],
  ["strom", "Waschen bei 30 oder 40 Grad", "Das meiste an einer Wäsche kostet das Aufheizen des Wassers. Leg eine Aktivität „Waschen“ an und vergleiche zwei Programme."],
  ["haus", "Immer am selben Tag ablesen", "Je gleichmäßiger der Abstand, desto genauer sind Monatsvergleich und Hochrechnung. Der Monatserste passt am besten."],
  ["haus", "Abschlag prüfen", "Trag beim Vertrag deinen Abschlag ein. Dann siehst du früh, ob eine Nachzahlung droht, und kannst ihn anpassen lassen."],
];
