---
slug: whitepaper-ki-geschaeftsprozessmanagement
nr: 01
title: KI-gestütztes Geschäftsprozessmanagement
subtitle: Vom Prozessmodell zur Automatisierung – wie Unternehmen ARIS, BIC und Large Language Models sinnvoll verbinden
---

## Auf einen Blick

Viele Unternehmen besitzen umfangreiche Prozesslandkarten in ARIS, BIC oder vergleichbaren Werkzeugen. In der Praxis werden diese Modelle oft als Dokumentation gepflegt, aber selten als Steuerungsinstrument genutzt. Gleichzeitig entstehen in Fachbereichen erste KI-Experimente, die mit der dokumentierten Prozesswelt kaum verbunden sind.

Dieses Whitepaper zeigt, wie beides zusammenkommt. **Prozessmodelle werden zur Landkarte für KI-Einsatz, und KI beschleunigt die Arbeit an den Modellen selbst.**

<div class="keypoints">

- **Wo KI im BPM-Lebenszyklus konkret hilft:** von der Prozesserhebung bis zum Monitoring
- **Ein einfaches Raster,** um Automatisierungspotenziale realistisch zu bewerten
- **Ein Vorgehensmodell in fünf Schritten,** das mit vorhandenen Modellen startet
- **Governance:** Was die EU-KI-Verordnung für Prozessverantwortliche bedeutet

</div>

## 1. Ausgangslage: Modelle, die niemand nutzt

Prozessmanagement-Initiativen starten meist mit einem klaren Ziel: Transparenz schaffen, Verantwortlichkeiten klären, Audits bestehen. Nach der ersten Modellierungswelle verlieren die Modelle jedoch häufig an Aktualität. Die Gründe ähneln sich:

- **Hoher Pflegeaufwand.** Jede organisatorische Änderung erfordert manuelle Anpassungen in Modellen, Rollenbeschreibungen und Dokumenten.
- **Fehlende Verbindung zur IT.** Modelle beschreiben das Soll, die Systeme bilden ein anderes Ist ab. Die Lücke wird erst sichtbar, wenn etwas schiefgeht.
- **Geringe Nutzung im Alltag.** Mitarbeitende greifen auf E-Mails, Excel und Erfahrungswissen zurück statt auf das Prozessportal.

Genau hier setzt KI an: nicht als Ersatz für sauberes Prozessmanagement, sondern als Werkzeug, das den Aufwand senkt und Modelle wieder relevant macht.

## 2. Wo KI im BPM-Lebenszyklus ansetzt

Der klassische BPM-Zyklus aus Erhebung, Modellierung, Analyse, Umsetzung und Überwachung bietet in jeder Phase konkrete Ansatzpunkte:

| Phase | Typische Aufgabe | Möglicher KI-Beitrag |
|---|---|---|
| Erhebung | Interviews, Workshops, Dokumentensichtung | Transkripte zusammenfassen, Prozessschritte und Rollen extrahieren, Lücken und Widersprüche markieren |
| Modellierung | BPMN- oder EPK-Modelle erstellen | Modellentwürfe aus Textbeschreibungen vorschlagen, Modellierungskonventionen prüfen, Bezeichnungen vereinheitlichen |
| Analyse | Schwachstellen und Medienbrüche finden | Modelle und Ereignisdaten auf Wartezeiten, Schleifen und manuelle Übergaben untersuchen |
| Umsetzung | Arbeitsanweisungen, Schulungsunterlagen | Dokumentation aus dem Modell generieren und zielgruppengerecht aufbereiten |
| Überwachung | Kennzahlen, Abweichungen | Abweichungen zwischen Modell und tatsächlichem Ablauf erkennen und erklären |

Der wichtigste Grundsatz dabei: **Die KI liefert Entwürfe, der Mensch entscheidet.** Prozessmodelle sind verbindliche Vorgaben. Jeder KI-Vorschlag durchläuft deshalb eine fachliche Prüfung durch die Prozessverantwortlichen.

## 3. Large Language Models als Modellierungs-Assistenz

Sprachmodelle eignen sich besonders für die textlastigen Teile des Prozessmanagements. In der Praxis haben sich drei Einsatzmuster bewährt:

**Vom Gespräch zum Modellentwurf.** Aus dem Transkript eines Prozessinterviews erzeugt das Sprachmodell eine strukturierte Liste von Aktivitäten, Rollen, Ereignissen und Entscheidungspunkten. Diese Liste dient als Grundlage für das Modell in ARIS oder BIC. Die eigentliche Modellierung bleibt im Werkzeug, aber der Weg dorthin wird deutlich kürzer.

**Qualitätsprüfung nach Konventionen.** Viele Unternehmen haben Modellierungsrichtlinien, etwa für Bezeichnungen nach dem Muster „Substantiv + Verb“, für zulässige Objekttypen oder für Detaillierungsebenen. Ein Sprachmodell kann exportierte Modelle gegen diese Regeln prüfen und Verstöße mit Verbesserungsvorschlägen auflisten.

