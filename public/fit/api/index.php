<?php
/*
 * Todorotech Fit – private Fitness-API (ein Benutzer)
 * PHP 8 + SQLite. Die Datenbank liegt AUSSERHALB des öffentlichen Webordners.
 *
 * Aufruf:  /fit/api/?r=<route>
 */
declare(strict_types=1);

$CFG = require __DIR__ . '/config.php';

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: no-referrer');
header('X-Robots-Tag: noindex, nofollow');
header('X-Frame-Options: DENY');

function out($data, int $code = 200): never {
    http_response_code($code);
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}
function fail(string $msg, int $code = 400): never { out(['error' => $msg], $code); }

function data_dir(array $CFG): string {
    $d = getenv('FIT_DATA_DIR') ?: ($CFG['data_dir'] ?: dirname(__DIR__, 3) . '/fit-data');
    if (!is_dir($d) && !@mkdir($d, 0700, true)) fail('Datenordner kann nicht angelegt werden: ' . $d, 500);
    if (!is_writable($d)) fail('Datenordner ist nicht beschreibbar.', 500);
    return $d;
}

$DIR = data_dir($CFG);

/* ---------- Datenbank ---------- */
function db(): PDO {
    static $pdo = null;
    global $DIR;
    if ($pdo) return $pdo;
    $pdo = new PDO('sqlite:' . $DIR . '/fit.sqlite', null, null, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    ]);
    $pdo->exec('PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;');
    $pdo->exec("
      CREATE TABLE IF NOT EXISTS user (id INTEGER PRIMARY KEY CHECK (id = 1), pw_hash TEXT NOT NULL, created TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS entries (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        type TEXT NOT NULL, ts TEXT NOT NULL,
        v1 REAL, v2 REAL, v3 REAL,
        note TEXT, meta TEXT, source TEXT DEFAULT 'manual',
        ext_id TEXT UNIQUE, created TEXT NOT NULL);
      CREATE INDEX IF NOT EXISTS idx_entries_type_ts ON entries(type, ts);
      CREATE TABLE IF NOT EXISTS goals (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL, metric TEXT NOT NULL, target REAL NOT NULL,
        start TEXT NOT NULL, end TEXT NOT NULL, baseline REAL, created TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS settings (k TEXT PRIMARY KEY, v TEXT);
      CREATE TABLE IF NOT EXISTS attempts (ip TEXT, ts INTEGER);
    ");
    return $pdo;
}
function setting(string $k, ?string $v = null): ?string {
    if ($v === null) {
        $s = db()->prepare('SELECT v FROM settings WHERE k = ?'); $s->execute([$k]);
        $r = $s->fetchColumn(); return $r === false ? null : $r;
    }
    db()->prepare('INSERT INTO settings(k, v) VALUES(?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v')->execute([$k, $v]);
    return $v;
}
function now(): string { return gmdate('c'); }

/* ---------- Session ---------- */
$https = (($_SERVER['HTTPS'] ?? '') === 'on') || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https');
$sessDir = $DIR . '/sessions';
if (!is_dir($sessDir)) @mkdir($sessDir, 0700, true);
session_save_path($sessDir);
ini_set('session.gc_maxlifetime', (string)(60 * 60 * 24 * 30));
ini_set('session.use_strict_mode', '1');
session_name('fitsid');
session_set_cookie_params(['lifetime' => 60 * 60 * 24 * 30, 'path' => '/fit/', 'secure' => $https, 'httponly' => true, 'samesite' => 'Lax']);
session_start();

$route = $_GET['r'] ?? 'status';
$method = $_SERVER['REQUEST_METHOD'];

// Schutz gegen Cross-Site-Requests: Schreibende Aufrufe brauchen einen eigenen Header
// (Ausnahme: Strava-Rückleitung, die per GET von Strava kommt).
if ($method !== 'GET' && ($_SERVER['HTTP_X_FIT'] ?? '') !== '1') fail('Ungültige Anfrage.', 403);

function body(): array {
    $raw = file_get_contents('php://input') ?: '';
    $j = json_decode($raw, true);
    return is_array($j) ? $j : [];
}
function has_user(): bool { return (bool)db()->query('SELECT COUNT(*) FROM user')->fetchColumn(); }
function logged_in(): bool { return !empty($_SESSION['uid']); }
// Zugang für die Android-Begleit-App (nur zum Hochladen von Einträgen)
function device_ok(): bool {
    $t = (string)($_SERVER['HTTP_X_FIT_TOKEN'] ?? '');
    $h = setting('device_token_hash');
    return $t !== '' && $h && hash_equals($h, hash('sha256', $t));
}
function require_login(): void { if (!logged_in()) fail('Bitte anmelden.', 401); }
function client_ip(): string { return $_SERVER['REMOTE_ADDR'] ?? '0'; }
function too_many_attempts(): bool {
    $s = db()->prepare('SELECT COUNT(*) FROM attempts WHERE ip = ? AND ts > ?');
    $s->execute([client_ip(), time() - 900]);
    return $s->fetchColumn() >= 8;
}
function note_attempt(): void {
    db()->prepare('INSERT INTO attempts(ip, ts) VALUES(?, ?)')->execute([client_ip(), time()]);
    db()->prepare('DELETE FROM attempts WHERE ts < ?')->execute([time() - 86400]);
}
function login_ok(): void { session_regenerate_id(true); $_SESSION['uid'] = 1; }

/* ---------- Einträge ---------- */
const TYPES = ['pushups', 'strength', 'hold', 'test', 'bp', 'hr', 'weight', 'steps', 'activity', 'sleep', 'supp', 'mood', 'lab'];

function clean_entry(array $e): array {
    $type = (string)($e['type'] ?? '');
    if (!in_array($type, TYPES, true)) fail('Unbekannter Typ: ' . $type);
    $ts = (string)($e['ts'] ?? '');
    if (!preg_match('/^\d{4}-\d{2}-\d{2}(T[\d:.]+(Z|[+-]\d{2}:?\d{2})?)?$/', $ts)) fail('Ungültiges Datum.');
    $num = fn($k) => (isset($e[$k]) && $e[$k] !== '' && is_numeric($e[$k])) ? (float)$e[$k] : null;
    $meta = $e['meta'] ?? null;
    return [
        'type' => $type, 'ts' => $ts, 'v1' => $num('v1'), 'v2' => $num('v2'), 'v3' => $num('v3'),
        'note' => isset($e['note']) ? mb_substr((string)$e['note'], 0, 300) : null,
        'meta' => $meta === null ? null : mb_substr(json_encode($meta, JSON_UNESCAPED_UNICODE), 0, 4000),
        'source' => mb_substr((string)($e['source'] ?? 'manual'), 0, 30),
        'ext_id' => isset($e['ext_id']) && $e['ext_id'] !== '' ? mb_substr((string)$e['ext_id'], 0, 120) : null,
    ];
}
/** Holt Strava-Aktivitäten. $full = kompletter Verlauf (bis 5.000 Aktivitäten). */
function strava_pull(bool $full): array {
    @set_time_limit(240);
    $token = strava_token();
    $after = $full ? 0 : max(0, (int)(setting('strava_last_ts') ?? 0) - 3 * 86400); // 3 Tage Überlappung für nachträgliche Uploads
    $items = []; $maxTs = (int)(setting('strava_last_ts') ?? 0);
    for ($page = 1; $page <= 25; $page++) {
        $acts = http_json('https://www.strava.com/api/v3/athlete/activities?' . http_build_query(['after' => $after, 'per_page' => 200, 'page' => $page]),
                          null, ['Authorization: Bearer ' . $token]);
        if (!$acts) break;
        foreach ($acts as $a) {
            $maxTs = max($maxTs, strtotime($a['start_date']));
            $local = preg_replace('/Z$/', '', $a['start_date_local'] ?? $a['start_date']); // Strava liefert Ortszeit mit "Z"
            $items[] = ['type' => 'activity', 'ts' => $local,
                'v1' => round(($a['distance'] ?? 0) / 1000, 3), 'v2' => round(($a['moving_time'] ?? 0) / 60, 1),
                'v3' => $a['average_heartrate'] ?? null, 'note' => $a['name'] ?? '', 'source' => 'strava',
                'ext_id' => 'strava:' . $a['id'], 'upsert' => true,
                'meta' => array_filter(['sport' => $a['sport_type'] ?? $a['type'] ?? '', 'elev' => $a['total_elevation_gain'] ?? null,
                           'max_hr' => $a['max_heartrate'] ?? null, 'elapsed_min' => isset($a['elapsed_time']) ? round($a['elapsed_time'] / 60, 1) : null,
                           'speed_kmh' => isset($a['average_speed']) ? round($a['average_speed'] * 3.6, 2) : null,
                           'cadence' => $a['average_cadence'] ?? null, 'watts' => $a['average_watts'] ?? null,
                           'kj' => $a['kilojoules'] ?? null, 'effort' => $a['suffer_score'] ?? null,
                           'workout' => $a['workout_type'] ?? null, 'trainer' => !empty($a['trainer']) ?: null,
                           'commute' => !empty($a['commute']) ?: null, 'pr' => $a['pr_count'] ?? null, 'strava_id' => $a['id'],
                           'poly' => $a['map']['summary_polyline'] ?? null, 'max_speed' => isset($a['max_speed']) ? round($a['max_speed'] * 3.6, 2) : null],
                           fn($v) => $v !== null && $v !== '')];
        }
        if (count($acts) < 200) break;
    }
    $res = $items ? insert_entries($items) : ['added' => 0, 'updated' => 0, 'skipped' => 0];
    setting('strava_last_ts', (string)$maxTs);
    setting('strava_last_sync', now());
    unset($res['ids']);
    return $res + ['fetched' => count($items), 'full' => $full];
}
function insert_entries(array $items): array {
    $cols = '(type, ts, v1, v2, v3, note, meta, source, ext_id, created) VALUES(:type, :ts, :v1, :v2, :v3, :note, :meta, :source, :ext_id, :created)';
    $st = db()->prepare('INSERT OR IGNORE INTO entries' . $cols);
    // "upsert": Tageswerte (z. B. Schritte aus Health Connect) dürfen sich im Laufe des Tages ändern
    $up = db()->prepare('INSERT INTO entries' . $cols . ' ON CONFLICT(ext_id) DO UPDATE SET ts = excluded.ts, v1 = excluded.v1, v2 = excluded.v2, v3 = excluded.v3, meta = excluded.meta');
    $added = 0; $updated = 0; $ids = [];
    db()->beginTransaction();
    foreach ($items as $it) {
        $e = clean_entry($it); $e['created'] = now();
        if (!empty($it['upsert']) && $e['ext_id']) {
            $ex = db()->prepare('SELECT id FROM entries WHERE ext_id = ?'); $ex->execute([$e['ext_id']]); $had = $ex->fetchColumn();
            $up->execute($e); if ($had) $updated++; else { $added++; $ids[] = (int)db()->lastInsertId(); }
            continue;
        }
        $st->execute($e);
        if ($st->rowCount()) { $added++; $ids[] = (int)db()->lastInsertId(); }
    }
    db()->commit();
    return ['added' => $added, 'updated' => $updated, 'skipped' => count($items) - $added - $updated, 'ids' => $ids];
}

/* ---------- Strava ---------- */
function http_json(string $url, array $post = null, array $headers = []): array {
    $ch = curl_init($url);
    curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 25, CURLOPT_HTTPHEADER => $headers]);
    if ($post !== null) { curl_setopt($ch, CURLOPT_POST, true); curl_setopt($ch, CURLOPT_POSTFIELDS, http_build_query($post)); }
    $res = curl_exec($ch); $code = curl_getinfo($ch, CURLINFO_HTTP_CODE); curl_close($ch);
    $j = json_decode((string)$res, true);
    if ($code >= 400 || !is_array($j)) fail('Strava antwortet mit Fehler ' . $code . '.', 502);
    return $j;
}
function strava_token(): string {
    $tok = json_decode(setting('strava_token') ?? 'null', true);
    if (!$tok) fail('Strava ist nicht verbunden.');
    if (($tok['expires_at'] ?? 0) < time() + 60) {
        $tok = http_json('https://www.strava.com/oauth/token', [
            'client_id' => setting('strava_client_id'), 'client_secret' => setting('strava_client_secret'),
            'grant_type' => 'refresh_token', 'refresh_token' => $tok['refresh_token']]);
        setting('strava_token', json_encode(['access_token' => $tok['access_token'], 'refresh_token' => $tok['refresh_token'], 'expires_at' => $tok['expires_at']]));
    }
    return $tok['access_token'];
}

