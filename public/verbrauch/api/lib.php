<?php
declare(strict_types=1);
// Gemeinsame Funktionen: Datenbank, Anmeldung, Erinnerungen, Push.
date_default_timezone_set('Europe/Berlin');
ini_set('display_errors', '0');
// Datenordner AUSSERHALB des öffentlichen Webordners: verbrauch-data neben httpdocs.
define('DATA_DIR', getenv('HV_DATA_DIR') ?: dirname(__DIR__, 3) . '/verbrauch-data');
define('CONFIG', DATA_DIR . '/config.php');
define('APP', require __DIR__ . '/config.php');

class Fail extends Exception {}
function fail(int $code, string $msg): never { throw new Fail($msg, $code); }

function config(): ?array {
    static $c = null;
    if ($c === null && is_file(CONFIG)) $c = require CONFIG;
    return $c;
}

function b64u(string $s): string { return rtrim(strtr(base64_encode($s), '+/', '-_'), '='); }

/** Legt Datenordner, Schlüssel und Datenbank an. */
function install(string $password): void {
    if (!is_dir(DATA_DIR) && !@mkdir(DATA_DIR, 0700, true)) fail(500, 'Der Ordner „data“ konnte nicht angelegt werden. Bitte Schreibrechte prüfen.');
    $key = openssl_pkey_new(['private_key_type' => OPENSSL_KEYTYPE_EC, 'curve_name' => 'prime256v1']);
    if (!$key || !openssl_pkey_export($key, $pem)) fail(500, 'OpenSSL konnte keinen Schlüssel erzeugen.');
    $ec = openssl_pkey_get_details($key)['ec'];
    $pub = "\x04" . str_pad($ec['x'], 32, "\0", STR_PAD_LEFT) . str_pad($ec['y'], 32, "\0", STR_PAD_LEFT);
    $cfg = [
        'db' => 'verbrauch.sqlite',
        'vapid_pem' => $pem, 'vapid_pub' => b64u($pub),
    ];
    // Modus x: Zwei gleichzeitige Einrichtungen können sich nicht überschreiben.
    $f = @fopen(CONFIG, 'x');
    if (!$f) fail(409, 'Die App ist bereits eingerichtet oder der Ordner ist nicht beschreibbar.');
    fwrite($f, "<?php\nreturn " . var_export($cfg, true) . ";\n");
    fclose($f);
    @chmod(CONFIG, 0600);
    try {
        $db = connect($cfg);
        $db->beginTransaction();
        $db->exec('
          CREATE TABLE setting(k TEXT PRIMARY KEY, v TEXT);
          CREATE TABLE meter(id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, cat TEXT NOT NULL, kind TEXT NOT NULL,
            unit TEXT NOT NULL, number TEXT NOT NULL DEFAULT "", remind_days INTEGER NOT NULL DEFAULT 0, ha_entity TEXT NOT NULL DEFAULT "",
            sort INTEGER NOT NULL DEFAULT 0, notified TEXT, ha_error TEXT, ha_seen TEXT);
          CREATE TABLE reading(meter_id INTEGER NOT NULL REFERENCES meter(id) ON DELETE CASCADE, date TEXT NOT NULL, value REAL NOT NULL,
            prev_end REAL, source TEXT NOT NULL DEFAULT "manuell", note TEXT NOT NULL DEFAULT "", PRIMARY KEY(meter_id, date));
          CREATE TABLE price(meter_id INTEGER NOT NULL REFERENCES meter(id) ON DELETE CASCADE, valid_from TEXT NOT NULL,
            work REAL NOT NULL, base REAL NOT NULL DEFAULT 0, PRIMARY KEY(meter_id, valid_from));
          CREATE TABLE session(hash TEXT PRIMARY KEY, expires INTEGER NOT NULL);
          CREATE TABLE attempt(ip TEXT NOT NULL, ts INTEGER NOT NULL);
          CREATE TABLE push(endpoint TEXT PRIMARY KEY, created TEXT NOT NULL);');
        set_setting($db, 'password', password_hash($password, PASSWORD_DEFAULT));
        set_setting($db, 'ha_token', bin2hex(random_bytes(24)));
        set_setting($db, 'persons', '1'); set_setting($db, 'home', 'Zuhause'); set_setting($db, 'remind_hour', '18');
        $db->commit();
    } catch (Throwable $e) {
        $db = null;
        @unlink(DATA_DIR . '/' . $cfg['db']); @unlink(CONFIG);
        throw $e;
    }
}

function connect(array $cfg): PDO {
    $db = new PDO('sqlite:' . DATA_DIR . '/' . $cfg['db'], null, null, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC]);
    $db->exec('PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;');
    return $db;
}
function db(): PDO {
    static $db = null;
    if (!$db) $db = connect(config() ?? fail(409, 'Die App ist noch nicht eingerichtet.'));
    return $db;
}
function q(string $sql, array $p = []): PDOStatement { $s = db()->prepare($sql); $s->execute($p); return $s; }
function set_setting(PDO $db, string $k, string $v): void { $db->prepare('REPLACE INTO setting VALUES(?,?)')->execute([$k, $v]); }
function setting(string $k): string { return (string)q('SELECT v FROM setting WHERE k=?', [$k])->fetchColumn(); }

