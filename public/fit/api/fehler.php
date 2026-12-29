<?php
/*
 * Meldet Störungen der Fitness-App per E-Mail an den Betreiber.
 * - Derselbe Fehler kommt höchstens einmal am Tag, nach vier E-Mails nur noch einmal pro Woche. Insgesamt höchstens 10 E-Mails am Tag.
 * - Der Merkzettel liegt in einer Datei (fit-data/fehler.json) und nicht in der Datenbank, damit auch Datenbank-Fehler gemeldet werden.
 * - In den E-Mails stehen keine Messwerte, Schlüssel oder Adressen von Nutzern (siehe fehler_sauber).
 */
declare(strict_types=1);

const FEHLER_AN = 'info@todorotech.de';
const FEHLER_MAX_TAG = 10;

/** Wird mit FAIL_THROWS statt eines Abbruchs geworfen: Im Zeitplan darf ein Fehler bei einer Person die anderen nicht aufhalten. */
class FitFehler extends RuntimeException {}

/** Nimmt heraus, was nicht in eine E-Mail gehört: Schlüssel, Links mit Zugang, zitierte Inhalte, Messwerte. */
function fehler_sauber(string $s): string {
    $s = preg_replace('/\bDer Wert \S+/u', 'Der Wert …', $s) ?? '';
    $s = preg_replace('#https?://\S+#', '(Link)', $s) ?? '';
    $s = preg_replace('/\S+@\S+/', '(Adresse)', $s) ?? '';
    $s = preg_replace('/"[^"]*"?/u', '"…"', $s) ?? '';
    $s = preg_replace('/[A-Za-z0-9_\-]{24,}/', '…', $s) ?? '';
    $s = preg_replace('/\d+[.,]\d+/', '…', $s) ?? '';
    return mb_substr(trim(preg_replace('/\s+/u', ' ', $s) ?? ''), 0, 300);
}
function fehler_ort(Throwable $e): string { return basename($e->getFile()) . ', Zeile ' . $e->getLine(); }
function fehler_mail(string $betreff, string $text): bool {
    return @mail(FEHLER_AN, '=?UTF-8?B?' . base64_encode($betreff) . '?=', chunk_split(base64_encode($text)),
        "MIME-Version: 1.0\r\nContent-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\nFrom: Todorotech Fit <fit@todorotech.de>", '-ffit@todorotech.de');
}
/** Merkzettel lesen, ändern, schreiben. Die Sperre verhindert doppelte E-Mails bei gleichzeitigen Aufrufen. */
function fehler_merken(callable $fn): void {
    $dir = $GLOBALS['DIR'] ?? null; if (!is_string($dir) || !is_writable($dir)) $dir = sys_get_temp_dir();
    $h = @fopen("$dir/fehler.json", 'c+'); if (!$h) { error_log('Fitness-App: Merkzettel für Fehler nicht beschreibbar.'); return; } // ohne Merkzettel lieber keine E-Mail als eine Flut
    flock($h, LOCK_EX);
    $d = json_decode((string)stream_get_contents($h), true); if (!is_array($d)) $d = [];
    $fn($d);
    ftruncate($h, 0); rewind($h); fwrite($h, json_encode($d, JSON_UNESCAPED_UNICODE)); fflush($h); flock($h, LOCK_UN); fclose($h);
}
/**
 * Eine Störung melden. $key: gleiche Störung = gleiche Kennung.
 * $dauer: erst melden, wenn sie so viele Sekunden anhält (für Dienste, die auch mal kurz ausfallen).
 */