/* ---------- Routen ---------- */
switch ("$method $route") {

case 'GET status':
    out(['setup_needed' => !has_user(), 'logged_in' => logged_in(), 'php' => PHP_VERSION]);

case 'POST setup':
    if (has_user()) fail('Die App ist bereits eingerichtet.', 409);
    if (too_many_attempts()) fail('Zu viele Versuche. Bitte 15 Minuten warten.', 429);
    if (date('Y-m-d') > $CFG['setup_valid_until']) fail('Der Einrichtungscode ist abgelaufen.', 410);
    $b = body();
    if (!password_verify(strtoupper(trim((string)($b['code'] ?? ''))), $CFG['setup_code_hash'])) { note_attempt(); fail('Einrichtungscode ist falsch.', 403); }
    $pw = (string)($b['password'] ?? '');
    if (mb_strlen($pw) < 12) fail('Das Passwort muss mindestens 12 Zeichen haben.');
    db()->prepare('INSERT INTO user(id, pw_hash, created) VALUES(1, ?, ?)')->execute([password_hash($pw, PASSWORD_DEFAULT), now()]);
    login_ok();
    out(['ok' => true]);

case 'POST login':
    if (too_many_attempts()) fail('Zu viele Versuche. Bitte 15 Minuten warten.', 429);
    $hash = db()->query('SELECT pw_hash FROM user WHERE id = 1')->fetchColumn();
    if (!$hash || !password_verify((string)(body()['password'] ?? ''), $hash)) { note_attempt(); usleep(400000); fail('Passwort ist falsch.', 403); }
    login_ok();
    out(['ok' => true]);

case 'POST logout':
    $_SESSION = []; session_destroy();
    out(['ok' => true]);

case 'POST password':
    require_login();
    $b = body();
    $hash = db()->query('SELECT pw_hash FROM user WHERE id = 1')->fetchColumn();
    if (!password_verify((string)($b['old'] ?? ''), $hash)) fail('Altes Passwort ist falsch.', 403);
    if (mb_strlen((string)($b['new'] ?? '')) < 12) fail('Das neue Passwort muss mindestens 12 Zeichen haben.');
    db()->prepare('UPDATE user SET pw_hash = ? WHERE id = 1')->execute([password_hash((string)$b['new'], PASSWORD_DEFAULT)]);
    out(['ok' => true]);

case 'GET entries':
    require_login();
    // Ohne Server-Cron: Sicherung + Strava-Abgleich nach der Antwort im Hintergrund erledigen
    register_shutdown_function(function () {
        if (function_exists('fastcgi_finish_request')) fastcgi_finish_request();
        try { require_once __DIR__ . '/ext.php'; run_backup(); run_housekeeping(); } catch (Throwable $e) {}
    });
    $sql = 'SELECT * FROM entries WHERE 1=1'; $p = [];
    if (!empty($_GET['type'])) { $sql .= ' AND type = ?'; $p[] = $_GET['type']; }
    if (!empty($_GET['from'])) { $sql .= ' AND ts >= ?'; $p[] = $_GET['from']; }
    if (!empty($_GET['to']))   { $sql .= ' AND ts <= ?'; $p[] = $_GET['to']; }
    $sql .= ' ORDER BY ts DESC LIMIT ' . min(20000, max(1, (int)($_GET['limit'] ?? 5000)));
    $s = db()->prepare($sql); $s->execute($p);
    $rows = $s->fetchAll();
    foreach ($rows as &$r) { $r['meta'] = $r['meta'] ? json_decode($r['meta'], true) : null; }
    out(['entries' => $rows]);

case 'POST entries':
    if (!logged_in()) { if (!device_ok()) fail('Bitte anmelden.', 401); setting('device_last_sync', now()); }
    $b = body();
    $items = isset($b['items']) && is_array($b['items']) ? $b['items'] : [$b];
    if (count($items) > 5000) fail('Zu viele Einträge auf einmal (max. 5000).');
    out(insert_entries($items));

case 'POST entries_delete':
    require_login();
    db()->prepare('DELETE FROM entries WHERE id = ?')->execute([(int)(body()['id'] ?? 0)]);
    out(['ok' => true]);

case 'GET goals':
    require_login();
    out(['goals' => db()->query('SELECT * FROM goals ORDER BY end ASC')->fetchAll()]);

case 'POST goals':
    require_login();
    $g = body();
    foreach (['title', 'metric', 'target', 'start', 'end'] as $k) if (!isset($g[$k]) || $g[$k] === '') fail('Feld fehlt: ' . $k);
    $vals = [mb_substr((string)$g['title'], 0, 120), (string)$g['metric'], (float)$g['target'], (string)$g['start'], (string)$g['end'],
             (isset($g['baseline']) && $g['baseline'] !== '' ? (float)$g['baseline'] : null)];
    if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $vals[3]) || !preg_match('/^\d{4}-\d{2}-\d{2}$/', $vals[4])) fail('Ungültiges Datum.');
    if ($vals[4] < $vals[3]) fail('Ende liegt vor dem Start.');
    if (!empty($g['id'])) {
        $st = db()->prepare('UPDATE goals SET title=?, metric=?, target=?, start=?, end=?, baseline=? WHERE id=?'); $st->execute([...$vals, (int)$g['id']]);
        if (!$st->rowCount() && !db()->query('SELECT 1 FROM goals WHERE id=' . (int)$g['id'])->fetchColumn()) fail('Ziel nicht gefunden – bitte neu laden.', 404);
        out(['ok' => true, 'id' => (int)$g['id'], 'updated' => true]);
    }
    db()->prepare('INSERT INTO goals(title, metric, target, start, end, baseline, created) VALUES(?,?,?,?,?,?,?)')->execute([...$vals, now()]);
    out(['ok' => true, 'id' => (int)db()->lastInsertId(), 'created' => true]);

