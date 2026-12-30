<?php
/* Meldungen an das Kind über die Eltern und Wochenbericht.
 * Es zählt nur, was ein Elternteil für alle freigegeben hat (Stufe 2). Jede Art lässt sich unter „Einrichten“ abschalten.
 * Verglichen wird immer: die letzten 7 vollen Tage ohne heute gegen die 28 Tage davor. */
declare(strict_types=1);

const MELDEN = ['messung', 'km', 'tabl', 'abend', 'schritte', 'daten', 'trend', 'druck', 'gewicht', 'woche'];
const UE_BAL = ['bein', 'tandem', 'seit', 'fersen', 'zehen']; // wie BAL und KRAFT in ueben.js
const UE_KRAFT = ['stuhl', 'zehen', 'knie', 'hinten', 'stufe', 'wand', 'rudern', 'haende', 'strecken'];
const BP_HOCH = [135, 85]; // Grenze bei Messungen zu Hause, wie in der App

/** Welche Meldungen das Kind möchte; ohne eigene Wahl alle */
function melden_an(int $kind): array { $w = kv($kind, 'melden', []) ?: []; $o = []; foreach (MELDEN as $k) $o[$k] = (bool)($w[$k] ?? true); return $o; }
function tag_plus(string $d, int $n): string { return date('Y-m-d', strtotime("$d 12:00 " . ($n < 0 ? $n : "+$n") . ' day')); }
function z(float $n, int $k = 0): string { return number_format($n, $k, ',', '.'); }
function mittel(array $l): ?float { return $l ? array_sum($l) / count($l) : null; }

/** Je Tag [Schritte, Bewegungsminuten]; nur Tage mit Daten. Minuten wie dayMin in gesund.js */
function bewegung_tage(int $uid, string $von, string $bis): array {
    $T = [];
    foreach (q("SELECT substr(ts, 1, 10) d, type, v1, meta FROM entries WHERE uid = ? AND type IN ('steps', 'walk', 'act') AND ts >= ? AND ts < ?", [$uid, $von, $bis . 'U']) as $e) {
        $x = $T[$e['d']] ?? ['s' => 0, 'geh' => 0, 'walk' => 0, 'act' => 0];
        if ($e['type'] === 'steps') { $x['s'] = max($x['s'], (int)$e['v1']); $x['geh'] = max($x['geh'], (int)(json_decode((string)$e['meta'], true)['exerciseMin'] ?? 0)); } else $x[$e['type']] += (float)$e['v1'];
        $T[$e['d']] = $x;
    }
    return array_map(fn($x) => [$x['s'], (int)round(max($x['walk'], $x['geh'] ?: max(0, ($x['s'] - 4000) / 100)) + $x['act'])], $T);
}
/** Schnitt der Schritte je Tag und Zahl der Tage mit Schritten */
function schritte_schnitt(array $T): array { $l = array_filter(array_column($T, 0)); return [mittel($l), count($l)]; }
/** Tabletten: [abgehakt, vorgesehen, Schnitt der Tagesprozente] wie in statistik.js. Gezählt wird ab dem ersten Haken überhaupt. */
function tabletten_quote(int $uid, string $von, string $bis): array {
    $ab = q("SELECT MIN(substr(ext_id, 6, 10)) FROM entries WHERE uid = ? AND type = 'tabl'", [$uid])->fetchColumn(); $a = 0; $n = 0; $P = []; if (!$ab) return [0, 0, 0];
    for ($d = max($von, (string)$ab); $d <= $bis; $d = tag_plus($d, 1)) { $a0 = $a; $n0 = $n; foreach (slots_am($uid, $d) as $s) { // nur was an dem Tag im Plan stand
        [$x, $y] = slot_state($uid, $s, $d); $a += $x; $n += $y;
    } if ($n > $n0) $P[] = ($a - $a0) / ($n - $n0) * 100; }
    return [$a, $n, (int)round(mittel($P) ?? 0)];
}
/** Blutdruck je Tag gemittelt: Tag => [oben, unten] */
function bp_tage(int $uid, string $von, string $bis): array { $o = []; foreach (q("SELECT substr(ts, 1, 10) d, AVG(v1) a, AVG(v2) b FROM entries WHERE uid = ? AND type = 'bp' AND ts >= ? AND ts < ? GROUP BY 1", [$uid, $von, $bis . 'U']) as $e) $o[$e['d']] = [(float)$e['a'], (float)$e['b']]; return $o; }
/** Mittleres Gewicht eines Zeitraums, erst ab zwei Messungen (ein Tippfehler allein löst nichts aus) */
function gewicht(int $uid, string $von, string $bis): ?float { $l = q("SELECT v1 FROM entries WHERE uid = ? AND type = 'weight' AND ts >= ? AND ts < ?", [$uid, $von, $bis . 'U'])->fetchAll(PDO::FETCH_COLUMN); return count($l) >= 2 ? mittel(array_map('floatval', $l)) : null; }
/** Gewichtsabnahme: mindestens 3 % in etwa 4 Wochen oder 5 % in etwa einem halben Jahr. Liefert [jetzt, früher, Zeitraum] */
function abnahme(int $uid, string $day): ?array {
    $j = gewicht($uid, tag_plus($day, -13), $day); if ($j === null) return null;
    foreach ([[-49, -21, 0.03, 'in etwa vier Wochen'], [-210, -120, 0.05, 'in etwa einem halben Jahr']] as [$v, $b, $p, $t]) { $f = gewicht($uid, tag_plus($day, $v), tag_plus($day, $b)); if ($f !== null && $j <= $f * (1 - $p)) return [$j, $f, $t]; }
    return null;
}

