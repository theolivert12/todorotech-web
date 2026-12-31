<?php
declare(strict_types=1);
require __DIR__ . '/lib.php';
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
header('X-Robots-Tag: noindex, nofollow');
header('X-Frame-Options: DENY');
header('Referrer-Policy: no-referrer');

function in_date(mixed $v): string {
    $d = is_string($v) ? DateTime::createFromFormat('!Y-m-d', $v) : false;
    if (!$d || $d->format('Y-m-d') !== $v) fail(422, 'Das Datum ist ungültig.');
    return $v;
}
function in_num(mixed $v, bool $neg = false): float {
    if (!is_numeric($v) || !is_finite((float)$v) || (!$neg && $v < 0) || abs((float)$v) > 1e12) fail(422, 'Der Wert ist keine gültige Zahl.');
    return (float)$v;
}
function in_text(mixed $v, int $max): string { return mb_substr(trim(is_scalar($v) ? (string)$v : ''), 0, $max); }
function in_one(mixed $v, array $allowed): string { return in_array($v, $allowed, true) ? $v : fail(422, 'Unbekannte Auswahl.'); }
function in_meter(mixed $id): array { return q('SELECT * FROM meter WHERE id=?', [(int)$id])->fetch() ?: fail(404, 'Diesen Zähler gibt es nicht.'); }
function in_password(mixed $p): string {
    if (!is_string($p) || mb_strlen($p) < 10) fail(422, 'Das Passwort braucht mindestens 10 Zeichen.');
    if (strlen($p) > 72) fail(422, 'Das Passwort ist zu lang.');
    return $p;
}

/** Rechnet den Wert von Home Assistant in die Einheit des Zählers um. */
function convert_unit(float $v, string $from, string $to): float {
    $f = ['Wh' => ['kWh', .001], 'kWh' => ['kWh', 1], 'MWh' => ['kWh', 1000], 'L' => ['m³', .001], 'l' => ['m³', .001], 'm³' => ['m³', 1], 'm3' => ['m³', 1]];
    if ($from === '' || $from === $to) return $v;
    if (!isset($f[$from], $f[$to]) || $f[$from][0] !== $f[$to][0]) fail(422, "Einheit $from passt nicht zu $to.");
    return $v * $f[$from][1] / $f[$to][1];
}

function ingest(array $in): array {
    throttle();
    if (!hash_equals(setting('ha_token'), (string)($_SERVER['HTTP_X_TOKEN'] ?? ''))) { count_attempt(); fail(401, 'Token ungültig.'); }
    $res = []; $today = date('Y-m-d');
    foreach (array_slice(is_array($in['readings'] ?? null) ? $in['readings'] : [], 0, 50) as $r) {
        $id = (int)($r['meter'] ?? 0); $m = null;
        try {
            $m = in_meter($id);
            if (!is_numeric($r['value'] ?? null)) fail(422, 'Der Sensor liefert gerade keinen Zahlenwert (' . in_text($r['value'] ?? '', 30) . ').');
            $v = round(convert_unit(in_num($r['value']), in_text($r['unit'] ?? '', 10), $m['unit']), 4);
            $last = q('SELECT * FROM reading WHERE meter_id=? AND date<=? ORDER BY date DESC LIMIT 1', [$id, $today])->fetch();
            if ($last && $v < $last['value'] - 0.0001) fail(422, "Der gelieferte Stand $v liegt unter dem letzten Stand {$last['value']}. Nach einem Zählertausch bitte den neuen Anfangsstand von Hand eintragen.");
            if (!$last || $last['date'] !== $today) q('INSERT INTO reading(meter_id,date,value,source) VALUES(?,?,?,?)', [$id, $today, $v, 'ha']);
            elseif ($last['source'] === 'ha') q('UPDATE reading SET value=? WHERE meter_id=? AND date=?', [$v, $id, $today]);
            q('UPDATE meter SET ha_error=NULL, ha_seen=? WHERE id=?', [date('Y-m-d H:i'), $id]);
            $res[] = ['meter' => $id, 'ok' => true];
        } catch (Fail $e) {
            // Kurze Aussetzer nach einem Neustart von Home Assistant nicht gleich als Störung melden
            $quiet = !is_numeric($r['value'] ?? null) && isset($m['ha_seen']) && $m['ha_seen'] > date('Y-m-d H:i', time() - 86400);
            if (!$quiet) q('UPDATE meter SET ha_error=? WHERE id=?', [date('d.m. H:i') . ': ' . $e->getMessage(), $id]);
            $res[] = ['meter' => $id, 'ok' => false, 'error' => $e->getMessage()];
        }
    }
    run_reminders();
    return ['results' => $res];
}

