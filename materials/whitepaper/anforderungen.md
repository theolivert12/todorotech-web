---
slug: whitepaper-anforderungsmanagement-ki-projekte
nr: 02
title: Anforderungsmanagement für KI-Projekte
subtitle: Von der Idee zum belastbaren Pflichtenheft – wie Fachbereiche und IT gemeinsam funktionierende KI-Lösungen konzipieren
---

## Auf einen Blick

KI-Projekte scheitern selten an der Technik. Häufiger fehlt ein gemeinsames Verständnis davon, was die Lösung leisten soll, mit welchen Daten sie arbeitet und woran man erkennt, dass sie gut genug ist. Klassisches Requirements Engineering bleibt dabei die Grundlage. Es muss aber um Fragen ergänzt werden, die bei herkömmlicher Software kaum eine Rolle spielen.

<div class="keypoints">

- **Warum sich KI-Anforderungen** grundlegend von klassischen Softwareanforderungen unterscheiden
- **Sieben Anforderungsdimensionen,** die in jedes KI-Pflichtenheft gehören
- **Wie man messbare Akzeptanzkriterien** für probabilistische Systeme formuliert
- **Eine Gliederung für das Pflichtenheft** und die häufigsten Fehler

</div>

## 1. Warum KI-Projekte anders sind

Klassische Software verhält sich deterministisch: Gleiche Eingabe, gleiches Ergebnis. Anforderungen lassen sich deshalb als eindeutige Regeln formulieren und mit Testfällen eindeutig prüfen. KI-Systeme funktionieren anders:

- **Ergebnisse sind wahrscheinlich, nicht sicher.** Ein Klassifikator liegt in einem bestimmten Anteil der Fälle richtig. Ein Sprachmodell formuliert jede Antwort etwas anders. „Fehlerfrei“ ist kein sinnvolles Ziel, „ausreichend gut für den Zweck“ schon.
- **Die Daten sind Teil der Lösung.** Qualität, Menge und Repräsentativität der Daten bestimmen das Ergebnis mindestens so stark wie der Algorithmus.
- **Das Verhalten kann sich ändern.** Neue Modellversionen, veränderte Eingangsdaten oder geänderte Rahmenbedingungen beeinflussen die Qualität im laufenden Betrieb.

Daraus folgt: Ein KI-Pflichtenheft beschreibt nicht nur Funktionen, sondern auch **Qualitätsziele, Datenanforderungen und den Umgang mit Fehlern.**

## 2. Lastenheft und Pflichtenheft im KI-Kontext

Die bewährte Aufteilung bleibt sinnvoll. Im **Lastenheft** beschreibt der Fachbereich, *was* erreicht werden soll und *warum*. Im **Pflichtenheft** legt die IT oder der Dienstleister fest, *wie* die Anforderungen umgesetzt werden. Bei KI-Projekten verschiebt sich jedoch der Schwerpunkt:

- Der Fachbereich muss Beispiele liefern: typische Fälle, schwierige Fälle, Grenzfälle. Ohne diese Beispiele bleibt jede Anforderung abstrakt.
- Die IT muss früh Machbarkeit und Datenlage bewerten, oft bevor das Lastenheft fertig ist. Ein kurzer technischer Vorab-Test (Proof of Concept) gehört deshalb in die Anforderungsphase, nicht erst in die Umsetzung.

## 3. Sieben Anforderungsdimensionen

| Dimension | Leitfrage | Beispiel für eine Anforderung |
|---|---|---|
| 1. Fachlicher Zweck | Welche Entscheidung oder Tätigkeit wird unterstützt? | „Das System schlägt für eingehende Anfragen eine Kategorie und eine zuständige Abteilung vor.“ |
| 2. Daten | Welche Daten stehen zur Verfügung, in welcher Qualität, mit welchen Rechten? | „Für das Training stehen anonymisierte Anfragen aus 24 Monaten zur Verfügung.“ |
| 3. Qualität | Woran messen wir, ob das Ergebnis gut genug ist? | „Die vorgeschlagene Kategorie ist in mindestens 90 % der Testfälle korrekt.“ |
| 4. Mensch in der Schleife | Wer prüft, wer entscheidet, wer korrigiert? | „Jeder Vorschlag muss vor der Weiterleitung bestätigt oder geändert werden.“ |
| 5. Integration & Betrieb | In welche Systeme und Abläufe wird die Lösung eingebettet? | „Vorschläge erscheinen direkt im Ticketsystem; Antwortzeit unter 3 Sekunden.“ |
| 6. Recht & Compliance | Welche Vorgaben gelten (Datenschutz, EU-KI-Verordnung, Mitbestimmung)? | „Personenbezogene Daten verlassen nicht die EU; die Risikoeinstufung ist dokumentiert.“ |
| 7. Wirtschaftlichkeit | Welcher Nutzen rechtfertigt Aufwand und laufende Kosten? | „Die manuelle Vorsortierung reduziert sich messbar; Kosten pro Vorgang sind ausgewiesen.“ |

