<?php
/*
 * Erweiterungen der Fit-API:
 *  - kv:        kleiner Schlüssel/Wert-Speicher für Pläne, Erinnerungen, Einstellungen
 *  - device:    Zugangs-Token für die Android-Begleit-App
 *  - push:      Web-Push (VAPID, RFC 8291 aes128gcm) ohne externe Bibliotheken
 *  - cron:      Erinnerungen versenden + tägliche Datenbank-Sicherung
 *  - webauthn:  Anmeldung per Fingerabdruck/Passkey
 */
declare(strict_types=1);

function b64u(string $s): string { return rtrim(strtr(base64_encode($s), '+/', '-_'), '='); }
function b64u_dec(string $s): string { return base64_decode(strtr($s, '-_', '+/') . str_repeat('=', (4 - strlen($s) % 4) % 4)); }
function kv_get(string $k, $default = null) { $v = setting('kv:' . $k); return $v === null ? $default : json_decode($v, true); }
function kv_set(string $k, $v): void { setting('kv:' . $k, json_encode($v, JSON_UNESCAPED_UNICODE)); }
const KV_KEYS = ['plans', 'reminders', 'profile', 'bp_protocol', 'badges_seen', 'run_settings', 'report', 'daily', 'coach', 'supps', 'templates', 'race', 'challenges', 'fasting', 'injuries', 'nutrition', 'posture', 'recipes', 'notify', 'motiv', 'checkin', 'home'];

/* ---------------- EC-Hilfen ---------------- */
function ec_pub_pem_from_raw(string $raw65): string {
    $der = hex2bin('3059301306072a8648ce3d020106082a8648ce3d030107034200') . $raw65;
    return "-----BEGIN PUBLIC KEY-----\n" . chunk_split(base64_encode($der), 64, "\n") . "-----END PUBLIC KEY-----\n";
}
function ec_raw_pub($key): string {
    $d = openssl_pkey_get_details($key)['ec'];
    return "\x04" . str_pad($d['x'], 32, "\0", STR_PAD_LEFT) . str_pad($d['y'], 32, "\0", STR_PAD_LEFT);
}
function der_sig_to_raw(string $der): string {
    // SEQUENCE { INTEGER r, INTEGER s } -> r||s (je 32 Byte)
    $p = 2; if (ord($der[1]) & 0x80) $p += ord($der[1]) & 0x7f;
    $out = '';
    for ($i = 0; $i < 2; $i++) {
        $len = ord($der[$p + 1]); $int = substr($der, $p + 2, $len); $p += 2 + $len;
        $out .= str_pad(ltrim($int, "\0"), 32, "\0", STR_PAD_LEFT);
    }
    return $out;
}
function hkdf_expand1(string $prk, string $info, int $len): string { return substr(hash_hmac('sha256', $info . "\x01", $prk, true), 0, $len); }

/* ---------------- Web-Push ---------------- */
function vapid(): array {
    $pem = setting('vapid_private');
    if (!$pem) {
        $k = openssl_pkey_new(['curve_name' => 'prime256v1', 'private_key_type' => OPENSSL_KEYTYPE_EC]);
        openssl_pkey_export($k, $pem);
        setting('vapid_private', $pem);
        setting('vapid_public', b64u(ec_raw_pub($k)));
    }
    return ['private' => openssl_pkey_get_private($pem), 'public' => setting('vapid_public')];
}
function webpush_encrypt(string $payload, string $uaPubB64, string $authB64): string {
    $uaPub = b64u_dec($uaPubB64); $auth = b64u_dec($authB64);
    $as = openssl_pkey_new(['curve_name' => 'prime256v1', 'private_key_type' => OPENSSL_KEYTYPE_EC]);
    $asPub = ec_raw_pub($as);
    $shared = openssl_pkey_derive(openssl_pkey_get_public(ec_pub_pem_from_raw($uaPub)), $as, 32);
    $prkKey = hash_hmac('sha256', $shared, $auth, true);
    $ikm = hkdf_expand1($prkKey, "WebPush: info\0" . $uaPub . $asPub, 32);
    $salt = random_bytes(16);
    $prk = hash_hmac('sha256', $ikm, $salt, true);
    $cek = hkdf_expand1($prk, "Content-Encoding: aes128gcm\0", 16);
    $nonce = hkdf_expand1($prk, "Content-Encoding: nonce\0", 12);
    $tag = '';
    $ct = openssl_encrypt($payload . "\x02", 'aes-128-gcm', $cek, OPENSSL_RAW_DATA, $nonce, $tag);
    return $salt . pack('N', 4096) . chr(65) . $asPub . $ct . $tag;
}
function webpush_send(array $sub, array $msg): int {
    $v = vapid();
    $u = parse_url($sub['endpoint']);
    $aud = $u['scheme'] . '://' . $u['host'];
    $h = b64u(json_encode(['typ' => 'JWT', 'alg' => 'ES256']));
    $c = b64u(json_encode(['aud' => $aud, 'exp' => time() + 43200, 'sub' => 'mailto:info@todorotech.de']));
    openssl_sign("$h.$c", $sig, $v['private'], OPENSSL_ALGO_SHA256);
    $jwt = "$h.$c." . b64u(der_sig_to_raw($sig));
    $body = webpush_encrypt(json_encode($msg, JSON_UNESCAPED_UNICODE), $sub['keys']['p256dh'], $sub['keys']['auth']);
    $ch = curl_init($sub['endpoint']);
    curl_setopt_array($ch, [CURLOPT_POST => true, CURLOPT_POSTFIELDS => $body, CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 15,
        CURLOPT_HTTPHEADER => ['Content-Type: application/octet-stream', 'Content-Encoding: aes128gcm', 'TTL: 3600', 'Urgency: normal',
                               "Authorization: vapid t=$jwt, k={$v['public']}"]]);
    curl_exec($ch); $code = curl_getinfo($ch, CURLINFO_HTTP_CODE); curl_close($ch);
    return (int)$code;
}
/** Zu welcher Rubrik gehört eine Benachrichtigung? (für die Schalter unter „Benachrichtigungen“) */
function notify_cat(array $msg): string {
    $t = (string)($msg['tag'] ?? '');
    foreach (['coach-' => 'coach', 'supp-' => 'supps', 'fast-' => 'fasting', 'nutri-' => 'nutrition', 'posture' => 'posture', 'ev-' => 'events', 'crew-' => 'crew', 'weekly' => 'report'] as $p => $c) if (str_starts_with($t, $p)) return $c;
    return 'reminders';
}
function notify_allowed(array $msg): bool {
    if (($msg['tag'] ?? '') === 'test') return true;
    $n = kv_get('notify', []) ?: [];
    if (array_key_exists('all', $n) && !$n['all']) return false;
    $cat = notify_cat($msg);
    if (isset($n['cat'][$cat]) && !$n['cat'][$cat]) return false;
    $off = $n['off'] ?? [];
    if (in_array((string)($msg['tag'] ?? ''), $off, true) || (!empty($msg['kind']) && in_array($msg['kind'], $off, true))) return false;
    if (!empty($n['quiet']['on'])) { // Ruhezeit, z. B. 22:00–07:00
        date_default_timezone_set('Europe/Berlin');
        $now = date('H:i'); $f = (string)($n['quiet']['from'] ?? '22:00'); $to = (string)($n['quiet']['to'] ?? '07:00');
        if ($f <= $to ? ($now >= $f && $now < $to) : ($now >= $f || $now < $to)) return false;
    }
    return true;
}
function push_all(array $msg): array {
    if (!notify_allowed($msg)) return ['muted'];
    unset($msg['kind']);
    $subs = kv_get('push_subs', []); $res = []; $keep = [];
    foreach ($subs as $s) {
        $code = webpush_send($s, $msg); $res[] = $code;
        if ($code !== 404 && $code !== 410) $keep[] = $s; // abgelaufene Abos entfernen
        if ($code !== 404 && $code !== 410 && ($code < 200 || $code >= 300)) fehler_melden("push:$code", 'Eine Erinnerung konnte nicht verschickt werden', 'Der Benachrichtigungsdienst des Handys hat sie nicht angenommen (' . ($code ? "Antwort $code" : 'keine Antwort') . '). Konto: ' . konto_name() . '.');
    }
    kv_set('push_subs', $keep);
    return $res;
}

/* ---------------- Cron ---------------- */
function konto_name(): string { return (string)(account()['name'] ?? uid()); }
/** Beim Öffnen der App: Läuft die geplante Aufgabe in Plesk noch? Sie selbst kann ihr Ausbleiben nicht melden. */
function cron_pruefen(): void {
    $u = uid(); use_user(1); $last = (int)(setting('cron_last') ?? 0); use_user($u);
    if ($last && time() - $last > 2 * 3600) fehler_melden('cron-steht', 'Die Erinnerungen laufen nicht mehr', 'Die geplante Aufgabe in Plesk (alle 5 Minuten) hat sich seit über 2 Stunden nicht erfolgreich gemeldet. Bitte in Plesk unter „Geplante Aufgaben“ nachsehen, ob sie noch eingeschaltet ist.');
}
function run_cron(): array {
    global $DIR;
    date_default_timezone_set('Europe/Berlin');
    $now = time(); $last = (int)(setting('cron_last') ?? ($now - 120));
    if ($now - $last > 6 * 3600) $last = $now - 120; // nach längerer Pause nichts nachholen
    $sent = [];
    foreach (kv_get('reminders', []) as $r) {
        if (empty($r['enabled']) || empty($r['time'])) continue;
        $days = $r['days'] ?? [1, 2, 3, 4, 5, 6, 7];
        if (!empty($r['date'])) { if ($r['date'] !== date('Y-m-d')) continue; }
        elseif (!in_array((int)date('N'), array_map('intval', $days), true)) continue;
        $at = strtotime(date('Y-m-d') . ' ' . $r['time']);
        if ($at > $last && $at <= $now) { push_all(['title' => $r['title'] ?? 'Todorotech Fit', 'body' => $r['body'] ?? '', 'url' => $r['url'] ?? '/fit/', 'tag' => $r['id'] ?? 'fit']); $sent[] = $r['id'] ?? $r['title']; }
    }
    // Coach: meldet sich nur, wenn etwas fehlt
    $coach = array_merge(['enabled' => true, 'morning' => '07:30', 'evening' => '19:00', 'late' => '21:00', 'moodTime' => '21:30'], kv_get('coach', []) ?: []);
    if (!empty($coach['enabled'])) {
        $due = fn($hm) => ($at = strtotime(date('Y-m-d') . ' ' . $hm)) > $last && $at <= $now;
        foreach (coach_messages($coach, $due) as $m) { push_all($m); $sent[] = $m['tag']; }
    }
    $due2 = fn($hm) => ($at = strtotime(date('Y-m-d') . ' ' . $hm)) > $last && $at <= $now;
    foreach (fasting_messages($due2) as $m) { push_all($m); $sent[] = $m['tag']; }
    foreach (nutrition_messages($due2) as $m) { push_all($m); $sent[] = $m['tag']; }
    foreach (posture_messages($due2) as $m) { push_all($m); $sent[] = $m['tag']; }
    try { foreach (event_messages() as $m) { push_all($m); $sent[] = $m['tag']; } } catch (Throwable $e) { fehler_ausnahme('Nachrichten zu Wettbewerben konnten nicht verschickt werden', $e); }
    try { foreach (crew_messages() as $m) { push_all($m); $sent[] = $m['tag']; } } catch (Throwable $e) { fehler_ausnahme('Nachrichten der Kumpels konnten nicht verschickt werden', $e); }
    setting('cron_last', (string)$now);
    $b = run_backup();
    return ['sent' => $sent, 'backup' => $b, 'strava' => run_housekeeping(), 'time' => date('c')];
}
/** Tägliche Sicherung (14 Tage). Gibt true zurück, wenn heute neu angelegt. */
function run_backup(): bool {
    global $DIR;
    date_default_timezone_set('Europe/Berlin');
    $bdir = $DIR . '/backups'; if (!is_dir($bdir)) @mkdir($bdir, 0700, true);
    $pre = uid() === 1 ? 'fit-' : 'u' . uid() . '-';
    $file = $bdir . '/' . $pre . date('Y-m-d') . '.sqlite';
    $backup = false;
    if (!file_exists($file)) {
        try { db()->exec('VACUUM INTO ' . db()->quote($file)); $backup = true; }
        catch (PDOException $e) {
            if (str_contains($e->getMessage(), 'already exists')) return false; // ein gleichzeitiger Aufruf sichert gerade
            if (is_file($file)) @unlink($file); throw $e; // halbe Sicherung nicht stehen lassen
        }
        $all = glob($bdir . '/' . $pre . '*.sqlite'); sort($all); foreach (array_slice($all, 0, max(0, count($all) - 14)) as $old) @unlink($old); }
    return $backup;
}
/** Strava stündlich abgleichen (falls verbunden) und montags den Wochenbericht verschicken. */
function run_housekeeping() {
    $rep = null;
    try { $rep = maybe_weekly_report(); } catch (Throwable $e) { $rep = ['error' => $e->getMessage()]; fehler_ausnahme('Der Wochenbericht konnte nicht erstellt werden', $e); }
    if (!setting('strava_token')) return $rep ? ['report' => $rep] : null;
    $last = strtotime(setting('strava_last_sync') ?? '2000-01-01');
    if (time() - $last < 3600) return null;
    try { $full = !setting('strava_v2'); $r = strava_pull($full); if ($full) setting('strava_v2', '1'); $r['streams'] = fetch_run_streams(25); return $r; }
    catch (FitFehler $e) { // meldet Strava selbst: kurze Ausfälle sind normal, deshalb erst nach 3 Stunden
        fehler_melden('strava:' . uid(), 'Strava wird nicht mehr abgeglichen', 'Seit mindestens 3 Stunden kommen keine Aktivitäten von Strava an. Konto: ' . konto_name() . '. Meldung: ' . fehler_sauber($e->getMessage()) . ' Hält das an, in der App unter Einstellungen → Verbindungen Strava trennen und neu verbinden.', 3 * 3600);
        return ['error' => $e->getMessage()];
    } catch (Throwable $e) { fehler_ausnahme('Der Abgleich mit Strava hat nicht geklappt', $e); return ['error' => $e->getMessage()]; }
}


