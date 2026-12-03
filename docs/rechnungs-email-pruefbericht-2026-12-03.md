# Rechnungs-E-Mail: Ursachen- und Prüfbericht

Stand: 03.12.2026. **Ursache bestätigt; Korrektur vorbereitet und isoliert geprüft, noch nicht live aktiviert.**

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
Die Korrektur liegt unter `docs/prepared/invoice-email-routing/`, außerhalb automatisch deployter Funktionen. Sie wartet auf ausdrückliche Aktivierungsfreigabe. Es wurde weder veröffentlicht noch eine Funktion deployed, kein Kundendatensatz geändert und keine echte E-Mail versendet. Bestehende Rechnungen wurden nicht erneut versendet.

Bei Aktivierung: unmittelbar vorher aktuelle Originalquellen als Rollback sichern und mit den vorbereiteten Quellen abgleichen; nur die beiden betroffenen Versandfunktionen und den Helfer aktivieren. Danach den freigegebenen Versandablauf ohne neue Buchungen prüfen. Ein nachträglicher Versand betroffener Rechnungen ist eine separate Aktion, kein automatischer Bestandteil des Fixes.
