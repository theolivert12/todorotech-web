<?php
/*
 * Immerjung – private Familien-API (PHP 8 + SQLite).
 * Konten: ein Kind (richtet ein, sieht Freigegebenes) und zwei Eltern (papa, mama).
 * Die Datenbank liegt AUSSERHALB des öffentlichen Webordners.
 * Freigaben je Wert: 0 = nur ich, 1 = wir zwei, 2 = alle. Sie werden hier auf dem Server durchgesetzt.
 */
declare(strict_types=1);
date_default_timezone_set('Europe/Berlin');
$CFG = require __DIR__ . '/config.php';

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: no-referrer');
header('X-Robots-Tag: noindex, nofollow');
header('X-Frame-Options: DENY');

function out($data, int $code = 200): never { http_response_code($code); echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES); exit; }
function fail(string $msg, int $code = 400): never { if (db_ready() && db()->inTransaction()) db()->rollBack(); out(['error' => $msg], $code); }
function db_ready(): bool { return !empty($GLOBALS['DBH']); }

$DIR = getenv('IJ_DATA_DIR') ?: ($CFG['data_dir'] ?: dirname(__DIR__, 3) . '/immerjung-data');
if (!is_dir($DIR) && !@mkdir($DIR, 0700, true)) fail('Datenordner kann nicht angelegt werden.', 500);
if (!is_writable($DIR)) fail('Datenordner ist nicht beschreibbar.', 500);
foreach (['media', 'backups'] as $x) if (!is_dir("$DIR/$x")) @mkdir("$DIR/$x", 0700, true);