**Dokumentation auf Knopfdruck.** Aus einem freigegebenen Modell entstehen Arbeitsanweisungen, Checklisten oder Einarbeitungsunterlagen in verständlicher Sprache. Ändert sich das Modell, lässt sich die Dokumentation neu erzeugen.

<div class="callout">

**Grenzen kennen.** Sprachmodelle können plausibel klingende, aber falsche Inhalte erzeugen. Sie kennen interne Begriffe und Ausnahmen nicht, solange man sie ihnen nicht mitgibt. Und vertrauliche Prozessinformationen gehören nur in Systeme, deren Datenverarbeitung geklärt ist. Ein verbindlicher Review-Schritt und eine klare Datenrichtlinie sind daher Pflicht.

</div>

## 4. Automatisierungspotenziale realistisch bewerten

Nicht jeder Prozessschritt eignet sich für KI. Für eine erste Einschätzung hat sich ein Raster mit zwei Fragen bewährt: *Wie regelhaft ist der Schritt?* und *Wie strukturiert sind die Eingangsdaten?*

| | Strukturierte Daten | Unstrukturierte Daten (Texte, E-Mails, Dokumente) |
|---|---|---|
| **Klare Regeln** | Klassische Automatisierung (Workflow, Schnittstellen, RPA) | KI zur Datenextraktion, danach regelbasierte Verarbeitung |
| **Ermessen nötig** | Entscheidungsunterstützung mit Kennzahlen, Mensch entscheidet | KI als Assistenz mit Vorschlag und Begründung, Mensch entscheidet |

Der größte Hebel liegt oft im rechten oberen Feld: Eingehende Dokumente wie Rechnungen, Anfragen oder Lieferscheine werden per KI ausgelesen und anschließend in einem klar definierten Prozess weiterverarbeitet. Das ist gut messbar, gut kontrollierbar und schnell umsetzbar.

## 5. Vorgehensmodell in fünf Schritten

1. **Prozesslandkarte als Ausgangspunkt.** Vorhandene Modelle sichten und Prozesse mit hohem Volumen, vielen manuellen Übergaben oder hohem Textanteil markieren.
2. **Use Cases priorisieren.** Kandidaten mit dem Raster aus Kapitel 4 bewerten und nach Nutzen, Machbarkeit und Risiko sortieren. Zwei bis drei Pilotkandidaten auswählen.
3. **Soll-Prozess mit KI-Schritt modellieren.** Den KI-Schritt ausdrücklich im Modell abbilden: Eingaben, Ausgaben, Prüfschritt und Verantwortliche. So wird KI Teil der dokumentierten Prozesswelt statt einer Insellösung.
4. **Pilotieren und messen.** Vorher Kennzahlen festlegen, etwa Durchlaufzeit, Fehlerquote oder Bearbeitungsaufwand, und den Pilot mit echten Fällen, aber begrenztem Umfang betreiben.
5. **Verankern.** Erfolgreiche Piloten in den Regelbetrieb überführen: Modell aktualisieren, Rollen schulen, Betrieb und Monitoring klären.

## 6. Governance und EU-KI-Verordnung

Mit der EU-KI-Verordnung (Verordnung (EU) 2024/1689) gibt es einen verbindlichen Rahmen für den Einsatz von KI. Für Prozessverantwortliche sind vor allem drei Punkte relevant:

- **KI-Kompetenz (Art. 4).** Unternehmen, die KI-Systeme einsetzen, müssen Maßnahmen ergreifen, um die KI-Kompetenz ihres Personals zu fördern. Seit der Änderung durch die sogenannte Omnibus-Verordnung (EU) 2026/1744, in Kraft seit dem 27. Juli 2026, ist ausdrücklich geregelt, dass dabei kein bestimmtes Kompetenzniveau garantiert werden muss.
- **Risikoeinstufung.** Ob ein Anwendungsfall als Hochrisiko-KI gilt, hängt vom Einsatzzweck ab, etwa bei Personalentscheidungen oder kritischer Infrastruktur. Die Pflichten für Hochrisiko-Systeme nach Anhang III gelten nach der Omnibus-Änderung ab dem 2. Dezember 2027.
- **Dokumentation.** Ein Prozessmodell, das den KI-Schritt mit Eingaben, Prüfungen und Verantwortlichen beschreibt, ist eine gute Grundlage für die nötige Transparenz.

<p class="small">Hinweis: Diese Darstellung ist eine allgemeine Information und ersetzt keine Rechtsberatung. Maßgeblich ist der jeweils aktuelle Verordnungstext.</p>

## Checkliste für den Start

<div class="checklist">

- Gibt es eine aktuelle Prozesslandkarte, und wer ist für die Prozesse verantwortlich?
- Welche Prozesse haben hohes Volumen und viel manuelle Text- oder Dokumentenarbeit?
- Sind Modellierungskonventionen schriftlich festgelegt?
- Welche KI-Werkzeuge dürfen mit welchen Daten genutzt werden?
- Wer prüft KI-Ergebnisse fachlich, bevor sie wirksam werden?
- Mit welchen Kennzahlen messen wir den Erfolg eines Piloten?

</div>
