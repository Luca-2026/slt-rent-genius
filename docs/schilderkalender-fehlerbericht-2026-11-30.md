# Fehlerbericht: Belegung im Schilderkalender

**Datum:** 30.11.2026 · **Ergebnis:** Ursache reproduziert, eng begrenzte Frontendkorrektur geprüft, nicht veröffentlicht.

## 1. Zusammenfassung

Es handelt sich nicht um einen ausgebuchten Standort und nicht um den vorherigen Katalog-Refresh-Fehler. Der Schilderkalender fragte nach Auswahl eines Abholtags automatisch den vollständigen möglichen Mietzeitraum ab. Dieser umfasst derzeit 180 Kalendertage. Die bestehende öffentliche Kalenderauskunft erlaubt pro interner Abfrage jedoch nur eine Datumsdifferenz von 130 Tagen, also 131 Tage einschließlich Anfang und Ende.

**Verletzte Regel:** Ein gültiger Mietzeitraum muss an jedem gepflegten Standort auswählbar bleiben; die Kalenderauskunft muss ihn vollständig innerhalb ihrer technischen Abfragegrenzen prüfen. Fehlende Auskunft darf weder als freie Belegung noch als tatsächliche Ausbuchung ausgegeben werden.

Die Korrektur teilt lange Auskünfte in zulässige Teile, ohne Mietdauer, Tarife, Standortbestand oder die bestehende Reservierungsprüfung zu verändern. Ein vollständiger Ausfall kann weiterhin vorkommen; er wird sicher behandelt und ist jetzt direkt wiederholbar. Eine Zusage „nie wieder irgendein Verfügbarkeitsfehler“ wäre nicht seriös. Der konkrete reproduzierte Zeitraumkonflikt ist behoben und durch Regressionstests abgesichert.

## 2. Beweiskette und Reproduktion

1. Frischer Websitebesuch, Privatkunde, Artikel Bonn → Halteverbotsschilder-Set.
2. „In den Warenkorb“ → „Nur Schildermiete · Selbstabholung“ → „Weiter zum Zeitraum“.
3. Anfangsabfrage November/Dezember: öffentliche Antwort HTTP 200 mit vollständigen Tageswerten.
4. Dezember öffnen: Antwort HTTP 200 für 01.12.2026–31.01.2027; für 04.12.2026 wurden **17 verbleibende Sets** geliefert.
5. 04.12.2026 als Abholtag auswählen: die Anzeige „Enthalten bis 13.12.2026“ und die gemeldete Belegungsstörung erscheinen gemeinsam. Dieser Zustand wurde im Browser vor der Änderung reproduziert und fotografiert.
6. Quellcode: `signLastRentalDate("2026-12-04")` ergibt 01.06.2027, also 180 Tage einschließlich beider Endpunkte.
7. Live-Definition von `sign_calendar_availability`: verwirft `_to - _from > 130`.
8. Frontend kombinierte eine gültige Monatsabfrage mit dieser unzulässigen Langabfrage; ein einzelner Fehler setzte die allgemeine Meldung. Erfolgreiche Teildaten konnten daneben noch grün angezeigt werden.

**Beleggrenze:** Die historischen Protokolle enthielten keinen ursprünglichen Detailfehler. Die tatsächliche Backend-HTTP-Antwort der fehlerhaften Langabfrage wurde im Vorher-Browserlauf nicht vollständig aufgezeichnet; der Zeitraumwiderspruch ist durch Live-Funktionsdefinition, konkretes Datum, Code und reproduzierte Anzeige belegt. Keine Behauptung über einen historischen Netzausfall oder Bedienfehler.

## 3. Korrektur

- Überlappende Monats-/Mietzeitfenster werden zuerst zusammengeführt. Jeder Tag wird pro Ladevorgang nur einmal angefordert.
- Aufteilung in höchstens **131 inklusive Kalendertage je Auskunft**. Beispiel nur Mietfenster: 04.12.2026–13.04.2027 und 14.04.2027–01.06.2027.
- Monatsfenster und Mietfenster zusammen bleiben vollständig abgedeckt; entfernte Monatsfenster erzeugen keine unnötigen Abfragen für dazwischenliegende Lücken.
- Prüfung sämtlicher Antworten: gültige Datumswerte, jeder angeforderte Tag genau einmal, keine fremden Tage, Restmenge ganzzahlig und nicht negativ.
- Keine Veröffentlichung einer teilweise erfolgreichen Auskunft. Bei dauerhafter Störung werden unbekannte Tage gesperrt, nicht als frei behauptet.
- Transport-/Serverfehler werden einmal nach 350 ms wiederholt. HTTP 400/403/429 und fehlerhafte Daten werden nicht in einer Wiederholungsschleife belastet.
- Einzelaufrufe erhalten ein Zeitlimit von 15 Sekunden. Ein hängender Aufruf soll den Ladevorgang nicht unbegrenzt festhalten.
- „Erneut versuchen“ lädt nach einem Fehler die komplette Auskunft neu. Gewählte Mietdaten werden dabei nicht geändert.
- Automatische Wiederholung alle 60 Sekunden bleibt erhalten; gleichzeitig laufende Aktualisierungen derselben Ansicht werden verhindert. Ergebnisse früherer Standorte/Zeiträume werden nach einem Wechsel ignoriert.

