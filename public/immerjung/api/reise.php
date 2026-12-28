<?php
/* Gemeinsame Reise der Eltern: Stuttgart-Vaihingen → Breslau. Die Strecke ist die Summe der Luftlinien von Ort zu Ort. */
declare(strict_types=1);
const REISE = [
    ['Stuttgart-Vaihingen', 48.7270, 9.1130, 'Hier geht es los.'],
    ['Stuttgart Schlossplatz', 48.7784, 9.1800, 'Vor dem Neuen Schloss ist Zeit für die erste Bank.'],
    ['Waiblingen', 48.8305, 9.3168, 'Die alte Stauferstadt liegt an der Rems.'],
    ['Backnang', 48.9463, 9.4308, 'Früher wurde hier viel Leder gegerbt.'],
    ['Schwäbisch Hall', 49.1120, 9.7370, 'Im Sommer wird auf der großen Treppe vor St. Michael Theater gespielt.'],
    ['Crailsheim', 49.1345, 10.0720, 'Die Stadt liegt an der Jagst, kurz vor Bayern.'],
    ['Ansbach', 49.3004, 10.5719, 'Hier steht die Residenz der Markgrafen.'],
    ['Nürnberg', 49.4539, 11.0775, 'Über der Altstadt steht die Kaiserburg. Und es gibt Lebkuchen.'],
    ['Pegnitz', 49.7566, 11.5410, 'Hier entspringt der Fluss, der durch Nürnberg fließt.'],
    ['Bayreuth', 49.9456, 11.5713, 'Berühmt für die Festspiele von Richard Wagner.'],
    ['Hof', 50.3135, 11.9128, 'Die Stadt an der Saale liegt ganz im Norden Bayerns.'],
    ['Plauen', 50.4950, 12.1380, 'Von hier kommt die Plauener Spitze.'],
    ['Zwickau', 50.7189, 12.4964, 'Hier wurde Robert Schumann geboren, und hier wurde der Trabant gebaut.'],
    ['Chemnitz', 50.8322, 12.9252, 'Mitten in der Stadt steht der riesige Kopf von Karl Marx.'],
    ['Freiberg', 50.9110, 13.3420, 'Der Silberbergbau hat die Stadt reich gemacht. Im Dom steht eine Silbermann-Orgel.'],
    ['Dresden', 51.0504, 13.7373, 'Die Frauenkirche wurde Stein für Stein wieder aufgebaut.'],
    ['Bautzen', 51.1813, 14.4278, 'Zentrum der Sorben. Und der Senf ist auch gut.'],
    ['Görlitz', 51.1526, 14.9872, 'Die östlichste Stadt Deutschlands. Über die Neiße geht es nach Polen.'],
    ['Bunzlau (Bolesławiec)', 51.2630, 15.5690, 'Bekannt für das blau getupfte Geschirr.'],
    ['Liegnitz (Legnica)', 51.2070, 16.1550, 'Mitten in der Stadt steht das alte Piastenschloss.'],
    ['Breslau (Wrocław)', 51.1079, 17.0385, 'Angekommen! Überall in der Stadt verstecken sich kleine Zwerge aus Bronze.'],
];
/** Orte mit Kilometern ab Start */
function reise_orte(): array {
    static $o = null; if ($o) return $o; $o = []; $km = 0.0; $l = null;
    foreach (REISE as [$n, $b, $g, $t]) {
        if ($l) { $x = sin(deg2rad($b - $l[0]) / 2) ** 2 + cos(deg2rad($l[0])) * cos(deg2rad($b)) * sin(deg2rad($g - $l[1]) / 2) ** 2; $km += 12742 * asin(sqrt($x)); }
        $l = [$b, $g]; $o[] = ['n' => $n, 'b' => $b, 'l' => $g, 't' => $t, 'km' => round($km, 1)];
    }
    return $o;
}
function reise_start(): array { $r = setting('reise') ? json_decode(setting('reise'), true) : null; if (!$r) { $r = ['from' => today()]; setting('reise', json_encode($r)); } return $r; }
/** Stand der Reise aus Sicht einer Person; es zählt nur, wer seine Bewegung mit ihr teilt */
function reise(array $viewer): array { $r = reise_start(); return ['from' => $r['from'], 'orte' => reise_orte()] + km_since($viewer, $r['from']); }
/** Letzter erreichter Ort (Nummer) */
function reise_ort(float $km): int { $i = 0; foreach (reise_orte() as $k => $o) if ($km >= $o['km']) $i = $k; return $i; }