function fehler_melden(string $key, string $titel, string $text, int $dauer = 0): void {
    try {
        fehler_merken(function (array &$d) use ($key, $titel, $text, $dauer) {
            $now = time(); $tag = gmdate('Y-m-d', $now);
            foreach ($d['f'] ?? [] as $k => $x) if ($now - $x['last'] > 8 * 86400) unset($d['f'][$k]); // lange nicht mehr aufgetreten
            $x = $d['f'][$key] ?? ['first' => $now, 'last' => $now, 'mail' => 0, 'n' => 0, 'seit' => 0];
            if ($now - $x['last'] > 2 * 3600) $x['first'] = $now; // war zwischendurch weg
            $x['last'] = $now; $x['seit']++;
            if (($d['tag'] ?? '') !== $tag) { $d['tag'] = $tag; $d['heute'] = 0; }
            $pause = $x['n'] < 4 ? 86400 : 7 * 86400;
            if ($now - $x['first'] >= $dauer && $now - $x['mail'] >= $pause && $d['heute'] < FEHLER_MAX_TAG && $now - ($d['mailfehler'] ?? 0) >= 3600) {
                $z = (new DateTime("@$now"))->setTimezone(new DateTimeZone('Europe/Berlin'))->format('d.m.Y, H:i');
                $t = "$titel\n\n$text\n\nZeitpunkt: $z Uhr" . ($x['seit'] > 1 ? "\n" . ($x['n'] ? 'Seit der letzten E-Mail dazu' : 'Bisher') . " {$x['seit']}-mal aufgetreten." : '')
                    . "\n\nDerselbe Fehler wird höchstens einmal am Tag gemeldet." . ($d['heute'] === FEHLER_MAX_TAG - 1 ? ' Das ist die letzte E-Mail für heute, weitere Fehler werden erst morgen wieder gemeldet.' : '')
                    . "\nZum Beheben kannst du diese E-Mail an Claude weitergeben.\nhttps://todorotech.de/fit/";
                if (fehler_mail("Fitness-App: $titel", $t)) { $x['mail'] = $now; $x['n']++; $x['seit'] = 0; $d['heute']++; }
                else { $d['mailfehler'] = $now; error_log('Fitness-App: Fehler-E-Mail konnte nicht verschickt werden.'); }
            }
            $d['f'][$key] = $x;
        });
    } catch (Throwable $e) { error_log('Fitness-App, Fehlermeldung: ' . $e->getMessage()); }
}
/** Ausnahme melden, $wo in einfachen Worten: was hat nicht geklappt? */
function fehler_ausnahme(string $wo, Throwable $e, int $dauer = 0): void {
    fehler_melden('php:' . $wo . ':' . basename($e->getFile()) . ':' . $e->getLine(), $wo, 'Technische Angabe: ' . fehler_sauber($e->getMessage()) . ' (' . fehler_ort($e) . ')', $dauer);
}
/** Einmalige Bestätigung, dass die E-Mails ankommen */
function fehler_start(): void {
    fehler_merken(function (array &$d) {
        if (!empty($d['start']) || time() - ($d['mailfehler'] ?? 0) < 3600) return;
        if (fehler_mail('Fitness-App: Fehlermeldungen sind eingeschaltet', "Ab jetzt bekommst du hier eine E-Mail, wenn in der Fitness-App ein Fehler auftritt.\n\nDas ist nur die einmalige Bestätigung. Es ist kein Fehler aufgetreten.\n\nhttps://todorotech.de/fit/")) $d['start'] = time();
        else { $d['mailfehler'] = time(); error_log('Fitness-App: Bestätigung konnte nicht verschickt werden.'); }
    });
}

/* ---------- Unerwartete Abbrüche ---------- */
set_exception_handler(function (Throwable $e) {
    error_log('Fitness-App: ' . $e->getMessage() . ' in ' . $e->getFile() . ':' . $e->getLine());
    if (!headers_sent()) http_response_code(500);
    echo json_encode(['error' => 'Auf dem Server ist ein Fehler aufgetreten. Bitte später noch einmal versuchen.'], JSON_UNESCAPED_UNICODE);
    fehler_ausnahme('Der Server konnte eine Anfrage nicht ausführen', $e);
});
register_shutdown_function(function () { // Speicher voll, Zeitlimit und Ähnliches
    $e = error_get_last();
    if ($e && in_array($e['type'], [E_ERROR, E_PARSE, E_CORE_ERROR, E_COMPILE_ERROR], true))
        fehler_melden('php:' . basename($e['file']) . ':' . $e['line'], 'Der Server hat eine Anfrage abgebrochen', 'Technische Angabe: ' . fehler_sauber(strtok($e['message'], "\n")) . ' (' . basename($e['file']) . ', Zeile ' . $e['line'] . ')');
});
