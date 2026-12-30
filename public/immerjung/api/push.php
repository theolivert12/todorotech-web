<?php
/* Web-Push (VAPID, RFC 8291 aes128gcm) ohne externe Bibliotheken – übernommen aus der Fit-App. */
declare(strict_types=1);

function b64u(string $s): string { return rtrim(strtr(base64_encode($s), '+/', '-_'), '='); }
function b64u_dec(string $s): string { return base64_decode(strtr($s, '-_', '+/') . str_repeat('=', (4 - strlen($s) % 4) % 4)); }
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
        CURLOPT_HTTPHEADER => ['Content-Type: application/octet-stream', 'Content-Encoding: aes128gcm', 'TTL: ' . (int)($msg['ttl'] ?? 7200), 'Urgency: high',
                               "Authorization: vapid t=$jwt, k={$v['public']}"]]);
    curl_exec($ch); $code = curl_getinfo($ch, CURLINFO_HTTP_CODE); curl_close($ch);
    return (int)$code;
}
/** Schickt eine Nachricht an alle Geräte einer Person. */
function push_to(int $uid, array $msg): int {
    $st = db()->prepare('SELECT * FROM subs WHERE uid = ?'); $st->execute([$uid]); $ok = 0;
    foreach ($st->fetchAll() as $s) {
        $id = bin2hex(random_bytes(12)); $ziel = ['endpoint' => $s['endpoint'], 'keys' => ['p256dh' => $s['p256dh'], 'auth' => $s['auth']]]; // id: das Handy bestätigt damit den Empfang
        try { q('INSERT INTO pushlog(id, uid, titel, at) VALUES(?,?,?,?)', [$id, $uid, mb_substr((string)($msg['title'] ?? ''), 0, 80), time()]); } catch (Throwable $e) {}
        for ($i = 0; $i < 2; $i++) { try { $code = webpush_send($ziel, ['id' => $id] + $msg); } catch (Throwable $e) { $code = 0; error_log('Immerjung Mitteilung: ' . $e->getMessage()); } if ($code > 0 && $code < 500 && $code !== 429) break; } // bei einer Störung einmal wiederholen
        try { q('UPDATE pushlog SET code = ? WHERE id = ?', [$code, $id]); } catch (Throwable $e) {}
        if ($code === 404 || $code === 410) db()->prepare('DELETE FROM subs WHERE id = ?')->execute([$s['id']]);
        elseif ($code >= 200 && $code < 300) $ok++;
    }
    return $ok;
}