/** Wochen-Duell: Tage mit erreichtem eigenem Schritte-Ziel und längster Spaziergang in Minuten */
function duell(int $uid, string $mo): array {
    $z = goals_of($uid)['steps']; $n = 0; for ($i = 0; $i < 7; $i++) if (steps_on($uid, date('Y-m-d', strtotime("$mo +$i day"))) >= $z) $n++;
    $end = date('Y-m-d', strtotime("$mo +7 day")); $l = 0;
    foreach (q("SELECT type, v1, meta FROM entries WHERE uid = ? AND type IN ('walk', 'steps') AND ts >= ? AND ts < ?", [$uid, $mo, $end]) as $e) $l = max($l, $e['type'] === 'walk' ? (int)$e['v1'] : (int)(json_decode((string)$e['meta'], true)['langMin'] ?? 0));
    return ['tage' => $n, 'lang' => $l];
}
/** Mitteilungen: neuer Ort auf der Reise, montags der Wochensieger */
function reise_melden(?int $now = null): void {
    $now ??= time(); $h = (int)date('G', $now); $all = accounts(); $el = array_values(array_filter($all, 'is_parent'));
    if ($h >= 8 && $h < 21) foreach ($all as $a) {
        $r = reise($a); $i = reise_ort($r['sum']); if ($i < 1 || !once((int)$a['id'], "reise:{$r['from']}:$i")) continue;
        $o = $r['orte'][$i]; $next = $r['orte'][$i + 1] ?? null; $wer = is_parent($a) ? 'Ihr seid' : 'Deine Eltern sind';
        push_to((int)$a['id'], ['title' => "$wer in {$o['n']}!", 'body' => $o['t'] . ($next ? ' Noch ' . number_format($next['km'] - $r['sum'], 0, ',', '.') . " km bis {$next['n']}." : ''), 'tag' => 'reise', 'url' => '/immerjung/#reise']);
    }
    if (date('N', $now) === '1' && $h >= 9 && $h < 14 && count($el) === 2) {
        $mo = date('Y-m-d', strtotime('-7 day', $now)); if ($mo < DUELL_AB) return; $D = array_map(fn($p) => duell((int)$p['id'], $mo), $el);
        foreach ($all as $a) {
            if (!can_see((int)$el[0]['id'], $a, 'bewegung') || !can_see((int)$el[1]['id'], $a, 'bewegung') || !($D[0]['tage'] + $D[1]['tage']) || !once((int)$a['id'], "duell:$mo")) continue;
            $s = $D[0]['tage'] <=> $D[1]['tage']; $w = $s === 0 ? null : $el[$s > 0 ? 0 : 1]; $t = fn($n) => $n === 1 ? '1 Tag' : "$n Tage";
            $b = "Schritte-Ziel geschafft: {$el[0]['name']} an {$D[0]['tage']}, {$el[1]['name']} an {$t($D[1]['tage'])}" . ($D[1]['tage'] === 1 ? '' : 'n') . '.';
            $x = $D[0]['lang'] <=> $D[1]['lang']; if ($x !== 0) { $k = $x > 0 ? 0 : 1; $b .= " Längster Spaziergang: {$el[$k]['name']}, {$D[$k]['lang']} Minuten."; }
            push_to((int)$a['id'], ['title' => !$w ? 'Wochen-Duell: Gleichstand!' : ((int)$w['id'] === (int)$a['id'] ? 'Du hast das Wochen-Duell gewonnen!' : "{$w['name']} hat das Wochen-Duell gewonnen"), 'body' => $b, 'tag' => 'duell', 'url' => is_parent($a) ? '/immerjung/#zuzweit' : '/immerjung/']);
        }
    }
}
const DUELL_AB = '2026-12-28'; // erste gezählte Woche
