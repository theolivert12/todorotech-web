<?php
/* Erinnerungen und tägliche Sicherung.
 * Aufruf über eine geplante Aufgabe in Plesk (alle 5 Minuten) und nebenbei bei jeder Nutzung der App. „sent“ merkt sich, was schon verschickt wurde. */
declare(strict_types=1);

function background(bool $always = false): void { // $always: auch ohne PHP-FPM (Begleit-App im Hintergrund, da wartet niemand)
    register_shutdown_function(function () use ($always) { $f = function_exists('fastcgi_finish_request'); if ($f) fastcgi_finish_request(); if ($f || $always) { try { run_due(); } catch (Throwable $e) {} } });
}
function once(int $uid, string $k): bool { return q('INSERT OR IGNORE INTO sent(uid, k, at) VALUES(?,?,?)', [$uid, $k, time()])->rowCount() > 0; }
function sent_at(int $uid, string $k): ?int { $x = q('SELECT at FROM sent WHERE uid = ? AND k = ?', [$uid, $k])->fetchColumn(); return $x === false ? null : (int)$x; }

/** Messwoche: 7 Tage je Monat ab dem gewählten Tag. Liefert 1–7 oder 0. */
function bp_day(int $uid): int {
    $p = kv($uid, 'bpplan', []); $mode = $p['mode'] ?? 'woche'; if ($mode === 'aus') return 0; if ($mode === 'immer') return 1;
    $n = (int)date('j') - max(1, min(22, (int)($p['day'] ?? 1))) + 1; return $n >= 1 && $n <= 7 ? $n : 0;
}
/** Tage, für die der Vorrat noch reicht (Bestand am Zähltag minus abgehakte Einnahmen). */
function stock_days(int $uid, array $d): ?int {
    if (!isset($d['stock']) || $d['stock'] === '' || empty($d['since'])) return null;
    $n = array_filter(array_map('floatval', $d['n'] ?? [])); $on = active_slots($uid); $n = array_intersect_key($n, $on); $per = array_sum($n); if ($per <= 0) return null; $used = 0;
    foreach ($n as $s => $c) $used += $c * (int)q("SELECT COUNT(DISTINCT substr(ext_id, 6, 10)) FROM entries WHERE uid = ? AND type = 'tabl' AND (ext_id LIKE ? OR ext_id LIKE ?) AND ts >= ?", [$uid, "tabl:%:$s", "tabl:%:$s:" . ($d['id'] ?? ''), $d['since']])->fetchColumn();
    return (int)max(0, floor(((float)$d['stock'] - $used) / $per));
}