## 4. Prüfung aller Berührungspunkte derselben Regel

| Stelle / Ablauf | Prüfung | Ergebnis für diesen Fehler |
|---|---|---|
| Artikel Bonn, Krefeld, Mülheim an der Ruhr → Standardpaket → Zeitraum | Code gelesen; alle drei gegen echte öffentliche Auskünfte im Browser ausgeführt | Derselbe korrigierte Kalender; 180 Tage auswählbar |
| Rundum-Sorglos → Zeitraum | Paketwahl und Kalendercode gelesen | Nutzt denselben korrigierten Kalender; Aufstelladresse/Vorlaufregeln unverändert. Kein eigener Sorglos-Browserabschluss durchgeführt |
| Bestehenden Warenkorbartikel bearbeiten | `RentalRequestCart` vollständig gelesen | Nutzt ebenfalls `RentalPeriodStep`, keine zweite Kalenderimplementierung |
| Monatsnavigation, Datumsauswahl, Minuten-Aktualisierung, manueller Neuversuch | Code gelesen; Navigation/Neuversuch im Browser; Tests zu verspäteten Antworten | Begrenzte, vollständige Auskünfte; keine Standortvermischung |
| Warenkorb → Preise → Buchungsschritt | Code gelesen und Standardpaket an drei Standorten bis Kontaktformular ausgeführt | Gewählter 180-Tage-Zeitraum wird übernommen; keine Kalender-Langabfrage außerhalb des Helfers |
| `SignBookingCheckout` Konfiguration und bestehender Buchungsstand | Vollständig gelesen | Lädt `config`/`info`, nicht `availability`; keine identische Zeitraumgrenze |
| Öffentliche Preisfunktion und gemeinsamer Preisrechner | Vollständig gelesen; bestehende Preistests ausgeführt | Preisberechnung nutzt CMS-Mietdauer, nicht die technische Kalender-Abfragegrenze; unverändert |
| `sign-booking` Aktionen `availability`, `reserve`, `info`, `config` | Vollständig gelesen | Kalender ist der einzige Aufrufer der begrenzten Auskunft; Reservierung prüft weiterhin selbstständig |
| Live `sign_calendar_availability` | Vollständige Definition lesend geprüft | 131-Tage-Vertrag unverändert; Aufrufer jetzt kompatibel |
| Live `reserve_sign_booking`, `sign_reserved_sets`, `sign_rental_gross_cents` | Vollständige Definitionen lesend geprüft | Reservierung nutzt CMS-Grenze und eigene Bestandsprüfung; bezahlt/reserviert bleiben maßgeblich, keine Aufteilung von Buchungen |
| Interne Verfügbarkeit `check_availability` / `confirm_order` | Live-Definitionen auf Kalenderaufruf geprüft | Kein Aufruf von `sign_calendar_availability`; nicht von dessen 131-Tage-Grenze betroffen. Keine erneute vollständige Dispositionsabnahme behauptet |
| `sign-booking-worker` | Vollständig gelesen | Bestätigungs-/E-Mail-Verarbeitung nutzt gespeicherte Mietdaten, keine Kalender-Langabfrage |
| Ablauf/Verarbeitung `expire_sign_bookings`, `sync_sign_booking_tasks`, `sign_booking_payment_state`, `drain_sign_booking_processor` | Live-Definitionen auf Kalenderaufruf geprüft | Kein Kalenderaufruf; keine Änderung erforderlich |
| Zeitgesteuerte Jobs | Lesende Suche nach „sign“ in Job-Kommandos | Keine passenden Jobs in dieser Abfrage gefunden; daraus folgt keine Aussage über sonstige Jobnamen |
| Nicht-Schilder-Mieten, Anhänger | Kalender-/Warenkorbcode gelesen | Nicht-Schilder lösen keine Schilderauskunft aus; Anhänger bleiben getrennt bei Rentware |