// ── Anmeldung ─────────────────────────────────────────
function cookie_opts(int $exp): array {
    $host = preg_replace('/:\d+$/', '', $_SERVER['HTTP_HOST'] ?? '');
    return ['expires' => $exp, 'path' => rtrim(str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'], 2)), '/') . '/',
            'secure' => !in_array($host, ['localhost', '127.0.0.1'], true), 'httponly' => true, 'samesite' => 'Strict'];
}
function session_start_new(): void {
    $t = bin2hex(random_bytes(32)); $exp = time() + 180 * 86400;
    q('DELETE FROM session WHERE expires<?', [time()]);
    q('INSERT INTO session VALUES(?,?)', [hash('sha256', $t), $exp]);
    setcookie('hv_session', $t, cookie_opts($exp));
}
function logged_in(): bool {
    $t = $_COOKIE['hv_session'] ?? '';
    return is_string($t) && $t !== '' && (bool)q('SELECT 1 FROM session WHERE hash=? AND expires>?', [hash('sha256', $t), time()])->fetchColumn();
}
/** Bremst das Durchprobieren von Passwörtern und Tokens. */
function throttle(): void {
    q('DELETE FROM attempt WHERE ts<?', [time() - 900]);
    $mine = (int)q('SELECT COUNT(*) FROM attempt WHERE ip=?', [$_SERVER['REMOTE_ADDR'] ?? ''])->fetchColumn();
    if ($mine >= 8 || (int)q('SELECT COUNT(*) FROM attempt')->fetchColumn() >= 100) fail(429, 'Zu viele Versuche. Bitte in 15 Minuten noch einmal probieren.');
}
function count_attempt(): void { q('INSERT INTO attempt VALUES(?,?)', [$_SERVER['REMOTE_ADDR'] ?? '', time()]); }

// ── Erinnerungen ──────────────────────────────────────
/** Zähler, deren letzte Ablesung länger her ist als das eingestellte Intervall. */
function due_meters(): array {
    $out = [];
    foreach (q('SELECT m.id,m.name,m.remind_days,m.notified,MAX(r.date) last FROM meter m LEFT JOIN reading r ON r.meter_id=m.id WHERE m.remind_days>0 GROUP BY m.id ORDER BY m.sort,m.id') as $m) {
        $m['due'] = $m['last'] ? date('Y-m-d', strtotime($m['last'] . ' +' . (int)$m['remind_days'] . ' days')) : '2000-01-01';
        if ($m['due'] <= date('Y-m-d')) $out[] = $m;
    }
    return $out;
}
/** Verschickt fällige Erinnerungen ab der eingestellten Uhrzeit, danach alle 3 Tage erneut. */
function run_reminders(): int {
    set_setting(db(), 'tick', date('d.m.Y H:i'));
    if ((int)date('G') < (int)setting('remind_hour')) return 0;
    $today = date('Y-m-d'); $again = date('Y-m-d', strtotime('-3 days'));
    $new = array_filter(due_meters(), fn($m) => !$m['notified'] || $m['notified'] < $m['due'] || $m['notified'] <= $again);
    if (!$new) return 0;
    $sent = push_all();
    if ($sent) foreach ($new as $m) q('UPDATE meter SET notified=? WHERE id=?', [$today, $m['id']]);
    return $sent;
}

// ── Web Push (ohne Inhalt, die App holt den Text selbst ab) ──
function der_to_raw(string $der): string {
    $o = 3; $l = ord($der[$o]); $r = substr($der, $o + 1, $l); $o += $l + 2;
    $l = ord($der[$o]); $s = substr($der, $o + 1, $l);
    return str_pad(ltrim($r, "\0"), 32, "\0", STR_PAD_LEFT) . str_pad(ltrim($s, "\0"), 32, "\0", STR_PAD_LEFT);
}
function vapid_header(string $endpoint): string {
    $u = parse_url($endpoint);
    $data = b64u('{"typ":"JWT","alg":"ES256"}') . '.' . b64u(json_encode(['aud' => $u['scheme'] . '://' . $u['host'], 'exp' => time() + 43200, 'sub' => APP['base_url']], JSON_UNESCAPED_SLASHES));
    openssl_sign($data, $der, config()['vapid_pem'], OPENSSL_ALGO_SHA256);
    return 'vapid t=' . $data . '.' . b64u(der_to_raw($der)) . ', k=' . config()['vapid_pub'];
}
function push_all(): int {
    $ok = 0;
    foreach (q('SELECT endpoint FROM push')->fetchAll(PDO::FETCH_COLUMN) as $e) {
        $c = curl_init($e);
        curl_setopt_array($c, [CURLOPT_POST => true, CURLOPT_POSTFIELDS => '', CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 10, CURLOPT_PROTOCOLS => CURLPROTO_HTTPS,
            CURLOPT_HTTPHEADER => ['Authorization: ' . vapid_header($e), 'TTL: 86400', 'Urgency: normal', 'Content-Length: 0']]);
        curl_exec($c);
        $code = curl_getinfo($c, CURLINFO_RESPONSE_CODE);
        if ($code >= 200 && $code < 300) $ok++;
        elseif ($code === 404 || $code === 410) q('DELETE FROM push WHERE endpoint=?', [$e]);
        else error_log("Hausverbrauch: Push fehlgeschlagen (HTTP $code) " . curl_error($c));
    }
    return $ok;
}