function run_due(): void {
    $lock = fopen($GLOBALS['DIR'] . '/cron.lock', 'c'); if (!$lock || !flock($lock, LOCK_EX | LOCK_NB)) return;
    if ((int)(setting('cron_last') ?? 0) > time() - 55 && !getenv('IJ_TEST')) return;
    setting('cron_last', (string)time());
    $day = today(); $t = fn(string $hm) => preg_match('/^\d{2}:\d{2}$/', $hm) ? strtotime("$day $hm") : PHP_INT_MAX; $now = time();
    $L = ['morgens' => 'am Morgen', 'mittags' => 'am Mittag', 'abends' => 'am Abend', 'nachts' => 'zur Nacht'];
    $all = accounts(); $child = array_values(array_filter($all, fn($a) => !is_parent($a)))[0] ?? null;
    try { kind_melden(); } catch (Throwable $e) { error_log('Immerjung Meldungen: ' . $e->getMessage()); } // Fehler hier dürfen die Erinnerungen der Eltern nie aufhalten
    try { pruefen(); } catch (Throwable $e) { error_log('Immerjung Prüfung: ' . $e->getMessage()); }
    $nach3 = $child && melden_an((int)$child['id'])['tabl'];
    foreach ($all as $a) {
        if (!is_parent($a)) continue;
        $u = (int)$a['id']; $r = (kv($u, 'erinnern', []) ?: []) + ['tabl' => true, 'bp' => true, 'walk' => true, 'story' => true]; $done = ticked($u, $day);
        foreach (active_slots($u) as $s => $x) {
            if (in_array($s, $done, true)) continue; $at = $t($x['time'] ?? ''); $k = "tabl:$day:$s";
            [$got, $of] = slot_state($u, $s, $day); $part = $got ? 'Noch ' . ($of - $got) . " von $of offen. " : '';
            $msg = ['tag' => "tabl-$s", 'url' => '/immerjung/'] + ($of === 1 ? ['actions' => [['action' => "tabl:$day:$s", 'title' => 'Genommen']]] : []); // mehrere Tabletten: einzeln in der App abhaken
            if ($r['tabl'] && $now >= $at && $now < $at + 3 * 3600) {
                $first = sent_at($u, $k);
                if (!$first) { if (once($u, $k)) push_to($u, $msg + ['title' => "Tabletten {$L[$s]}", 'body' => $part . ($now - $at < 2400 && !$got ? 'Es ist Zeit. Danach hier abhaken.' : 'Schon genommen? Dann hier abhaken.')]); }
                elseif ($now - $first >= 2400 && once($u, "$k:2")) push_to($u, $msg + ['title' => "Tabletten {$L[$s]}", 'body' => ($part ?: 'Noch nicht abgehakt. ') . 'Schon genommen? Dann hier tippen.']);
            }
            if ($nach3 && $now >= $at + 3 * 3600 && $now < $at + 6 * 3600 && (int)date('G') >= 7 && shares($u)['tabletten'] === 2 && once((int)$child['id'], "miss:$u:$k"))
                push_to((int)$child['id'], ['title' => "{$a['name']}: Tabletten {$L[$s]} " . ($got ? 'nicht vollständig' : 'nicht') . ' abgehakt', 'body' => 'Vielleicht nur vergessen zu tippen. Ruf kurz an.', 'tag' => "miss-$u-$s", 'url' => '/immerjung/', 'ttl' => 43200]);
        }
        $due = fn(string $hm, int $h = 3) => $now >= $t($hm) && $now < $t($hm) + $h * 3600;
        if ($r['bp'] && ($n = bp_day($u))) {
            $p = kv($u, 'bpplan', []); $c = has_e($u, 'bp', $day); $m = $p['mode'] ?? 'woche';
            if ($due($p['am'] ?? '07:30') && $c < 1 && once($u, "bp:$day:am")) push_to($u, ['title' => 'Blutdruck messen', 'body' => 'Vor den Tabletten: 5 Minuten sitzen, dann zweimal messen.' . ($m === 'woche' ? " Tag $n von 7." : ''), 'tag' => 'bp', 'url' => '/immerjung/#blutdruck']);
            if ($due($p['pm'] ?? '18:30') && !q("SELECT 1 FROM entries WHERE uid = ? AND type = 'bp' AND ts >= ? LIMIT 1", [$u, $day . 'T15'])->fetchColumn() && once($u, "bp:$day:pm")) push_to($u, ['title' => 'Blutdruck am Abend', 'body' => 'Kurz hinsetzen und zweimal messen.', 'tag' => 'bp', 'url' => '/immerjung/#blutdruck']);
        }
        if ($r['walk'] && $due('15:00', 2) && !has_e($u, 'walk', $day) && !has_e($u, 'act', $day) && steps_on($u, $day) < goals_of($u)['steps'] * 0.5 && once($u, "walk:$day")) push_to($u, ['title' => 'Lust auf eine kleine Runde?', 'body' => 'Schon zehn Minuten draußen tun gut.', 'tag' => 'walk', 'url' => '/immerjung/#bewegen']);
        if ($r['story'] && date('N') === '7' && $due('11:00') && once($u, "story:$day")) push_to($u, ['title' => 'Erzähl mal', 'body' => 'Eine neue Frage für dich ist da. Die Familie freut sich auf deine Geschichte.', 'tag' => 'story', 'url' => '/immerjung/#geschichten']);
        if ($due('09:00')) foreach (kv($u, 'treffs', []) ?: [] as $x) if ((int)($x['tag'] ?? 0) === (int)date('N') && once($u, "treff:$day:" . ($x['id'] ?? ''))) push_to($u, ['title' => 'Heute: ' . str_of($x['name'] ?? '', 60), 'body' => ($x['time'] ?? '') !== '' ? "Um {$x['time']} Uhr. Viel Spaß!" : 'Viel Spaß!', 'tag' => 'treff', 'url' => '/immerjung/#treffen']);
        foreach (kv($u, 'termine', []) ?: [] as $x) {
            $d = (string)($x['date'] ?? ''); $w = trim(($x['time'] ?? '') !== '' ? "um {$x['time']} Uhr" : ''); $id = (string)($x['id'] ?? '') . $d;
            if ($d === date('Y-m-d', strtotime('+1 day')) && $due('17:00') && once($u, "ter:$id:1")) push_to($u, ['title' => "Morgen: {$x['title']}", 'body' => trim($w . '. ' . ($x['note'] ?? ''), '. ') ?: 'Dein Termin steht an.', 'tag' => 'termin', 'url' => '/immerjung/#vorsorge']);
            if ($d === $day && $due('07:45', 2) && once($u, "ter:$id:0")) push_to($u, ['title' => "Heute: {$x['title']}", 'body' => $w ?: 'Dein Termin ist heute.', 'tag' => 'termin', 'url' => '/immerjung/#vorsorge']);
        }
        if ($due('10:00')) foreach (kv($u, 'tabletten', [])['drugs'] ?? [] as $d) { $n = stock_days($u, $d); if ($n !== null && $n <= 7 && once($u, 'stock:' . ($d['id'] ?? '') . ':' . ($d['since'] ?? '') . ($n <= 2 ? ':2' : ''))) push_to($u, ['title' => ($d['name'] ?? 'Tabletten') . ' geht zu Ende', 'body' => "Reicht noch für etwa $n Tage. Bitte ein neues Rezept bestellen.", 'tag' => 'stock', 'url' => '/immerjung/#tabletten']); }
    }
    reise_melden();
    if (once(0, "backup:$day")) {
        $f = $GLOBALS['DIR'] . "/backups/immerjung-$day.sqlite"; if (!is_file($f)) db()->exec('VACUUM INTO ' . db()->quote($f));
        foreach (array_slice(array_reverse(glob($GLOBALS['DIR'] . '/backups/*.sqlite')), 14) as $o) @unlink($o);
        q('DELETE FROM pushlog WHERE at < ?', [time() - 14 * 86400]); q('DELETE FROM log WHERE at < ?', [date('Y-m-d', time() - 30 * 86400)]); q('DELETE FROM sent WHERE at < ?', [time() - 60 * 86400]); q('DELETE FROM sessions WHERE seen < ?', [time() - DAYS * 86400]);
    }
}
