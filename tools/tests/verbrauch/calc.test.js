// node tools/tests/verbrauch/calc.test.js – Verbrauch, Kosten und CSV-Import mit erfundenen Werten
const C = require("../../../public/verbrauch/calc.js"), A = require("assert");
const near = (a, b, m) => A(Math.abs(a - b) < 1e-6, `${m || ""} ${a} != ${b}`);
const R = (l) => l.map(([date, value, prev_end = null]) => ({ date, value, prev_end })), D = C.day;
let cv = C.curve(R([["2026-01-01", 100], ["2026-01-11", 200], ["2026-02-10", 500]]));
near(C.usage(cv, D("2026-01-01"), D("2026-02-01")).v, 310); near(C.usage(cv, D("2025-01-01"), D("2027-01-01")).v, 400);
A.equal(C.usage(cv, D("2026-03-01"), D("2026-04-01")).days, 0);
cv = C.curve(R([["2026-01-01", 900], ["2026-01-11", 5, 950], ["2026-01-21", 25]])); near(cv.at(-1).c, 70, "Zählerwechsel");
const m = { kind: "verbrauch" }, p = [{ valid_from: "2026-01-01", work: 1, base: 0 }, { valid_from: "2026-01-11", work: 2, base: 0 }];
cv = C.curve(R([["2026-01-01", 0], ["2026-01-21", 20]]));
near(C.cost(m, cv, p, D("2026-01-01"), D("2026-02-01")), 30, "Preiswechsel"); near(C.cost({ kind: "abzug" }, cv, p, D("2026-01-01"), D("2026-02-01")), -30, "Gutschrift");
near(C.cost(m, cv, [{ valid_from: "2027-01-01", work: 3, base: 0 }], D("2026-01-01"), D("2026-02-01")), 60, "erster Preis gilt rückwirkend");
near(C.project(m, cv, p, D("2026-01-01"), D("2026-02-01"), D("2026-01-21")).v, 31, "Hochrechnung"); A.equal(C.rate(cv, D("2026-09-01")), null);
A.equal(C.num("39.263", 39000), 39263); A.equal(C.num("721.345", 721), 721.345); A.equal(C.num("1.234,5"), 1234.5); A.equal(C.num("1,234.5"), 1234.5); A.equal(C.num("12,5"), 12.5); A(isNaN(C.num("abc"))); A(isNaN(C.num("")));
A.equal(C.date("31.12.2026 08:00"), "2026-12-31"); A.equal(C.date("5.1.26"), "2026-01-05"); A.equal(C.date("31.02.2026"), null);
let r = C.csv('Datum;Zählerstand;Notiz\n01.01.2026;1.234,5;"a;b"\n01.02.2026;1.300,0;\n'); A.deepEqual(r.groups[""].map((x) => x.value), [1234.5, 1300]); A.equal(r.groups[""][0].note, "a;b");
r = C.csv("date,value\n2026-01-01,721.345\n2026-02-01,1022.5\n"); A.deepEqual(r.groups[""].map((x) => x.value), [721.345, 1022.5]);
r = C.csv("\uFEFFZähler;Datum;Stand;Endstand alter Zähler;Notiz\r\nStrom;01.01.2026;5;99,5;x\r\nWasser;02.01.2026;7;;"); A.equal(r.groups.Strom[0].prev_end, 99.5); A.equal(r.groups.Strom[0].value, 5); A.equal(r.groups.Wasser[0].prev_end, null);
A(C.csv("a;b\n1;2").error);
console.log("Verbrauch: alle Rechentests bestanden");
// Fremde Formate
r = C.csv("entity_id,state,last_changed\nsensor.strom,unavailable,2026-01-01T00:00:00.000Z\nsensor.strom,100.5,2026-01-01T10:00:00.000Z\nsensor.strom,101.25,2026-01-01T20:00:00.000Z\nsensor.gas,7.5,2026-01-02T20:00:00.000Z"); A.deepEqual(Object.keys(r.groups), ["sensor.strom", "sensor.gas"]); A.equal(r.groups["sensor.strom"][0].value, 101.25); A.equal(r.skipped, 1);
r = C.table([["Mein Haus"], ["Datum", "Strom kWh", "Wasser m³"], ["2026-01-01", "100", "5,5"], ["2026-02-01", "200", "6,5"]]); A.deepEqual(r.groups["Wasser m³"].map((x) => x.value), [5.5, 6.5]);
r = C.json({ meters: [{ id: "a", name: "Strom", readings: [{ date: "2026-01-01T10:00:00Z", value: 5 }, { date: "2026-02-01T10:00:00Z", value: 8 }] }] }); A.deepEqual(r.groups.Strom.map((x) => x.value), [5, 8]);
r = C.json({ m: [{ id: 7, name: "Gas" }], r: [{ id: 1, meterId: 7, timestamp: 1767261600000, count: "1.234,5" }] }); A.equal(r.groups.Gas[0].value, 1234.5); A.equal(r.groups.Gas[0].date, "2026-01-01"); A(C.json({ a: 1 }).error);
cv = C.curve(R([["2026-01-16", 0], ["2026-02-01", 16], ["2026-03-01", 44]])); r = C.months(m, cv, p, 2025, 11, 4, D("2026-06-20")); A.equal(r[0], null); near(r[1].v, 31, "angebrochener Monat"); A(r[1].est); near(r[2].v, 28); A(!r[2].est);
A.equal(C.cost({ kind: "erzeugung" }, cv, p, 0, 99999) + 0, 0);
console.log("Verbrauch: Importtests bestanden");