## 5. Prüfergebnisse

### Automatisierte Regressionen

`bunx vitest run src/test/sign*.test.ts src/test/sign*.test.tsx src/test/publicRentalPeriod.test.ts src/test/rentalPeriod.test.ts src/test/rentalCart*.test.ts --maxWorkers=2`

**28 Dateien, 186/186 Tests bestanden, Exitcode 0, Laufzeit 24,10 Sekunden.**

Enthalten: **26 neue Tests** für vollständige 180-Tage-Abdeckung, 131/132-Tage-Grenze, Jahreswechsel/Schaltjahr/Sommerzeit, doppelte oder fehlende Tageswerte, negative/gebrochene Mengen, Teilfehler, Wiederholungsbegrenzung, manuelles Wiederholen und verspätete Standortantworten. Bestehende isolierte Reservierungs-, Preis-, Zahlungszustands-, Genehmigungs- und Warenkorbtests bleiben grün. Frühere Fehler in der DOM-Testsimulation wurden korrigiert; maßgeblich ist der endgültige erfolgreiche Lauf.

### Browser gegen den laufenden Stand

Wiederholbar über `python3 e2e/sign-calendar-readonly.py`.

**5/5 Szenarien bestanden, Exitcode 0:**

1. Bonn, Desktop 1280×1800: 04.12.2026–01.06.2027 → 180 Tage → Warenkorb → Buchungsformular.
2. Krefeld, Desktop 1280×1800: derselbe Zeitraum und Ablauf.
3. Mülheim an der Ruhr, Mobil 390×844: derselbe Zeitraum und Ablauf.
4. Ein künstlicher HTTP-503-Ausfall: automatische Wiederholung stellt die Auskunft wieder her.
5. Zwei künstliche HTTP-503-Ausfälle: sichere Sperre mit Wiederholungsbutton, danach vollständige Wiederherstellung.

Alle beobachteten Kalenderanfragen hielten die 130-Tage-Differenz ein. Je Live-Standortlauf 16 begrenzte Leseanfragen inklusive sechs Monatswechseln und erneuter Datumsauswahl; Ausfallszenarien 5 bzw. 6 Anfragen. Keine JavaScript-Seitenfehler. Screenshots der korrekten mobilen Auswahl, des Buchungsformulars, der Sperre und Wiederherstellung wurden visuell geprüft.

### Kompilierung

Automatischer Vorschau-Build zuletzt **„build OK“ am 30.11.2026 um 13:09:51 UTC**. Kein manueller Produktionsbuild/Export, kein neuer Hosted-Publish-Nachweis für diesen Auftrag.

## 6. Unverändert und offen

- **Keine echte Buchung, Zahlung, Erstattung oder E-Mail** erzeugt; Buchungsformular nur geöffnet, nicht abgesendet.
- Keine produktiven Auftragsdaten, Bestände, Tarife, Rollen, Einstellungen oder abgeschlossenen Belege verändert.
- Keine Migration, kein Edge-Deployment, keine Veröffentlichung. Die Änderung betrifft Frontend, Tests, Prüfanleitung und Dokumentation.
- Der kostenfreie, lesende Browseraufruf kann wie bisher die vorhandenen technischen Ratenlimit-Zähler beanspruchen; „keine echten Vorgänge“ meint keine kaufmännischen Schreibvorgänge.
- Der Bericht ist eine **gezielte Fehlerabnahme**, keine Wiederholung der gesamten früheren Release-/Berechtigungsabnahme.
- Sorglos-Aufstellung, echte Reservierung und Zahlung wurden in diesem Auftrag nicht produktiv ausgeführt; dafür besteht kein neuer Ende-zu-Ende-Nachweis.
- Die 131-Tage-Konstante bildet den geprüften bestehenden RPC-Vertrag ab. Wird dieser Vertrag später strenger geändert, muss die Regression mitangepasst werden; weitere Netzausfälle lassen sich grundsätzlich nicht ausschließen.
- Bereits im Code vorhandene Unterschiede der öffentlichen Schilder-Preisverzweigung für Mülheim gegenüber Bonn/Krefeld wurden nicht als Ursache dieser Belegungsstörung festgestellt und hier nicht geändert; die tatsächliche 180-Tage-Warenkorbübernahme in Mülheim wurde erfolgreich geprüft.

**Abnahme:** GO für die konkrete Kalenderkorrektur im geprüften Vorschaustand; Veröffentlichung durch den Eigentümer weiterhin erforderlich. Keine pauschale Zusage für alle Buchungs-/Zahlungsabläufe.