/* ---------------- Lauf-Details (Strava-Streams) ---------------- */
function streams_table(): void { db()->exec('CREATE TABLE IF NOT EXISTS streams (ext_id TEXT PRIMARY KEY, summary TEXT, series TEXT, fetched TEXT)'); }
function strava_get(string $url, string $token): ?array {
    $ch = curl_init($url); curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 25, CURLOPT_HTTPHEADER => ['Authorization: Bearer ' . $token]]);
    $res = curl_exec($ch); $code = curl_getinfo($ch, CURLINFO_HTTP_CODE); curl_close($ch);
    if ($code === 429) throw new RuntimeException('rate');
    if ($code >= 400) return null;
    $j = json_decode((string)$res, true); return is_array($j) ? $j : null;
}
/** Kennzahlen aus den Zeitreihen eines Laufs. */
function run_metrics(array $S, array $prof): array {
    $t = $S['time'] ?? []; $d = $S['distance'] ?? []; $hr = $S['heartrate'] ?? []; $v = $S['velocity_smooth'] ?? [];
    $cad = $S['cadence'] ?? []; $w = $S['watts'] ?? []; $alt = $S['altitude'] ?? []; $mov = $S['moving'] ?? [];
    $n = count($t); if ($n < 10 || count($d) !== $n) return [];
    // Strava liefert Lauf-Kadenz pro Fuß → Schritte/min = ×2
    $cadAvg = $cad ? array_sum($cad) / max(1, count($cad)) : 0; $cadF = $cadAvg && $cadAvg < 120 ? 2 : 1;
    $maxHr = (float)($prof['maxHr'] ?? 0) ?: (isset($prof['birthYear']) ? 208 - 0.7 * ((int)date('Y') - (int)$prof['birthYear']) : 185);
    $restHr = (float)($prof['restHr'] ?? 55);
    $beats = 0; $steps = 0; $movT = 0; $movD = 0; $zones = [0, 0, 0, 0, 0]; $wSum = 0; $wT = 0; $gain = 0;
    $bands = []; // Tempo bei Puls: 10er-Bänder
    $half = ($d[$n - 1] ?? 0) / 2; $h = [[0, 0, 0], [0, 0, 0]]; // je Hälfte: Strecke, Zeit, Schläge
    for ($i = 1; $i < $n; $i++) {
        $dt = $t[$i] - $t[$i - 1]; if ($dt <= 0 || $dt > 30) continue;
        if ($mov && empty($mov[$i])) continue;
        $dd = max(0, $d[$i] - $d[$i - 1]); $movT += $dt; $movD += $dd;
        if (isset($alt[$i], $alt[$i - 1]) && $alt[$i] > $alt[$i - 1]) $gain += $alt[$i] - $alt[$i - 1];
        if (isset($hr[$i]) && $hr[$i] > 40) {
            $b = $hr[$i] * $dt / 60; $beats += $b;
            $r = ($hr[$i] - $restHr) / max(1, $maxHr - $restHr); $z = $r < .6 ? 0 : ($r < .7 ? 1 : ($r < .8 ? 2 : ($r < .9 ? 3 : 4))); $zones[$z] += $dt;
            $k = (int)(floor($hr[$i] / 10) * 10); $bands[$k] = $bands[$k] ?? [0, 0]; $bands[$k][0] += $dd; $bands[$k][1] += $dt;
            $hh = $d[$i] < $half ? 0 : 1; $h[$hh][0] += $dd; $h[$hh][1] += $dt; $h[$hh][2] += $b;
        }
        if (isset($cad[$i])) $steps += $cad[$i] * $cadF * $dt / 60;
        if (isset($w[$i]) && $w[$i] > 0) { $wSum += $w[$i] * $dt; $wT += $dt; }
    }
    if ($movT < 60) return [];
    $avgHr = $beats ? $beats / ($movT / 60) : null;
    $m = ['dist' => round($movD), 'moving' => round($movT), 'avgHr' => $avgHr ? round($avgHr, 1) : null, 'gain' => round($gain),
        'speed' => round($movD / $movT, 3), 'zones' => array_map('round', $zones), 'cad' => $steps ? round($steps / ($movT / 60), 1) : null];
    if ($beats) { $m['mPerBeat'] = round($movD / $beats, 3); }
    if ($beats && $steps) { $m['stepsPerBeat'] = round($steps / $beats, 3); }
    if ($steps) $m['stride'] = round($movD / $steps, 3);
    if ($wT > 60) { $m['watts'] = round($wSum / $wT, 1); if ($avgHr) $m['wPerBeat'] = round(($wSum / $wT) / $avgHr, 3); }
    if ($h[0][2] > 0 && $h[1][2] > 0 && $h[0][1] > 120 && $h[1][1] > 120) { $ef1 = $h[0][0] / $h[0][2]; $ef2 = $h[1][0] / $h[1][2]; $m['decoupling'] = round(($ef1 - $ef2) / $ef1 * 100, 1); }
    $sp = []; foreach ($bands as $k => [$bd, $bt]) if ($bt >= 120) $sp[$k] = round($bd / $bt, 3); ksort($sp); $m['speedAtHr'] = $sp;
    // Bestzeiten innerhalb des Laufs (gleitendes Fenster über die Distanz)
    $best = []; foreach ([400, 1000, 1609, 5000, 10000, 21097, 42195] as $target) {
        if (($d[$n - 1] ?? 0) < $target) continue; $j = 0; $min = null;
        for ($i = 0; $i < $n; $i++) { while ($j < $n && $d[$j] - $d[$i] < $target) $j++; if ($j >= $n) break;
            $over = $d[$j] - $d[$i]; $tt = ($t[$j] - $t[$i]) * $target / max(1, $over); if ($min === null || $tt < $min) $min = $tt; }
        if ($min) $best[$target] = round($min);
    }
    $m['best'] = $best;
    return $m;
}
/** Zeitreihen auf ~400 Punkte verdichten (für Diagramme). */
function downsample(array $S, int $max = 400): array {
    $n = count($S['time'] ?? []); $step = max(1, (int)ceil($n / $max)); $out = [];
    foreach (['time', 'distance', 'heartrate', 'velocity_smooth', 'cadence', 'watts', 'altitude'] as $k) {
        if (empty($S[$k])) continue; $a = [];
        for ($i = 0; $i < $n; $i += $step) { $sl = array_slice($S[$k], $i, $step); $a[] = round(in_array($k, ['time', 'distance'], true) ? $sl[0] : array_sum($sl) / count($sl), 2); }
        $out[$k] = $a;
    }
    return $out;
}
/** Holt fehlende Lauf-Details (max. $limit Läufe pro Aufruf, schont Strava-Limits). */
function fetch_run_streams(int $limit = 25): array {
    if (!setting('strava_token')) return ['skipped' => 'nicht verbunden'];
    streams_table();
    $q = db()->query("SELECT e.ext_id, e.meta FROM entries e LEFT JOIN streams s ON s.ext_id = e.ext_id WHERE e.type='activity' AND e.source='strava' AND s.ext_id IS NULL ORDER BY e.ts DESC LIMIT " . (int)$limit);
    $rows = $q->fetchAll(); if (!$rows) return ['fetched' => 0];
    $token = strava_token(); $prof = kv_get('profile', []) ?: []; $ok = 0;
    $ins = db()->prepare('INSERT OR REPLACE INTO streams(ext_id, summary, series, fetched) VALUES(?,?,?,?)');
    foreach ($rows as $r) {
        $meta = json_decode($r['meta'] ?? 'null', true) ?: []; $id = $meta['strava_id'] ?? substr($r['ext_id'], 7);
        try { $j = strava_get("https://www.strava.com/api/v3/activities/$id/streams?keys=time,distance,heartrate,velocity_smooth,cadence,watts,altitude,moving&key_by_type=true", $token); }
        catch (RuntimeException $e) { break; } // Limit erreicht – später weiter
        $S = [];
        if ($j) { if (isset($j[0]['type'])) { foreach ($j as $st) $S[$st['type']] = $st['data']; } else { foreach ($j as $k => $st) $S[$k] = $st['data'] ?? []; } }
        $sum = $S ? run_metrics($S, $prof) : [];
        $ins->execute([$r['ext_id'], json_encode($sum ?: ['none' => true]), $S ? json_encode(downsample($S)) : null, now()]); $ok++;
    }
    return ['fetched' => $ok];
}
function recompute_run_metrics(): int {
    streams_table(); $prof = kv_get('profile', []) ?: []; $n = 0;
    // nur möglich, wenn Rohdaten vorhanden sind – wir haben verdichtete Reihen gespeichert; Neuberechnung auf diesen
    foreach (db()->query("SELECT ext_id, series FROM streams WHERE series IS NOT NULL")->fetchAll() as $r) {
        $S = json_decode($r['series'], true) ?: []; $m = run_metrics($S, $prof);
        if ($m) { db()->prepare('UPDATE streams SET summary=? WHERE ext_id=?')->execute([json_encode($m), $r['ext_id']]); $n++; }
    }
    return $n;
}

/* ---------------- Coach ---------------- */
/** Haltung: Erinnerung im Arbeitszeitraum alle N Minuten, aufzustehen bzw. einen 1-Minuten-Reset zu machen. */
function posture_messages(callable $due): array {
    $c = kv_get('posture', []) ?: [];
    if (empty($c['remind'])) return [];
    if (!in_array((int)date('N'), array_map('intval', $c['days'] ?? [1, 2, 3, 4, 5]), true)) return [];
    $from = strtotime(date('Y-m-d') . ' ' . ($c['from'] ?? '09:00')); $to = strtotime(date('Y-m-d') . ' ' . ($c['to'] ?? '17:00'));
    $every = max(30, min(240, (int)($c['every'] ?? 60))) * 60;
    $tips = ['Schultern zurück und runter, Kinn leicht nach hinten – 5 Atemzüge halten.', 'Aufstehen, Arme über den Kopf strecken und das Becken nach vorne schieben.',
        'Brustöffner: Hände hinter dem Rücken verschränken, Brust raus, 20 Sekunden.', 'Kurz gehen: 2 Minuten zum Wasserholen oder die Treppe.',
        'Sitzt du noch aufrecht? Füße flach, Becken hinten an der Lehne, Bildschirm auf Augenhöhe.', 'Hüftbeuger: im Ausfallschritt stehen, Po anspannen, 30 Sekunden pro Seite.'];
    $out = [];
    for ($t = $from + $every; $t <= $to; $t += $every) {
        if ($due(date('H:i', $t))) {
            $out[] = ['title' => 'Haltungs-Check', 'body' => $tips[(int)(($t / $every) + date('z')) % count($tips)], 'url' => '/fit/#haltung/reset', 'tag' => 'posture',
                'actions' => [['action' => 'mob:1', 'title' => '✓ Gemacht'], ['action' => 'open', 'title' => '1-Minuten-Reset']]];
            break;
        }
    }
    return $out;
}

/** Ernährungsplan: Erinnerung zu jeder geplanten Mahlzeit – nur, wenn sie noch nicht eingetragen ist. */
function nutrition_messages(callable $due): array {
    $n = kv_get('nutrition', []) ?: [];
    if (empty($n['active']) || empty($n['remind'])) return [];
    $out = []; $day = (int)date('z');
    $q = db()->prepare("SELECT meta FROM entries WHERE type = 'meal' AND substr(ts,1,10) = ?"); $q->execute([date('Y-m-d')]);
    $done = array_map(fn($r) => (json_decode($r['meta'] ?? 'null', true) ?: [])['kind'] ?? '', $q->fetchAll());
    foreach (($n['meals'] ?? []) as $m) {
        if (empty($m['time']) || !$due($m['time']) || in_array($m['kind'] ?? '', $done, true)) continue;
        $ideas = $m['ideas'] ?? []; $idea = $ideas ? $ideas[$day % count($ideas)] : '';
        $out[] = ['title' => '🍽️ ' . ($m['label'] ?? 'Mahlzeit') . (isset($m['kcal']) ? ' · ~' . (int)$m['kcal'] . ' kcal' : ''),
            'body' => trim(($idea ? "Idee: $idea. " : '') . ($m['rule'] ?? '')), 'url' => '/fit/#ernaehrung', 'tag' => 'nutri-' . ($m['kind'] ?? 'x'),
            'actions' => [['action' => 'meal:' . ($m['kind'] ?? 'snack'), 'title' => '✓ Gegessen'], ['action' => 'open', 'title' => 'Plan öffnen']]];
    }
    return $out;
}

