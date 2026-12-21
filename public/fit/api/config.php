<?php
// Konfiguration der Fitness-App. Enthält KEINE Passwörter, nur einen Hash.
return [
    // Hash des einmaligen Einrichtungscodes. Der Code funktioniert nur, solange noch kein Konto existiert.
    'setup_code_hash' => '$2y$10$SFdfvCt/xdn2BlUdofiZ0e8iiv.Amh4ZYFS5JccTdABK6pitIvHcO',
    // Bis zu diesem Datum kann die Einrichtung durchgeführt werden.
    'setup_valid_until' => '2027-01-31',
    // Datenordner AUSSERHALB des öffentlichen Webordners (httpdocs). Leer = automatisch.
    'data_dir' => '',
    // Basis-URL der App (für den Strava-Callback)
    'base_url' => 'https://todorotech.de/fit/',
];
