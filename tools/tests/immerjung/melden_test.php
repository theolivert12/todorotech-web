<?php
/* Prüft api/melden.php zu frei gewählten Zeitpunkten, ohne echte Mitteilungen. Aufruf aus t25.py mit eigenem IJ_DATA_DIR. */
$API = dirname(__DIR__, 3) . '/public/immerjung/api'; $GLOBALS['P'] = [];
function push_to(int $uid, array $m): int { $GLOBALS['P'][] = [$uid, $m]; return 1; }
$src = explode('// Plesk →', file_get_contents("$API/index.php"))[0];
$src = str_replace(["require __DIR__ . '/push.php';", '__DIR__'], ['', var_export($API, true)], $src);
file_put_contents($f = getenv('IJ_DATA_DIR') . '/kern.php', $src); require $f;
function ok(string $n, bool $c, $x = ''): void { echo $c ? 'OK   ' : 'FAIL ', $n, $c ? '' : ' ' . json_encode($x, JSON_UNESCAPED_UNICODE), "\n"; }
foreach (['Oli' => 'kind', 'Papa' => 'papa', 'Mama' => 'mama'] as $n => $r) q('INSERT INTO accounts(name, role, created) VALUES(?,?,?)', [$n, $r, now()]);
const SO = '2026-11-15'; // ein Sonntag
$i = 0; $e = function (int $u, string $t, string $ts, $v1 = null, $v2 = null, $meta = null, $ext = null) use (&$i) { q('INSERT OR REPLACE INTO entries(uid, type, ts, v1, v2, meta, source, ext_id, created) VALUES(?,?,?,?,?,?,?,?,?)', [$u, $t, $ts, $v1, $v2, $meta ? json_encode($meta) : null, 't', $ext ?? 'x' . ++$i, $ts]); };
$neu = function () { foreach (['entries', 'kv', 'sent', 'subs'] as $t) q("DELETE FROM $t"); q("INSERT INTO subs(uid, endpoint, p256dh, auth, created) VALUES(1, 'x', 'x', 'x', 'x')"); };
$lauf = function (string $zeit) { $GLOBALS['P'] = []; kind_melden(strtotime($zeit)); return array_map(fn($p) => $p[1]['title'] . ' | ' . $p[1]['body'], $GLOBALS['P']); };
$tage = function (int $u, int $von, int $bis, int $s, int $min = 0) use ($e) { for ($n = $von; $n <= $bis; $n++) $e($u, 'steps', tag_plus(SO, $n) . 'T00:01:00', $s, null, $min ? ['exerciseMin' => $min] : null, "st:$n"); };
$alle = ['tabletten' => 2, 'bewegung' => 2, 'uebungen' => 2, 'stimmung' => 2, 'blutdruck' => 2, 'gewicht' => 2, 'schlaf' => 2];

// Tabletten am Abend
$plan = ['slots' => ['morgens' => ['on' => true, 'time' => '08:00'], 'abends' => ['on' => true, 'time' => '20:30']], 'drugs' => []];
$neu(); kv_put(2, 'tabletten', $plan); $e(2, 'tabl', SO . 'T08:05:00', null, null, ['slot' => 'morgens'], 'tabl:' . SO . ':morgens');
ok('21:00 noch nicht (Abendzeit 20:30)', $lauf(SO . ' 21:05') === []); $r = $lauf(SO . ' 21:35'); ok('21:35 Abend offen', count($r) === 1 && str_contains($r[0], 'am Abend') && !str_contains($r[0], 'Morgen'), $r); ok('nur einmal', $lauf(SO . ' 21:45') === []);
ok('3-Stunden-Meldung entfällt danach', sent_at(1, 'miss:2:tabl:' . SO . ':abends') !== null);
$neu(); kv_put(2, 'tabletten', $plan); kv_put(2, 'teilen', ['tabletten' => 1]); ok('nicht freigegeben: nichts', $lauf(SO . ' 22:00') === []);
$neu(); kv_put(2, 'tabletten', $plan); kv_put(1, 'melden', ['abend' => false]); ok('abgeschaltet: nichts', $lauf(SO . ' 22:00') === []);
$neu(); kv_put(2, 'tabletten', $plan); q('DELETE FROM subs'); $lauf(SO . ' 22:00'); ok('ohne Mitteilungen wird nichts verbraucht', !q('SELECT COUNT(*) FROM sent')->fetchColumn());

// Kaum Schritte
$k = function (int $heute, string $last = '12:30') use ($neu, $tage) { $neu(); $tage(2, -28, -1, 6000); $tage(2, 0, 0, $heute); kv_put(2, 'device_hash', 'x'); kv_put(2, 'device_last', SO . "T$last:00"); };
$k(200); ok('vor 13 Uhr nichts', $lauf(SO . ' 12:50') === []); $r = $lauf(SO . ' 13:05'); ok('kaum Schritte', count($r) === 1 && str_contains($r[0], 'nur 200') && str_contains($r[0], '6.000'), $r); ok('nur einmal', $lauf(SO . ' 14:00') === []);
$k(900); ok('genug Schritte', $lauf(SO . ' 13:05') === []); $k(200, '09:00'); ok('Handy hat mittags nicht übertragen', $lauf(SO . ' 13:05') === []);
$k(0); $e(2, 'act', SO . 'T10:00:00', 40); ok('Rad gefahren: nichts', $lauf(SO . ' 13:05') === []);