function db(): PDO {
    if (!empty($GLOBALS['DBH'])) return $GLOBALS['DBH'];
    $p = new PDO('sqlite:' . $GLOBALS['DIR'] . '/immerjung.sqlite', null, null, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC]);
    $p->exec("PRAGMA busy_timeout=8000; PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;
      CREATE TABLE IF NOT EXISTS accounts (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL UNIQUE COLLATE NOCASE, role TEXT NOT NULL, pw_hash TEXT, created TEXT NOT NULL, seen TEXT);
      CREATE TABLE IF NOT EXISTS sessions (hash TEXT PRIMARY KEY, uid INTEGER NOT NULL, created INTEGER NOT NULL, seen INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS links (hash TEXT PRIMARY KEY, uid INTEGER NOT NULL, expires INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS attempts (ip TEXT, ts INTEGER);
      CREATE TABLE IF NOT EXISTS entries (id INTEGER PRIMARY KEY AUTOINCREMENT, uid INTEGER NOT NULL, type TEXT NOT NULL, ts TEXT NOT NULL, v1 REAL, v2 REAL, v3 REAL, note TEXT, meta TEXT, source TEXT, ext_id TEXT NOT NULL, created TEXT NOT NULL, UNIQUE(uid, ext_id));
      CREATE INDEX IF NOT EXISTS idx_e ON entries(uid, ts);
      CREATE TABLE IF NOT EXISTS kv (uid INTEGER NOT NULL, k TEXT NOT NULL, v TEXT NOT NULL, PRIMARY KEY(uid, k));
      CREATE TABLE IF NOT EXISTS bricks (uid INTEGER NOT NULL, day TEXT NOT NULL, task TEXT NOT NULL, PRIMARY KEY(uid, day, task));
      CREATE TABLE IF NOT EXISTS messages (id INTEGER PRIMARY KEY AUTOINCREMENT, from_uid INTEGER NOT NULL, to_uid INTEGER NOT NULL, kind TEXT NOT NULL, text TEXT, photo TEXT, created TEXT NOT NULL, heart TEXT, ext_id TEXT NOT NULL UNIQUE);
      CREATE TABLE IF NOT EXISTS stories (id INTEGER PRIMARY KEY AUTOINCREMENT, uid INTEGER NOT NULL, question TEXT, text TEXT, file TEXT, mime TEXT, secs INTEGER, created TEXT NOT NULL, ext_id TEXT NOT NULL UNIQUE);
      CREATE TABLE IF NOT EXISTS subs (id INTEGER PRIMARY KEY AUTOINCREMENT, uid INTEGER NOT NULL, endpoint TEXT NOT NULL UNIQUE, p256dh TEXT NOT NULL, auth TEXT NOT NULL, created TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS log (id INTEGER PRIMARY KEY AUTOINCREMENT, uid INTEGER NOT NULL, at TEXT NOT NULL, k TEXT NOT NULL, meta TEXT);
      CREATE INDEX IF NOT EXISTS log_uid ON log(uid, at);
      CREATE TABLE IF NOT EXISTS pushlog (id TEXT PRIMARY KEY, uid INTEGER NOT NULL, titel TEXT, at INTEGER NOT NULL, code INTEGER, da INTEGER);
      CREATE INDEX IF NOT EXISTS pushlog_uid ON pushlog(uid, at);
      CREATE TABLE IF NOT EXISTS sent (uid INTEGER NOT NULL, k TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY(uid, k));");
    return $GLOBALS['DBH'] = $p;
}
function q(string $sql, array $p = []): PDOStatement { $s = db()->prepare($sql); $s->execute($p); return $s; }
function now(): string { return date('Y-m-d\TH:i:s'); }
function today(): string { return date('Y-m-d'); }
function kv(int $uid, string $k, $def = null) { $v = q('SELECT v FROM kv WHERE uid = ? AND k = ?', [$uid, $k])->fetchColumn(); return $v === false ? $def : json_decode($v, true); }
function kv_put(int $uid, string $k, $v): void { q('INSERT INTO kv(uid, k, v) VALUES(?,?,?) ON CONFLICT(uid, k) DO UPDATE SET v = excluded.v', [$uid, $k, json_encode($v, JSON_UNESCAPED_UNICODE)]); }
function setting(string $k, ?string $v = null): ?string { if ($v !== null) { kv_put(0, $k, $v); return $v; } return kv(0, $k); } // uid 0 = Familie/Server
function account(int $id): ?array { return q('SELECT id, name, role, seen, pw_hash IS NOT NULL AS has_pw FROM accounts WHERE id = ?', [$id])->fetch() ?: null; }
function accounts(): array { return q('SELECT id, name, role, seen, pw_hash IS NOT NULL AS has_pw FROM accounts ORDER BY id')->fetchAll(); }
function is_parent(array $a): bool { return $a['role'] !== 'kind'; }
function body(): array { $j = json_decode(file_get_contents('php://input') ?: '', true); return is_array($j) ? $j : []; }
function str_of($v, int $max): string { return mb_substr(trim(is_scalar($v) ? (string)$v : ''), 0, $max); }

/* ---------- Anmeldung ---------- */
const DAYS = 400; // so lange bleibt ein Handy angemeldet (wird bei jeder Nutzung verlängert)
function secure(): bool { return (($_SERVER['HTTPS'] ?? '') === 'on') || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https'); }
function cookie_put(string $v, int $exp): void { setcookie('ijsid', $v, ['expires' => $exp, 'path' => '/immerjung/', 'secure' => secure(), 'httponly' => true, 'samesite' => 'Lax']); }
function login_as(int $uid): void {
    $t = bin2hex(random_bytes(32));
    q('INSERT INTO sessions(hash, uid, created, seen) VALUES(?,?,?,?)', [hash('sha256', $t), $uid, time(), time()]);
    cookie_put($t, time() + DAYS * 86400);
}
function me(): ?array {
    static $m = false; if ($m !== false) return $m;
    $t = (string)($_COOKIE['ijsid'] ?? ''); if ($t === '') return $m = null;
    $h = hash('sha256', $t); $s = q('SELECT uid, seen FROM sessions WHERE hash = ? AND seen > ?', [$h, time() - DAYS * 86400])->fetch();
    if (!$s) return $m = null;
    if ($s['seen'] < time() - 3600) { q('UPDATE sessions SET seen = ? WHERE hash = ?', [time(), $h]); q('UPDATE accounts SET seen = ? WHERE id = ?', [now(), $s['uid']]); cookie_put($t, time() + DAYS * 86400); }
    return $m = account((int)$s['uid']);
}
function need(): array { return me() ?? fail('Bitte anmelden.', 401); }
function need_child(): array { $m = need(); if (is_parent($m)) fail('Das kann nur das Kind, das die App eingerichtet hat.', 403); return $m; }
function device_uid(): ?int {
    $t = (string)($_SERVER['HTTP_X_FIT_TOKEN'] ?? '');
    if (!preg_match('/^ijdev_(\d+)_/', $t, $x)) return null;
    $h = kv((int)$x[1], 'device_hash'); return $h && hash_equals($h, hash('sha256', $t)) ? (int)$x[1] : null;
}
function throttle(): void { if (q('SELECT COUNT(*) FROM attempts WHERE ip = ? AND ts > ?', [$_SERVER['REMOTE_ADDR'] ?? '0', time() - 900])->fetchColumn() >= 10) fail('Zu viele Versuche. Bitte 15 Minuten warten.', 429); }
function bad_try(): void { q('INSERT INTO attempts(ip, ts) VALUES(?,?)', [$_SERVER['REMOTE_ADDR'] ?? '0', time()]); q('DELETE FROM attempts WHERE ts < ?', [time() - 86400]); usleep(300000); }
function valid_name(string $n): bool { return (bool)preg_match('/^[\p{L}\p{N} ._-]{2,20}$/u', $n); }

/* ---------- Einträge ---------- */
// Typ => [Freigabe-Bereich, [Grenzen v1, v2, v3 als [min, max, Pflicht]]]
const TYPES = [
    'tabl' => ['tabletten', []], 'bp' => ['blutdruck', [[50, 260, 1], [30, 180, 1], [25, 250, 0]]], 'hr' => ['blutdruck', [[20, 250, 0]]],
    'weight' => ['gewicht', [[20, 400, 1]]], 'steps' => ['bewegung', [[0, 100000, 1]]], 'walk' => ['bewegung', [[1, 1000, 1]]], 'act' => ['bewegung', [[1, 1000, 1]]],
    'ex' => ['uebungen', [[0, 1000, 0]]], 'test' => ['uebungen', [[0, 60, 1]]], 'mood' => ['stimmung', [[1, 5, 1]]], 'call' => ['stimmung', []], 'treff' => ['stimmung', []],
    'lab' => ['labor', [[0.1, 3000, 1]]], 'hear' => ['alltag', []], 'prot' => ['alltag', []], 'quiz' => ['alltag', [[0, 100, 0]]], 'frei' => ['frei', []],
    'sleep' => ['schlaf', [[0, 24, 1]]], 'drink' => ['trinken', [[0, 40, 1]]], 'pain' => ['beschwerden', [[0, 10, 1]]], 'dizzy' => ['beschwerden', []],
    'sugar' => ['blutzucker', [[20, 700, 1]]],
];
const SHARE_DEF = ['tabletten' => 2, 'bewegung' => 2, 'uebungen' => 2, 'steine' => 2, 'stimmung' => 2, 'blutdruck' => 0, 'gewicht' => 0, 'schlaf' => 0, 'trinken' => 0, 'beschwerden' => 0, 'blutzucker' => 0, 'notfall' => 0, 'labor' => 0, 'alltag' => 0, 'frei' => 0];
const DEVICE_TYPES = ['steps', 'sleep', 'weight', 'bp', 'hr'];
function shares(int $uid): array { $s = kv($uid, 'teilen', []); $o = []; foreach (SHARE_DEF as $k => $d) $o[$k] = isset($s[$k]) ? max(0, min(2, (int)$s[$k])) : $d; return $o; }
function can_see(int $owner, array $viewer, string $area): bool { return $owner === (int)$viewer['id'] || shares($owner)[$area] >= (is_parent($viewer) ? 1 : 2); }

function clean(array $e, bool $strict): ?array {
    $bad = fn(string $m) => $strict ? fail($m) : null;
    $t = (string)($e['type'] ?? ''); if (!isset(TYPES[$t])) return $bad('Unbekannter Eintrag.');
    $ts = (string)($e['ts'] ?? ''); if (!preg_match('/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/', $ts) || ($u = strtotime($ts)) === false) return $bad('Ungültiges Datum.');
    if ($u > time() + 86400 || $u < strtotime('2000-01-01')) return $bad('Das Datum passt nicht.');
    $v = [];
    foreach ([0, 1, 2] as $i) {
        $x = $e['v' . ($i + 1)] ?? null; $x = ($x === null || $x === '' || !is_numeric($x) || !is_finite((float)$x)) ? null : (float)$x;
        $r = TYPES[$t][1][$i] ?? null;
        if ($r && $x === null && $r[2]) return $bad('Bitte einen Wert eingeben.');
        if ($r && $x !== null && ($x < $r[0] || $x > $r[1])) return $bad("Der Wert $x passt nicht. Möglich sind {$r[0]} bis {$r[1]}.");
        $v[] = $x;
    }
    if ($t === 'bp' && $v[0] <= $v[1]) return $bad('Der obere Wert muss größer sein als der untere.');
    $meta = is_array($e['meta'] ?? null) ? json_encode($e['meta'], JSON_UNESCAPED_UNICODE) : null; if ($meta && strlen($meta) > 1500) $meta = null;
    $ext = str_of($e['ext_id'] ?? '', 120); if ($ext === '') return $bad('Kennung fehlt.');
    return [$t, substr($ts, 0, 19), $v[0], $v[1], $v[2], str_of($e['note'] ?? '', 300) ?: null, $meta, str_of($e['source'] ?? 'app', 20), $ext];
}
/** Protokoll für „Aktivität“ in der Ansicht des Kindes. Bereich (t) bestimmt, ob es sichtbar ist. */
function logge(int $uid, string $k, array $m): void { q('INSERT INTO log(uid, at, k, meta) VALUES(?,?,?,?)', [$uid, now(), $k, json_encode($m, JSON_UNESCAPED_UNICODE)]); }
function save_entries(int $uid, array $items, bool $device): array {
    $added = 0; $updated = 0; $mess = []; $days = []; $strict = count($items) === 1 && !$device;
    db()->beginTransaction(); q('DELETE FROM attempts WHERE 0'); // löscht nichts, holt aber gleich die Schreibsperre: sonst scheitert gleichzeitiges Senden mit „database is locked“
    foreach ($items as $it) {
        if (!is_array($it) || !($e = clean($it, $strict))) continue;
        if ($device && !in_array($e[0], DEVICE_TYPES, true)) continue;
        $had = q('SELECT id FROM entries WHERE uid = ? AND ext_id = ?', [$uid, $e[8]])->fetchColumn();
        if (!$had && in_array($e[0], ['bp', 'weight'], true)) { // Gleiche Messung kam schon auf anderem Weg (getippt, Bluetooth, Health Connect)
            $w = $e[0] === 'bp' ? 900 : 43200; $u = strtotime($e[1]);
            $same = q('SELECT id FROM entries WHERE uid = ? AND type = ? AND v1 = ? AND v2 IS ? AND source <> ? AND ts BETWEEN ? AND ?', [$uid, $e[0], $e[2], $e[3], $e[7], date('Y-m-d\TH:i:s', $u - $w), date('Y-m-d\TH:i:s', $u + $w)])->fetchColumn();
            if ($same) continue;
        }
        if ($had && empty($it['upsert'])) continue;
        q('INSERT INTO entries(uid, type, ts, v1, v2, v3, note, meta, source, ext_id, created) VALUES(?,?,?,?,?,?,?,?,?,?,?)
           ON CONFLICT(uid, ext_id) DO UPDATE SET ts = excluded.ts, v1 = excluded.v1, v2 = excluded.v2, v3 = excluded.v3, note = excluded.note, meta = excluded.meta', [$uid, ...$e, now()]);
        $had ? $updated++ : $added++; $days[$e[0] === 'tabl' && preg_match('/^tabl:(\d{4}-\d{2}-\d{2}):/', $e[8], $x) ? $x[1] : substr($e[1], 0, 10)] = 1;
        if (!$had && $e[0] === 'bp') $mess[] = ['ts' => $e[1], 'o' => $e[2], 'u' => $e[3], 'p' => $e[4]];
        if (!$had && $e[0] === 'dizzy') $fall = json_decode((string)$e[6], true)['art'] ?? '';
    }
    foreach (array_keys($days) as $d) brick_day($uid, $d);
    db()->commit();
    // Sturz: Das Kind erfährt es nur, wenn „Beschwerden“ für alle freigegeben ist
    if (($fall ?? '') === 'sturz' && shares($uid)['beschwerden'] === 2) foreach (accounts() as $a) if (!is_parent($a)) push_to((int)$a['id'], ['title' => account($uid)['name'] . ' ist gestürzt', 'body' => 'Gerade in Immerjung eingetragen. Ruf am besten gleich an.', 'tag' => 'sturz', 'url' => '/immerjung/']);
    if (isset($days[today()])) spaeter(fn() => km_melden($uid));
    if ($mess) spaeter(fn() => messung_melden($uid, $mess));
    return ['added' => $added, 'updated' => $updated, 'skipped' => count($items) - $added - $updated];
}
/** Ziele: Schritte, Gläser, Minuten je Woche (min), Minuten am Tag (tag) und Extra-Ziel am Tag (extra) */
function goals_of(int $uid): array { $z = kv($uid, 'ziele', []); $a = account($uid); $tag = max(10, min(300, (int)($z['tag'] ?? 45))); return ['steps' => max(1000, min(30000, (int)($z['steps'] ?? (($a['role'] ?? '') === 'mama' ? 6000 : 7000)))), 'drink' => max(1, min(20, (int)($z['drink'] ?? 6))), 'min' => max(30, min(600, (int)($z['min'] ?? 150))), 'tag' => $tag, 'extra' => max($tag, min(300, (int)($z['extra'] ?? 60)))]; }
function steps_on(int $uid, string $d): int { return (int)q("SELECT MAX(v1) FROM entries WHERE uid = ? AND type = 'steps' AND ts >= ? AND ts < ?", [$uid, $d, $d . 'U'])->fetchColumn(); }
/** Einschaltzeiten und Tabletten je Tageszeit aus einem Plan, ohne Namen */
function plan_kurz(array $p): array { $o = []; foreach (['morgens', 'mittags', 'abends', 'nachts'] as $s) if (!empty($p['slots'][$s]['on'])) $o[$s] = ['time' => (string)($p['slots'][$s]['time'] ?? ''),
    'drugs' => array_values(array_map(fn($d) => ['id' => $d['id'] ?? '', 'from' => $d['from'] ?? ''], array_filter($p['drugs'] ?? [], fn($d) => (float)($d['n'][$s] ?? 0) > 0)))]; return $o; }
/** Vor einer Planänderung: Der bisherige Plan gilt für alle Tage bis gestern weiter (kv plan_alt: [{bis, s}], älteste zuerst). */
function plan_merken(int $uid, array $neu): void {
    $alt = kv($uid, 'tabletten', []) ?: []; $ids = fn($p) => array_map(fn($s) => array_column($s['drugs'], 'id'), plan_kurz($p)); if (!$alt || $ids($alt) === $ids($neu)) return;
    $h = kv($uid, 'plan_alt', []) ?: []; $g = date('Y-m-d', strtotime('-1 day')); if ($h && end($h)['bis'] >= $g) return; // heute schon einmal geändert
    $h[] = ['bis' => $g, 's' => (object)plan_kurz($alt)]; kv_put($uid, 'plan_alt', $h);
}
/** Plan, der am Tag $d galt */
function plan_am(int $uid, string $d): array { foreach (kv($uid, 'plan_alt', []) ?: [] as $x) if ($x['bis'] >= $d) return $x['s']; return plan_kurz(kv($uid, 'tabletten', []) ?: []); }
/** Tageszeiten am Tag $d, ohne solche, deren Tabletten erst später dazukamen */
function slots_am(int $uid, string $d): array { return array_keys(array_filter(plan_am($uid, $d), fn($x) => !$x['drugs'] || array_filter($x['drugs'], fn($y) => $y['from'] <= $d))); }
function active_slots(int $uid): array { $p = kv($uid, 'tabletten', []); $o = []; foreach (['morgens', 'mittags', 'abends', 'nachts'] as $s) if (!empty($p['slots'][$s]['on'])) $o[$s] = $p['slots'][$s]; return $o; }
function has_e(int $uid, string $type, string $d): int { return (int)q('SELECT COUNT(*) FROM entries WHERE uid = ? AND type = ? AND ts >= ? AND ts < ?', [$uid, $type, $d, $d . 'U'])->fetchColumn(); }
/** Tabletten einer Tageszeit, die am Tag $d schon im Plan standen. Leer = nur ein gemeinsamer Haken. */
function slot_drugs(int $uid, string $s, string $d): array { return array_values(array_filter(plan_am($uid, $d)[$s]['drugs'] ?? [], fn($x) => $x['from'] <= $d)); }
/** [abgehakt, gesamt] einer Tageszeit. Kennung je Tablette: tabl:Tag:Zeit:ID, gemeinsamer Haken: tabl:Tag:Zeit */
function slot_state(int $uid, string $s, string $d): array {
    $got = q("SELECT ext_id FROM entries WHERE uid = ? AND type = 'tabl' AND (ext_id = ? OR ext_id LIKE ?)", [$uid, "tabl:$d:$s", "tabl:$d:$s:%"])->fetchAll(PDO::FETCH_COLUMN);
    $l = slot_drugs($uid, $s, $d); $n = max(1, count($l)); if (in_array("tabl:$d:$s", $got, true)) return [$n, $n];
    return [count(array_filter($l, fn($x) => in_array("tabl:$d:$s:" . ($x['id'] ?? ''), $got, true))), $n];
}
/** Tageszeiten, die vollständig abgehakt sind */
function ticked(int $uid, string $d): array { return array_values(array_filter(slots_am($uid, $d), function ($s) use ($uid, $d) { [$a, $n] = slot_state($uid, $s, $d); return $a >= $n; })); }
/** Steine: einmal verdient, bleibt stehen. Nur heute und gestern wird ein Stein nach „Doch nicht“ wieder entfernt. */
function brick_day(int $uid, string $d): void {
    $sl = slots_am($uid, $d);
    $T = ['pill' => $sl && !array_diff($sl, ticked($uid, $d)), 'bp' => has_e($uid, 'bp', $d) >= 2,
        'walk' => has_e($uid, 'walk', $d) || has_e($uid, 'act', $d) || steps_on($uid, $d) >= goals_of($uid)['steps'],
        'move' => (int)q("SELECT COUNT(DISTINCT json_extract(meta, '$.ex')) FROM entries WHERE uid = ? AND type = 'ex' AND ts >= ? AND ts < ?", [$uid, $d, $d . 'U'])->fetchColumn() >= 3,
        'call' => has_e($uid, 'call', $d) || has_e($uid, 'treff', $d)];
    foreach ($T as $k => $ok) {
        if ($ok) q('INSERT OR IGNORE INTO bricks(uid, day, task) VALUES(?,?,?)', [$uid, $d, $k]);
        elseif ($d >= date('Y-m-d', time() - 86400)) q('DELETE FROM bricks WHERE uid = ? AND day = ? AND task = ?', [$uid, $d, $k]);
    }
}
function bricks_of(int $uid): array {
    $l = q('SELECT day, COUNT(*) n FROM bricks WHERE uid = ? AND day >= ? GROUP BY day', [$uid, date('Y-m-d', time() - 60 * 86400)])->fetchAll(PDO::FETCH_KEY_PAIR);
    return ['total' => (int)q('SELECT COUNT(*) FROM bricks WHERE uid = ?', [$uid])->fetchColumn(), 'days' => (object)$l,
        'today' => q('SELECT task FROM bricks WHERE uid = ? AND day = ?', [$uid, today()])->fetchAll(PDO::FETCH_COLUMN)];
}
/** Nachgetragene Tabletten-Haken: vom Kind (kind) oder von den Eltern (nachtrag). Ihre Uhrzeit kommt aus dem Plan und ist nicht echt.
 *  Ältere Nachträge der Eltern tragen noch „app“: volle Minute und erst an einem späteren Tag gespeichert. */
const NACH = "(type = 'tabl' AND (source IN ('kind', 'nachtrag') OR (source = 'app' AND substr(ts, 17, 3) = ':00' AND created LIKE '2%' AND substr(created, 1, 10) > substr(ts, 1, 10))))";
const QUELLE = 'CASE WHEN ' . NACH . " AND source <> 'kind' THEN 'nachtrag' ELSE source END AS source";
function entries_of(int $uid, ?array $viewer, int $days, int $limit = 12000): array {
    $sh = $viewer ? array_filter(array_keys(TYPES), fn($t) => can_see($uid, $viewer, TYPES[$t][0])) : array_keys(TYPES);
    if (!$sh) return [];
    $l = q('SELECT id, type, ts, v1, v2, v3, note, meta, ' . QUELLE . ', ext_id FROM entries WHERE uid = ? AND (ts >= ? OR type IN (\'lab\', \'test\', \'ex\')) AND type IN (' . implode(',', array_fill(0, count($sh), '?')) . ') ORDER BY ts DESC LIMIT ' . $limit, [$uid, date('Y-m-d', time() - $days * 86400), ...array_values($sh)])->fetchAll();
    foreach ($l as &$r) { $r['meta'] = $r['meta'] ? json_decode($r['meta'], true) : null; if ($viewer && (int)$viewer['id'] !== $uid) { // ohne Notizen und Tablettennamen
            unset($r['note']); if ($r['type'] === 'tabl') $r['meta'] = ['slot' => $r['meta']['slot'] ?? '']; } }
    return $l;
}
/** Gemeinsames Ziel: Kilometer aus Schritten (0,7 m je Schritt), nur wer seine Bewegung mit allen/zu zweit teilt. */
function family_goal(array $viewer): array {
    $g = setting('ziel') ? json_decode(setting('ziel'), true) : ['km' => 60, 'reward' => 'ein schönes Essen zusammen', 'from' => date('Y-m-01')]; return $g + km_since($viewer, $g['from']);
}
/** Kilometer je Elternteil seit einem Tag */
function km_since(array $viewer, string $from): array {
    $km = [];
    foreach (accounts() as $a) if (is_parent($a) && can_see((int)$a['id'], $viewer, 'bewegung')) {
        $s = (float)q("SELECT COALESCE(SUM(m), 0) FROM (SELECT MAX(v1) m FROM entries WHERE uid = ? AND type = 'steps' AND ts >= ? GROUP BY substr(ts, 1, 10))", [$a['id'], $from])->fetchColumn();
        $km[$a['id']] = round($s * 0.0007, 1);
    }
    return ['by' => (object)$km, 'sum' => round(array_sum($km), 1)];
}
/** Plan für die Anzeige: je Tageszeit nur Kennungen der Tabletten, keine Namen */
function slots_out(int $uid): array {
    $o = active_slots($uid); foreach ($o as $s => &$x) $x['drugs'] = array_map(fn($d) => ['id' => $d['id'] ?? '', 'from' => $d['from'] ?? ''], slot_drugs($uid, $s, '9999')); return $o;
}
const BITTE = ['blutdruck', 'labor'];
const KV_OK = ['treffs', 'frei', 'uebungen', 'tabletten', 'ziele', 'teilen', 'vorsorge', 'termine', 'notfall', 'haus', 'extras', 'bpplan', 'erinnern', 'hilfe', 'start'];

require __DIR__ . '/push.php';
require __DIR__ . '/cron.php';
require __DIR__ . '/reise.php';
require __DIR__ . '/melden.php';
require __DIR__ . '/pruefen.php';

// Plesk → Geplante Aufgaben → PHP-Skript ausführen: httpdocs/immerjung/api/index.php
if (PHP_SAPI === 'cli') { $_GET['r'] = 'cron'; $_SERVER['REQUEST_METHOD'] = 'GET'; }
$r = (string)($_GET['r'] ?? 'status'); $method = $_SERVER['REQUEST_METHOD'];
if ($method !== 'GET' && ($_SERVER['HTTP_X_IJ'] ?? $_SERVER['HTTP_X_FIT'] ?? '') !== '1') fail('Ungültige Anfrage.', 403);

switch ("$method $r") {

case 'GET status': $m = me(); out(['setup_needed' => !accounts(), 'me' => $m, 'today' => today(), 'takt' => (int)(setting('cron_plan') ?? 0) > time() - 1800]);

case 'POST setup':
    if (accounts()) fail('Die App ist schon eingerichtet. Bitte anmelden.', 409);
    throttle(); if (today() > $CFG['setup_valid_until']) fail('Der Einrichtungscode ist abgelaufen.', 410);
    $b = body(); $code = strtoupper(preg_replace('/\s+/', '', (string)($b['code'] ?? '')));
    if (!password_verify($code, $CFG['setup_code_hash'])) { bad_try(); fail('Der Einrichtungscode stimmt nicht.', 403); }
    $n = str_of($b['name'] ?? '', 20); $pw = (string)($b['password'] ?? '');
    if (!valid_name($n)) fail('Bitte einen Namen mit 2 bis 20 Buchstaben eingeben.');
    if (mb_strlen($pw) < 12) fail('Das Passwort braucht mindestens 12 Zeichen.');
    $names = [$n, str_of($b['papa'] ?? 'Papa', 20) ?: 'Papa', str_of($b['mama'] ?? 'Mama', 20) ?: 'Mama'];
    if (!valid_name($names[1]) || !valid_name($names[2]) || count(array_unique(array_map('mb_strtolower', $names))) < 3) fail('Die drei Namen müssen verschieden sein.');
    db()->beginTransaction();
    foreach (['kind', 'papa', 'mama'] as $i => $role) q('INSERT INTO accounts(name, role, pw_hash, created) VALUES(?,?,?,?)', [$names[$i], $role, $i ? null : password_hash($pw, PASSWORD_DEFAULT), now()]);
    $id = (int)q("SELECT id FROM accounts WHERE role = 'kind'")->fetchColumn(); login_as($id); db()->commit();
    out(['ok' => true]);

case 'POST login':
    throttle(); $b = body();
    $a = q('SELECT id, pw_hash FROM accounts WHERE name = ?', [str_of($b['name'] ?? '', 20)])->fetch();
    if (!$a || !$a['pw_hash'] || !password_verify((string)($b['password'] ?? ''), $a['pw_hash'])) { bad_try(); fail('Name oder Passwort stimmt nicht.', 403); }
    login_as((int)$a['id']); out(['ok' => true]);

case 'POST start': // persönlicher Link: erst Namen zeigen (peek), dann mit einem Tipp anmelden. Gilt nur einmal.
    throttle(); $b = body(); $code = strtoupper(preg_replace('/[^A-Za-z0-9]/', '', (string)($b['code'] ?? '')));
    $l = q('SELECT uid, expires FROM links WHERE hash = ?', [hash('sha256', $code)])->fetch();
    if (!$l || $l['expires'] < time()) { bad_try(); fail('Dieser Link gilt nicht mehr. Bitte um einen neuen Link.', 410); }
    if (!empty($b['peek'])) out(['name' => account((int)$l['uid'])['name']]);
    db()->beginTransaction(); if (!q('DELETE FROM links WHERE hash = ?', [hash('sha256', $code)])->rowCount()) fail('Dieser Link wurde schon benutzt.', 410);
    login_as((int)$l['uid']); db()->commit(); out(['ok' => true]);

case 'POST logout':
    if ($t = (string)($_COOKIE['ijsid'] ?? '')) q('DELETE FROM sessions WHERE hash = ?', [hash('sha256', $t)]);
    if (($e = str_of(body()['endpoint'] ?? '', 600)) !== '') q('DELETE FROM subs WHERE endpoint = ?', [$e]);
    cookie_put('', 1); out(['ok' => true]);

case 'POST link':
    need_child(); $a = account((int)(body()['id'] ?? 0)); if (!$a || !is_parent($a)) fail('Konto nicht gefunden.', 404);
    $abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; $c = ''; for ($i = 0; $i < 12; $i++) $c .= $abc[random_int(0, 31)];
    q('DELETE FROM links WHERE uid = ? OR expires < ?', [$a['id'], time()]);
    q('INSERT INTO links(hash, uid, expires) VALUES(?,?,?)', [hash('sha256', $c), $a['id'], time() + 14 * 86400]);
    out(['link' => $CFG['base_url'] . '#start/' . $c, 'code' => implode('-', str_split($c, 4)), 'name' => $a['name']]);

case 'POST revoke': // verlorenes Handy: alle Anmeldungen eines Elternteils beenden
    need_child(); $a = account((int)(body()['id'] ?? 0)); if (!$a || !is_parent($a)) fail('Konto nicht gefunden.', 404);
    foreach (['sessions', 'links', 'subs'] as $t) q("DELETE FROM $t WHERE uid = ?", [$a['id']]);
    q("DELETE FROM kv WHERE uid = ? AND k = 'device_hash'", [$a['id']]); out(['ok' => true]);

case 'POST rename':
    $m = need(); $b = body(); $id = is_parent($m) ? (int)$m['id'] : (int)($b['id'] ?? $m['id']); $n = str_of($b['name'] ?? '', 20);
    if (!valid_name($n)) fail('Bitte 2 bis 20 Buchstaben.'); if (q('SELECT 1 FROM accounts WHERE name = ? AND id <> ?', [$n, $id])->fetchColumn()) fail('Der Name ist schon vergeben.', 409);
    q('UPDATE accounts SET name = ? WHERE id = ?', [$n, $id]); out(['ok' => true]);

case 'POST password':
    $m = need(); $b = body(); $h = q('SELECT pw_hash FROM accounts WHERE id = ?', [$m['id']])->fetchColumn();
    throttle(); if ($h && !password_verify((string)($b['old'] ?? ''), $h)) { bad_try(); fail('Das alte Passwort stimmt nicht.', 403); }
    if (mb_strlen((string)($b['new'] ?? '')) < 12) fail('Das neue Passwort braucht mindestens 12 Zeichen.');
    q('UPDATE accounts SET pw_hash = ? WHERE id = ?', [password_hash((string)$b['new'], PASSWORD_DEFAULT), $m['id']]); out(['ok' => true]);

case 'GET data':
    $m = need(); $id = (int)$m['id']; background();
    $d = ['me' => $m, 'today' => today(), 'now' => now(), 'people' => [], 'family' => family_goal($m), 'reise' => reise($m), 'wohnung' => (object)(json_decode(setting('wohnung') ?? '{}', true) ?: []), 'push' => (int)q('SELECT COUNT(*) FROM subs WHERE uid = ?', [$id])->fetchColumn()];
    foreach (accounts() as $a) {
        if (!is_parent($a)) { $d['child'] = ['id' => $a['id'], 'name' => $a['name'], 'tel' => kv((int)$a['id'], 'tel', '')]; continue; }
        $o = (int)$a['id']; $own = $o === $id; $see = fn($x) => can_see($o, $m, $x);
        $pl = kv($o, 'tabletten', []);
        $x = ['id' => $o, 'name' => $a['name'], 'role' => $a['role'], 'seen' => $a['seen'], 'shares' => shares($o), 'goals' => goals_of($o), 'help' => (bool)kv($o, 'hilfe', false),
            'bricks' => $see('steine') ? bricks_of($o) : null, 'haus' => kv($o, 'haus', 'h'), 'entries' => entries_of($o, $m, $own || !is_parent($m) ? 400 : 100),
            'slots' => $see('tabletten') ? slots_out($o) : null, 'plan_alt' => $see('tabletten') ? (kv($o, 'plan_alt', []) ?: []) : [], 'notfall' => $see('notfall') ? kv($o, 'notfall') : null];
        if ($own || (!is_parent($m) && $see('bewegung'))) $x['device'] = ['active' => (bool)kv($o, 'device_hash'), 'last' => kv($o, 'device_last'), 'app' => kv($o, 'device_app')];
        if ($own || !is_parent($m)) { $x['alarm'] = kv($o, 'alarm'); $x['sturz'] = kv($o, 'device_app')['sturz'] ?? null; }
        if ($own || !is_parent($m)) { $bt = kv($o, 'bitte'); $x['bitte'] = $bt ? ['offen' => !empty($bt['offen']), 'heute' => ($bt['at'] ?? 0) > time() - 86400, 'a' => $bt['a'] ?? []] : null; }
        if ($see('bewegung')) { // Schritte je Monat (Summe, Tage) ohne heute; heute rechnet die App dazu
            $x['gang'] = (object)[]; $x['gang_von'] = null;
            foreach (q("SELECT substr(d, 1, 7) m, SUM(s) s, COUNT(*) n, MIN(d) v FROM (SELECT substr(ts, 1, 10) d, MAX(v1) s FROM entries WHERE uid = ? AND type = 'steps' AND v1 > 0 AND ts >= ? AND ts < ? GROUP BY 1) GROUP BY 1 ORDER BY 1", [$o, substr(today(), 0, 4) . '-01-01', today()]) as $r) { $x['gang']->{$r['m']} = [(int)$r['s'], (int)$r['n']]; $x['gang_von'] ??= $r['v']; }
        }
        if ($own || (!is_parent($m) && $x['help'])) $x['tabletten'] = $pl ?: null;
        if ($own) { $x['kv'] = []; foreach (KV_OK as $k) $x['kv'][$k] = kv($o, $k); }
        if (!is_parent($m)) $x['linked'] = (bool)q('SELECT 1 FROM sessions WHERE uid = ? LIMIT 1', [$o])->fetchColumn();
        $d['people'][] = $x;
    }
    if (!is_parent($m)) { $d['plan'] = (int)(setting('cron_plan') ?? 0) > time() - 1800; $d['melden'] = melden_an($id); $d['pruef'] = ['mail' => kv($id, 'pruefmail', ''), 'at' => kv($id, 'pruef_at')]; }
    $d['messages'] = q('SELECT id, from_uid, to_uid, kind, text, photo IS NOT NULL AS photo, created, heart FROM messages WHERE from_uid = ? OR to_uid = ? ORDER BY id DESC LIMIT 60', [$id, $id])->fetchAll();
    $d['stories'] = q('SELECT id, uid, question, text, secs, file IS NOT NULL AS audio, created FROM stories ORDER BY id DESC LIMIT 200')->fetchAll();
    out($d);

case 'POST entries':
    $dev = device_uid(); $m = $dev ? null : need(); $uid = $dev ?? (int)$m['id'];
    $b = body(); $items = is_array($b['items'] ?? null) ? $b['items'] : [$b]; if (count($items) > 2000) fail('Zu viele Einträge auf einmal.');
    if ($m && !is_parent($m)) { // Ausnahme: Laborzettel, wenn der Elternteil Einrichten erlaubt und Blutwerte freigegeben hat
        $uid = (int)($b['id'] ?? 0); $a = account($uid);
        if (!$a || !is_parent($a) || !$items || array_filter($items, fn($x) => !is_array($x) || ($x['type'] ?? '') !== 'lab')) fail('Einträge machen nur die Eltern.', 403);
        if (!kv($uid, 'hilfe', false) || shares($uid)['labor'] < 2) fail($a['name'] . ' hat das noch nicht erlaubt.', 403);
        foreach ($items as &$it) $it['source'] = 'kind'; unset($it); $r = save_entries($uid, $items, false); if ($r['added'] + $r['updated']) push_to($uid, ['title' => 'Neue Blutwerte eingetragen', 'body' => $m['name'] . ' hat deinen Laborzettel eingetragen.', 'tag' => 'labor', 'url' => '/immerjung/#labor']);
        out($r);
    }
    if ($dev) { kv_put($uid, 'device_last', now()); if (is_array($b['app'] ?? null)) kv_put($uid, 'device_app', ['v' => (int)($b['app']['v'] ?? 0), 'bg' => !empty($b['app']['bg']), 'akku' => !empty($b['app']['akku']), 'sturz' => !empty($b['app']['sturz'])]); background(true); }
    $r = save_entries($uid, $items, (bool)$dev); if ($dev) logge($uid, 'sync', ['t' => 'steps', 's' => steps_on($uid, today()), 'neu' => $r['added']]); out($r);

case 'POST tabl_nach': // Kind trägt fehlende Haken der letzten 7 Tage nach (nur mit „helfen“). Vorhandene bleiben, wie sie sind.
    $m = need_child(); $b = body(); $o = (int)($b['id'] ?? 0); $a = account($o); if (!$a || !is_parent($a)) fail('Person nicht gefunden.', 404);
    if (!kv($o, 'hilfe', false) || !can_see($o, $m, 'tabletten')) fail($a['name'] . ' hat das noch nicht erlaubt.', 403);
    $ab = (string)q("SELECT MIN(substr(ext_id, 6, 10)) FROM entries WHERE uid = ? AND type = 'tabl'", [$o])->fetchColumn(); $D = array_column(kv($o, 'tabletten', [])['drugs'] ?? [], null, 'id'); $L = [];
    foreach (array_unique(array_filter((array)($b['tage'] ?? []), 'is_string')) as $d) {
        if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $d) || $d > today() || $d < date('Y-m-d', strtotime('-6 day')) || $ab === '' || $d < $ab) fail('Dieser Tag geht nicht.');
        $P = plan_am($o, $d); foreach (slots_am($o, $d) as $s) {
            $z = preg_match('/^\d{2}:\d{2}$/', $P[$s]['time']) ? $P[$s]['time'] : '12:00'; if ($d === today() && $z > date('H:i')) continue; [$x, $n] = slot_state($o, $s, $d); if ($x >= $n) continue;
            $e = ['type' => 'tabl', 'ts' => "{$d}T$z:00", 'source' => 'kind']; $dr = slot_drugs($o, $s, $d);
            if (!$dr) $L[] = $e + ['meta' => ['slot' => $s], 'ext_id' => "tabl:$d:$s"];
            foreach ($dr as $r) $L[] = $e + ['meta' => ['slot' => $s, 'id' => $r['id'], 'name' => $D[$r['id']]['name'] ?? '', 'n' => $D[$r['id']]['n'][$s] ?? 1], 'ext_id' => "tabl:$d:$s:{$r['id']}"];
        }
    }
    out($L ? save_entries($o, $L, false) : ['added' => 0, 'updated' => 0, 'skipped' => 0]);

case 'POST entry_delete':
    $m = need(); $b = body(); $e = q('SELECT id, type, ts, ext_id FROM entries WHERE uid = ? AND (id = ? OR ext_id = ?)', [$m['id'], (int)($b['id'] ?? 0), (string)($b['ext_id'] ?? '')])->fetch();
    if ($e) { q('DELETE FROM entries WHERE id = ?', [$e['id']]); logge((int)$m['id'], 'weg', ['t' => $e['type'], 'ts' => $e['ts'], 'x' => $e['ext_id']]); // x: damit sich ein versehentlich entfernter Eintrag zuordnen lässt
        brick_day((int)$m['id'], preg_match('/^tabl:(\d{4}-\d{2}-\d{2}):/', $e['ext_id'], $x) ? $x[1] : substr($e['ts'], 0, 10)); } out(['ok' => true]);

case 'GET speicher': // Größe auf dem Server, nur für das Kind
    $m = need(); if (is_parent($m)) fail('Das ist nicht erlaubt.', 403);
    $sum = function (string $d) { $n = 0; if (is_dir($d)) foreach (new RecursiveIteratorIterator(new RecursiveDirectoryIterator($d, FilesystemIterator::SKIP_DOTS)) as $f) if ($f->isFile()) $n += $f->getSize(); return $n; };
    $db = 0; foreach (glob($DIR . '/immerjung.sqlite*') as $f) $db += filesize($f); $all = $sum($DIR); $bak = $sum($DIR . '/backups'); $app = $sum(dirname(__DIR__)); $apk = $sum(dirname(__DIR__) . '/download');
    out(['app' => $app - $apk, 'apk' => $apk, 'db' => $db, 'sicherung' => $bak, 'medien' => max(0, $all - $db - $bak), 'gesamt' => $app + $all, 'eintraege' => (int)q('SELECT COUNT(*) FROM entries')->fetchColumn()]);

case 'GET protokoll': // nur für das Kind: was zuletzt eingetragen oder übertragen wurde, soweit freigegeben
    $m = need(); $o = (int)($_GET['id'] ?? 0); $a = account($o); if (is_parent($m) || !$a || !is_parent($a)) fail('Das ist nicht erlaubt.', 403);
    $von = date('Y-m-d', strtotime('-13 day')); $see = fn($t) => isset(TYPES[$t]) && can_see($o, $m, TYPES[$t][0]); $L = [];
    foreach (q("SELECT type, ts, v1, v2, v3, meta, " . QUELLE . ", created FROM entries WHERE uid = ? AND created >= ? AND type <> 'steps' ORDER BY created DESC, id DESC LIMIT 600", [$o, $von]) as $e) {
        if (!$see($e['type'])) continue; $x = json_decode((string)$e['meta'], true) ?: []; $w = array_intersect_key($x, array_flip(['slot', 'ex', 'w', 'wer', 'm', 'g', 'art', 'ort', 'wann']));
        $L[] = ['at' => $e['created'], 'k' => 'neu', 't' => $e['type'], 'ts' => $e['ts'], 'v' => [$e['v1'], $e['v2'], $e['v3']], 'm' => (object)$w, 'q' => $e['source']];
    }
    foreach (q('SELECT at, k, meta FROM log WHERE uid = ? AND at >= ? ORDER BY id DESC LIMIT 1500', [$o, $von]) as $e) { $x = json_decode((string)$e['meta'], true) ?: []; if ($see($x['t'] ?? '')) $L[] = ['at' => $e['at'], 'k' => $e['k']] + $x; }
    foreach (q('SELECT created, photo IS NOT NULL p FROM messages WHERE from_uid = ? AND to_uid = ? AND created >= ?', [$o, $m['id'], $von]) as $e) $L[] = ['at' => $e['created'], 'k' => 'gruss', 'foto' => (bool)$e['p']];
    foreach (q('SELECT created FROM stories WHERE uid = ? AND created >= ?', [$o, $von]) as $e) $L[] = ['at' => $e['created'], 'k' => 'story'];
    if (can_see($o, $m, 'bewegung')) foreach (q("SELECT created, v1, source FROM entries WHERE uid = ? AND type = 'steps' AND source = 'app' AND created >= ?", [$o, $von]) as $e) $L[] = ['at' => $e['created'], 'k' => 'neu', 't' => 'steps', 'v' => [$e['v1']], 'm' => (object)[], 'q' => 'app'];
    usort($L, fn($x, $y) => strcmp($y['at'], $x['at'])); $n = ['tabletten' => 'Tabletten', 'bewegung' => 'Bewegung', 'uebungen' => 'Übungen', 'stimmung' => 'Stimmung', 'blutdruck' => 'Blutdruck und Puls', 'gewicht' => 'Gewicht', 'schlaf' => 'Schlaf', 'trinken' => 'Trinken', 'beschwerden' => 'Beschwerden', 'blutzucker' => 'Blutzucker', 'labor' => 'Blutwerte', 'alltag' => 'Alltag', 'frei' => 'Eigene Haken'];
    out(['liste' => array_slice($L, 0, 1200), 'privat' => array_values(array_filter($n, fn($k) => !can_see($o, $m, $k), ARRAY_FILTER_USE_KEY))]);

case 'GET tagesgang': // nur für das Kind: Übertragungen der Schritte an einem Tag [Uhrzeit, Tagessumme], für die Schritte je Stunde
    $m = need(); $o = (int)($_GET['id'] ?? 0); $a = account($o); $t = (string)($_GET['tag'] ?? ''); if (is_parent($m) || !$a || !is_parent($a)) fail('Das ist nicht erlaubt.', 403);
    if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $t)) fail('Ungültiges Datum.'); if (!can_see($o, $m, 'bewegung')) out(['liste' => []]); $L = [];
    foreach (q("SELECT at, meta FROM log WHERE uid = ? AND k = 'sync' AND at >= ? AND at < ? ORDER BY id LIMIT 2000", [$o, $t, $t . 'U']) as $e) $L[] = [$e['at'], (int)((json_decode((string)$e['meta'], true) ?: [])['s'] ?? 0)];
    out(['liste' => $L]);

case 'GET bericht': // Wochenbericht, nur für das Kind und nur Freigegebenes
    need_child(); out(['liste' => array_map(fn($a) => bericht($a, today()), array_values(array_filter(accounts(), 'is_parent')))]);
case 'POST melden': // welche Meldungen das Kind über die Eltern bekommt
    $m = need_child(); $b = body(); $k = (string)($b['k'] ?? ''); if (!in_array($k, MELDEN, true)) fail('Unbekannte Meldung.');
    kv_put((int)$m['id'], 'melden', array_merge(melden_an((int)$m['id']), [$k => !empty($b['an'])])); out(['ok' => true]);

case 'POST pruefmail': // Adresse des Kindes für Störungen bei der Übertragung; leer schaltet ab
    $m = need_child(); $a = str_of(body()['mail'] ?? '', 120); if ($a !== '' && !filter_var($a, FILTER_VALIDATE_EMAIL)) fail('Die E-Mail-Adresse passt nicht.');
    kv_put((int)$m['id'], 'pruefmail', $a); q("DELETE FROM sent WHERE uid = ? AND substr(k, 1, 5) = 'mail:'", [$m['id']]); out(['ok' => true]);
case 'POST pruefmail_test':
    $m = need_child(); $a = (string)kv((int)$m['id'], 'pruefmail', ''); if ($a === '') fail('Bitte zuerst eine E-Mail-Adresse speichern.');
    if ((int)kv((int)$m['id'], 'pruef_test', 0) > time() - 60) fail('Gerade erst verschickt. Bitte eine Minute warten.', 429); kv_put((int)$m['id'], 'pruef_test', time());
    if (!mail_an($a, 'Immerjung: Probe-Mail', "Die E-Mails von Immerjung kommen bei dir an.\n\nDu bekommst nur Post, wenn die Übertragung von den Handys deiner Eltern nicht läuft.")) fail('Der Server konnte keine E-Mail verschicken.', 502); out(['ok' => true]);

case 'POST kv':
    $m = need(); $b = body(); $k = (string)($b['k'] ?? ''); $id = (int)$m['id'];
    if (!in_array($k, KV_OK, true)) fail('Unbekannte Einstellung.');
    if (!is_parent($m)) { // Das Kind darf nur mit Erlaubnis und nur Tabletten und Ziele einrichten
        $id = (int)($b['id'] ?? 0); $a = account($id);
        if (!$a || !is_parent($a) || !in_array($k, ['tabletten', 'ziele'], true)) fail('Das ist nicht erlaubt.', 403);
        if (!kv($id, 'hilfe', false)) fail($a['name'] . ' hat das Einrichten noch nicht erlaubt.', 403);
        if ($k === 'tabletten') push_to($id, ['title' => 'Deine Tablettenzeiten wurden angepasst', 'body' => $m['name'] . ' hat den Plan geändert. Schau bitte kurz, ob alles stimmt.', 'tag' => 'plan', 'url' => '/immerjung/#tabletten']);
    }
    if (strlen(json_encode($b['v'] ?? null)) > 40000) fail('Zu viel Text.');
    if ($k === 'ziele') $b['v'] = array_merge(kv($id, 'ziele', []) ?: [], is_array($b['v'] ?? null) ? $b['v'] : []); // einzelne Ziele ändern, die übrigen bleiben
    if ($k === 'tabletten') plan_merken($id, is_array($b['v'] ?? null) ? $b['v'] : []);
    kv_put($id, $k, $b['v'] ?? null); if ($k === 'tabletten' || $k === 'ziele') brick_day($id, today()); out(['ok' => true]);

case 'POST alarm': // Hilfe-Knopf (App) oder Sturz-Alarm (Zusatz-App). art: moeglich, keine, hilfe, ok, probe
    $dev = device_uid(); $m = $dev ? account($dev) : need(); if (!$m || !is_parent($m)) fail('Nur für die Eltern.', 403); $u = (int)$m['id']; $b = body();
    $art = (string)($b['art'] ?? ''); $id = str_of($b['id'] ?? '', 40); if (!in_array($art, ['moeglich', 'keine', 'hilfe', 'ok', 'probe'], true) || $id === '') fail('Ungültiger Alarm.');
    $kind = null; foreach (accounts() as $a) if (!is_parent($a)) $kind ??= $a; $n = $m['name'];
    $v = kv($u, 'alarm') ?: []; $neu = ($v['id'] ?? '') !== $id; if ($neu) $v = ['id' => $id, 'at' => now(), 'n' => 0, 'gesehen' => null, 'art' => ''];
    $sent = 0; $T = ['moeglich' => ["Möglicher Sturz: $n", 'Das Handy hat einen harten Aufprall bemerkt und fragt gerade nach. Gleich kommt mehr.'],
        'keine' => ["$n antwortet nicht", 'Nach einem möglichen Sturz kam keine Antwort. Ruf sofort an. Bei Gefahr 112.'],
        'hilfe' => ["$n braucht Hilfe!", 'Ruf sofort an. Wenn du niemanden erreichst: 112.'], 'ok' => ["Entwarnung: $n geht es gut", 'Gerade auf „Mir geht es gut“ getippt.'],
        'probe' => ["Probe-Alarm von $n", 'So sieht es aus, wenn etwas ist. Es ist nichts passiert.']][$art];
    $zu = $v['art'] === 'ok' && $art !== 'hilfe'; // nach der Entwarnung zählt nur noch ein neuer Hilferuf
    $stumm = $zu || ($art === 'ok' && $neu) || ($art === $v['art'] && ($v['gesehen'] || $v['n'] >= 12)) || ($art === 'moeglich' && $v['art'] !== '');
    if (!$zu && !($art === 'moeglich' && $v['art'] !== '')) { if ($art === 'hilfe' && $v['art'] === 'ok') $v['gesehen'] = null; $v['art'] = $art; }
    if (!$stumm && $kind) { $v['n']++; $sent = push_to((int)$kind['id'], ['title' => $T[0], 'body' => $T[1], 'tag' => "alarm-$u", 'url' => '/immerjung/#heute']); }
    $v['zuletzt'] = now(); kv_put($u, 'alarm', $v); out(['ok' => true, 'sent' => $sent, 'stumm' => $stumm, 'gesehen' => (bool)$v['gesehen'], 'name' => $kind['name'] ?? '', 'tel' => $kind ? kv((int)$kind['id'], 'tel', '') : '']);

case 'POST alarm_gesehen': // Kind meldet: Ich kümmere mich
    $m = need_child(); $o = account((int)(body()['id'] ?? 0)); if (!$o || !is_parent($o)) fail('Person nicht gefunden.', 404); $v = kv((int)$o['id'], 'alarm'); if (!$v) fail('Kein Alarm.');
    if (!$v['gesehen']) { $v['gesehen'] = now(); kv_put((int)$o['id'], 'alarm', $v); push_to((int)$o['id'], ['title' => $m['name'] . ' weiß Bescheid', 'body' => 'Deine Nachricht ist angekommen. Hilfe ist unterwegs oder ruft gleich an.', 'tag' => 'alarm-ok', 'url' => '/immerjung/#hilfe']); } out(['ok' => true]);

case 'POST tel': // Nummer des Kindes für den Hilfe-Knopf
    $m = need_child(); $t = preg_replace('/[^0-9+]/', '', (string)(body()['tel'] ?? '')); if ($t !== '' && !preg_match('/^\+?\d{6,16}$/', $t)) fail('Die Nummer passt nicht.'); kv_put((int)$m['id'], 'tel', $t); out(['ok' => true]);

case 'POST bitte': // Kind bittet um Einblick; entscheiden kann nur der Elternteil selbst
    $m = need(); if (is_parent($m)) fail('Nur für das Kind.', 403);
    $o = account((int)(body()['id'] ?? 0)); if (!$o || !is_parent($o)) fail('Person nicht gefunden.', 404); $id = (int)$o['id'];
    $s = shares($id); $a = array_values(array_filter(BITTE, fn($k) => $s[$k] < 2)); if (!$a) fail('Ist schon freigegeben.');
    $v = kv($id, 'bitte'); if ($v && ($v['at'] ?? 0) > time() - 86400) fail('Du hast heute schon gefragt.');
    kv_put($id, 'bitte', ['at' => time(), 'a' => $a, 'offen' => true]);
    push_to($id, ['title' => $m['name'] . ' hat eine Frage', 'body' => 'Es geht um deine Messwerte. Du entscheidest.', 'tag' => 'bitte', 'url' => '/immerjung/#heute']);
    out(['ok' => true]);

case 'POST bitte_antwort':
    $m = need(); if (!is_parent($m)) fail('Das entscheidet nur die Person selbst.', 403); $id = (int)$m['id'];
    $v = kv($id, 'bitte'); if (!$v || empty($v['offen'])) fail('Die Frage ist schon beantwortet.');
    $ja = array_values(array_intersect((array)(body()['ja'] ?? []), $v['a'], BITTE)); if ($ja) { $s = shares($id); foreach ($ja as $k) $s[$k] = 2; kv_put($id, 'teilen', $s); }
    $v['offen'] = false; kv_put($id, 'bitte', $v); out(['ok' => true]);

case 'POST wohnung': // gemeinsame Liste: 0 offen, 1 erledigt, 2 passt nicht, 3 Hilfe gewünscht
    $m = need(); $b = body(); $k = (string)($b['k'] ?? ''); $v = (int)($b['v'] ?? 0); if (!preg_match('/^[a-z]{2,14}$/', $k) || $v < 0 || $v > 3) fail('Unbekannter Punkt.');
    db()->beginTransaction(); $w = json_decode(setting('wohnung') ?? '{}', true) ?: []; $old = $w[$k] ?? 0; if ($v) $w[$k] = $v; else unset($w[$k]); if (count($w) > 60) fail('Zu viele Punkte.'); setting('wohnung', json_encode($w)); db()->commit();
    if ($v === 3 && $old !== 3 && is_parent($m)) foreach (accounts() as $a) if (!is_parent($a)) push_to((int)$a['id'], ['title' => $m['name'] . ' wünscht sich Hilfe in der Wohnung', 'body' => str_of($b['t'] ?? '', 80), 'tag' => "wohnung-$k", 'url' => '/immerjung/#wohnung']);
    out(['ok' => true]);

case 'POST reise_neu': // erst nach der Ankunft
    $m = need(); $r = reise($m); if (reise_ort($r['sum']) < count($r['orte']) - 1) fail('Ihr seid noch unterwegs.'); setting('reise', json_encode(['from' => date('Y-m-d', strtotime('+1 day'))])); out(['ok' => true]);
case 'POST family_goal':
    need(); $b = body(); $km = (int)($b['km'] ?? 0); if ($km < 5 || $km > 2000) fail('Bitte 5 bis 2000 Kilometer.');
    $old = setting('ziel') ? json_decode(setting('ziel'), true) : null;
    setting('ziel', json_encode(['km' => $km, 'reward' => str_of($b['reward'] ?? '', 120), 'from' => !empty($b['restart']) || !$old ? (!empty($b['restart']) ? today() : date('Y-m-01')) : $old['from']], JSON_UNESCAPED_UNICODE)); out(['ok' => true]);

case 'POST message':
    $m = need(); $b = body(); $kind = in_array($b['kind'] ?? '', ['gruss', 'anstoss'], true) ? $b['kind'] : 'gruss'; $text = str_of($b['text'] ?? '', 400); $ext = str_of($b['ext_id'] ?? '', 80); if ($ext === '') fail('Kennung fehlt.');
    $to = array_unique(array_map('intval', (array)($b['to'] ?? []))); $to = array_filter($to, fn($i) => $i !== (int)$m['id'] && account($i)); if (!$to) fail('Bitte auswählen, wer die Nachricht bekommt.');
    $photo = null;
    if (!empty($b['photo'])) {
        $raw = base64_decode(preg_replace('#^data:image/jpeg;base64,#', '', (string)$b['photo']), true);
        if (!$raw || strlen($raw) > 3e6 || (@getimagesizefromstring($raw)['mime'] ?? '') !== 'image/jpeg') fail('Das Foto konnte nicht gelesen werden.');
        $photo = 'f' . substr(hash('sha256', $ext . $m['id']), 0, 40) . '.jpg'; file_put_contents("$DIR/media/$photo", $raw);
    }
    if ($text === '' && !$photo) fail('Bitte etwas schreiben oder ein Foto wählen.');
    foreach ($to as $t) {
        $n = q('INSERT OR IGNORE INTO messages(from_uid, to_uid, kind, text, photo, created, ext_id) VALUES(?,?,?,?,?,?,?)', [$m['id'], $t, $kind, $text, $photo, now(), $m['id'] . ":$ext:$t"])->rowCount();
        if ($n) push_to($t, ['title' => ($kind === 'anstoss' ? $m['name'] . ' fragt' : 'Post von ' . $m['name']), 'body' => $text ?: 'Ein Foto für dich', 'tag' => 'post-' . $m['id'], 'url' => '/immerjung/#familie']);
    }
    out(['ok' => true]);

case 'POST heart':
    $m = need(); $id = (int)(body()['id'] ?? 0); $x = q('SELECT from_uid, heart FROM messages WHERE id = ? AND to_uid = ?', [$id, $m['id']])->fetch(); if (!$x) fail('Nachricht nicht gefunden.', 404);
    if (!$x['heart']) { q('UPDATE messages SET heart = ? WHERE id = ?', [now(), $id]); push_to((int)$x['from_uid'], ['title' => $m['name'] . ' schickt ein Herz', 'body' => 'Deine Nachricht ist angekommen.', 'tag' => 'herz', 'url' => '/immerjung/#familie']); }
    out(['ok' => true]);

case 'GET photo':
    $m = need(); $f = q('SELECT photo FROM messages WHERE id = ? AND (from_uid = ? OR to_uid = ?)', [(int)($_GET['id'] ?? 0), $m['id'], $m['id']])->fetchColumn();
    if (!$f || !is_file("$DIR/media/$f")) fail('Foto nicht gefunden.', 404);
    header('Content-Type: image/jpeg'); header('Cache-Control: private, max-age=604800'); readfile("$DIR/media/$f"); exit;

case 'POST story':
    $m = need(); $g = fn($k, $n) => str_of($_GET[$k] ?? '', $n); $ext = $m['id'] . ':' . $g('ext', 60); if ($g('ext', 60) === '') fail('Kennung fehlt.');
    if (q('SELECT 1 FROM stories WHERE ext_id = ?', [$ext])->fetchColumn()) out(['ok' => true]);
    $mime = strtolower(explode(';', (string)($_SERVER['CONTENT_TYPE'] ?? ''))[0]); $file = null; $text = null;
    if ($mime === 'application/json') { $text = str_of(body()['text'] ?? '', 6000); if ($text === '') fail('Bitte etwas erzählen.'); }
    else {
        $e = ['audio/webm' => 'webm', 'audio/ogg' => 'ogg', 'audio/mp4' => 'm4a'][$mime] ?? fail('Diese Aufnahme kann nicht gespeichert werden.');
        $raw = file_get_contents('php://input'); if (strlen($raw) < 500) fail('Die Aufnahme ist leer.'); if (strlen($raw) > 12e6) fail('Die Aufnahme ist zu lang.');
        $file = 's' . bin2hex(random_bytes(16)) . ".$e"; file_put_contents("$DIR/media/$file", $raw);
    }
    q('INSERT INTO stories(uid, question, text, file, mime, secs, created, ext_id) VALUES(?,?,?,?,?,?,?,?)', [$m['id'], $g('q', 200), $text, $file, $mime, (int)($_GET['secs'] ?? 0), now(), $ext]);
    foreach (accounts() as $a) if (!is_parent($a) && $a['id'] !== $m['id']) push_to((int)$a['id'], ['title' => $m['name'] . ' hat etwas erzählt', 'body' => $g('q', 200), 'tag' => 'story', 'url' => '/immerjung/#geschichten']);
    out(['ok' => true]);

case 'GET audio':
    need(); $s = q('SELECT file, mime FROM stories WHERE id = ?', [(int)($_GET['id'] ?? 0)])->fetch(); if (!$s || !$s['file'] || !is_file("$DIR/media/{$s['file']}")) fail('Aufnahme nicht gefunden.', 404);
    header('Content-Type: ' . $s['mime']); header('Content-Length: ' . filesize("$DIR/media/{$s['file']}")); header('Cache-Control: private, max-age=604800'); readfile("$DIR/media/{$s['file']}"); exit;

case 'POST story_delete':
    $m = need(); $id = (int)(body()['id'] ?? 0); $f = q('SELECT file FROM stories WHERE id = ? AND uid = ?', [$id, $m['id']])->fetch(); if (!$f) fail('Nicht gefunden.', 404);
    if ($f['file']) @unlink("$DIR/media/{$f['file']}"); q('DELETE FROM stories WHERE id = ?', [$id]); out(['ok' => true]);

case 'GET push_key': need(); out(['key' => vapid()['public']]);
case 'POST push_sub':
    $m = need(); $s = body()['sub'] ?? []; $u = parse_url((string)($s['endpoint'] ?? ''));
    if (($u['scheme'] ?? '') !== 'https' || !preg_match('/(\.googleapis\.com|\.mozilla\.com|\.push\.apple\.com|\.notify\.windows\.com)$/', '.' . ($u['host'] ?? '')) || empty($s['keys']['p256dh']) || empty($s['keys']['auth'])) fail('Benachrichtigungen konnten nicht eingerichtet werden.');
    q('INSERT INTO subs(uid, endpoint, p256dh, auth, created) VALUES(?,?,?,?,?) ON CONFLICT(endpoint) DO UPDATE SET uid = excluded.uid, p256dh = excluded.p256dh, auth = excluded.auth', [$m['id'], $s['endpoint'], $s['keys']['p256dh'], $s['keys']['auth'], now()]); out(['ok' => true]);
case 'POST push_da': // das Handy meldet: Mitteilung ist angekommen
    $m = need(); q('UPDATE pushlog SET da = ? WHERE id = ? AND uid = ? AND da IS NULL', [time(), str_of(body()['id'] ?? '', 32), $m['id']]); out(['ok' => true]);
case 'GET push_liste': // nur für das Kind: die letzten Mitteilungen, wann verschickt und wann angekommen
    $m = need_child(); out(['probe' => (int)kv((int)$m['id'], 'probe', 0) > 0, 'takt' => (int)(setting('cron_plan') ?? 0) ?: null, 'liste' => q('SELECT titel, at, code, da FROM pushlog WHERE uid = ? ORDER BY at DESC, rowid DESC LIMIT 12', [$m['id']])->fetchAll()]);
case 'POST push_probe': // Probe bei geschlossener App: verschickt erst die geplante Aufgabe
    $m = need_child(); if (!q('SELECT 1 FROM subs WHERE uid = ? LIMIT 1', [$m['id']])->fetchColumn()) fail('Bitte zuerst die Mitteilungen einschalten.'); kv_put((int)$m['id'], 'probe', time() + 60); out(['ok' => true]);
case 'POST push_test': $m = need(); out(['sent' => push_to((int)$m['id'], ['title' => 'Immerjung', 'body' => 'Die Erinnerungen kommen an.', 'tag' => 'test', 'url' => '/immerjung/'])]);

case 'POST device_token':
    $m = need(); if (!is_parent($m)) fail('Nur für die Eltern.', 403); $t = 'ijdev_' . $m['id'] . '_' . b64u(random_bytes(24)); kv_put((int)$m['id'], 'device_hash', hash('sha256', $t)); out(['token' => $t]);
case 'POST device_revoke': $m = need(); q("DELETE FROM kv WHERE uid = ? AND k IN ('device_hash','device_last','device_app')", [$m['id']]); out(['ok' => true]);
case 'GET device_plan': // Begleit-App: Uhrzeiten für die Wecker im Handy
    $u = device_uid() ?? fail('Bitte neu verbinden.', 401); $o = []; $L = ['morgens' => 'am Morgen', 'mittags' => 'am Mittag', 'abends' => 'am Abend', 'nachts' => 'zur Nacht'];
    foreach (active_slots($u) as $k => $s) if (preg_match('/^(\d{2}):(\d{2})$/', $s['time'] ?? '', $x)) $o[] = ['h' => (int)$x[1], 'm' => (int)$x[2], 'title' => 'Tabletten ' . $L[$k]];
    out(['name' => account($u)['name'], 'alarms' => $o]);

case 'GET export':
    $m = need(); header('Content-Disposition: attachment; filename="immerjung-' . today() . '.json"'); $o = []; foreach (KV_OK as $k) $o[$k] = kv((int)$m['id'], $k);
    out(['name' => $m['name'], 'exported' => now(), 'entries' => entries_of((int)$m['id'], null, 36500, 200000), 'settings' => $o]);

case 'GET cron': // ohne Schlüssel erlaubt: löst nur fällige Erinnerungen aus, höchstens einmal pro Minute, gibt nichts preis
    setting('cron_plan', (string)time()); probe_faellig(); run_due(); out(['ok' => true]);

default: fail('Unbekannter Aufruf.', 404);
}
