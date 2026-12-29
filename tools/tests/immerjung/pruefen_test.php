<?php
/* Prüft api/pruefen.php zu frei gewählten Zeitpunkten, ohne echte E-Mails. Aufruf aus t26.py mit eigenem IJ_DATA_DIR. */
$API = dirname(__DIR__, 3) . '/public/immerjung/api';
function push_to(int $uid, array $m): int { return 1; }
$src = explode('// Plesk →', file_get_contents("$API/index.php"))[0];
$src = str_replace(["require __DIR__ . '/push.php';", '__DIR__'], ['', var_export($API, true)], $src);
file_put_contents($f = getenv('IJ_DATA_DIR') . '/kern.php', $src); require $f;
function ok(string $n, bool $c, $x = ''): void { echo $c ? 'OK   ' : 'FAIL ', $n, $c ? '' : ' ' . json_encode($x, JSON_UNESCAPED_UNICODE), "\n"; }
$GLOBALS['M'] = []; $GLOBALS['GEHT'] = true; $GLOBALS['MAIL_TEST'] = function ($an, $b, $t) { if ($GLOBALS['GEHT']) $GLOBALS['M'][] = "$an | $b | $t"; return $GLOBALS['GEHT']; };
foreach (['Oli' => 'kind', 'Papa' => 'papa', 'Mama' => 'mama'] as $n => $r) q('INSERT INTO accounts(name, role, created) VALUES(?,?,?)', [$n, $r, now()]);
const D = '2026-11-15';
$gut = ['v' => 13, 'bg' => true, 'akku' => true];
$neu = function (string $last = D . 'T06:50:00', ?array $app = null, ?string $sync = null) use ($gut) { foreach (['kv', 'sent', 'log'] as $t) q("DELETE FROM $t"); kv_put(1, 'pruefmail', 'kind@example.org'); kv_put(2, 'device_hash', 'x'); kv_put(2, 'device_last', $last); kv_put(2, 'device_app', $app ?? $gut); if ($sync) q('INSERT INTO log(uid, at, k) VALUES(2, ?, ?)', [$sync, 'sync']); };
$lauf = function (string $z, string $d = D) { $GLOBALS['M'] = []; pruefen(strtotime("$d $z")); return $GLOBALS['M']; };
$neu(); ok('vormittags ruhig', $lauf('12:50') === []); $r = $lauf('13:01'); ok('6 Stunden still', count($r) === 1 && str_contains($r[0], 'Papa: keine Daten') && str_contains($r[0], '15.11., 06:50'), $r); ok('nur einmal', $lauf('14:00') === [] && $lauf('13:30', '2026-11-16') === []);
kv_put(2, 'device_last', '2026-11-16T14:00:00'); ok('behoben: ruhig', $lauf('15:00', '2026-11-16') === []); ok('neue Störung meldet wieder', count($lauf('20:01', '2026-11-16')) === 1);
$neu(D . 'T15:55:00'); ok('Handy überträgt: nichts', $lauf('16:00') === []); $neu('2026-11-14T10:00:00'); ok('nachts nichts', $lauf('05:00') === [] && $lauf('22:30') === []);
$neu(D . 'T15:55:00', null, D . 'T08:00:00'); $r = $lauf('16:00'); ok('meldet sich, speichert nicht', count($r) === 1 && str_contains($r[0], 'nicht gespeichert') && str_contains($r[0], 'liegt an Immerjung'), $r);
$neu(D . 'T15:55:00', ['v' => 13, 'bg' => false, 'akku' => true]); $r = $lauf('16:00'); ok('Hintergrund fehlt', count($r) === 1 && str_contains($r[0], 'Hintergrund'), $r); kv_put(2, 'device_app', $gut); $lauf('16:05'); kv_put(2, 'device_app', ['bg' => true, 'akku' => false]); ok('danach Akku', count($lauf('16:10')) === 1);
$neu(D . 'T15:55:00'); q("DELETE FROM kv WHERE uid = 2 AND k = 'device_app'"); ok('Zusatz-App alt', str_contains($lauf('16:00')[0] ?? '', 'veraltet'));
$neu(D . 'T07:00:00', []); $r = $lauf('16:00'); ok('zwei Probleme, eine E-Mail', count($r) === 1 && str_contains($r[0], '2 Probleme'), $r);
$neu(); kv_put(1, 'pruefmail', ''); ok('ohne Adresse nichts', $lauf('16:00') === []); $neu(); kv_put(2, 'teilen', ['bewegung' => 1]); ok('nicht freigegeben: nichts', $lauf('16:00') === []);
$neu(); q("DELETE FROM kv WHERE k = 'device_hash'"); ok('Handy nicht verbunden: nichts', $lauf('16:00') === []);
$neu(); $GLOBALS['GEHT'] = false; $lauf('16:00'); $GLOBALS['GEHT'] = true; ok('Versand gescheitert: neuer Versuch', count($lauf('16:05')) === 1); ok('ungültige Adresse', !mail_an("a@b.de\r\nBcc: x@y.de", 'x', 'y'));