// Keine Daten
$neu(); kv_put(2, 'device_hash', 'x'); kv_put(2, 'device_last', tag_plus(SO, -1) . 'T14:05:00'); ok('unter 24 Stunden', $lauf(SO . ' 13:30') === []); $r = $lauf(SO . ' 14:10'); ok('24 Stunden ohne Daten', count($r) === 1 && str_contains($r[0], '14.11., 14:05'), $r);
ok('je Unterbrechung einmal', $lauf(tag_plus(SO, 1) . ' 10:00') === []); kv_put(2, 'device_last', tag_plus(SO, 1) . 'T11:00:00'); ok('neue Unterbrechung meldet wieder', count($lauf(tag_plus(SO, 2) . ' 11:30')) === 1);
$neu(); ok('Handy nie verbunden: nichts', $lauf(SO . ' 14:00') === []);

// Trend
$t = function (int $s, int $ab = -35) use ($neu, $tage) { $neu(); $tage(2, $ab, -8, 6000); $tage(2, -7, -1, $s); };
$t(4000); $r = $lauf(SO . ' 10:30'); ok('ein Drittel weniger', count($r) === 1 && str_contains($r[0], '4.000') && str_contains($r[0], '6.000'), $r); ok('Folgetag ruhig', $lauf(tag_plus(SO, 1) . ' 10:30') === []);
$t(4500); ok('nur ein Viertel weniger: nichts', $lauf(SO . ' 10:30') === []); $t(4000, -15); ok('zu kurze Vorgeschichte: nichts', $lauf(SO . ' 10:30') === []); $t(4000); ok('nachts nichts', $lauf(SO . ' 05:00') === []);

// Blutdruck
$b = function (int $n, int $s, array $teilen) use ($neu, $e) { $neu(); kv_put(2, 'teilen', $teilen); for ($i = 0; $i < 5; $i++) $e(2, 'bp', tag_plus(SO, -$i) . 'T08:00:00', $i < $n ? $s : 125, 78); };
$b(3, 145, $alle); $r = $lauf(SO . ' 10:30'); ok('3 hohe Tage', count($r) === 1 && str_contains($r[0], 'An 3 von 5'), $r); ok('14 Tage Ruhe', $lauf(tag_plus(SO, 1) . ' 10:30') === []);
$b(2, 145, $alle); ok('2 hohe Tage: nichts', $lauf(SO . ' 10:30') === []); $b(5, 150, []); ok('Blutdruck privat: nichts', $lauf(SO . ' 10:30') === []);

// Gewicht
$g = function (array $l) use ($neu, $e, $alle) { $neu(); kv_put(3, 'teilen', $alle); foreach ($l as $d => $v) $e(3, 'weight', tag_plus(SO, $d) . 'T08:00:00', $v); };
$g([-40 => 70, -30 => 70, -5 => 67.5, -1 => 67.5]); $r = $lauf(SO . ' 10:30'); ok('3,6 % in vier Wochen', count($r) === 1 && str_contains($r[0], '2,5 kg weniger') && str_contains($r[0], 'Mama'), $r);
$g([-40 => 70, -30 => 70, -5 => 69, -1 => 69]); ok('kleine Schwankung: nichts', $lauf(SO . ' 10:30') === []); $g([-40 => 70, -30 => 70, -1 => 60]); ok('eine einzelne Messung: nichts', $lauf(SO . ' 10:30') === []);
$g([-160 => 70, -150 => 70, -40 => 67, -30 => 67, -5 => 66, -1 => 66]); $r = $lauf(SO . ' 10:30'); ok('5 % im halben Jahr', count($r) === 1 && str_contains($r[0], 'halben Jahr'), $r);

