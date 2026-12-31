# Regeln für die Arbeit an diesem Repository

Dieses Repository enthält **drei getrennte Apps und die Homepage**. Alles liegt auf demselben Webserver, und jeder Push auf `main` lädt den ganzen Ordner `public/` hoch.

| Teil | Ordner | Adresse | Daten auf dem Server (nie im Repository) |
|---|---|---|---|
| Fitness-App | `public/fit/` | todorotech.de/fit | `fit-data/` |
| Immerjung (Eltern-App) | `public/immerjung/` | todorotech.de/immerjung | `immerjung-data/` |
| Hausverbrauch | `public/verbrauch/` | todorotech.de/verbrauch | `verbrauch-data/` |
| Homepage | übrige Dateien in `public/` | todorotech.de | keine |
| Android-Zusatz-Apps | `android/` (Ausgaben `fit` und `immerjung`) | `/fit/download/`, `/immerjung/download/` | keine |

## Damit nichts kaputtgeht

1. **Vor der Arbeit und direkt vor jedem Push:** `git pull --rebase origin main`. In einem anderen Chat kann inzwischen an der anderen App gearbeitet worden sein. Nie mit Gewalt auf `main` pushen.
2. **Nur im Ordner der eigenen App ändern.** Eine Änderung an der anderen App nur, wenn Oliver sie ausdrücklich möchte, dann als eigener Commit.
3. **Gemeinsam genutzt, deshalb beide Apps bedenken:** `android/app/src/main/` (vor allem `HealthSync.kt`), `android/app/build.gradle.kts`, `.github/workflows/`, `public/assets/`. Was nur Immerjung betrifft, gehört nach `android/app/src/immerjung/`.
4. **Datenbanken nur erweitern:** neue Tabellen oder Spalten ergänzen, nie löschen oder umbenennen. Alte App-Stände auf den Handys müssen weiter funktionieren.
5. **Bei jeder Änderung an der Oberfläche** `CACHE` in der `sw.js` der betroffenen App hochzählen. Neue Dateien in `index.html` und in die Liste `SHELL` eintragen.
6. **Prüfen vor dem Push:** PHP und JavaScript auf Syntax, für Immerjung `bash tools/tests/immerjung/alle.sh`. Der Upload bricht bei Syntaxfehlern von allein ab.
7. **Nach dem Push** abwarten, ob der Upload geklappt hat (`gh run list --commit <sha>`).
8. **Das Repository ist öffentlich.** Keine Gesundheitsdaten, echten Namen, Fotos von Laborzetteln, Codes oder Passwörter ablegen.

Der Upload löscht auf dem Server nichts und fasst die Datenordner nicht an. Ein Push auf `main` mit Änderungen in `android/` baut beide Zusatz-Apps neu.

## Stil

Oberfläche und Antworten auf Deutsch, kurz und klar. Immerjung: für die Eltern große Schrift und einfache Wörter, für das Kind die kompakte Ansicht (Klasse `kid`). Fitness-App: dunkel und sportlich, der helle Modus gleich gut lesbar.

Einzelheiten stehen in der `README.md`: Kapitel 12 Fitness-App, Kapitel 13 Immerjung, Kapitel 14 Hausverbrauch.