/** Wochenbericht eines Elternteils: Zahlen, was gut lief, worauf man achten kann. Jede Zeile hängt an einer Freigabe. */
function bericht(array $a, string $day): array {
    $u = (int)$a['id']; $sh = shares($u); $see = fn(string $k) => $sh[$k] === 2; $von = tag_plus($day, -7); $bis = tag_plus($day, -1); $v0 = tag_plus($day, -35); $b0 = tag_plus($day, -8);
    $W = []; $gut = []; $acht = []; $tg = fn(int $n) => $n === 1 ? '1 Tag' : "$n Tagen";
    if ($see('bewegung')) {
        $T = bewegung_tage($u, $von, $bis); [$s, $n] = schritte_schnitt($T); [$s0, $n0] = schritte_schnitt(bewegung_tage($u, $v0, $b0)); $g = goals_of($u);
        if ($T) {
            $m = mittel(array_column($T, 1)); $p = $s !== null && $s0 && $n0 >= 3 ? (int)round(($s / $s0 - 1) * 100) : null;
            if ($s !== null) $W[] = ['Schritte am Tag', z($s), $p === null ? '' : (abs($p) < 5 ? 'etwa wie sonst' : abs($p) . ' % ' . ($p > 0 ? 'mehr' : 'weniger') . ' als sonst')];
            $W[] = ['Bewegung am Tag', z($m) . ' Min.', "Ziel {$g['tag']}"];
            $z = count(array_filter($T, fn($x) => $x[1] >= $g['tag'])); if ($z) $gut[] = 'Tagesziel Bewegung an ' . $tg($z) . ' geschafft'; if ($p !== null && $p >= 10) $gut[] = "$p % mehr Schritte als sonst"; if ($p !== null && $p <= -30 && $n >= 5) $acht[] = abs($p) . ' % weniger Schritte als sonst';
        }
        if (kv($u, 'device_hash') && $n < 7 && $n0) $acht[] = 'An ' . $tg(7 - $n) . ' kamen keine Schritte vom Handy';
    }
    if ($see('tabletten')) { [$x, $n, $p] = tabletten_quote($u, $von, $bis); if ($n) { $na = (int)q('SELECT COUNT(*) FROM entries WHERE uid = ? AND substr(ext_id, 6, 10) BETWEEN ? AND ? AND ' . NACH, [$u, $von, $bis])->fetchColumn();
        $W[] = ['Tabletten abgehakt', "$p %", "$x von $n" . ($na ? ", davon $na nachgetragen" : '')]; if ($x === $n) $gut[] = 'Alle Tabletten abgehakt'; elseif ($p >= 90) $gut[] = 'Fast alle Tabletten abgehakt'; elseif ($p < 80) $acht[] = 'Tabletten nur zu ' . $p . ' % abgehakt'; } }
    if ($see('uebungen') && q("SELECT 1 FROM entries WHERE uid = ? AND type = 'ex' AND ts >= ? AND ts < ? LIMIT 1", [$u, $v0, $bis . 'U'])->fetchColumn()) { // wer nie übt, bekommt keine Nullen
        $E = q("SELECT DISTINCT substr(ts, 1, 10) d, json_extract(meta, '$.ex') x FROM entries WHERE uid = ? AND type = 'ex' AND ts >= ? AND ts < ?", [$u, $von, $bis . 'U'])->fetchAll();
        $c = fn(array $l) => count(array_unique(array_column(array_filter($E, fn($e) => in_array($e['x'], $l, true)), 'd'))); $b = $c(UE_BAL); $k = $c(UE_KRAFT);
        $W[] = ['Gleichgewicht geübt', "{$b}×", 'Ziel 3×']; $W[] = ['Kraft geübt', "{$k}×", 'Ziel 2×']; if ($b >= 3) $gut[] = "Gleichgewicht {$b}× geübt"; if ($k >= 2) $gut[] = "Kraft {$k}× geübt";
    }
    if ($see('blutdruck') && ($B = q("SELECT v1, v2 FROM entries WHERE uid = ? AND type = 'bp' AND ts >= ? AND ts < ?", [$u, $von, $bis . 'U'])->fetchAll())) {
        $n = count($B); $o = round(mittel(array_column($B, 'v1'))); $d = round(mittel(array_column($B, 'v2')));
        $W[] = ['Blutdruck im Schnitt', "$o zu $d", $n === 1 ? '1 Messung' : "$n Messungen"]; if ($n >= 3) { if ($o < BP_HOCH[0] && $d < BP_HOCH[1]) $gut[] = 'Blutdruck im Schnitt unter 135 zu 85'; else $acht[] = 'Blutdruck im Schnitt ab 135 zu 85'; }
    }
    if ($see('gewicht')) { $l = q("SELECT v1 FROM entries WHERE uid = ? AND type = 'weight' AND ts >= ? AND ts < ? ORDER BY ts DESC LIMIT 1", [$u, $von, $bis . 'U'])->fetchColumn(); if ($l !== false) { $f = q("SELECT AVG(v1) FROM entries WHERE uid = ? AND type = 'weight' AND ts >= ? AND ts < ?", [$u, $v0, $b0 . 'U'])->fetchColumn(); $x = $f ? round((float)$l - (float)$f, 1) : null; $W[] = ['Gewicht', z((float)$l, 1) . ' kg', $x === null ? '' : ($x == 0 ? 'wie zuvor' : z(abs($x), 1) . ' kg ' . ($x > 0 ? 'mehr' : 'weniger') . ' als zuvor')]; } if ($x = abnahme($u, $bis)) $acht[] = z($x[1] - $x[0], 1) . " kg weniger {$x[2]}"; }
    if ($see('schlaf')) { $l = array_map('floatval', q("SELECT MAX(v1) FROM entries WHERE uid = ? AND type = 'sleep' AND ts >= ? AND ts < ? GROUP BY substr(ts, 1, 10)", [$u, $von, $bis . 'U'])->fetchAll(PDO::FETCH_COLUMN)); if ($l) $W[] = ['Schlaf', z(mittel($l), 1) . ' Std.', count($l) === 1 ? '1 Nacht' : count($l) . ' Nächte']; }
    if ($see('stimmung')) { $n = (int)q("SELECT COUNT(DISTINCT substr(ts, 1, 10)) FROM entries WHERE uid = ? AND type IN ('call', 'treff') AND ts >= ? AND ts < ?", [$u, $von, $bis . 'U'])->fetchColumn(); if ($n) $gut[] = 'An ' . $tg($n) . ' mit jemandem geredet oder sich getroffen'; }
    $P = ['bewegung' => 'Bewegung', 'tabletten' => 'Tabletten', 'uebungen' => 'Übungen', 'blutdruck' => 'Blutdruck', 'gewicht' => 'Gewicht', 'schlaf' => 'Schlaf'];
    return ['id' => $u, 'name' => $a['name'], 'von' => $von, 'bis' => $bis, 'werte' => $W, 'gut' => $gut, 'acht' => $acht, 'privat' => array_values(array_filter($P, fn($k) => !$see($k), ARRAY_FILTER_USE_KEY))];
}