function save_reading(int $id, array $r, string $source): void {
    $pe = $r['prev_end'] ?? null;
    q('REPLACE INTO reading(meter_id,date,value,prev_end,source,note) VALUES(?,?,?,?,?,?)',
      [$id, in_date($r['date'] ?? null), in_num($r['value'] ?? null), $pe === null || $pe === '' ? null : in_num($pe), $source, in_text($r['note'] ?? '', 200)]);
}

function save_price(int $id, array $p): void {
    q('REPLACE INTO price VALUES(?,?,?,?)', [$id, in_date($p['valid_from'] ?? null), in_num($p['work'] ?? null), in_num($p['base'] ?? 0)]);
}
function save_settings(array $in): void {
    set_setting(db(), 'persons', (string)max(1, min(30, (int)($in['persons'] ?? 1))));
    set_setting(db(), 'home', in_text($in['home'] ?? '', 40) ?: 'Zuhause');
    set_setting(db(), 'remind_hour', (string)max(0, min(23, (int)($in['remind_hour'] ?? 18))));
}
/** Prüft die Stammdaten eines Zählers und gibt sie in Spaltenreihenfolge zurück. */
function meter_values(array $in): array {
    $name = in_text($in['name'] ?? '', 60);
    if ($name === '') fail(422, 'Der Zähler braucht einen Namen.');
    $entity = in_text($in['ha_entity'] ?? '', 120);
    if ($entity !== '' && !preg_match('/^[a-z_]+\.[a-z0-9_]+$/', $entity)) fail(422, 'Die Entität sieht aus wie sensor.stromzaehler_gesamt.');
    return [$name, in_one($in['cat'] ?? '', ['strom', 'waerme', 'wasser']), in_one($in['kind'] ?? '', ['verbrauch', 'abzug', 'einspeisung']),
            in_one($in['unit'] ?? '', ['kWh', 'MWh', 'm³', 'Einheiten']), in_text($in['number'] ?? '', 40), max(0, min(730, (int)($in['remind_days'] ?? 0))), $entity];
}

function all_data(): array {
    $num = function (array $rows, array $int, array $float = []) {
        foreach ($rows as &$r) { foreach ($int as $k) $r[$k] = (int)$r[$k]; foreach ($float as $k) $r[$k] = $r[$k] === null ? null : (float)$r[$k]; }
        return $rows;
    };
    return [
        'settings' => ['persons' => (int)setting('persons'), 'home' => setting('home'), 'remind_hour' => (int)setting('remind_hour')],
        'ha_token' => setting('ha_token'), 'tick' => setting('tick'), 'vapid' => config()['vapid_pub'],
        'push_count' => (int)q('SELECT COUNT(*) FROM push')->fetchColumn(),
        'meters' => $num(q('SELECT id,name,cat,kind,unit,number,remind_days,ha_entity,sort,ha_error,ha_seen FROM meter ORDER BY sort,id')->fetchAll(), ['id', 'remind_days', 'sort']),
        'readings' => $num(q('SELECT * FROM reading ORDER BY meter_id,date')->fetchAll(), ['meter_id'], ['value', 'prev_end']),
        'prices' => $num(q('SELECT * FROM price ORDER BY meter_id,valid_from')->fetchAll(), ['meter_id'], ['work', 'base']),
    ];
}