case 'POST goals_delete':
    require_login();
    db()->prepare('DELETE FROM goals WHERE id = ?')->execute([(int)(body()['id'] ?? 0)]);
    out(['ok' => true]);

case 'GET export':
    require_login();
    header('Content-Disposition: attachment; filename="todorotech-fit-export-' . date('Y-m-d') . '.json"');
    out(['exported' => now(),
         'entries' => db()->query('SELECT type, ts, v1, v2, v3, note, meta, source, ext_id FROM entries ORDER BY ts')->fetchAll(),
         'goals' => db()->query('SELECT title, metric, target, start, end, baseline FROM goals')->fetchAll(),
         'kv' => (function () { require_once __DIR__ . '/ext.php'; $o = []; foreach (KV_KEYS as $k) $o[$k] = kv_get($k); return $o; })()]);

case 'GET strava_status':
    require_login();
    out(['configured' => (bool)setting('strava_client_id'), 'connected' => (bool)setting('strava_token'),
         'last_sync' => setting('strava_last_sync'), 'last_result' => json_decode(setting('strava_last_result') ?? 'null', true),
         'count' => (int)db()->query("SELECT COUNT(*) FROM entries WHERE source = 'strava'")->fetchColumn(), 'callback_domain' => parse_url($CFG['base_url'], PHP_URL_HOST)]);