/** Erst antworten, dann melden, damit das Speichern bei den Eltern nicht wartet */
function spaeter(callable $f): void { if (PHP_SAPI === 'cli') { $f(); return; } register_shutdown_function(function () use ($f) { if (function_exists('fastcgi_finish_request')) fastcgi_finish_request(); try { $f(); } catch (Throwable $e) { error_log('Immerjung Messung: ' . $e->getMessage()); } }); }
/** Neue Blutdruckmessung (getippt, Foto oder vom Handy übertragen). Nachgelieferte alte Werte melden nichts. */
function messung_melden(int $u, array $l): void {
    $l = array_filter($l, fn($x) => strtotime($x['ts']) >= time() - 86400); if (!$l || shares($u)['blutdruck'] !== 2) return;
    usort($l, fn($a, $b) => strcmp($b['ts'], $a['ts'])); $x = $l[0]; $t = strtotime($x['ts']); $n = count($l);
    foreach (accounts() as $a) if (!is_parent($a) && melden_an((int)$a['id'])['messung']) push_to((int)$a['id'], ['title' => account($u)['name'] . ' hat Blutdruck gemessen', 'body' => z($x['o']) . ' zu ' . z($x['u']) . ($x['p'] ? ', Puls ' . z($x['p']) : '') . ', ' . (date('Y-m-d', $t) === today() ? 'heute' : 'gestern') . ' um ' . date('H:i', $t) . ' Uhr.' . ($n > 1 ? " Letzte von $n neuen Messungen." : ''), 'tag' => "messung-$u", 'url' => "/immerjung/#werte/$u", 'ttl' => 43200]);
}