function handle(string $a, bool $post, array $in): array {
    if ($a === 'status') {
        $need = array_values(array_filter(['pdo_sqlite', 'openssl', 'curl', 'mbstring'], fn($e) => !extension_loaded($e)));
        return ['setup' => (bool)config(), 'auth' => config() && logged_in(), 'missing' => $need, 'writable' => is_writable(is_dir(DATA_DIR) ? DATA_DIR : dirname(DATA_DIR))];
    }
    if ($a === 'setup' && $post) {
        if (config()) fail(409, 'Die App ist bereits eingerichtet.');
        if (date('Y-m-d') > APP['setup_valid_until']) fail(410, 'Der Einrichtungscode ist abgelaufen.');
        usleep(700000);
        if (!password_verify(strtoupper(in_text($in['code'] ?? '', 40)), APP['setup_code_hash'])) fail(403, 'Der Einrichtungscode stimmt nicht.');
        install(in_password($in['password'] ?? null));
        session_start_new();
        return ['ok' => true];
    }
    if (!config()) fail(409, 'Die App ist noch nicht eingerichtet.');
    if ($a === 'ingest' && $post) return ingest($in);
    if ($a === 'login' && $post) {
        throttle(); count_attempt();
        if (!password_verify((string)($in['password'] ?? ''), setting('password'))) fail(401, 'Das Passwort stimmt nicht.');
        q('DELETE FROM attempt WHERE ip=?', [$_SERVER['REMOTE_ADDR'] ?? '']);
        session_start_new();
        return ['ok' => true];
    }
    if (!logged_in()) fail(401, 'Bitte anmelden.');
    if ($a === 'due') return ['due' => array_map(fn($m) => ['id' => (int)$m['id'], 'name' => $m['name']], due_meters())];
    if ($a === 'data') return all_data();
    if (!$post) fail(405, 'Nur per POST.');

    switch ($a) {
        case 'logout':
            q('DELETE FROM session WHERE hash=?', [hash('sha256', $_COOKIE['hv_session'])]);
            setcookie('hv_session', '', cookie_opts(1));
            return ['ok' => true];
        case 'password':
            throttle(); count_attempt();
            if (!password_verify((string)($in['old'] ?? ''), setting('password'))) fail(403, 'Das bisherige Passwort stimmt nicht.');
            set_setting(db(), 'password', password_hash(in_password($in['password'] ?? null), PASSWORD_DEFAULT));
            q('DELETE FROM session'); q('DELETE FROM attempt'); session_start_new();
            return ['ok' => true];
        case 'reading_save':
            $m = in_meter($in['meter_id'] ?? 0);
            if (in_date($in['date'] ?? null) > date('Y-m-d', time() + 86400)) fail(422, 'Das Datum liegt in der Zukunft.');
            db()->beginTransaction();
            save_reading((int)$m['id'], $in, 'manuell');
            if (!empty($in['old_date']) && $in['old_date'] !== $in['date']) q('DELETE FROM reading WHERE meter_id=? AND date=?', [$m['id'], in_date($in['old_date'])]);
            db()->commit();
            return all_data();
        case 'reading_delete':
            q('DELETE FROM reading WHERE meter_id=? AND date=?', [(int)($in['meter_id'] ?? 0), in_date($in['date'] ?? null)]);
            return all_data();
        case 'import':
            $m = in_meter($in['meter_id'] ?? 0);
            $rows = is_array($in['rows'] ?? null) ? $in['rows'] : [];
            if (count($rows) > 20000) fail(422, 'Die Datei hat zu viele Zeilen.');
            db()->beginTransaction();
            foreach ($rows as $r) save_reading((int)$m['id'], (array)$r, 'import');
            db()->commit();
            return all_data();
        case 'meter_save':
            $v = meter_values($in);
            db()->beginTransaction();
            if (!empty($in['id'])) {
                $id = (int)in_meter($in['id'])['id'];
                q('UPDATE meter SET name=?,cat=?,kind=?,unit=?,number=?,remind_days=?,ha_entity=? WHERE id=?', [...$v, $id]);
            } else {
                q('INSERT INTO meter(name,cat,kind,unit,number,remind_days,ha_entity,sort) VALUES(?,?,?,?,?,?,?,(SELECT COALESCE(MAX(sort),0)+1 FROM meter))', $v);
                $id = (int)db()->lastInsertId();
            }
            if (is_array($in['prices'] ?? null)) {
                q('DELETE FROM price WHERE meter_id=?', [$id]);
                foreach ($in['prices'] as $p) save_price($id, (array)$p);
            }
            db()->commit();
            return all_data();
        case 'restore': // Sicherung einspielen: ersetzt alle Zähler, Stände und Preise
            $ms = is_array($in['meters'] ?? null) ? $in['meters'] : [];
            if (!$ms || count($ms) > 100) fail(422, 'Die Datei ist keine Sicherung dieser App.');
            db()->beginTransaction();
            q('DELETE FROM meter');
            foreach ($ms as $i => $m) {
                $m = (array)$m;
                q('INSERT INTO meter(id,name,cat,kind,unit,number,remind_days,ha_entity,sort) VALUES(?,?,?,?,?,?,?,?,?)', [(int)($m['id'] ?? $i + 1), ...meter_values($m), $i]);
            }
            foreach (is_array($in['readings'] ?? null) ? $in['readings'] : [] as $r) save_reading((int)in_meter($r['meter_id'] ?? 0)['id'], $r, in_one($r['source'] ?? 'import', ['manuell', 'ha', 'import']));
            foreach (is_array($in['prices'] ?? null) ? $in['prices'] : [] as $p) save_price((int)in_meter($p['meter_id'] ?? 0)['id'], $p);
            save_settings((array)($in['settings'] ?? []));
            db()->commit();
            return all_data();
        case 'meter_delete':
            q('DELETE FROM meter WHERE id=?', [(int)in_meter($in['id'] ?? 0)['id']]);
            return all_data();
        case 'settings_save':
            save_settings($in);
            return all_data();
        case 'token_new':
            set_setting(db(), 'ha_token', bin2hex(random_bytes(24)));
            return all_data();
        case 'push_on':
            $e = (string)($in['endpoint'] ?? '');
            if (!str_starts_with($e, 'https://') || strlen($e) > 1000 || !filter_var($e, FILTER_VALIDATE_URL)) fail(422, 'Ungültige Push-Adresse.');
            q('REPLACE INTO push VALUES(?,?)', [$e, date('c')]);
            return ['ok' => true];
        case 'push_off':
            q('DELETE FROM push WHERE endpoint=?', [(string)($in['endpoint'] ?? '')]);
            return ['ok' => true];
        case 'push_test':
            return ['sent' => push_all()];
    }
    fail(404, 'Unbekannte Anfrage.');
}

try {
    $post = $_SERVER['REQUEST_METHOD'] === 'POST';
    $in = [];
    if ($post) {
        // JSON-Pflicht verhindert, dass fremde Seiten Formulare hierher absenden.
        if (!str_starts_with($_SERVER['CONTENT_TYPE'] ?? '', 'application/json')) fail(415, 'Nur JSON.');
        $in = json_decode((string)file_get_contents('php://input', false, null, 0, 5_000_000), true);
        if (!is_array($in)) fail(400, 'Die Anfrage war unvollständig.');
    }
    echo json_encode(handle((string)($_GET['a'] ?? ''), $post, $in), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR);
} catch (Fail $e) {
    if (config() && db()->inTransaction()) db()->rollBack();
    http_response_code($e->getCode());
    echo json_encode(['error' => $e->getMessage()], JSON_UNESCAPED_UNICODE);
} catch (Throwable $e) {
    error_log('Hausverbrauch: ' . $e);
    http_response_code(500);
    echo json_encode(['error' => 'Auf dem Server ist ein Fehler passiert. Details stehen im PHP-Fehlerprotokoll.'], JSON_UNESCAPED_UNICODE);
}
