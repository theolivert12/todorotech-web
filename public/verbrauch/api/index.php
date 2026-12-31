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
    if (is_array($in['history'] ?? null)) return ingest_history($in['history']);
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
    update_weather();
    return ['results' => $res];
}

function save_reading(int $id, array $r, string $source): void {
    $pe = $r['prev_end'] ?? null;
    q('REPLACE INTO reading(meter_id,date,value,prev_end,source,note) VALUES(?,?,?,?,?,?)',
      [$id, in_date($r['date'] ?? null), in_num($r['value'] ?? null), $pe === null || $pe === '' ? null : in_num($pe), $source, in_text($r['note'] ?? '', 200)]);
}

/** Verlauf aus Home Assistant: Tagesstände der Langzeitstatistik. Von Hand eingetragene Tage bleiben unverändert. */
function ingest_history(array $h): array {
    $res = [];
    foreach (array_slice($h, 0, 50) as $x) {
        $id = (int)($x['meter'] ?? 0);
        try {
            $m = in_meter($id); $unit = in_text($x['unit'] ?? '', 10); $n = 0; $prev = null; $rows = [];
            // Home Assistant schickt zwei gleich lange Listen, je nach Fassung auch als Text
            $list = fn($v) => is_string($v) ? (json_decode(str_replace("'", '"', $v), true) ?: []) : (is_array($v) ? $v : []);
            if (isset($x['starts'])) { $st = $list($x['werte'] ?? []); $x['rows'] = array_map(fn($a, $b) => ['start' => $a, 'state' => $b], $list($x['starts']), $st); }
            if (empty($x['rows'])) fail(422, 'Home Assistant hat für diese Entität keine Langzeitstatistik.');
            foreach (array_slice(is_array($x['rows'] ?? null) ? $x['rows'] : [], 0, 12000) as $r) {
                if (!is_numeric($r['state'] ?? null) || $r['state'] < 0) continue;
                $s = $r['start'] ?? null; // ISO-Zeit oder Unix-Zeit in s oder ms
                $t = is_numeric($s) ? (int)($s > 1e11 ? $s / 1000 : $s) : strtotime((string)$s);
                if (!$t || $t > time() + 86400) continue;
                $rows[date('Y-m-d', (int)$t)] = round(convert_unit((float)$r['state'], $unit, $m['unit']), 4);
            }
            ksort($rows);
            db()->beginTransaction();
            foreach ($rows as $d => $v) {
                // Fällt der Stand, wurde der Sensor zurückgesetzt oder der Zähler getauscht
                $end = $prev !== null && $v < $prev ? $prev : null; $prev = $v;
                $n += q("INSERT INTO reading(meter_id,date,value,prev_end,source) VALUES(?,?,?,?,'ha') ON CONFLICT(meter_id,date) DO UPDATE SET value=excluded.value, prev_end=excluded.prev_end WHERE reading.source='ha'", [$id, $d, $v, $end])->rowCount();
            }
            q('UPDATE meter SET ha_error=NULL, ha_seen=? WHERE id=?', [date('Y-m-d H:i'), $id]);
            db()->commit();
            $res[] = ['meter' => $id, 'ok' => true, 'days' => $n];
        } catch (Fail $e) {
            if (db()->inTransaction()) db()->rollBack();
            q('UPDATE meter SET ha_error=? WHERE id=?', [date('d.m. H:i') . ', Verlauf: ' . $e->getMessage(), $id]);
            $res[] = ['meter' => $id, 'ok' => false, 'error' => $e->getMessage()];
        }
    }
    return ['results' => $res];
}