/** Jeder volle Kilometer eines Elternteils am heutigen Tag (70 cm je Schritt wie in schritte.js). Kommen mehrere auf einmal an, gibt es eine Meldung mit dem neuen Stand. */
function km_melden(int $u): void {
    if (shares($u)['bewegung'] !== 2) return; $day = today(); $s = steps_on($u, $day); $km = intdiv($s * 7, 10000); if ($km < 1) return;
    foreach (accounts() as $a) {
        $k = (int)$a['id']; if (is_parent($a) || !melden_an($k)['km']) continue;
        $v = kv($k, "kmstand:$u", []) ?: []; if (($v['tag'] ?? '') === $day && $km <= (int)$v['km']) continue; // auch nach einer Korrektur nach unten nichts doppelt
        if (!once($k, "km:$u:$day:$km")) continue; kv_put($k, "kmstand:$u", ['tag' => $day, 'km' => $km]);
        push_to($k, ['title' => account($u)['name'] . ': ' . $km . ' Kilometer geschafft', 'body' => 'Heute bisher ' . z($s) . ' Schritte.', 'tag' => "km-$u", 'url' => "/immerjung/#schritte/$u", 'ttl' => 43200]);
    }
}

/** Bestellte Probe verschicken, nur aus der geplanten Aufgabe. So zeigt sie, ob alles auch ohne geöffnete App klappt. */
function probe_faellig(): void {
    foreach (accounts() as $a) { $k = (int)$a['id']; $p = (int)kv($k, 'probe', 0); if (!$p || $p > time()) continue;
        if (q("DELETE FROM kv WHERE uid = ? AND k = 'probe'", [$k])->rowCount()) push_to($k, ['title' => 'Probe bei geschlossener App', 'body' => 'Verschickt um ' . date('H:i') . ' Uhr. Kommt sie erst beim Öffnen der App, bremst das Handy.', 'tag' => 'probe', 'url' => '/immerjung/#einrichten']); }
}