/** Fasten: Erinnerungen zum Essensfenster (öffnet, schließt bald, Fastenzeit beginnt, 5:2-Fastentag). */
/** Fasten-Meilensteine (3, 6, 12, 18 … h) und neuer persönlicher Rekord – je Fastenphase nur einmal, nachts (22–7 Uhr) wird nichts geschickt. */
function fasting_milestone(string $lastTs, float $h, float $target, bool $goalOn): array {
    $hour = (int)date('G'); if ($hour < 7 || $hour >= 22) return [];
    if ($h > 50) return []; // länger her = kein laufendes Fasten mehr, sondern nur nichts eingetragen
    $st = json_decode(setting('fast_ms') ?? '{}', true) ?: [];
    if (($st['start'] ?? '') !== $lastTs) $st = ['start' => $lastTs, 'done' => [], 'record' => false];
    // längste bisherige Fastenphase: Abstand bis zur nächsten Mahlzeit
    $ev = db()->query("SELECT ts, type FROM entries WHERE type IN ('meal','fast') ORDER BY ts")->fetchAll();
    $best = 0; $prev = null;
    foreach ($ev as $e) { if ($prev && $e['type'] === 'meal' && $prev['ts'] < $lastTs && ($g = (strtotime($e['ts']) - strtotime($prev['ts'])) / 3600) <= 50) $best = max($best, $g); $prev = $e; }
    $MS = [3 => ['💧 3 Stunden geschafft', 'Guter Start – der Blutzucker pendelt sich ein. Weiter so!'],
        6 => ['👍 6 Stunden gefastet', 'Super gemacht! Dein Körper stellt langsam auf die Reserven um.'],
        12 => ['🔥 12 Stunden – stark!', 'Halbzeit eines ganzen Tages. Jetzt läuft die Fettverbrennung richtig an.'],
        16 => ['💪 16 Stunden gefastet', 'Das klassische 16:8 ist geschafft. Respekt!'],
        18 => ['🚀 18 Stunden – Wahnsinn!', 'Das schaffen die wenigsten. Du ziehst das richtig durch.'],
        20 => ['⚡ 20 Stunden', 'Warrior-Niveau erreicht. Hör auf deinen Körper und trink genug.'],
        24 => ['🏅 24 Stunden – ein ganzer Tag!', 'Unglaublich. Brich das Fasten später bewusst mit etwas Leichtem.'],
        36 => ['🏆 36 Stunden', 'Extrem stark. Achte auf Salz, Wasser und wie es dir geht.'],
        48 => ['👑 48 Stunden', 'Zwei volle Tage. Bitte nur, wenn du dich gut fühlst – und sanft wieder anfangen.']];
    $new = null;
    foreach ($MS as $m => $_) if ($h >= $m && !in_array($m, $st['done'], true)) { $st['done'][] = $m; $new = $m; }
    if ($new !== null && $goalOn && abs($new - $target) < 0.01) $new = null; // dafür gibt es schon die Ziel-Nachricht
    $rec = !$st['record'] && $best >= 3 && $h > $best + 0.25 && $h >= 3;
    if ($rec) $st['record'] = true;
    setting('fast_ms', json_encode($st));
    $fmt = fn($x) => floor($x) . ' h' . (($mm = (int)round(($x - floor($x)) * 60)) ? ' ' . str_pad((string)$mm, 2, '0', STR_PAD_LEFT) . ' min' : '');
    if ($rec) return [['title' => '🏆 Boah, neuer Rekord!', 'body' => 'Schon ' . $fmt($h) . ' gefastet – so lange hast du noch nie durchgehalten (bisher ' . $fmt($best) . ').' . ($new ? " {$MS[$new][1]}" : ''), 'url' => '/fit/#fasten', 'tag' => 'fast-ms']];
    if ($new !== null) return [['title' => $MS[$new][0], 'body' => $MS[$new][1] . ($best > 0 && $h < $best ? ' Bis zu deinem Rekord (' . $fmt($best) . ') fehlen noch ' . $fmt($best - $h) . '.' : ''), 'url' => '/fit/#fasten', 'tag' => 'fast-ms']];
    return [];
}

function fasting_messages(callable $due): array {
    $f = kv_get('fasting', []) ?: [];
    if (empty($f['active'])) return [];
    $r = array_merge(['open' => true, 'closeSoon' => true, 'close' => false, 'goal' => false], $f['remind'] ?? []);
    $start = $f['start'] ?? '12:00'; $end = $f['end'] ?? '20:00';
    $dow = (int)date('N'); $out = [];
    // Beginn der aktuellen Fastenphase = letzte Mahlzeit oder ausdrücklicher Start
    $lastTs = db()->query("SELECT MAX(ts) FROM entries WHERE type IN ('meal','fast')")->fetchColumn();
    $h = $lastTs ? max(0, (time() - strtotime($lastTs)) / 3600) : null;
    $hTxt = $h !== null ? (floor($h) . ' h ' . str_pad((string)round(($h - floor($h)) * 60), 2, '0', STR_PAD_LEFT) . ' min') : '';
    if ($lastTs && ($r['milestones'] ?? true)) foreach (fasting_milestone($lastTs, $h, (float)($f['target'] ?? 16), !empty($r['goal'])) as $m) $out[] = $m;
    if (($f['method'] ?? '') === '5:2') {
        if (in_array($dow, array_map('intval', $f['fastDays'] ?? [1, 4]), true) && $due('07:30'))
            $out[] = ['title' => '🌱 Heute ist Fastentag (5:2)', 'body' => 'Ziel: rund ' . (int)($f['kcal'] ?? 500) . ' kcal. Viel trinken – Wasser, Tee, Kaffee schwarz.', 'url' => '/fit/#fasten', 'tag' => 'fast-52'];
        return $out;
    }
    if (!in_array($dow, array_map('intval', $f['days'] ?? [1, 2, 3, 4, 5, 6, 7]), true)) return $out;
    $close30 = date('H:i', strtotime(date('Y-m-d') . " $end") - 1800);
    $acts = fn($k, $l) => [['action' => "meal:$k", 'title' => "✓ $l eingetragen"], ['action' => 'open', 'title' => 'Öffnen']];
    $kindNow = fn() => ((int)date('G') < 11 ? ['frueh', 'Frühstück'] : ((int)date('G') < 16 ? ['mittag', 'Mittagessen'] : ['abend', 'Abendessen']));
    if ($r['open'] && $due($start)) { [$k, $l] = $kindNow();
        $out[] = ['title' => '🍽️ Dein Essensfenster ist offen', 'body' => ($hTxt ? "Du hast $hTxt gefastet – stark! " : '') . "Bis $end darfst du essen.", 'url' => '/fit/#fasten', 'tag' => 'fast-open', 'actions' => $acts($k, $l)]; }
    if ($r['closeSoon'] && $start !== $end && $due($close30))
        $out[] = ['title' => '⏳ Noch 30 Minuten Essensfenster', 'body' => "Um $end beginnt deine Fastenzeit. Jetzt noch etwas essen?", 'url' => '/fit/#fasten', 'tag' => 'fast-soon', 'actions' => $acts(...$kindNow())];
    if ($r['close'] && $due($end))
        $out[] = ['title' => '🌙 Fastenzeit beginnt', 'body' => "Ab jetzt nur Wasser, Tee oder schwarzen Kaffee – bis morgen $start.", 'url' => '/fit/#fasten', 'tag' => 'fast-close'];
    $target = (float)($f['target'] ?? 16);
    if ($r['goal'] && $h !== null && $lastTs) {
        $goalAt = date('H:i', (int)(strtotime($lastTs) + $target * 3600));
        if (date('Y-m-d', (int)(strtotime($lastTs) + $target * 3600)) === date('Y-m-d') && $due($goalAt))
            $out[] = ['title' => "🎉 {$target} Stunden gefastet!", 'body' => 'Fastenziel erreicht. Mach weiter oder brich das Fasten bewusst.', 'url' => '/fit/#fasten', 'tag' => 'fast-goal'];
    }
    return $out;
}

function coach_messages(array $c, callable $due): array {
    $g = array_merge(['pushups' => 100, 'activeMin' => 30, 'weeklyKm' => 30], kv_get('daily', []) ?: []);
    $t = date('Y-m-d'); $out = [];
    $q = db()->prepare("SELECT type, v1, v3, meta FROM entries WHERE substr(ts,1,10) = ?"); $q->execute([$t]); $L = $q->fetchAll();
    $push = 0; $trained = false; $weight = false;
    foreach ($L as $e) {
        $m = json_decode($e['meta'] ?? 'null', true) ?: [];
        if ($e['type'] === 'pushups') $push += (float)$e['v1'];
        if ($e['type'] === 'strength' && ($m['ex'] ?? '') === 'pushups') $push += (float)$e['v1'] * ((float)($e['v3'] ?? 1) ?: 1);
        if (in_array($e['type'], ['pushups', 'strength', 'hold', 'activity'], true)) $trained = true;
        if ($e['type'] === 'weight') $weight = true;
    }
    // Serie bis gestern
    [$streak, $joker] = streak_until(date('Y-m-d', strtotime('-1 day')));
    // Verletzung: keine Liegestütz-Erinnerungen, solange eine aktive Verletzung sie pausiert
    $pausePush = false; foreach ((kv_get('injuries', []) ?: []) as $inj) if (empty($inj['end']) && array_intersect(['pushups', 'all'], $inj['pauses'] ?? [])) $pausePush = true;
    if ($pausePush) $g['pushups'] = 0;
    $rest = max(0, (int)$g['pushups'] - (int)$push);
    $sets = $rest ? max(2, (int)ceil($rest / 25)) : 0; $per = $sets ? (int)ceil($rest / $sets) : 0;
    if ($due($c['morning']) && !$weight)
        $out[] = ['title' => 'Guten Morgen 👋', 'body' => 'Kurz aufs Gewicht – dauert 10 Sekunden und hält deinen Trend genau.', 'url' => '/fit/#q/weight', 'tag' => 'coach-morning'];
    if ($due($c['evening'])) {
        if ($rest > 0) $out[] = ['title' => "Noch $rest Liegestütze bis {$g['pushups']}", 'body' => $push > 0 ? "Schon " . (int)$push . " geschafft – z. B. $sets Sätze à $per und der Ring ist zu." : "Heute noch keine – $sets Sätze à $per reichen. Los geht's! 💪", 'url' => '/fit/#q/push', 'tag' => 'coach-evening', 'actions' => [['action' => "push:$per", 'title' => "+$per eingetragen"], ['action' => 'open', 'title' => 'Öffnen']]];
        elseif (!$trained && $streak >= 2) $out[] = ['title' => "🔥 $streak Tage in Folge", 'body' => $joker ? 'Heute noch keine Einheit. Pause ist auch okay: Dein Joker für diese Woche ist noch frei.' : 'Heute fehlt noch eine Einheit, damit die Serie hält.', 'url' => '/fit/#heute', 'tag' => 'coach-evening'];
    }
    // Supplements: Erinnerung nur, wenn die Gruppe heute noch nicht abgehakt ist
    foreach ((kv_get('supps', [])['groups'] ?? []) as $grp) {
        if (empty($grp['remind']) || empty($grp['items'])) continue;
        $done = false; foreach ($L as $e) { if ($e['type'] === 'supp' && ((json_decode($e['meta'] ?? 'null', true) ?: [])['group'] ?? '') === $grp['id']) $done = true; }
        if (!$done && $due($grp['remind'])) $out[] = ['title' => '💊 ' . ($grp['name'] ?? 'Supplements'), 'body' => implode(', ', array_map(fn($i) => $i['name'], $grp['items'])) . ' – schon genommen?', 'url' => '/fit/#heute', 'tag' => 'supp-' . $grp['id'],
            'actions' => [['action' => 'supp:' . $grp['id'], 'title' => '✓ Genommen'], ['action' => 'open', 'title' => 'Öffnen']]];
    }
    // Abend-Check-in (Stimmung/Energie/Stress)
    $mood = false; foreach ($L as $e) if ($e['type'] === 'mood' && empty((json_decode($e['meta'] ?? 'null', true) ?: [])['breath'])) $mood = true;
    if (!$mood && !empty($c['moodTime']) && $due($c['moodTime'])) $out[] = ['title' => 'Wie war dein Tag?', 'body' => '10 Sekunden: Stimmung, Energie, Stress – daraus lernst du, was dir guttut.', 'url' => '/fit/#q/mood', 'tag' => 'coach-mood'];
    if ($due($c['late']) && $rest > 0 && $rest < (int)$g['pushups'])
        $out[] = ['title' => 'Letzter Aufruf für heute', 'body' => "Nur noch $rest Liegestütze – das schaffst du vor dem Schlafen.", 'url' => '/fit/#q/push', 'tag' => 'coach-late', 'actions' => [['action' => "push:" . min($rest, 30), 'title' => '+' . min($rest, 30) . ' eingetragen'], ['action' => 'open', 'title' => 'Öffnen']]];
    elseif ($due($c['late']) && $rest > 0 && $streak >= 3 && !$joker && !$trained)
        $out[] = ['title' => "Serie retten: $streak Tage", 'body' => "Ein schneller Satz $per Liegestütze reicht, damit die Serie weiterläuft.", 'url' => '/fit/#q/push', 'tag' => 'coach-late'];
    return $out;
}