case 'POST strava_config':
    require_login();
    $b = body();
    if (!preg_match('/^\d+$/', (string)($b['client_id'] ?? '')) || strlen((string)($b['client_secret'] ?? '')) < 20) fail('Client-ID oder Client-Secret ungültig.');
    setting('strava_client_id', (string)$b['client_id']);
    setting('strava_client_secret', (string)$b['client_secret']);
    out(['ok' => true]);

case 'POST strava_disconnect':
    require_login();
    db()->exec("DELETE FROM settings WHERE k IN ('strava_token','strava_last_sync')");
    out(['ok' => true]);

case 'GET strava_connect':
    require_login();
    if (!setting('strava_client_id')) fail('Bitte zuerst Client-ID und Secret speichern.');
    $_SESSION['strava_state'] = bin2hex(random_bytes(16));
    header('Location: https://www.strava.com/oauth/authorize?' . http_build_query([
        'client_id' => setting('strava_client_id'), 'response_type' => 'code', 'approval_prompt' => 'auto',
        'redirect_uri' => $CFG['base_url'] . 'api/?r=strava_callback', 'scope' => 'read,activity:read_all',
        'state' => $_SESSION['strava_state']]));
    http_response_code(302); exit;

case 'GET strava_callback':
    require_login();
    if (empty($_GET['state']) || !hash_equals($_SESSION['strava_state'] ?? '', (string)$_GET['state'])) fail('Ungültige Rückleitung.', 403);
    if (empty($_GET['code'])) { header('Location: ../#einstellungen?strava=abgebrochen'); http_response_code(302); exit; }
    $tok = http_json('https://www.strava.com/oauth/token', [
        'client_id' => setting('strava_client_id'), 'client_secret' => setting('strava_client_secret'),
        'code' => (string)$_GET['code'], 'grant_type' => 'authorization_code']);
    setting('strava_token', json_encode(['access_token' => $tok['access_token'], 'refresh_token' => $tok['refresh_token'], 'expires_at' => $tok['expires_at']]));
    try { $r = strava_pull(true); setting('strava_last_result', json_encode($r)); } catch (Throwable $e) { setting('strava_last_result', json_encode(['error' => $e->getMessage()])); }
    header('Location: ../#einstellungen'); http_response_code(302); exit;

case 'POST strava_sync':
    require_login();
    out(strava_pull(!empty(body()['full'])));

default:
    require_once __DIR__ . '/ext.php';
    ext_route("$method $route");
}