/** Höchstens eine Meldung dieser Art in $tage Tagen */
function selten(int $uid, string $k, int $tage, int $now): bool {
    $l = q('SELECT MAX(at) FROM sent WHERE uid = ? AND substr(k, 1, ?) = ?', [$uid, strlen($k) + 1, "$k:"])->fetchColumn();
    if ($l && $now - (int)$l < $tage * 86400 - 3600) return false;
    return q('INSERT OR IGNORE INTO sent(uid, k, at) VALUES(?,?,?)', [$uid, "$k:" . date('Y-m-d', $now), $now])->rowCount() > 0;
}
/** Wird von run_due() aufgerufen */
function kind_melden(?int $now = null): void {
    $now ??= time(); $all = accounts(); $kind = array_values(array_filter($all, fn($a) => !is_parent($a)))[0] ?? null; if (!$kind) return; $k = (int)$kind['id'];
    if (!q('SELECT 1 FROM subs WHERE uid = ? LIMIT 1', [$k])->fetchColumn()) return; // ohne Mitteilungen nichts verbrauchen
    $an = melden_an($k); $day = date('Y-m-d', $now); $um = fn(string $hm) => strtotime("$day $hm"); $zw = fn(string $a, string $b) => $now >= $um($a) && $now < $um($b);
    $go = fn(string $t, string $b, string $tag, string $url) => push_to($k, ['title' => $t, 'body' => $b, 'tag' => $tag, 'url' => "/immerjung/#$url", 'ttl' => 43200]);
    $L = ['morgens' => 'am Morgen', 'mittags' => 'am Mittag', 'abends' => 'am Abend', 'nachts' => 'zur Nacht'];
    foreach ($all as $a) {
        if (!is_parent($a)) continue; $u = (int)$a['id']; $n = $a['name']; $sh = shares($u); $see = fn(string $x) => $sh[$x] === 2;

        // Abends: was heute noch offen ist. Danach entfällt für diese Zeiten die Meldung nach 3 Stunden.
        if ($an['abend'] && $see('tabletten') && $zw('21:00', '23:30')) {
            $sl = active_slots($u); $zeit = fn($x) => preg_match('/^\d{2}:\d{2}$/', $x['time'] ?? '') ? strtotime("$day {$x['time']}") : PHP_INT_MAX;
            $ab = min($um('22:30'), max($um('21:00'), isset($sl['abends']) ? $zeit($sl['abends']) + 3600 : 0));
            if ($now >= $ab) { $done = ticked($u, $day); $o = array_keys(array_filter($sl, fn($x, $s) => $zeit($x) + 3600 <= $now && !in_array($s, $done, true), ARRAY_FILTER_USE_BOTH));
                if ($o && once($k, "abend:$u:$day")) { foreach ($o as $s) once($k, "miss:$u:tabl:$day:$s"); $go("$n: heute noch Tabletten offen", 'Nicht oder nicht ganz abgehakt: ' . implode(', ', array_map(fn($s) => $L[$s], $o)) . '. Vielleicht nur vergessen zu tippen. Ruf kurz an.', "miss-$u-abend", "person/$u"); } }
        }
        $dev = kv($u, 'device_hash') ? strtotime((string)kv($u, 'device_last', '')) : false; // letzte Übertragung vom Handy
        // Mittags kaum Schritte, nur wenn das Handy heute mittag übertragen hat
        if ($an['schritte'] && $see('bewegung') && $dev && $dev >= $um('12:00') && $zw('13:00', '16:00')) {
            [$s0, $n0] = schritte_schnitt(bewegung_tage($u, tag_plus($day, -28), tag_plus($day, -1))); $s = steps_on($u, $day);
            if ($n0 >= 7 && $s0 >= 1500 && $s < $s0 * 0.1 && !has_e($u, 'walk', $day) && !has_e($u, 'act', $day) && once($k, "kaum:$u:$day")) $go("$n: heute kaum Schritte", ($s ? 'Bis ' . date('H:i', $now) . ' Uhr nur ' . z($s) : 'Bis ' . date('H:i', $now) . ' Uhr noch keine') . ' Schritte, sonst etwa ' . z(round($s0, -2)) . ' am ganzen Tag. Vielleicht liegt nur das Handy daneben.', "kaum-$u", "schritte/$u");
        }
        // Ein Tag ohne Daten vom Handy: einmal je Unterbrechung
        if ($an['daten'] && $see('bewegung') && $dev && $now - $dev >= 86400 && $zw('09:00', '20:00') && once($k, "daten:$u:$dev")) $go("$n: keine Daten vom Handy", 'Seit ' . date('d.m., H:i', $dev) . ' Uhr kam nichts mehr an. Vielleicht ist das Handy aus oder ohne Internet.', "daten-$u", "schritte/$u");

        if (!$zw('10:00', '20:00')) continue;
        if ($an['trend'] && $see('bewegung')) {
            [$s, $x] = schritte_schnitt(bewegung_tage($u, tag_plus($day, -7), tag_plus($day, -1))); [$s0, $x0] = schritte_schnitt(bewegung_tage($u, tag_plus($day, -35), tag_plus($day, -8)));
            if ($x >= 5 && $x0 >= 14 && $s <= $s0 * 0.7 && selten($k, "trend:$u", 14, $now)) $go("$n bewegt sich weniger als sonst", 'Letzte 7 Tage im Schnitt ' . z(round($s, -2)) . ' Schritte am Tag, davor ' . z(round($s0, -2)) . '. Frag doch mal, wie es geht.', "trend-$u", "statistik/$u");
        }
        if ($an['druck'] && $see('blutdruck')) {
            $B = bp_tage($u, tag_plus($day, -6), $day); $h = count(array_filter($B, fn($x) => $x[0] >= BP_HOCH[0] || $x[1] >= BP_HOCH[1]));
            if ($h >= 3 && selten($k, "bphoch:$u", 14, $now)) $go("$n: Blutdruck mehrmals erhöht", "An $h von " . count($B) . ' Messtagen ab 135 zu 85, im Schnitt ' . round(mittel(array_column($B, 0))) . ' zu ' . round(mittel(array_column($B, 1))) . '. Am besten dem Arzt zeigen.', "bphoch-$u", "werte/$u");
        }
        if ($an['gewicht'] && $see('gewicht') && ($x = abnahme($u, $day)) && selten($k, "gewicht:$u", 30, $now)) $go("$n hat abgenommen", z($x[1] - $x[0], 1) . " kg weniger {$x[2]} (jetzt " . z($x[0], 1) . ' kg). Wenn das nicht gewollt ist, bitte beim Arzt ansprechen.', "gewicht-$u", "person/$u");
    }
    // Sonntags der Wochenbericht, beide Eltern in einer Mitteilung
    if ($an['woche'] && date('N', $now) === '7' && $zw('18:00', '21:00')) {
        $Z = []; foreach ($all as $a) if (is_parent($a)) { $b = bericht($a, $day); if (!$b['werte']) continue; $t = $b['gut'] ? 'Gut: ' . implode(', ', array_slice($b['gut'], 0, 2)) . '.' : ''; $c = $b['acht'] ? 'Achte auf: ' . $b['acht'][0] . '.' : ''; $w = $b['werte'][0]; $Z[] = "{$b['name']}: " . (trim("$t $c") ?: "{$w[0]} {$w[1]}."); }
        if ($Z && once($k, "woche:$day")) $go('Wochenbericht deiner Eltern', implode("\n", $Z), 'woche', 'bericht');
    }
}