/* ---------------- Wochenbericht ---------------- */
function week_stats(string $from, string $to): array {
    $q = db()->prepare("SELECT * FROM entries WHERE substr(ts,1,10) BETWEEN ? AND ?"); $q->execute([$from, $to]);
    $L = $q->fetchAll(); $meta = fn($e) => json_decode($e['meta'] ?? 'null', true) ?: [];
    $isRun = fn($e) => $e['type'] === 'activity' && preg_match('/run/i', (string)($meta($e)['sport'] ?? ''));
    $runs = array_values(array_filter($L, $isRun));
    $km = array_sum(array_map(fn($e) => (float)$e['v1'], $runs)); $min = array_sum(array_map(fn($e) => (float)$e['v2'], $runs));
    $push = array_values(array_filter($L, fn($e) => $e['type'] === 'pushups'));
    $days = count(array_unique(array_map(fn($e) => substr($e['ts'], 0, 10), array_filter($L, fn($e) => in_array($e['type'], ['pushups', 'strength', 'hold', 'activity'], true)))));
    $avg = function ($a) { $a = array_values(array_filter($a, fn($v) => $v !== null && $v !== '')); return $a ? array_sum($a) / count($a) : null; };
    $rest = array_filter($L, fn($e) => $e['type'] === 'hr' && (($meta($e)['context'] ?? 'ruhe') === 'ruhe'));
    return ['km' => $km, 'runs' => count($runs), 'pace' => $km > 0 ? $min / $km : null, 'longest' => $runs ? max(array_map(fn($e) => (float)$e['v1'], $runs)) : 0,
        'push' => array_sum(array_map(fn($e) => (float)$e['v1'], $push)), 'push_best' => $push ? max(array_map(fn($e) => (float)$e['v1'], $push)) : 0,
        'days' => $days, 'rhr' => $avg(array_map(fn($e) => $e['v1'], $rest)), 'hrv' => $avg(array_map(fn($e) => $meta($e)['rmssd'] ?? null, $rest)),
        'sleep' => $avg(array_map(fn($e) => $e['v1'], array_filter($L, fn($e) => $e['type'] === 'sleep'))),
        'weight' => $avg(array_map(fn($e) => $e['v1'], array_filter($L, fn($e) => $e['type'] === 'weight'))),
        'steps' => $avg(array_map(fn($e) => $e['v1'], array_filter($L, fn($e) => $e['type'] === 'steps')))];
}
function build_weekly_report(?string $monday = null): array {
    date_default_timezone_set('Europe/Berlin');
    $thisMon = $monday ?? date('Y-m-d', strtotime('monday this week'));
    $ws = date('Y-m-d', strtotime("$thisMon -7 days")); $we = date('Y-m-d', strtotime("$thisMon -1 day"));
    $ps = date('Y-m-d', strtotime("$ws -7 days")); $pe = date('Y-m-d', strtotime("$ws -1 day"));
    $A = week_stats($ws, $we); $P = week_stats($ps, $pe);
    $n = fn($v, $d = 0) => $v === null ? '–' : number_format((float)$v, $d, ',', '.');
    $delta = function ($a, $b, $d = 0, $better = 1) use ($n) {
        if ($a === null || $b === null) return '';
        $x = $a - $b; if (abs($x) < pow(10, -$d) / 2) return ' (±0)';
        return ' (' . ($x > 0 ? '+' : '−') . $n(abs($x), $d) . ($x * $better > 0 ? ' ▲' : ' ▼') . ')';
    };
    $pace = fn($p) => $p ? sprintf('%d:%02d /km', floor($p), round(($p - floor($p)) * 60)) : '–';
    $rows = [
        ['Laufen', $n($A['km'], 1) . ' km in ' . $A['runs'] . ($A['runs'] === 1 ? ' Lauf' : ' Läufen') . $delta($A['km'], $P['km'], 1)],
        ['Längster Lauf', $n($A['longest'], 1) . ' km'], ['Ø Tempo', $pace($A['pace'])],
        ['Trainingstage', $A['days'] . ' von 7' . $delta($A['days'], $P['days'])],
        ['Liegestütze', $n($A['push']) . ' (bester Satz ' . $n($A['push_best']) . ')' . $delta($A['push'], $P['push'])],
    ];
    if ($A['rhr'] !== null) $rows[] = ['Ruhepuls Ø', $n($A['rhr']) . ' bpm' . $delta($A['rhr'], $P['rhr'], 0, -1)];
    if ($A['hrv'] !== null) $rows[] = ['HRV Ø', $n($A['hrv']) . ' ms' . $delta($A['hrv'], $P['hrv'])];
    if ($A['sleep'] !== null) $rows[] = ['Schlaf Ø', $n($A['sleep'], 1) . ' h' . $delta($A['sleep'], $P['sleep'], 1)];
    if ($A['steps'] !== null) $rows[] = ['Schritte Ø', $n($A['steps']) . $delta($A['steps'], $P['steps'])];
    if ($A['weight'] !== null) $rows[] = ['Gewicht Ø', $n($A['weight'], 1) . ' kg' . $delta($A['weight'], $P['weight'], 1, 0)];
    // Ziele
    $goals = [];
    foreach (db()->query("SELECT * FROM goals WHERE end >= '$ws' AND start <= '$we'")->fetchAll() as $g) {
        $to = min($we, $g['end']);
        if ($g['metric'] === 'pushups_sum' || $g['metric'] === 'pushups_max') {
            $q = db()->prepare("SELECT " . ($g['metric'] === 'pushups_sum' ? 'SUM(v1)' : 'MAX(v1)') . " FROM entries WHERE type='pushups' AND substr(ts,1,10) BETWEEN ? AND ?");
            $q->execute([$g['start'], $to]); $val = (float)$q->fetchColumn();
            $line = $n($val) . ' / ' . $n($g['target']);
            if ($g['metric'] === 'pushups_sum') {
                $tot = (strtotime($g['end']) - strtotime($g['start'])) / 86400 + 1; $el = (strtotime($to) - strtotime($g['start'])) / 86400 + 1;
                $soll = $g['target'] * $el / $tot; $line .= ' · ' . ($val >= $soll ? 'Vorsprung +' . $n($val - $soll) : 'Rückstand ' . $n($soll - $val));
            }
            $goals[] = [$g['title'], $line];
        }
    }
    $tips = [];
    if ($P['km'] > 0 && $A['km'] > $P['km'] * 1.1) $tips[] = 'Laufumfang um ' . round(($A['km'] / $P['km'] - 1) * 100) . ' % gesteigert – diese Woche nicht weiter erhöhen.';
    if ($A['km'] == 0 && $P['km'] > 0) $tips[] = 'Letzte Woche kein Lauf – mit einem lockeren 5–8 km Lauf wieder einsteigen.';
    if ($A['days'] < 3) $tips[] = 'Weniger als 3 Trainingstage – kurze Einheiten (10 Min.) helfen dranzubleiben.';
    if ($A['hrv'] !== null && $P['hrv'] !== null && $A['hrv'] < $P['hrv'] * 0.9) $tips[] = 'HRV gesunken – Schlaf und Erholung priorisieren.';
    if (!$tips) $tips[] = 'Ausgewogene Woche – weiter so.';
    $short = $n($A['km'], 1) . ' km Laufen · ' . $n($A['push']) . ' Liegestütze · ' . $A['days'] . ($A['days'] === 1 ? ' Trainingstag' : ' Trainingstage');
    return ['from' => $ws, 'to' => $we, 'rows' => $rows, 'goals' => $goals, 'tips' => $tips, 'short' => $short];
}
function report_html(array $r): string {
    $e = fn($s) => htmlspecialchars((string)$s, ENT_QUOTES);
    $tr = fn($rows) => implode('', array_map(fn($x) => '<tr><td style="padding:6px 12px 6px 0;color:#64748b">' . $e($x[0]) . '</td><td style="padding:6px 0;font-weight:600">' . $e($x[1]) . '</td></tr>', $rows));
    $d = fn($k) => date('d.m.', strtotime($k));
    return '<div style="font-family:Arial,sans-serif;max-width:560px;color:#0B1120"><h2 style="margin:0 0 4px">Dein Wochenbericht</h2><p style="color:#64748b;margin:0 0 16px">' . $d($r['from']) . ' – ' . $d($r['to']) . ' · Vergleich zur Vorwoche</p>'
        . '<table style="border-collapse:collapse">' . $tr($r['rows']) . '</table>'
        . ($r['goals'] ? '<h3 style="margin:20px 0 6px">Ziele</h3><table style="border-collapse:collapse">' . $tr($r['goals']) . '</table>' : '')
        . '<h3 style="margin:20px 0 6px">Für diese Woche</h3><ul style="margin:0;padding-left:18px">' . implode('', array_map(fn($t) => '<li>' . $e($t) . '</li>', $r['tips'])) . '</ul>'
        . '<p style="margin:24px 0 0"><a href="https://todorotech.de/fit/#verlauf" style="background:#E11D48;color:#fff;padding:10px 16px;border-radius:10px;text-decoration:none">In der App ansehen</a></p></div>';
}
function send_weekly_report(array $r): array {
    $cfg = kv_get('report', ['push' => true, 'email' => uid() === 1 ? 'info@todorotech.de' : '']);
    $res = [];
    if (!empty($cfg['push'])) $res['push'] = push_all(['title' => 'Dein Wochenbericht', 'body' => $r['short'], 'url' => '/fit/#verlauf', 'tag' => 'weekly']);
    if (!empty($cfg['email']) && filter_var($cfg['email'], FILTER_VALIDATE_EMAIL)) {
        $subj = '=?UTF-8?B?' . base64_encode('Fit-Wochenbericht ' . date('d.m.', strtotime($r['from'])) . '–' . date('d.m.', strtotime($r['to'])) . ': ' . $r['short']) . '?=';
        $hdr = "MIME-Version: 1.0\r\nContent-Type: text/html; charset=UTF-8\r\nFrom: Todorotech Fit <fit@todorotech.de>";
        $res['email'] = @mail($cfg['email'], $subj, report_html($r), $hdr, '-ffit@todorotech.de');
    }
    return $res;
}
/** Montags ab 7 Uhr einmal pro Woche verschicken. */
function maybe_weekly_report() {
    date_default_timezone_set('Europe/Berlin');
    $wk = date('o-W');
    if ((int)date('N') !== 1 || (int)date('G') < 7 || setting('report_week') === $wk) return null;
    setting('report_week', $wk);
    return send_weekly_report(build_weekly_report());
}

/* ---------------- CBOR (nur was WebAuthn braucht) ---------------- */
function cbor_decode(string $d, int &$p = 0) {
    $ib = ord($d[$p++]); $mt = $ib >> 5; $ai = $ib & 31;
    $len = $ai < 24 ? $ai : ($ai === 24 ? ord($d[$p++]) : ($ai === 25 ? unpack('n', substr($d, ($p += 2) - 2, 2))[1] : ($ai === 26 ? unpack('N', substr($d, ($p += 4) - 4, 4))[1] : 0)));
    switch ($mt) {
        case 0: return $len;
        case 1: return -1 - $len;
        case 2: case 3: $s = substr($d, $p, $len); $p += $len; return $s;
        case 4: $a = []; for ($i = 0; $i < $len; $i++) $a[] = cbor_decode($d, $p); return $a;
        case 5: $m = []; for ($i = 0; $i < $len; $i++) { $k = cbor_decode($d, $p); $m[$k] = cbor_decode($d, $p); } return $m;
        case 7: return $ai === 20 ? false : ($ai === 21 ? true : null);
    }
    throw new Exception('CBOR nicht unterstützt');
}
function rp_id(): string { global $CFG; return getenv('FIT_RP_ID') ?: parse_url($CFG['base_url'], PHP_URL_HOST); }
function origin_ok(string $origin): bool { global $CFG; $u = parse_url($CFG['base_url']); return $origin === getenv('FIT_ORIGIN') || $origin === $u['scheme'] . '://' . $u['host']; }


/* ---------------- Wettbewerbe (gemeinsam für alle Konten, in accounts.sqlite) ----------------
   Gezählt wird aus den eigenen Einträgen jeder Person – sichtbar ist nur der Tageswert der gewählten Kennzahl, und nur für Teilnehmende. */
const EV_METRICS = ['pushups' => ['Liegestütze', ''], 'steps' => ['Schritte', ''], 'runkm' => ['Lauf-Kilometer', 'km'], 'activemin' => ['Aktive Minuten', 'min'],
    'plank' => ['Plank: längste Zeit', ''], 'back' => ['Superman und Schulterbrücke', '']];
