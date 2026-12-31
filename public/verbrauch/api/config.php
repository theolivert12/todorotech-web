<?php
// Konfiguration der Verbrauchs-App. Enthält KEINE Passwörter, nur einen Hash.
return [
    // Hash des Einrichtungscodes. Er funktioniert nur, solange die App noch nicht eingerichtet ist.
    'setup_code_hash' => '$2y$12$FXp9j2IhR7FhOT4DMXutkOxx1YgcsPNIZcpRcXmyL/pz3yDZNqeEq',
    'setup_valid_until' => '2027-01-31',
    'base_url' => 'https://todorotech.de/verbrauch/',
];
