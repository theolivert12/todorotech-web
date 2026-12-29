<?php
/* Prüft die Übertragung von den Handys der Eltern und schreibt dem Kind eine E-Mail, wenn etwas nicht stimmt.
 * Läuft in run_due() mit. Es zählt nur, wer „Bewegung“ für alle freigegeben hat. In der E-Mail stehen keine Gesundheitswerte. */
declare(strict_types=1);

const STILLE = 6 * 3600; // so lange darf am Tag nichts ankommen. Die Nacht bis 7 Uhr zählt nicht mit.

function mail_an(string $an, string $betreff, string $text): bool {
    if (!filter_var($an, FILTER_VALIDATE_EMAIL)) return false;
    $f = $GLOBALS['MAIL_TEST'] ?? null; if ($f) return $f($an, $betreff, $text);
    return @mail($an, '=?UTF-8?B?' . base64_encode($betreff) . '?=', chunk_split(base64_encode($text)), "MIME-Version: 1.0\r\nContent-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\nFrom: Immerjung <info@todorotech.de>", '-finfo@todorotech.de');
}
/** Was gerade nicht stimmt: [Kennung (je Störung gleich), Überschrift, Erklärung] */
function uebertragung_fehler(array $a, int $now): array {
    $u = (int)$a['id']; $n = $a['name']; if (!kv($u, 'device_hash') || shares($u)['bewegung'] !== 2) return []; $o = [];
    $kam = strtotime((string)kv($u, 'device_last', '')) ?: 0; if (!$kam) return []; // verbunden, aber noch nie übertragen: das zeigt schon die App
    $ok = strtotime((string)q("SELECT MAX(at) FROM log WHERE uid = ? AND k = 'sync'", [$u])->fetchColumn()) ?: $kam; // erst nach dem Speichern eingetragen
    $ab = max($ok, strtotime(date('Y-m-d', $now) . ' 07:00')); $seit = date('d.m., H:i', $ok) . ' Uhr';
    if ($now - $ab >= STILLE) {
        if ($now - $kam < 3600 && $kam - $ok > 3600) $o[] = ["fehler:$u:$ok", "$n: Daten werden nicht gespeichert", "Das Handy von $n meldet sich, aber seit $seit konnte der Server nichts speichern. Das liegt an Immerjung, nicht am Handy."];
        else $o[] = ["still:$u:$ok", "$n: keine Daten vom Handy", "Seit $seit kam vom Handy von $n nichts mehr an. Ist es an und im Internet? Sonst dort die App „Immerjung Schritte“ öffnen und einmal übertragen."];
    }
    $p = kv($u, 'device_app');
    if (!$p) $o[] = ["alt:$u", "$n: Zusatz-App ist veraltet", "Auf dem Handy von $n in Immerjung unter Einstellungen die Zusatz-App erneuern."];
    elseif (empty($p['bg'])) $o[] = ["bg:$u", "$n: Übertragung im Hintergrund nicht erlaubt", "Auf dem Handy von $n die App „Immerjung Schritte“ öffnen und auf „Auch im Hintergrund erlauben“ tippen."];
    elseif (empty($p['akku'])) $o[] = ["akku:$u", "$n: Android kann die Übertragung anhalten", "Auf dem Handy von $n die App „Immerjung Schritte“ öffnen und die Akku-Frage zulassen."];
    return $o;
}
/** Wird von run_due() aufgerufen */
function pruefen(?int $now = null): void {
    $now ??= time(); $kind = array_values(array_filter(accounts(), fn($a) => !is_parent($a)))[0] ?? null; if (!$kind) return;
    $k = (int)$kind['id']; $an = (string)kv($k, 'pruefmail', ''); if ($an === '') return; kv_put($k, 'pruef_at', date('Y-m-d\TH:i:s', $now));
    $h = (int)date('G', $now); if ($h < 8 || $h >= 22) return;
    $alle = []; foreach (accounts() as $a) if (is_parent($a)) array_push($alle, ...uebertragung_fehler($a, $now));
    $ids = array_map(fn($x) => "mail:$x[0]", $alle);
    foreach (q("SELECT k FROM sent WHERE uid = ? AND substr(k, 1, 5) = 'mail:'", [$k])->fetchAll(PDO::FETCH_COLUMN) as $s) if (!in_array($s, $ids, true)) q('DELETE FROM sent WHERE uid = ? AND k = ?', [$k, $s]); // behoben: beim nächsten Mal wieder melden
    $neu = array_values(array_filter($alle, fn($x) => !sent_at($k, "mail:$x[0]"))); if (!$neu) return;
    $t = implode("\n\n", array_map(fn($x) => "$x[1]\n$x[2]", $neu)) . "\n\nMehr dazu in Immerjung: https://todorotech.de/immerjung/\nDu bekommst je Störung nur eine E-Mail.";
    if (mail_an($an, 'Immerjung: ' . (count($neu) === 1 ? $neu[0][1] : count($neu) . ' Probleme bei der Übertragung'), $t)) foreach ($neu as $x) once($k, "mail:$x[0]");
    else error_log('Immerjung: E-Mail zur Übertragung konnte nicht verschickt werden.');
}