function save_price(int $id, array $p): void {
    q('REPLACE INTO price VALUES(?,?,?,?)', [$id, in_date($p['valid_from'] ?? null), in_num($p['work'] ?? null), in_num($p['base'] ?? 0)]);
}
function save_settings(array $in): void {
    set_setting(db(), 'persons', (string)max(1, min(30, (int)($in['persons'] ?? 1))));
    if (isset($in['area'])) set_setting(db(), 'area', (string)max(0, min(2000, (int)$in['area'])));
    if (isset($in['house'])) set_setting(db(), 'house', $in['house'] ? '1' : '0');
    set_setting(db(), 'home', in_text($in['home'] ?? '', 40) ?: 'Zuhause');
    set_setting(db(), 'remind_hour', (string)max(0, min(23, (int)($in['remind_hour'] ?? 18))));
}
/** Prüft die Stammdaten eines Zählers und gibt sie in Spaltenreihenfolge zurück. */
function meter_values(array $in): array {
    $name = in_text($in['name'] ?? '', 60);
    if ($name === '') fail(422, 'Der Zähler braucht einen Namen.');
    $entity = in_text($in['ha_entity'] ?? '', 120);
    if ($entity !== '' && !preg_match('/^[a-z_]+\.[a-z0-9_]+$/', $entity)) fail(422, 'Die Entität sieht aus wie sensor.stromzaehler_gesamt.');
    return [$name, in_one($in['cat'] ?? '', ['strom', 'waerme', 'wasser']), in_one($in['kind'] ?? '', ['verbrauch', 'abzug', 'einspeisung', 'erzeugung']),
            in_one($in['unit'] ?? '', ['kWh', 'MWh', 'm³', 'Einheiten']), in_text($in['number'] ?? '', 40), max(0, min(730, (int)($in['remind_days'] ?? 0))), $entity, in_text($in['room'] ?? '', 40)];
}
function save_contract(int $id, array $c): void {
    q('INSERT INTO contract(meter_id,provider,advance,ends,notice_days,note) VALUES(?,?,?,?,?,?) ON CONFLICT(meter_id) DO UPDATE SET provider=excluded.provider, advance=excluded.advance, notified=CASE WHEN ends IS excluded.ends THEN notified END, ends=excluded.ends, notice_days=excluded.notice_days, note=excluded.note',
      [$id, in_text($c['provider'] ?? '', 60), in_num($c['advance'] ?? 0), empty($c['ends']) ? null : in_date($c['ends']), max(0, min(365, (int)($c['notice_days'] ?? 0))), in_text($c['note'] ?? '', 200)]);
}
/** Zählerstände einer Aktivität: {Zähler-Nr: Stand} */
function in_values(mixed $v): string {
    $o = [];
    foreach (is_array($v) ? $v : [] as $k => $x) $o[(int)in_meter($k)['id']] = in_num($x);
    if (!$o) fail(422, 'Bitte mindestens einen Stand eintragen.');
    return json_encode($o);
}
function in_time(mixed $v): string { return is_string($v) && preg_match('/^\d{4}-\d\d-\d\d \d\d:\d\d$/', $v) && strtotime($v) ? $v : fail(422, 'Der Zeitpunkt ist ungültig.'); }
function save_activity(array $a, int $id = 0): int {
    $name = in_text($a['name'] ?? '', 40); $ms = [];
    foreach (is_array($a['meters'] ?? null) ? $a['meters'] : [] as $m) $ms[] = (int)in_meter($m)['id'];
    if ($name === '' || !$ms) fail(422, 'Bitte Namen und mindestens einen Zähler angeben.');
    q('INSERT INTO activity(id,name,icon,meters) VALUES(?,?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name, icon=excluded.icon, meters=excluded.meters', [$id ?: null, $name, in_text($a['icon'] ?? '', 20), json_encode($ms)]);
    return $id ?: (int)db()->lastInsertId();
}

