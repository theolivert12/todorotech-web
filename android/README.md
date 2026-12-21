# Todorotech Fit Sync (Android)

Kleine Begleit-App, die Daten aus **Health Connect** (Pixel 6: Schritte, Schlaf, Ruhepuls, HRV, Gewicht, Blutdruck)
an die private Fit-App unter https://todorotech.de/fit/ überträgt.

* Build: automatisch per GitHub Actions (`.github/workflows/android-apk.yml`) bei jeder Änderung in `android/`.
  Die APK landet unter `https://todorotech.de/fit/download/todorotech-fit.apk` und als Actions-Artefakt.
* Signatur: `fit-debug.keystore` (bewusst im Repo, Passwort `android`) – sorgt nur dafür, dass Updates über
  die installierte Version gehen. Es ist kein Geheimnis, die Sicherheit kommt vom Zugangsschlüssel.
* Zugang: Geräte-Schlüssel aus der Fit-App (Mehr → Android-App). Der Schlüssel darf nur Einträge **hinzufügen**,
  nichts lesen oder löschen; er kann dort jederzeit widerrufen werden.
* Abgleich: beim Öffnen (wenn > 1 h her) und alle 4 h im Hintergrund (WorkManager).
  Tageswerte (Schritte, Schlaf, Ruhepuls/HRV) werden aktualisiert statt doppelt angelegt (`ext_id` + `upsert`).