<p class="small">Die Zahlen in der Spalte „Beispiel“ sind Platzhalter. Sie zeigen die Form einer guten Anforderung, keine Empfehlung für konkrete Zielwerte.</p>

## 4. Akzeptanzkriterien für probabilistische Systeme

Das schwierigste und zugleich wichtigste Element ist die Frage: *Wann ist die Lösung abnahmereif?* Bewährt haben sich vier Regeln:

**Gegen einen festen Testdatensatz messen.** Fachbereich und IT stellen gemeinsam eine Sammlung realer, repräsentativer Fälle mit der jeweils richtigen Antwort zusammen. Dieser Datensatz wird vor Projektstart eingefroren und dient als Maßstab für die Abnahme.

**Fehlerarten gewichten.** Nicht jeder Fehler ist gleich teuer. Wird eine dringende Anfrage als „nicht dringend“ eingestuft, ist das meist schlimmer als umgekehrt. Akzeptanzkriterien sollten deshalb festlegen, welche Fehlerart wie häufig vorkommen darf.

**Mit dem Status quo vergleichen.** Die Frage ist nicht, ob die KI perfekt ist, sondern ob der Prozess mit KI besser ist als ohne. Eine Messung der heutigen Fehlerquote und Bearbeitungszeit ist daher Teil der Anforderungsanalyse.

**Qualität im Betrieb überwachen.** Abnahme ist kein einmaliges Ereignis. Das Pflichtenheft legt fest, wie die Qualität laufend gemessen wird und ab welcher Abweichung nachgesteuert wird.

<div class="callout">

**Formulierungsmuster:** *„Auf dem vereinbarten Testdatensatz erreicht das System bei Kategorie X eine Trefferquote von mindestens __ %. Fälle, bei denen das System unsicher ist, werden gekennzeichnet und zur manuellen Prüfung vorgelegt.“*

</div>

## 5. Rollen: Fachbereich, IT und Management

Erfolgreiche KI-Projekte brauchen ein klares Zusammenspiel:

- **Fachbereich:** verantwortet Zweck, Beispiele, Testdatensatz und fachliche Abnahme. Kennt die Ausnahmen, die in keinem Dokument stehen.
- **IT und Betrieb:** verantworten Machbarkeit, Architektur, Integration, Sicherheit und Monitoring.
- **Management:** setzt Prioritäten, gibt Budget frei und entscheidet über Risiken, die über das Projekt hinausgehen.
- **Requirements Engineering:** übersetzt zwischen diesen Welten, moderiert Zielkonflikte und hält das Ergebnis nachvollziehbar fest.

## 6. Gliederung für ein KI-Pflichtenheft

<div class="checklist numbered">

1. Ausgangslage, Ziel und Abgrenzung
2. Fachlicher Prozess (Ist und Soll, idealerweise als Prozessmodell)
3. Anwendungsfälle mit Beispielen, Grenzfällen und Ausnahmen
4. Datenbasis: Quellen, Qualität, Rechte, Aufbewahrung
5. Qualitätsziele und Akzeptanzkriterien inklusive Testdatensatz
6. Rolle des Menschen: Prüfung, Freigabe, Korrektur, Eskalation
7. Integration, Schnittstellen und nichtfunktionale Anforderungen
8. Recht und Compliance: Datenschutz, Risikoeinstufung nach EU-KI-Verordnung, Mitbestimmung
9. Betrieb: Monitoring, Modellwechsel, Verantwortlichkeiten
10. Wirtschaftlichkeit, Meilensteine und Abnahmeverfahren

</div>

## 7. Die häufigsten Fehler

- **Mit dem Werkzeug statt mit dem Problem beginnen.** „Wir wollen ein Sprachmodell einsetzen“ ist keine Anforderung.
- **Keine Beispiele.** Ohne konkrete Fälle redet man aneinander vorbei.
- **„Es muss immer stimmen.“** Eine unerreichbare Zielvorgabe führt entweder zum Projektabbruch oder zu einer Abnahme ohne echten Maßstab.
- **Datenfragen zu spät klären.** Zugriffsrechte, Datenschutz und Datenqualität gehören an den Anfang.
- **Betrieb vergessen.** Wer überwacht die Qualität nach dem Go-live, und wer entscheidet über ein Modell-Update?