function all_data(): array {
    $num = function (array $rows, array $int, array $float = []) {
        foreach ($rows as &$r) { foreach ($int as $k) $r[$k] = (int)$r[$k]; foreach ($float as $k) $r[$k] = $r[$k] === null ? null : (float)$r[$k]; }
        return $rows;
    };
    return [
        'settings' => ['persons' => (int)setting('persons'), 'home' => setting('home'), 'remind_hour' => (int)setting('remind_hour'), 'area' => (int)setting('area'), 'house' => setting('house') === '1', 'place' => setting('place')],
        'ha_token' => setting('ha_token'), 'tick' => setting('tick'), 'vapid' => config()['vapid_pub'],
        'push_count' => (int)q('SELECT COUNT(*) FROM push')->fetchColumn(),
        'meters' => $num(q('SELECT id,name,cat,kind,unit,number,remind_days,ha_entity,room,sort,ha_error,ha_seen FROM meter ORDER BY sort,id')->fetchAll(), ['id', 'remind_days', 'sort']),
        'readings' => $num(q('SELECT * FROM reading ORDER BY meter_id,date')->fetchAll(), ['meter_id'], ['value', 'prev_end']),
        'prices' => $num(q('SELECT * FROM price ORDER BY meter_id,valid_from')->fetchAll(), ['meter_id'], ['work', 'base']),
        'contracts' => $num(q('SELECT meter_id,provider,advance,ends,notice_days,note FROM contract')->fetchAll(), ['meter_id', 'notice_days'], ['advance']),
        'activities' => array_map(fn($a) => ['id' => (int)$a['id'], 'name' => $a['name'], 'icon' => $a['icon'], 'meters' => json_decode($a['meters'])], q('SELECT * FROM activity ORDER BY name')->fetchAll()),
        'runs' => array_map(fn($r) => ['id' => (int)$r['id'], 'activity_id' => (int)$r['activity_id'], 'started' => $r['started'], 'ended' => $r['ended'], 'start_values' => json_decode($r['start_values']), 'end_values' => $r['end_values'] ? json_decode($r['end_values']) : null], q('SELECT * FROM run ORDER BY started DESC LIMIT 1000')->fetchAll()),
        // Monatsmittel der täglichen Tiefst- und Höchstwerte
        'weather' => array_map(fn($w) => ['m' => $w['m'], 'lo' => round((float)$w['lo'], 1), 'hi' => round((float)$w['hi'], 1)], q("SELECT substr(date,1,7) m, AVG(lo) lo, AVG(hi) hi FROM weather GROUP BY m HAVING COUNT(*)>4 ORDER BY m")->fetchAll()),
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
    if ($a === 'due') return ['due' => array_map(fn($m) => ['id' => (int)$m['id'], 'name' => $m['name']], due_meters()), 'contracts' => array_map(fn($c) => ['name' => $c['provider'] ?: $c['name'], 'until' => $c['until']], due_contracts())];
    if ($a === 'data') { update_weather(); return all_data(); }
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
                q('UPDATE meter SET name=?,cat=?,kind=?,unit=?,number=?,remind_days=?,ha_entity=?,room=? WHERE id=?', [...$v, $id]);
            } else {
                q('INSERT INTO meter(name,cat,kind,unit,number,remind_days,ha_entity,room,sort) VALUES(?,?,?,?,?,?,?,?,(SELECT COALESCE(MAX(sort),0)+1 FROM meter))', $v);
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
                q('INSERT INTO meter(id,name,cat,kind,unit,number,remind_days,ha_entity,room,sort) VALUES(?,?,?,?,?,?,?,?,?,?)', [(int)($m['id'] ?? $i + 1), ...meter_values($m), $i]);
            }
            foreach (is_array($in['readings'] ?? null) ? $in['readings'] : [] as $r) save_reading((int)in_meter($r['meter_id'] ?? 0)['id'], $r, in_one($r['source'] ?? 'import', ['manuell', 'ha', 'import']));
            foreach (is_array($in['prices'] ?? null) ? $in['prices'] : [] as $p) save_price((int)in_meter($p['meter_id'] ?? 0)['id'], $p);
            foreach (is_array($in['contracts'] ?? null) ? $in['contracts'] : [] as $c) save_contract((int)in_meter($c['meter_id'] ?? 0)['id'], $c);
            q('DELETE FROM activity');
            foreach (is_array($in['activities'] ?? null) ? $in['activities'] : [] as $a) save_activity($a, (int)($a['id'] ?? 0));
            foreach (is_array($in['runs'] ?? null) ? $in['runs'] : [] as $r) q('INSERT INTO run(activity_id,started,ended,start_values,end_values) VALUES(?,?,?,?,?)', [(int)$r['activity_id'], in_time($r['started'] ?? null), empty($r['ended']) ? null : in_time($r['ended']), in_values($r['start_values'] ?? null), empty($r['end_values']) ? null : in_values($r['end_values'])]);
            save_settings((array)($in['settings'] ?? []));
            db()->commit();
            return all_data();
        case 'contract_save':
            $id = (int)in_meter($in['meter_id'] ?? 0)['id'];
            db()->beginTransaction();
            save_contract($id, $in);
            q('DELETE FROM price WHERE meter_id=?', [$id]);
            foreach (is_array($in['prices'] ?? null) ? $in['prices'] : [] as $p) save_price($id, (array)$p);
            db()->commit();
            return all_data();
        case 'activity_save':
            save_activity($in, (int)($in['id'] ?? 0));
            return all_data();
        case 'activity_delete':
            q('DELETE FROM activity WHERE id=?', [(int)($in['id'] ?? 0)]);
            return all_data();
        case 'run_start':
            q('INSERT INTO run(activity_id,started,start_values) VALUES(?,?,?)', [(int)(q('SELECT id FROM activity WHERE id=?', [(int)($in['activity_id'] ?? 0)])->fetchColumn() ?: fail(404, 'Diese Aktivität gibt es nicht.')), date('Y-m-d H:i'), in_values($in['values'] ?? null)]);
            return all_data();
        case 'run_end':
            q('UPDATE run SET ended=?, end_values=? WHERE id=? AND ended IS NULL', [date('Y-m-d H:i'), in_values($in['values'] ?? null), (int)($in['id'] ?? 0)]);
            return all_data();
        case 'run_delete':
            q('DELETE FROM run WHERE id=?', [(int)($in['id'] ?? 0)]);
            return all_data();
        case 'place_search':
            $j = http_json(weather_url('geocoding') . 'search?' . http_build_query(['name' => in_text($in['name'] ?? '', 60), 'count' => 6, 'language' => 'de', 'format' => 'json'])) ?? fail(502, 'Der Wetterdienst antwortet gerade nicht.');
            return ['places' => array_map(fn($p) => ['name' => in_text($p['name'] ?? '', 60), 'region' => in_text($p['admin1'] ?? '', 60), 'country' => in_text($p['country_code'] ?? '', 5), 'lat' => round((float)$p['latitude'], 1), 'lon' => round((float)$p['longitude'], 1)], $j['results'] ?? [])];
        case 'place_save': // Auf eine Stelle gerundet, das sind rund 10 km. Genauer muss es für das Wetter nicht sein.
            $clear = !isset($in['lat']);
            foreach (['place' => in_text($in['name'] ?? '', 60), 'lat' => $clear ? '' : (string)round(in_num($in['lat'], true), 1), 'lon' => $clear ? '' : (string)round(in_num($in['lon'] ?? null, true), 1), 'weather_try' => '0'] as $k => $v) set_setting(db(), $k, $clear && $k !== 'weather_try' ? '' : $v);
            q('DELETE FROM weather'); update_weather();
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
