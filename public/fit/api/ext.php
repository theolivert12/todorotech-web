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
const KV_KEYS = ['plans', 'reminders', 'profile', 'bp_protocol', 'badges_seen', 'run_settings'];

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
function push_all(array $msg): array {
    $subs = kv_get('push_subs', []); $res = []; $keep = [];
    foreach ($subs as $s) {
        $code = webpush_send($s, $msg); $res[] = $code;
        if ($code !== 404 && $code !== 410) $keep[] = $s; // abgelaufene Abos entfernen
    }
    kv_set('push_subs', $keep);
    return $res;
}

/* ---------------- Cron ---------------- */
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
    setting('cron_last', (string)$now);
    $b = run_backup();
    return ['sent' => $sent, 'backup' => $b, 'strava' => run_housekeeping(), 'time' => date('c')];
}
/** Tägliche Sicherung (14 Tage). Gibt true zurück, wenn heute neu angelegt. */
function run_backup(): bool {
    global $DIR;
    date_default_timezone_set('Europe/Berlin');
    $bdir = $DIR . '/backups'; if (!is_dir($bdir)) @mkdir($bdir, 0700, true);
    $file = $bdir . '/fit-' . date('Y-m-d') . '.sqlite';
    $backup = false;
    if (!file_exists($file)) { db()->exec('VACUUM INTO ' . db()->quote($file)); $backup = true;
        $all = glob($bdir . '/fit-*.sqlite'); sort($all); foreach (array_slice($all, 0, max(0, count($all) - 14)) as $old) @unlink($old); }
    return $backup;
}
/** Strava stündlich abgleichen, falls verbunden. */
function run_housekeeping() {
    if (!setting('strava_token')) return null;
    $last = strtotime(setting('strava_last_sync') ?? '2000-01-01');
    if (time() - $last < 3600) return null;
    try { return strava_pull(false); } catch (Throwable $e) { return ['error' => $e->getMessage()]; }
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

/* ---------------- Routen ---------------- */
function ext_route(string $r): void {
    switch ($r) {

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
        $tok = 'fitdev_' . b64u(random_bytes(24));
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
        $key = setting('cron_key') ?? setting('cron_key', b64u(random_bytes(18)));
        out(['url' => $CFG['base_url'] . 'api/?r=cron&key=' . $key, 'last' => setting('cron_last') ? date('c', (int)setting('cron_last')) : null]);

    case 'GET cron':
        $key = setting('cron_key');
        if (!$key || !hash_equals($key, (string)($_GET['key'] ?? ''))) fail('Nicht erlaubt.', 403);
        out(run_cron());

    case 'GET backups':
        require_login();
        global $DIR;
        $l = array_map(fn($f) => ['name' => basename($f), 'size' => filesize($f)], glob($DIR . '/backups/fit-*.sqlite') ?: []);
        out(['backups' => array_reverse($l)]);

    /* ---- WebAuthn / Passkey ---- */
    case 'GET webauthn_status':
        out(['available' => (bool)kv_get('webauthn_creds', [])]);

    case 'GET webauthn_reg_options':
        require_login();
        $_SESSION['wa_chal'] = b64u(random_bytes(32));
        out(['challenge' => $_SESSION['wa_chal'], 'rp' => ['id' => rp_id(), 'name' => 'Todorotech Fit'],
             'user' => ['id' => b64u('fit-user-1'), 'name' => 'fit', 'displayName' => 'Todorotech Fit'],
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
        unset($_SESSION['wa_chal']);
        out(['ok' => true]);

    case 'GET webauthn_login_options':
        $_SESSION['wa_chal'] = b64u(random_bytes(32));
        out(['challenge' => $_SESSION['wa_chal'], 'rpId' => rp_id(), 'allow' => array_map(fn($c) => $c['id'], kv_get('webauthn_creds', []))]);

    case 'POST webauthn_login':
        if (too_many_attempts()) fail('Zu viele Versuche. Bitte 15 Minuten warten.', 429);
        $b = body();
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
        login_ok();
        out(['ok' => true]);

    case 'GET webauthn_list':
        require_login();
        out(['creds' => array_map(fn($c) => ['id' => $c['id'], 'name' => $c['name'], 'created' => $c['created']], kv_get('webauthn_creds', []))]);

    case 'POST webauthn_delete':
        require_login();
        $id = body()['id'] ?? '';
        kv_set('webauthn_creds', array_values(array_filter(kv_get('webauthn_creds', []), fn($c) => $c['id'] !== $id)));
        out(['ok' => true]);

    default:
        fail('Unbekannte Route.', 404);
    }
}