// Wochenbericht
$neu(); kv_put(2, 'teilen', $alle); $tage(2, -35, -8, 5000, 30); $tage(2, -7, -1, 6000, 50); kv_put(2, 'tabletten', $plan);
for ($n = -7; $n < 0; $n++) foreach (['morgens', 'abends'] as $s) if ($n !== -3 || $s !== 'abends') $e(2, 'tabl', tag_plus(SO, $n) . 'T08:00:00', null, null, ['slot' => $s], 'tabl:' . tag_plus(SO, $n) . ":$s");
foreach ([-6, -4, -2] as $n) $e(2, 'ex', tag_plus(SO, $n) . 'T10:00:00', 30, null, ['ex' => 'zehen']);
ok('Samstag kein Bericht', $lauf(tag_plus(SO, -1) . ' 18:30') === []); $r = $lauf(SO . ' 18:05'); ok('Sonntag Bericht', count($r) === 1 && str_contains($r[0], 'Papa: Gut: Tagesziel Bewegung an 7 Tagen') && !str_contains($r[0], 'Mama'), $r); ok('nur einmal', $lauf(SO . ' 19:00') === []);
$x = bericht(account(2), SO); $w = array_column($x['werte'], null, 0); ok('Schritte +20 %', $w['Schritte am Tag'][1] === '6.000' && $w['Schritte am Tag'][2] === '20 % mehr als sonst', $w); ok('Tabletten 13 von 14', $w['Tabletten abgehakt'][1] === '93 %' && $w['Tabletten abgehakt'][2] === '13 von 14', $w);
ok('Übungen zählen für beides', $w['Gleichgewicht geübt'][1] === '3×' && $w['Kraft geübt'][1] === '3×', $w); kv_put(2, 'teilen', array_map(fn() => 1, $alle)); $x = bericht(account(2), SO); ok('nur zu zweit geteilt: Kind sieht nichts', !$x['werte'] && !$x['gut'] && !$x['acht'] && count($x['privat']) === 6, $x);
$n = 0; foreach (['2026-03-29', '2026-10-25'] as $d) { $neu(); kv_put(2, 'teilen', $alle); try { $lauf("$d 18:30"); bericht(account(2), $d); } catch (Throwable $z) { $n++; } } ok('Zeitumstellung', $n === 0 && tag_plus('2026-10-26', -1) === '2026-10-25' && tag_plus('2026-03-28', 1) === '2026-03-29');

// Neue Blutdruckmessung, über den echten Speicherweg
$m = function (array $l, bool $dev = false) { $GLOBALS['P'] = []; save_entries(2, $l, $dev); return array_map(fn($p) => $p[0] . ' ' . $p[1]['title'] . ' | ' . $p[1]['body'], $GLOBALS['P']); };
$w = fn(string $id, int $vor, int $o, string $q = 'app') => ['type' => 'bp', 'ts' => date('Y-m-d\TH:i:s', time() - $vor), 'v1' => $o, 'v2' => 80, 'v3' => 66, 'source' => $q, 'ext_id' => $id];
$neu(); ok('privat: keine Meldung', $m([$w('m0', 60, 130)]) === []); kv_put(2, 'teilen', ['blutdruck' => 2]);
$r = $m([$w('m1', 60, 131)]); ok('Messung gemeldet', count($r) === 1 && str_starts_with($r[0], '1 Papa hat Blutdruck gemessen | 131 zu 80, Puls 66, '), $r); ok('gleiche Messung nicht noch einmal', $m([$w('m1', 60, 131)]) === [] && $m([$w('hc1', 60, 131, 'handy')], true) === []);
$r = $m([$w('m2', 600, 140, 'handy'), $w('m3', 300, 138, 'handy')], true); ok('vom Handy: eine Meldung mit der letzten', count($r) === 1 && str_contains($r[0], '138 zu 80') && str_contains($r[0], '2 neuen'), $r);
ok('alte Werte melden nichts', $m([$w('m4', 3 * 86400, 150, 'handy')], true) === []); kv_put(1, 'melden', ['messung' => false]); ok('Messung abgeschaltet', $m([$w('m5', 30, 129)]) === []);

// Jeder Kilometer
$neu(); $s = fn(int $n, int $u = 2, int $vor = 0) => (function () use ($n, $u, $vor) { $GLOBALS['P'] = []; $d = tag_plus(today(), -$vor); save_entries($u, [['type' => 'steps', 'ts' => $d . 'T00:00:00', 'v1' => $n, 'source' => 'handy', 'ext_id' => "hc:$d", 'upsert' => true]], true); return array_map(fn($p) => $p[1]['title'] . ' | ' . $p[1]['body'], $GLOBALS['P']); })();
ok('unter 1 km nichts', $s(1400) === []); $r = $s(1450); ok('1 km', count($r) === 1 && $r[0] === 'Papa: 1 Kilometer geschafft | Heute bisher 1.450 Schritte.', $r); ok('dazwischen nichts', $s(2800) === []);
$r = $s(5800); ok('mehrere auf einmal: eine Meldung', count($r) === 1 && str_contains($r[0], '4 Kilometer'), $r); ok('nach unten und zurück: nichts', $s(4300) === [] && $s(5900) === []); ok('genau 7 km', count($s(10000)) === 1);
$r = $s(1500, 3); ok('Mama zählt getrennt', count($r) === 1 && str_contains($r[0], 'Mama: 1 Kilometer'), $r); ok('gestern nachgeliefert: nichts', $s(9000, 3, 1) === []);
kv_put(3, 'teilen', ['bewegung' => 1]); ok('Bewegung privat: nichts', $s(3000, 3) === []); kv_put(1, 'melden', ['km' => false]); ok('Kilometer abgeschaltet', $s(15000) === []);