function ev_num(string $metric, float $v): string {
    if ($metric === 'plank') return sprintf('%d:%02d min', intdiv((int)round($v), 60), (int)round($v) % 60);
    $unit = EV_METRICS[$metric][1]; return number_format($v, $metric === 'runkm' ? 1 : 0, ',', '.') . ($unit ? " $unit" : '');
}
function edb(): PDO {
    static $ok = false; $a = adb();
    if (!$ok) { $a->exec("CREATE TABLE IF NOT EXISTS events (id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, metric TEXT NOT NULL, mode TEXT NOT NULL DEFAULT 'sum', start TEXT NOT NULL, end TEXT NOT NULL, goal REAL, created_by INTEGER NOT NULL, created TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS event_members (event_id INTEGER NOT NULL, uid INTEGER NOT NULL, joined TEXT NOT NULL, PRIMARY KEY (event_id, uid));
      CREATE TABLE IF NOT EXISTS event_credits (event_id INTEGER NOT NULL, uid INTEGER NOT NULL, max_id INTEGER NOT NULL, created TEXT NOT NULL, PRIMARY KEY (event_id, uid));"); $ok = true; }
    return $a;
}
/** Von Hand eingetragene Liegestütze: zählen im Wettbewerb nur, wenn der Admin sie einmalig nachgezählt hat (event_credits). */
const EV_HAND = "((type='pushups' AND source NOT IN ('camera','sensor','counter')) OR (type='strength' AND json_extract(meta,'$.ex')='pushups')) AND v1 > 0 AND v1 <= 500";
const EV_HAND_V = "v1 * (CASE WHEN type='strength' THEN COALESCE(NULLIF(v3,0),1) ELSE 1 END)";
/** Tageswerte der Handeinträge bis zur Eintrags-Nr. $maxId (null = alle). */
function ev_hand(int $u, string $from, string $to, ?int $maxId = null): array {
    $prev = uid(); use_user($u);
    try {
        $q = db()->prepare('SELECT substr(ts,1,10) d, SUM(' . EV_HAND_V . ') v FROM entries WHERE ' . EV_HAND . ' AND id <= ? AND substr(ts,1,10) BETWEEN ? AND ? GROUP BY d');
        $q->execute([$maxId ?? PHP_INT_MAX, $from, $to]); $out = [];
        foreach ($q->fetchAll() as $r) $out[$r['d']] = round((float)$r['v']);
        return $out;
    } catch (Throwable $e) { return []; } finally { use_user($prev); }
}
/** Tageswerte einer Person für eine Kennzahl im Zeitraum (Datum => Wert). */
function ev_daily(int $u, string $metric, string $from, string $to): array {
    $prev = uid(); use_user($u);
    try {
        $sql = match ($metric) {
            // Liegestütze: alles, was mit Kamera- oder Sensor-Zähler aufgenommen wurde (auch Tippen/+1 dort) – nur reine Handeingaben zählen nicht
            'pushups' => "SELECT substr(ts,1,10) d, SUM(v1) v FROM entries WHERE type='pushups' AND source IN ('camera','sensor','counter') AND v1 > 0 AND v1 <= 500 AND substr(ts,1,10) BETWEEN ? AND ? GROUP BY d",
            // Plank: längste Zeit am Stück je Tag, gemessen mit Kamera oder Bewegungssensor
            'plank' => "SELECT substr(ts,1,10) d, MAX(v1) v FROM entries WHERE type='hold' AND json_extract(meta,'$.ex')='plank' AND source IN ('camera','sensor') AND v1 > 0 AND v1 <= 7200 AND substr(ts,1,10) BETWEEN ? AND ? GROUP BY d",
            'back' => "SELECT substr(ts,1,10) d, SUM(v1) v FROM entries WHERE type='strength' AND json_extract(meta,'$.ex') IN ('superman','bridge') AND source='camera' AND v1 > 0 AND v1 <= 500 AND substr(ts,1,10) BETWEEN ? AND ? GROUP BY d",
            'steps' => "SELECT substr(ts,1,10) d, MAX(v1) v FROM entries WHERE type='steps' AND substr(ts,1,10) BETWEEN ? AND ? GROUP BY d",
            'runkm' => "SELECT substr(ts,1,10) d, SUM(v1) v FROM entries WHERE type='activity' AND json_extract(meta,'$.sport') IN ('Run','TrailRun','VirtualRun','Laufen') AND substr(ts,1,10) BETWEEN ? AND ? GROUP BY d",
            // aktive Minuten: max(Workouts, Trainingsminuten von Uhr/Handy) + Mobilität
            'activemin' => "SELECT d, MAX(SUM(CASE WHEN t='activity' THEN v ELSE 0 END), MAX(CASE WHEN t='dev' THEN v ELSE 0 END)) + SUM(CASE WHEN t='mobility' THEN v ELSE 0 END) v FROM (
                SELECT substr(ts,1,10) d, type t, COALESCE(v2,0) v FROM entries WHERE type='activity' AND substr(ts,1,10) BETWEEN ? AND ?
                UNION ALL SELECT substr(ts,1,10), 'mobility', COALESCE(v1,0) FROM entries WHERE type='mobility' AND substr(ts,1,10) BETWEEN ? AND ?
                UNION ALL SELECT substr(ts,1,10), 'dev', COALESCE(json_extract(meta,'$.exerciseMin'), ROUND(COALESCE(v1,0) / 100.0)) FROM entries WHERE type='steps' AND substr(ts,1,10) BETWEEN ? AND ?) GROUP BY d",
        };
        $q = db()->prepare($sql); $q->execute(array_merge(...array_fill(0, substr_count($sql, 'BETWEEN ? AND ?'), [$from, $to]))); $out = [];
        foreach ($q->fetchAll() as $r) $out[$r['d']] = round((float)$r['v'], $metric === 'runkm' ? 1 : 0);
        return $out;
    } catch (Throwable $e) { return []; } finally { use_user($prev); }
}
function ev_state(array $ev): string { $t = date('Y-m-d'); return $t < $ev['start'] ? 'soon' : ($t > $ev['end'] ? 'done' : 'live'); }
/** Rangliste: Summe bis Stichtag oder bester Einzeltag. */
function ev_board(array $ev, bool $series = false): array {
    date_default_timezone_set('Europe/Berlin');
    $q = edb()->prepare('SELECT m.uid, a.name FROM event_members m JOIN accounts a ON a.id = m.uid WHERE m.event_id = ?'); $q->execute([$ev['id']]);
    $to = min($ev['end'], date('Y-m-d')); $rows = []; $credit = [];
    if ($ev['metric'] === 'pushups') { $c = edb()->prepare('SELECT uid, max_id FROM event_credits WHERE event_id = ?'); $c->execute([$ev['id']]); $credit = $c->fetchAll(PDO::FETCH_KEY_PAIR); }
    foreach ($q->fetchAll() as $m) {
        $d = $ev['start'] <= $to ? ev_daily((int)$m['uid'], $ev['metric'], $ev['start'], $to) : [];
        $extra = 0; if (isset($credit[$m['uid']])) { foreach (ev_hand((int)$m['uid'], $ev['start'], $to, (int)$credit[$m['uid']]) as $k => $v) { $d[$k] = ($d[$k] ?? 0) + $v; $extra += $v; } ksort($d); }
        $score = $ev['mode'] === 'day' ? ($d ? max($d) : 0) : array_sum($d);
        $best = $d ? array_search(max($d), $d, true) : null;
        $r = ['uid' => (int)$m['uid'], 'name' => $m['name'], 'score' => round($score, 1), 'today' => $d[date('Y-m-d')] ?? 0, 'bestDay' => $best, 'me' => (int)$m['uid'] === uid()];
        if ($extra) $r['credit'] = $extra;
        if ($series) {
            $r['days'] = $d;
            // nicht gewertete Handeinträge sieht nur die Person selbst und der Admin (zum Nachzählen)
            if ($ev['metric'] === 'pushups' && ($r['me'] || is_admin())) { $r['open'] = array_sum(ev_hand((int)$m['uid'], $ev['start'], $to)) - $extra; $r['credited'] = isset($credit[$m['uid']]); }
        }
        $rows[] = $r;
    }
    usort($rows, fn($a, $b) => $b['score'] <=> $a['score'] ?: strcmp($a['name'], $b['name']));
    $rank = 0; $prevScore = null; foreach ($rows as $i => &$r) { if ($r['score'] !== $prevScore) $rank = $i + 1; $r['rank'] = $rank; $prevScore = $r['score']; } unset($r);
    return $rows;
}
function ev_public(array $ev, bool $series = false): array {
    $board = ev_board($ev, $series);
    $c = account((int)$ev['created_by']);
    return ['id' => (int)$ev['id'], 'title' => $ev['title'], 'metric' => $ev['metric'], 'mode' => $ev['mode'], 'start' => $ev['start'], 'end' => $ev['end'], 'goal' => $ev['goal'] !== null ? (float)$ev['goal'] : null,
        'state' => ev_state($ev), 'by' => $c['name'] ?? '?', 'mine' => (int)$ev['created_by'] === uid(), 'joined' => (bool)array_filter($board, fn($r) => $r['me']), 'board' => $board];
}
/** Push an alle anderen Konten (mit eigener Benachrichtigung). */
function push_others(array $msg, array $only = []): void {
    $prev = uid();
    foreach (adb()->query('SELECT id FROM accounts')->fetchAll() as $a) {
        $u = (int)$a['id']; if ($u === $prev || ($only && !in_array($u, $only, true))) continue;
        use_user($u); try { push_all($msg); } catch (Throwable $e) {}
    }
    use_user($prev);
}
/** Serie bis zu einem Tag. Ein verpasster Tag je Woche (Mo–So) ist frei (Joker), Tage mit eingetragener Verletzung zählen nicht als verpasst.
    Muss zu streak() in pro.js passen. Gibt [Länge, Joker diese Woche noch frei] zurück. */
function streak_until(string $d): array {
    $days = array_flip(db()->query("SELECT DISTINCT substr(ts,1,10) FROM entries WHERE type IN ('pushups','strength','hold','activity')")->fetchAll(PDO::FETCH_COLUMN));
    $inj = kv_get('injuries', []) ?: []; $hurt = function ($k) use ($inj) { foreach ($inj as $i) if (($i['start'] ?? '9') <= $k && (empty($i['end']) || $i['end'] >= $k)) return true; return false; };
    $first = $days ? min(array_keys($days)) : '9999'; $n = 0; $used = []; $wk = fn($k) => date('o-W', strtotime($k)); $gap = [];
    for (; $d >= $first; $d = date('Y-m-d', strtotime("$d -1 day"))) {
        if (isset($days[$d])) { $n++; foreach ($gap as $w) $used[$w] = 1; $gap = []; continue; }
        if ($hurt($d)) continue;
        if (isset($used[$wk($d)]) || in_array($wk($d), $gap, true)) break;
        $gap[] = $wk($d);
    }
    return [$n, !isset($used[date('o-W')])];
}

/* ---------------- Kumpels: Teamziel und Anfeuern (freiwillig, je Person einschaltbar) ----------------
   Teamziel: sichtbar ist nur das insgesamt bewegte Gewicht. Anfeuern: sichtbar ist nur, OB und welche Art heute trainiert wurde. */
const CREW_EMOJI = ['💪', '🔥', '👏'];
function crew_db(): PDO {
    static $ok = false; $a = adb();
    if (!$ok) { $a->exec("CREATE TABLE IF NOT EXISTS crew (uid INTEGER PRIMARY KEY, team INTEGER NOT NULL DEFAULT 0, cheer INTEGER NOT NULL DEFAULT 0, kg REAL NOT NULL DEFAULT 0, updated TEXT);
      CREATE TABLE IF NOT EXISTS cheers (from_uid INTEGER NOT NULL, to_uid INTEGER NOT NULL, day TEXT NOT NULL, emoji TEXT NOT NULL, created TEXT NOT NULL, PRIMARY KEY (from_uid, to_uid, day));"); $ok = true; }
    return $a;
}
function crew_row(int $u): array { $q = crew_db()->prepare('SELECT * FROM crew WHERE uid = ?'); $q->execute([$u]); return $q->fetch() ?: ['uid' => $u, 'team' => 0, 'cheer' => 0, 'kg' => 0]; }
/** Was hat eine Person heute trainiert? Nur die Art, keine Zahlen. */
function crew_today(int $u): array {
    $prev = uid(); use_user($u);
    try {
        $q = db()->prepare("SELECT DISTINCT CASE WHEN type='pushups' THEN 'Liegestütze' WHEN type='strength' THEN 'Krafttraining' WHEN type='hold' THEN 'Halteübung' WHEN json_extract(meta,'$.sport') IN ('Run','TrailRun','VirtualRun','Laufen') THEN 'Lauf' ELSE 'Sport' END FROM entries WHERE type IN ('pushups','strength','hold','activity') AND substr(ts,1,10) = ?");
        $q->execute([date('Y-m-d')]); return $q->fetchAll(PDO::FETCH_COLUMN);
    } catch (Throwable $e) { return []; } finally { use_user($prev); }
}
function crew_people(string $col): array { // $col: 'team' oder 'cheer'
    return crew_db()->query("SELECT c.uid, a.name, c.kg FROM crew c JOIN accounts a ON a.id = c.uid WHERE c.$col = 1 ORDER BY c.kg DESC, a.name")->fetchAll();
}
function crew_state(): array {
    date_default_timezone_set('Europe/Berlin'); $me = crew_row(uid()); $t = date('Y-m-d');
    $out = ['team' => (bool)$me['team'], 'cheer' => (bool)$me['cheer'], 'others' => (int)adb()->query('SELECT COUNT(*) FROM accounts')->fetchColumn() - 1, 'members' => [], 'feed' => [], 'got' => []];
    $out['teamN'] = count(crew_people('team')); $out['cheerN'] = count(crew_people('cheer'));
    if ($me['team']) $out['members'] = array_map(fn($p) => ['name' => $p['name'], 'kg' => round((float)$p['kg']), 'me' => (int)$p['uid'] === uid()], crew_people('team'));
    if ($me['cheer']) {
        $q = crew_db()->prepare('SELECT to_uid, emoji FROM cheers WHERE from_uid = ? AND day = ?'); $q->execute([uid(), $t]); $sent = $q->fetchAll(PDO::FETCH_KEY_PAIR);
        foreach (crew_people('cheer') as $p) if ((int)$p['uid'] !== uid()) $out['feed'][] = ['uid' => (int)$p['uid'], 'name' => $p['name'], 'did' => crew_today((int)$p['uid']), 'sent' => $sent[$p['uid']] ?? null];
        $q = crew_db()->prepare('SELECT a.name, c.emoji FROM cheers c JOIN accounts a ON a.id = c.from_uid WHERE c.to_uid = ? AND c.day = ?'); $q->execute([uid(), $t]); $out['got'] = $q->fetchAll();
    }
    return $out;
}
/** Cron: ein Kumpel hat heute trainiert (je Person einmal am Tag). */
function crew_messages(): array {
    date_default_timezone_set('Europe/Berlin'); $h = (int)date('G'); if ($h < 8 || $h >= 22 || !crew_row(uid())['cheer']) return [];
    $t = date('Y-m-d'); $seen = kv_get('crew_seen', []) ?: []; if (($seen['d'] ?? '') !== $t) $seen = ['d' => $t, 'u' => []]; $out = [];
    foreach (crew_people('cheer') as $p) {
        $u = (int)$p['uid']; if ($u === uid() || in_array($u, $seen['u'], true)) continue;
        $did = crew_today($u); if (!$did) continue; $seen['u'][] = $u;
        $q = crew_db()->prepare('SELECT 1 FROM cheers WHERE from_uid = ? AND to_uid = ? AND day = ?'); $q->execute([uid(), $u, $t]); if ($q->fetchColumn()) continue;
        $out[] = ['title' => "{$p['name']} hat heute trainiert", 'body' => implode(', ', $did) . '. Feuerst du an?', 'url' => '/fit/#ansporn', 'tag' => "crew-$u", 'kind' => 'crew-done',
            'actions' => [['action' => "cheer:$u:0", 'title' => '💪'], ['action' => "cheer:$u:1", 'title' => '🔥']]];
    }
    kv_set('crew_seen', $seen); return $out;
}
/** Cron: überholt worden? Wettbewerb vorbei? (je Person) */
function event_messages(): array {
    date_default_timezone_set('Europe/Berlin');
    $q = edb()->prepare('SELECT e.* FROM events e JOIN event_members m ON m.event_id = e.id WHERE m.uid = ? AND e.start <= ? AND e.end >= ?');
    $q->execute([uid(), date('Y-m-d'), date('Y-m-d', strtotime('-1 day'))]); $out = [];
    foreach ($q->fetchAll() as $ev) {
        $board = ev_board($ev); if (count($board) < 2) continue;
        $me = current(array_filter($board, fn($r) => $r['me'])); if (!$me) continue;
        $u = fn($v) => ev_num($ev['metric'], (float)$v);
        $state = ev_state($ev);
        if ($state === 'done' || (date('Y-m-d') === $ev['end'] && (int)date('G') >= 23)) {
            if (setting("ev_done_{$ev['id']}")) continue; setting("ev_done_{$ev['id']}", now());
            $win = $board[0];
            $out[] = ['title' => $me['rank'] === 1 ? "🏆 Gewonnen: {$ev['title']}" : "Wettbewerb beendet: {$ev['title']}",
                'body' => $me['rank'] === 1 ? "Platz 1 mit {$u($me['score'])}. Glückwunsch!" : "Sieger: {$win['name']} mit {$u($win['score'])}. Du: Platz {$me['rank']} mit {$u($me['score'])}.", 'url' => "/fit/#wettbewerbe/{$ev['id']}", 'tag' => "ev-{$ev['id']}", 'kind' => 'ev-result'];
            continue;
        }
        $key = "ev_rank_{$ev['id']}"; $old = (int)(setting($key) ?? 0); setting($key, (string)$me['rank']);
        $h = (int)date('G'); $lastPing = (int)(setting("ev_ping_{$ev['id']}") ?? 0);
        if ($old && $me['rank'] > $old && $h >= 8 && $h < 22 && time() - $lastPing > 2 * 3600) {
            setting("ev_ping_{$ev['id']}", (string)time());
            $ahead = $board[$me['rank'] - 2] ?? $board[0];
            $gap = $ahead['score'] - $me['score'];
            $out[] = ['title' => "{$ahead['name']} hat dich überholt", 'body' => "{$ev['title']}: du bist jetzt Platz {$me['rank']} – {$u($gap > 0 ? $gap : 0)} Rückstand.", 'url' => "/fit/#wettbewerbe/{$ev['id']}", 'tag' => "ev-{$ev['id']}", 'kind' => 'ev-overtake'];
        }
    }
    return $out;
}

/* ---------------- Routen ---------------- */
function ext_route(string $r): void {
    switch ($r) {

    case 'GET runs':
        require_login(); streams_table();
        $rows = db()->query("SELECT ext_id, summary FROM streams")->fetchAll();
        out(['runs' => array_map(fn($r) => ['ext_id' => $r['ext_id'], 'm' => json_decode($r['summary'] ?? 'null', true)], $rows),
             'pending' => (int)db()->query("SELECT COUNT(*) FROM entries e LEFT JOIN streams s ON s.ext_id=e.ext_id WHERE e.type='activity' AND e.source='strava' AND s.ext_id IS NULL")->fetchColumn()]);
    case 'GET run':
        require_login(); streams_table();
        $st = db()->prepare('SELECT summary, series FROM streams WHERE ext_id = ?'); $st->execute([(string)($_GET['ext'] ?? '')]); $r = $st->fetch();
        out(['m' => $r ? json_decode($r['summary'] ?? 'null', true) : null, 's' => $r ? json_decode($r['series'] ?? 'null', true) : null]);
    case 'POST runs_fetch':
        require_login(); @set_time_limit(240);
        if (setting('strava_token') && !setting('strava_v2')) { strava_pull(true); setting('strava_v2', '1'); }
        out(fetch_run_streams(40) + ['recomputed' => !empty(body()['recompute']) ? recompute_run_metrics() : 0]);
    case 'GET report':
        require_login();
        $r = build_weekly_report($_GET['monday'] ?? null); $r['config'] = kv_get('report', ['push' => true, 'email' => uid() === 1 ? 'info@todorotech.de' : '']);
        out($r);
    case 'POST report_test':
        require_login();
        out(send_weekly_report(build_weekly_report()));
    case 'GET kv':
        require_login();
        $out = []; foreach (KV_KEYS as $k) $out[$k] = kv_get($k);
        out($out);

    case 'POST kv':
        require_login();
        $b = body();
        if (!in_array($b['k'] ?? '', KV_KEYS, true)) fail('Unbekannter Schlüssel.');
        $json = json_encode($b['v'] ?? null);
        if (strlen($json) > 200000) fail('Zu groß.');
        kv_set($b['k'], $b['v'] ?? null);
        out(['ok' => true]);

    /* ---- Gerät (Android-App) ---- */
    case 'POST device_token':
        require_login();
        $tok = 'fitdev_' . uid() . '_' . b64u(random_bytes(24));
        setting('device_token_hash', hash('sha256', $tok));
        setting('device_token_created', now());
        out(['token' => $tok]);

    case 'GET device_info':
        require_login();
        out(['active' => (bool)setting('device_token_hash'), 'created' => setting('device_token_created'), 'last_sync' => setting('device_last_sync')]);

    case 'POST device_revoke':
        require_login();
        db()->exec("DELETE FROM settings WHERE k IN ('device_token_hash','device_token_created','device_last_sync')");
        out(['ok' => true]);

    /* ---- Apple Health über iPhone-Kurzbefehle ---- */
    case 'POST ingest':
        if (!logged_in() && !device_ok()) fail('Zugangsschlüssel ungültig.', 401);
        $b = body(); if (!$b) { parse_str((string)file_get_contents('php://input'), $b); }
        $known = ['days', 'workouts', 'data', 'date', 'steps', 'restingHr', 'hrv', 'weight', 'sleepH', 'bpSys', 'bpDia', 'exerciseMin', 'activeKcal'];
        if (!$b || !is_array($b) || !array_intersect_key($b, array_flip($known))) fail('Keine gültigen Daten empfangen. Erwartet JSON, z. B. {"steps": 8123, "restingHr": 55}.');
        date_default_timezone_set('Europe/Berlin');
        $num = function ($v, bool $int = false) {   // „8.123“, „7,5“, „52 bpm“ … robust einlesen
            if ($v === null || $v === '') return null; if (is_array($v)) $v = end($v);
            if ($int && is_string($v) && preg_match('/^\s*\d{1,3}([.\s]\d{3})+\s*$/', $v)) return (int)preg_replace('/\D/', '', $v); // „5.432“ = 5432 Schritte
            if (is_numeric($v)) return $int ? (int)round((float)$v) : (float)$v;
            $v = trim((string)$v); if ($int) { $d = preg_replace('/[^0-9]/', '', explode(',', $v)[0]); return $d === '' ? null : (int)$d; }
            if (str_contains($v, ',') && str_contains($v, '.')) $v = str_replace('.', '', $v); $v = str_replace(',', '.', $v); $v = preg_replace('/[^0-9.\-]/', '', $v);
            return is_numeric($v) ? (float)$v : null;
        };
        // Eingang 1: App „Health Auto Export“ ({"data":{"metrics":[…],"workouts":[…]}}) – Eingang 2: einfacher Kurzbefehl (flaches JSON)
        $days = []; $workouts = []; $maxDays = 90;
        if (isset($b['days']) && is_array($b['days'])) {
            $maxDays = 400;
            foreach (array_slice($b['days'], 0, 400) as $d) if (is_array($d) && preg_match('/^\d{4}-\d{2}-\d{2}$/', (string)($d['date'] ?? ''))) $days[$d['date']] = $d;
            if (!setting('strava_token')) foreach (array_slice($b['workouts'] ?? [], 0, 400) as $w) {
                $st = strtotime((string)($w['start'] ?? '')); $min = (float)($w['min'] ?? 0); if (!$st || $min <= 0 || $min > 2000) continue;
                $km = max(0, min(1000, (float)($w['km'] ?? 0))); $hr = (int)($w['hr'] ?? 0);
                $workouts[] = ['type' => 'activity', 'ts' => date('Y-m-d\TH:i:sP', $st), 'v1' => round($km, 2), 'v2' => round($min), 'v3' => $hr > 30 && $hr < 250 ? $hr : null,
                    'note' => mb_substr((string)($w['name'] ?? 'Workout'), 0, 60), 'meta' => ['sport' => preg_replace('/[^A-Za-z]/', '', (string)($w['sport'] ?? 'Workout')) ?: 'Workout', 'apple' => true], 'source' => 'apple', 'ext_id' => 'ios:wo:' . $st, 'upsert' => true];
            }
        } elseif (isset($b['data']) && is_array($b['data'])) {
            $acc = [];
            $dkey = fn($d) => substr((string)$d, 0, 10);
            foreach (($b['data']['metrics'] ?? []) as $m) {
                $n = strtolower((string)($m['name'] ?? '')); $u = strtolower((string)($m['units'] ?? ''));
                foreach (($m['data'] ?? []) as $p) {
                    $q = is_numeric($p['qty'] ?? null) ? (float)$p['qty'] : null; $d = $dkey($p['date'] ?? '');
                    if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $d)) continue;
                    if ($n === 'step_count' && $q !== null) $acc[$d]['steps'][] = $q;
                    elseif ($n === 'resting_heart_rate' && $q) $acc[$d]['rhr'][] = $q;
                    elseif (str_starts_with($n, 'heart_rate_variability') && $q) $acc[$d]['hrv'][] = $q;
                    elseif (in_array($n, ['weight_body_mass', 'body_mass', 'weight'], true) && $q) $acc[$d]['w'][] = str_contains($u, 'lb') ? $q * 0.45359 : $q;
                    elseif ($n === 'active_energy' && $q !== null) $acc[$d]['kcal'][] = str_contains($u, 'kj') ? $q / 4.184 : $q;
                    elseif ($n === 'apple_exercise_time' && $q !== null) $acc[$d]['ex'][] = $q;
                    elseif ($n === 'blood_pressure' && !empty($p['systolic'])) { $acc[$d]['sys'][] = (float)$p['systolic']; $acc[$d]['dia'][] = (float)($p['diastolic'] ?? 0); }
                    elseif ($n === 'sleep_analysis') {
                        if (isset($p['totalSleep']) || isset($p['asleep'])) { // zusammengefasst: Nacht zählt zum Aufwach-Tag
                            $h = (float)($p['totalSleep'] ?? 0) ?: ((float)($p['asleep'] ?? 0) + (float)($p['core'] ?? 0) + (float)($p['deep'] ?? 0) + (float)($p['rem'] ?? 0));
                            $dd = $dkey($p['sleepEnd'] ?? $p['inBedEnd'] ?? $p['date'] ?? ''); if ($h > 0 && $dd) $acc[$dd]['sleep'][] = $h;
                        } elseif ($q && in_array(strtolower((string)($p['value'] ?? '')), ['asleep', 'core', 'deep', 'rem'], true)) {
                            $dd = $dkey($p['endDate'] ?? $p['end'] ?? $p['date'] ?? ''); if ($dd) $acc[$dd]['sleepSum'][] = $q;
                        }
                    }
                }
            }
            $avg = fn($a) => $a ? array_sum($a) / count($a) : null;
            foreach ($acc as $d => $v) $days[$d] = ['steps' => isset($v['steps']) ? array_sum($v['steps']) : null, 'restingHr' => $avg($v['rhr'] ?? []), 'hrv' => $avg($v['hrv'] ?? []),
                'weight' => isset($v['w']) ? end($v['w']) : null, 'sleepH' => isset($v['sleep']) ? max($v['sleep']) : (isset($v['sleepSum']) ? array_sum($v['sleepSum']) : null),
                'bpSys' => $avg($v['sys'] ?? []), 'bpDia' => $avg($v['dia'] ?? []), 'exerciseMin' => isset($v['ex']) ? array_sum($v['ex']) : null, 'activeKcal' => isset($v['kcal']) ? array_sum($v['kcal']) : null];
            // Workouts nur, wenn kein Strava verbunden ist (sonst doppelt)
            if (!setting('strava_token')) foreach (array_slice($b['data']['workouts'] ?? [], 0, 200) as $w) {
                $st = strtotime((string)($w['start'] ?? '')); if (!$st) continue;
                $dur = is_numeric($w['duration'] ?? null) ? (float)$w['duration'] : max(0, strtotime((string)($w['end'] ?? '')) - $st);
                $dist = $w['distance'] ?? null; $km = is_array($dist) ? (float)($dist['qty'] ?? 0) * (str_contains(strtolower((string)($dist['units'] ?? 'km')), 'mi') ? 1.60934 : (str_contains(strtolower((string)($dist['units'] ?? '')), 'm') && !str_contains(strtolower((string)$dist['units']), 'km') ? 0.001 : 1)) : (float)$dist;
                $hr = $w['avgHeartRate']['qty'] ?? $w['heartRate']['avg']['qty'] ?? null;
                $nm = (string)($w['name'] ?? 'Workout'); $sport = preg_match('/lauf|run/i', $nm) ? 'Run' : (preg_match('/rad|cycl|bike/i', $nm) ? 'Ride' : (preg_match('/geh|walk|wander|hik/i', $nm) ? 'Walk' : 'Workout'));
                $workouts[] = ['type' => 'activity', 'ts' => date('Y-m-d\TH:i:sP', $st), 'v1' => round($km, 2), 'v2' => round($dur / 60), 'v3' => $hr ? (int)round($hr) : null, 'note' => $nm,
                    'meta' => ['sport' => $sport, 'apple' => true], 'source' => 'apple', 'ext_id' => 'ios:wo:' . $st, 'upsert' => true];
            }
        } else {
            $date = preg_match('/^\d{4}-\d{2}-\d{2}$/', (string)($b['date'] ?? '')) ? $b['date'] : date('Y-m-d');
            $days[$date] = $b;
        }
        ksort($days); $days = array_slice($days, -$maxDays, null, true);
        $items = $workouts; $got = [];
        foreach ($days as $date => $b) {
        $add = function ($k, $e) use (&$items, &$got, $date) { $items[] = $e + ['source' => 'apple', 'ext_id' => "ios:$k:$date", 'upsert' => true]; $got[] = $k; };
        $ex = $num($b['exerciseMin'] ?? null); $kcal = $num($b['activeKcal'] ?? null); // nur als Zusatzinfo, damit Strava-Workouts nicht doppelt zählen
        if (($v = $num($b['steps'] ?? null, true)) !== null && $v > 0) $add('steps', ['type' => 'steps', 'ts' => "{$date}T12:00:00", 'v1' => $v, 'meta' => array_filter(['exerciseMin' => $ex ? (int)round($ex) : null, 'kcal' => $kcal ? (int)round($kcal) : null])]);
        $rhr = $num($b['restingHr'] ?? null); $hrv = $num($b['hrv'] ?? null);
        if (($rhr && $rhr > 25 && $rhr < 140) || ($hrv && $hrv > 3)) $add('rest', ['type' => 'hr', 'ts' => "{$date}T06:30:00", 'v1' => $rhr ? (int)round($rhr) : null, 'meta' => array_filter(['context' => 'ruhe', 'rmssd' => $hrv ? (int)round($hrv) : null])]);
        if (($v = $num($b['weight'] ?? null)) && $v > 25 && $v < 300) $add('weight', ['type' => 'weight', 'ts' => "{$date}T07:00:00", 'v1' => round($v, 1)]);
        if (($v = $num($b['sleepH'] ?? null)) && $v > 0 && $v < 20) $add('sleep', ['type' => 'sleep', 'ts' => "{$date}T07:00:00", 'v1' => round($v, 1)]);
        $sys = $num($b['bpSys'] ?? null); $dia = $num($b['bpDia'] ?? null);
        if ($sys && $dia && $sys > 60 && $dia > 30) $add('bp', ['type' => 'bp', 'ts' => "{$date}T07:15:00", 'v1' => (int)round($sys), 'v2' => (int)round($dia)]);
        }
        $got = array_values(array_unique($got)); if ($workouts) $got[] = count($workouts) . ' Workouts';
        if (!$items) out(['ok' => true, 'saved' => [], 'added' => 0, 'note' => 'Keine neuen Werte (z. B. noch keine Daten für heute).']);
        $r = insert_entries($items); setting('device_last_sync', now()); setting('ios_last', json_encode(['at' => now(), 'got' => $got, 'days' => count($days)]));
        out(['ok' => true, 'saved' => $got, 'added' => $r['added'], 'updated' => $r['updated'] ?? 0]);

    case 'GET ios_info':
        require_login();
        out(['last' => json_decode(setting('ios_last') ?? 'null', true), 'token' => (bool)setting('ios_token_hash')]);

    case 'POST ios_token': // eigener Schlüssel fürs iPhone, damit die Android-App ihren behält
        require_login();
        global $CFG; $tok = 'fitios_' . uid() . '_' . b64u(random_bytes(18));
        setting('ios_token_hash', hash('sha256', $tok));
        out(['token' => $tok, 'url' => $CFG['base_url'] . 'api/?r=ingest&t=' . $tok]);

    /* ---- Push ---- */
    case 'GET push_key':
        require_login();
        out(['key' => vapid()['public'], 'count' => count(kv_get('push_subs', []))]);

    case 'POST push_sub':
        require_login();
        $s = body()['sub'] ?? null;
        if (!is_array($s) || empty($s['endpoint']) || !preg_match('#^https://#', $s['endpoint']) || empty($s['keys']['p256dh']) || empty($s['keys']['auth'])) fail('Ungültiges Abo.');
        $subs = array_values(array_filter(kv_get('push_subs', []), fn($x) => $x['endpoint'] !== $s['endpoint']));
        $subs[] = ['endpoint' => $s['endpoint'], 'keys' => ['p256dh' => $s['keys']['p256dh'], 'auth' => $s['keys']['auth']]];
        kv_set('push_subs', $subs);
        out(['ok' => true, 'count' => count($subs)]);

    case 'POST push_test':
        require_login();
        out(['results' => push_all(['title' => 'Todorotech Fit', 'body' => 'Benachrichtigungen funktionieren ✓', 'url' => '/fit/#heute', 'tag' => 'test'])]);

    case 'GET cron_info':
        require_login();
        global $CFG;
        $cur = uid(); use_user(1); $key = setting('cron_key') ?? setting('cron_key', b64u(random_bytes(18))); $lastC = setting('cron_last'); use_user($cur);
        if (!is_admin()) out(['url' => null, 'shared' => true, 'last' => $lastC ? date('c', (int)$lastC) : null]);
        out(['url' => $CFG['base_url'] . 'api/?r=cron&key=' . $key, 'last' => setting('cron_last') ? date('c', (int)setting('cron_last')) : null]);

    case 'GET cron':
        use_user(1); $key = setting('cron_key');
        if (!$key || !hash_equals($key, (string)($_GET['key'] ?? ''))) fail('Nicht erlaubt.', 403);
        $res = []; $GLOBALS['FAIL_THROWS'] = true; fehler_start();
        foreach (adb()->query('SELECT id, name FROM accounts ORDER BY id')->fetchAll() as $a) {
            use_user((int)$a['id']);
            try { $res[$a['name']] = run_cron(); } catch (Throwable $e) { $res[$a['name']] = ['error' => $e->getMessage()]; fehler_ausnahme('Erinnerungen oder Sicherung sind ausgefallen', $e); }
        }
        out(['users' => $res, 'time' => date('c')]);

    case 'POST client_error': // Programmfehler in der App auf dem Handy
        require_login(); $b = body(); $s = fn($k, $n) => fehler_sauber(mb_substr((string)(is_scalar($b[$k] ?? null) ? $b[$k] : ''), 0, $n));
        $ort = preg_replace('/[^A-Za-z0-9_.:\-]/', '', $s('ort', 80)); $seite = preg_replace('/[^a-z]/', '', $s('seite', 30)); $msg = $s('msg', 300);
        if ($msg === '') out(['ok' => true]);
        $ua = (string)($_SERVER['HTTP_USER_AGENT'] ?? ''); $g = preg_match('/iPhone|iPad|Android|Windows|Macintosh/', $ua, $m) ? $m[0] : 'unbekannt';
        fehler_melden('js:' . md5("$msg|$ort"), 'In der App ist ein Fehler aufgetreten', 'Seite: ' . ($seite ?: 'heute') . "\nGerät: $g\nKonto: " . konto_name() . "\nTechnische Angabe: $msg" . ($ort ? " ($ort)" : ''));
        out(['ok' => true]);

    case 'GET backups':
        require_login();
        global $DIR;
        $l = array_map(fn($f) => ['name' => basename($f), 'size' => filesize($f)], glob($DIR . '/backups/' . (uid() === 1 ? 'fit-' : 'u' . uid() . '-') . '*.sqlite') ?: []);
        out(['backups' => array_reverse($l)]);

    /* ---- WebAuthn / Passkey ---- */
    case 'GET webauthn_status':
        out(['available' => (bool)kv_get('webauthn_creds', [])]);

    case 'GET webauthn_reg_options':
        require_login();
        $_SESSION['wa_chal'] = b64u(random_bytes(32));
        out(['challenge' => $_SESSION['wa_chal'], 'rp' => ['id' => rp_id(), 'name' => 'Todorotech Fit'],
             'user' => ['id' => b64u('fit-user-' . uid()), 'name' => account()['name'] ?? 'fit', 'displayName' => 'Todorotech Fit · ' . (account()['name'] ?? '')],
             'exclude' => array_map(fn($c) => $c['id'], kv_get('webauthn_creds', []))]);

    case 'POST webauthn_reg':
        require_login();
        $b = body();
        $cd = json_decode(b64u_dec((string)($b['clientDataJSON'] ?? '')), true);
        if (($cd['type'] ?? '') !== 'webauthn.create' || !hash_equals($_SESSION['wa_chal'] ?? '-', $cd['challenge'] ?? '') || !origin_ok($cd['origin'] ?? '')) fail('Passkey-Prüfung fehlgeschlagen.', 400);
        $p = 0; $att = cbor_decode(b64u_dec((string)$b['attestationObject']), $p);
        $ad = $att['authData'];
        if (substr($ad, 0, 32) !== hash('sha256', rp_id(), true)) fail('Falsche Domain.', 400);
        $flags = ord($ad[32]); if (!($flags & 0x40)) fail('Keine Schlüsseldaten.', 400);
        $credLen = unpack('n', substr($ad, 53, 2))[1];
        $credId = substr($ad, 55, $credLen);
        $q = 0; $cose = cbor_decode(substr($ad, 55 + $credLen), $q);
        if (($cose[3] ?? null) !== -7) fail('Nur ES256 wird unterstützt.', 400);
        $pem = ec_pub_pem_from_raw("\x04" . $cose[-2] . $cose[-3]);
        $creds = kv_get('webauthn_creds', []);
        $creds[] = ['id' => b64u($credId), 'pem' => $pem, 'count' => unpack('N', substr($ad, 33, 4))[1], 'created' => now(), 'name' => mb_substr((string)($b['name'] ?? 'Gerät'), 0, 40)];
        kv_set('webauthn_creds', $creds);
        adb()->prepare('INSERT OR REPLACE INTO passkeys(cred_id, uid) VALUES(?, ?)')->execute([$creds[count($creds) - 1]['id'], uid()]);
        unset($_SESSION['wa_chal']);
        out(['ok' => true]);

    case 'GET webauthn_login_options':
        $_SESSION['wa_chal'] = b64u(random_bytes(32));
        out(['challenge' => $_SESSION['wa_chal'], 'rpId' => rp_id(), 'allow' => adb()->query('SELECT cred_id FROM passkeys')->fetchAll(PDO::FETCH_COLUMN)]);

    case 'POST webauthn_login':
        if (too_many_attempts()) fail('Zu viele Versuche. Bitte 15 Minuten warten.', 429);
        $b = body();
        $pk = adb()->prepare('SELECT uid FROM passkeys WHERE cred_id = ?'); $pk->execute([(string)($b['id'] ?? '')]); use_user((int)($pk->fetchColumn() ?: 1));
        $creds = kv_get('webauthn_creds', []);
        $idx = null; foreach ($creds as $i => $c) if ($c['id'] === ($b['id'] ?? '')) $idx = $i;
        $cdRaw = b64u_dec((string)($b['clientDataJSON'] ?? ''));
        $cd = json_decode($cdRaw, true);
        $ad = b64u_dec((string)($b['authenticatorData'] ?? ''));
        $ok = $idx !== null && ($cd['type'] ?? '') === 'webauthn.get' && hash_equals($_SESSION['wa_chal'] ?? '-', $cd['challenge'] ?? '')
            && origin_ok($cd['origin'] ?? '') && substr($ad, 0, 32) === hash('sha256', rp_id(), true) && (ord($ad[32]) & 0x01)
            && openssl_verify($ad . hash('sha256', $cdRaw, true), b64u_dec((string)($b['signature'] ?? '')), $creds[$idx]['pem'], OPENSSL_ALGO_SHA256) === 1;
        unset($_SESSION['wa_chal']);
        if (!$ok) { note_attempt(); fail('Anmeldung per Fingerabdruck fehlgeschlagen.', 403); }
        $cnt = unpack('N', substr($ad, 33, 4))[1];
        if ($cnt !== 0 && $cnt <= (int)$creds[$idx]['count']) fail('Passkey-Zähler ungültig.', 403);
        $creds[$idx]['count'] = $cnt; kv_set('webauthn_creds', $creds);
        login_ok(uid());
        out(['ok' => true]);

    case 'GET webauthn_list':
        require_login();
        out(['creds' => array_map(fn($c) => ['id' => $c['id'], 'name' => $c['name'], 'created' => $c['created']], kv_get('webauthn_creds', []))]);

    case 'POST webauthn_delete':
        require_login();
        $id = body()['id'] ?? '';
        kv_set('webauthn_creds', array_values(array_filter(kv_get('webauthn_creds', []), fn($c) => $c['id'] !== $id)));
        adb()->prepare('DELETE FROM passkeys WHERE cred_id = ? AND uid = ?')->execute([$id, uid()]);
        out(['ok' => true]);

    case 'POST crew': // Stand abholen, eigenes bewegtes Gewicht mitgeben
        require_login(); $kg = body()['kg'] ?? null;
        if (is_numeric($kg) && (float)$kg >= 0 && (float)$kg < 1e8) crew_db()->prepare('UPDATE crew SET kg = ?, updated = ? WHERE uid = ? AND team = 1')->execute([round((float)$kg), now(), uid()]);
        out(crew_state());
    case 'POST crew_set':
        require_login(); $b = body(); $r0 = crew_row(uid());
        $team = array_key_exists('team', $b) ? (int)!empty($b['team']) : (int)$r0['team']; $cheer = array_key_exists('cheer', $b) ? (int)!empty($b['cheer']) : (int)$r0['cheer'];
        $kg = $team ? (is_numeric($b['kg'] ?? null) ? max(0, min(1e8, (float)$b['kg'])) : (float)$r0['kg']) : 0; // beim Aussteigen wird der eigene Wert gelöscht
        crew_db()->prepare('INSERT INTO crew(uid, team, cheer, kg, updated) VALUES(?,?,?,?,?) ON CONFLICT(uid) DO UPDATE SET team = excluded.team, cheer = excluded.cheer, kg = excluded.kg, updated = excluded.updated')->execute([uid(), $team, $cheer, $kg, now()]);
        out(crew_state());
    case 'POST crew_cheer':
        require_login(); date_default_timezone_set('Europe/Berlin'); $b = body(); $to = (int)($b['to'] ?? 0); $em = CREW_EMOJI[(int)($b['e'] ?? 0)] ?? CREW_EMOJI[0];
        if (!crew_row(uid())['cheer']) fail('Schalte zuerst das Anfeuern ein.');
        if ($to === uid() || !account($to) || !crew_row($to)['cheer']) fail('Diese Person macht beim Anfeuern nicht mit.', 404);
        if (!crew_today($to)) fail('Heute gibt es noch kein Training zum Anfeuern.');
        $q = crew_db()->prepare('INSERT OR IGNORE INTO cheers(from_uid, to_uid, day, emoji, created) VALUES(?,?,?,?,?)'); $q->execute([uid(), $to, date('Y-m-d'), $em, now()]);
        if ($q->rowCount()) { $me = account()['name'] ?? 'Jemand'; push_others(['title' => "$em $me feuert dich an", 'body' => 'Dein Training heute kam gut an.', 'url' => '/fit/#ansporn', 'tag' => 'crew-got-' . uid(), 'kind' => 'crew-got'], [$to]); }
        out(crew_state());
    case 'POST crew_invite':
        require_login(); date_default_timezone_set('Europe/Berlin'); $r0 = crew_row(uid()); if (!$r0['team'] && !$r0['cheer']) fail('Mach zuerst selbst mit.');
        if (setting('crew_invited') === date('Y-m-d')) fail('Heute hast du schon eingeladen.'); setting('crew_invited', date('Y-m-d'));
        $me = account()['name'] ?? 'Jemand'; $not = []; foreach (adb()->query('SELECT id FROM accounts')->fetchAll(PDO::FETCH_COLUMN) as $u) { $c = crew_row((int)$u); if ((int)$u !== uid() && (!$c['team'] || !$c['cheer'])) $not[] = (int)$u; }
        if ($not) push_others(['title' => "$me lädt dich ein", 'body' => 'Gemeinsam Gewicht wegdrücken und euch anfeuern. Machst du mit?', 'url' => '/fit/#ansporn', 'tag' => 'crew-invite', 'kind' => 'crew-invite'], $not);
        out(['ok' => true, 'n' => count($not)]);

    case 'GET events':
        require_login();
        $all = edb()->query("SELECT * FROM events WHERE end >= date('now','-60 day') ORDER BY (end < date('now','localtime')), start DESC")->fetchAll();
        out(['events' => array_map(fn($e) => ev_public($e), $all), 'metrics' => array_map(fn($m) => ['label' => $m[0], 'unit' => $m[1]], EV_METRICS)]);

    case 'GET event':
        require_login();
        $q = edb()->prepare('SELECT * FROM events WHERE id = ?'); $q->execute([(int)($_GET['id'] ?? 0)]); $ev = $q->fetch() ?: fail('Wettbewerb nicht gefunden.', 404);
        out(ev_public($ev, true));

    case 'POST event_create':
        require_login(); date_default_timezone_set('Europe/Berlin');
        $b = body(); $title = trim(mb_substr((string)($b['title'] ?? ''), 0, 60));
        $metric = (string)($b['metric'] ?? ''); $mode = ($b['mode'] ?? 'sum') === 'day' ? 'day' : 'sum';
        $start = (string)($b['start'] ?? ''); $end = (string)($b['end'] ?? '');
        if ($title === '') fail('Bitte einen Namen eingeben.');
        if ($metric === 'plank') $mode = 'day'; // Summen aus Bestzeiten wären sinnlos
        if (!isset(EV_METRICS[$metric])) fail('Unbekannte Kennzahl.');
        if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $start) || !preg_match('/^\d{4}-\d{2}-\d{2}$/', $end) || $end < $start) fail('Bitte gültige Daten wählen (Ende nach Start).');
        if ($end < date('Y-m-d')) fail('Das Enddatum liegt in der Vergangenheit.');
        if ((strtotime($end) - strtotime($start)) / 86400 > 366) fail('Höchstens ein Jahr.');
        $goal = is_numeric($b['goal'] ?? null) && (float)$b['goal'] > 0 ? (float)$b['goal'] : null;
        if ((int)edb()->query("SELECT COUNT(*) FROM events WHERE end >= date('now')")->fetchColumn() >= 30) fail('Zu viele laufende Wettbewerbe.');
        edb()->prepare('INSERT INTO events(title, metric, mode, start, end, goal, created_by, created) VALUES(?,?,?,?,?,?,?,?)')->execute([$title, $metric, $mode, $start, $end, $goal, uid(), now()]);
        $id = (int)edb()->lastInsertId();
        edb()->prepare('INSERT OR IGNORE INTO event_members(event_id, uid, joined) VALUES(?,?,?)')->execute([$id, uid(), now()]);
        $me = account()['name'] ?? 'Jemand';
        if (!empty($b['notify'])) push_others(['title' => "$me fordert dich heraus", 'body' => "„{$title}“ – " . EV_METRICS[$metric][0] . ($mode === 'day' && $metric !== 'plank' ? ' (bester Tag)' : '') . ' bis ' . date('d.m.', strtotime($end)) . '. Machst du mit?', 'url' => "/fit/#wettbewerbe/$id", 'tag' => "ev-$id", 'kind' => 'ev-invite']);
        out(['ok' => true, 'id' => $id]);

    case 'POST event_join':
    case 'POST event_leave':
        require_login();
        $id = (int)(body()['id'] ?? 0); $q = edb()->prepare('SELECT * FROM events WHERE id = ?'); $q->execute([$id]); $ev = $q->fetch() ?: fail('Wettbewerb nicht gefunden.', 404);
        if (ev_state($ev) === 'done') fail('Der Wettbewerb ist schon vorbei.');
        if ($r === 'POST event_join') {
            edb()->prepare('INSERT OR IGNORE INTO event_members(event_id, uid, joined) VALUES(?,?,?)')->execute([$id, uid(), now()]);
            $owner = (int)$ev['created_by']; $me = account()['name'] ?? 'Jemand';
            if ($owner !== uid()) push_others(['title' => "$me ist dabei", 'body' => "„{$ev['title']}“ hat einen neuen Gegner.", 'url' => "/fit/#wettbewerbe/$id", 'tag' => "ev-$id", 'kind' => 'ev-join'], [$owner]);
        } else edb()->prepare('DELETE FROM event_members WHERE event_id = ? AND uid = ?')->execute([$id, uid()]);
        out(['ok' => true]);

    case 'POST event_credit': // Admin: bisherige Handeinträge einer Person einmalig mitzählen (oder zurücknehmen)
        require_login(); if (!is_admin()) fail('Nachzählen kann nur der Admin.', 403);
        $b = body(); $id = (int)($b['id'] ?? 0); $u = (int)($b['uid'] ?? 0);
        $q = edb()->prepare("SELECT 1 FROM event_members m JOIN events e ON e.id = m.event_id WHERE m.event_id = ? AND m.uid = ? AND e.metric = 'pushups'"); $q->execute([$id, $u]);
        if (!$q->fetchColumn()) fail('Diese Person ist in dem Wettbewerb nicht dabei.', 404);
        if (empty($b['on'])) edb()->prepare('DELETE FROM event_credits WHERE event_id = ? AND uid = ?')->execute([$id, $u]);
        else {
            $prev = uid(); use_user($u); try { $max = (int)db()->query('SELECT COALESCE(MAX(id), 0) FROM entries')->fetchColumn(); } finally { use_user($prev); }
            edb()->prepare('INSERT OR IGNORE INTO event_credits(event_id, uid, max_id, created) VALUES(?,?,?,?)')->execute([$id, $u, $max, now()]);
        }
        out(['ok' => true]);

    case 'POST event_rename': // nur der Name ändert sich, Teilnehmende, Stand und Adresse bleiben
        require_login();
        $b = body(); $id = (int)($b['id'] ?? 0); $q = edb()->prepare('SELECT * FROM events WHERE id = ?'); $q->execute([$id]); $ev = $q->fetch() ?: fail('Wettbewerb nicht gefunden.', 404);
        if ((int)$ev['created_by'] !== uid() && !is_admin()) fail('Nur wer den Wettbewerb angelegt hat, kann ihn umbenennen.', 403);
        $title = trim(mb_substr(trim((string)($b['title'] ?? '')), 0, 60)); if ($title === '') fail('Bitte einen Namen eingeben.');
        edb()->prepare('UPDATE events SET title = ? WHERE id = ?')->execute([$title, $id]);
        out(['ok' => true, 'title' => $title]);

    case 'POST event_delete':
        require_login();
        $id = (int)(body()['id'] ?? 0); $q = edb()->prepare('SELECT * FROM events WHERE id = ?'); $q->execute([$id]); $ev = $q->fetch() ?: fail('Wettbewerb nicht gefunden.', 404);
        if ((int)$ev['created_by'] !== uid() && !is_admin()) fail('Nur wer den Wettbewerb angelegt hat, kann ihn löschen.', 403);
        edb()->prepare('DELETE FROM event_credits WHERE event_id = ?')->execute([$id]); edb()->prepare('DELETE FROM event_members WHERE event_id = ?')->execute([$id]); edb()->prepare('DELETE FROM events WHERE id = ?')->execute([$id]);
        out(['ok' => true]);

    default:
        fail('Unbekannte Route.', 404);
    }
}
