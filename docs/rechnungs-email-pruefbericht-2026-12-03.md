# Rechnungs-E-Mail: Ursachen- und Prüfbericht

Stand: 03.12.2026. **Ursache bestätigt; Korrektur nach ausdrücklicher Aktivierungsfreigabe live aktiviert und erneut isoliert geprüft. Keine echten E-Mails versendet.**

## Exakte Ursache
Der interne Rechnungsversand für Miet- und Verkaufsanfragen verwendet ausschließlich `inquiry.customer_email`. Er liest die beim B2B-Profil hinterlegte `billing_email` überhaupt nicht. Beim erneuten Versand verwendet er ebenso ausschließlich `inquiry_invoices.customer_email`. Das ist ein Fehler in der Empfängerwahl, keine fehlende Kundenangabe und kein Bedienfehler.

Der separate ursprüngliche B2B-Portal-Rechnungsweg berücksichtigt `billing_email` bereits richtig. Deshalb war die Regel nicht konsistent zwischen den unterschiedlichen Rechnungswegen umgesetzt. Rechnungskorrekturen aus Anfragen enthalten dieselbe falsche Empfängerwahl und sind in der vorbereiteten Korrektur mit abgedeckt.

## Lesende Belege
- Verkaufsrechnung **RE-V-2026-12-0001**, erstellt 03.12.2026 um 11:00 UTC: als versendet markiert; Rechnungsdatensatz enthält Kontaktadresse, obwohl aktuell eine abweichende Rechnungsadresse beim verknüpften B2B-Kunden steht.
- Mietrechnung **RE-M-2026-12-0003**, erstellt 01.12.2026 um 20:38 UTC: gleicher Befund.
- Im aktuellen Bestand: **8 Miet- und 2 Verkaufsbelege**, als versendet markiert, deren gespeicherte Empfängeradresse von der aktuell hinterlegten Rechnungsadresse abweicht.

**Beleggrenze:** Diese Bestandszählung vergleicht die heutigen Kundenangaben. Sie beweist nicht, seit wann die jeweilige Rechnungsadresse hinterlegt ist, und ist kein Zustellnachweis des E-Mail-Anbieters. Die Identität „Luca“ wurde nicht anhand des Vornamens geraten. Die beiden aktuellen Belege passen zeitlich und sachlich zum gemeldeten Fehler; die eindeutige persönliche Zuordnung wurde nicht behauptet.

## Vorbereitete Korrektur
- Vorrang für die aktuelle Rechnungsadresse des explizit verknüpften B2B-Kunden, bei Miete und Verkauf.
- Auflösung ausschließlich über gespeicherte Profil-, Kundenakten- und Auftrags-IDs; kein unsicherer Abgleich anhand von Namen oder E-Mail-Adressen.
- Gilt für neue Rechnungen, Abschläge, Schluss- und Nachtragsrechnungen sowie erneuten Versand und Rechnungskorrekturen.
- Ohne hinterlegte Rechnungsadresse bleibt die bisherige Kontaktadresse erhalten.
- Bei Fehlern beim Lesen der Kundenverknüpfung oder widersprüchlicher Zuordnung wird nicht ersatzweise an die möglicherweise falsche Kontaktadresse versendet.
- Bestehende Rechnungs-PDFs, Beträge, Nummern und historische Kontaktangaben bleiben unverändert; nur das tatsächliche Versandziel wird neu bestimmt.
- Vorschauen versenden weiterhin keine E-Mails und benötigen keine zusätzliche Empfängerabfrage.

## Prüfungen
| Prüfung | Ergebnis | Exitcode |
|---|---:|---:|
| Empfänger-Regressionsprüfungen | 14/14 | 0 |
| Rechnungs-Vorschau, Kundenreferenzen, Zahlungsbedingungen | 28/28 | 0 |
| Isolierte tatsächliche Versandfunktionen: Miet-/Verkaufsrechnung und -korrektur, jeweils Erfolg und Lesefehler | 8/8 | 0 |
| Deno-Prüfung beider vorbereiteter Versandfunktionen im vollständigen temporären Funktionsspiegel | 2/2 | 0 |
| Automatischer Vorschau-Build | build OK | laut Vorschauprotokoll |

Die acht Funktionsprüfungen führen den erneuten Versand mit künstlichen Kundendaten bis zum abgefangenen E-Mail-Aufruf aus und prüfen den Empfänger. Bei simuliertem Lesefehler erfolgen weder Versand noch Datenänderung. Alle externen Laufzeit-Netzaufrufe außer dem abgefangenen E-Mail-Aufruf sind im Test gesperrt.

**Nicht durchgeführt:** tatsächlicher Versand an Kunden; komplette Neuausstellung einer Rechnung über ein angemeldetes Mitarbeiterkonto; Live-Aktivierung. Die Neuausstellung verwendet denselben getesteten Empfängerhelfer, wurde aber nicht vollständig mit Rechnungserzeugung/PDF/Speicherung durchlaufen. Keine vollständige Live-Abnahme behauptet.

## Aktivierung und Bestand
Die Aktivierung wurde am 03.12.2026 ausdrücklich freigegeben. Unmittelbar vorher wurden die beiden bisherigen Funktionsquellen als Rollback unter `/tmp/invoice-email-activation-2026-12-03/rollback/` mit SHA-256-Manifest gesichert; zusätzlich bleiben sie im Ausgangscommit `e85b22ca` nachvollziehbar. Die aktivierten beiden Einstiegspunkte und der neue gemeinsame Helfer wurden byteweise mit den zuvor getesteten vorbereiteten Quellen verglichen.

Danach bestanden erneut **42/42 Regeltests**, **2/2 Deno-Prüfungen** und **8/8 isolierte tatsächliche Handlerprüfungen** (jeweils Exitcode 0). Die isolierten Prüfungen blockieren sämtliche externen Netzaufrufe außer dem abgefangenen, künstlichen E-Mail-Aufruf. Anschließend wurden `send-inquiry-invoice` und `send-inquiry-credit-note` erfolgreich deployed. Übermittelte Quell-Hashes: `e33aae2415f5414cc611d375cb3d0896e37d6bf524ef9952f8a4973ad7dfdd23` beziehungsweise `8244ed840eb738a9b12781545df668ea54bfa10a2489889d4b59267e8b5b240e`. Zwei Live-Anfragen mit ausdrücklich ungültiger Anmeldung wurden jeweils mit HTTP 401 `Unauthorized` beantwortet; dadurch sind beide bereitgestellten Funktionen erreichbar, ohne einen Versand oder eine Datenänderung auszulösen.

Es wurden keine Kundendatensätze oder Rechnungen geändert, keine bestehenden Rechnungen erneut versendet und keine echten E-Mails versendet. Ein nachträglicher Versand betroffener Rechnungen ist eine separate Aktion. Nicht durchgeführt wurde eine komplette Neuausstellung über ein angemeldetes Mitarbeiterkonto; die Empfängerwahl selbst ist durch die aktivierten Quellen und isolierten Handlerprüfungen belegt.
