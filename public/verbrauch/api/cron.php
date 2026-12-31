<?php
declare(strict_types=1);
// Geplante Aufgabe in Plesk (PHP-Skript ausführen, stündlich). Nur nötig, wenn Home Assistant nicht stündlich sendet.
if (PHP_SAPI !== 'cli') { http_response_code(403); exit; }
require __DIR__ . '/lib.php';
if (!config()) exit("Noch nicht eingerichtet\n");
update_weather();
echo 'Erinnerungen verschickt: ' . run_reminders() . "\n";
