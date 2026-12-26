<?php
// Konfiguration von Immerjung. Enthält KEINE Passwörter, nur einen Hash.
return [
    // Hash des Einrichtungscodes. Er funktioniert nur, solange noch kein Konto existiert.
    'setup_code_hash' => '$2y$12$bOkIuhUZhxffIaQ2hUsCGuO//yWN/RxayDWi3PcGf4P1IyOxZ2GVy',
    'setup_valid_until' => '2027-01-31',
    // Datenordner AUSSERHALB des öffentlichen Webordners. Leer = automatisch (immerjung-data neben httpdocs).
    'data_dir' => '',
    'base_url' => 'https://todorotech.de/immerjung/',
];
