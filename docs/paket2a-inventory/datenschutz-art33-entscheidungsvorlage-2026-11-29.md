# Entscheidungsvorlage Art. 33/34 DSGVO – Exposition privilegierter Datenbankfunktionen

Zur Entscheidung durch die Verantwortlichen (Geschäftsführung / Datenschutz). Keine externe Meldung, kein Export erfolgt.

## Sachverhalt
- Sieben Datenbankfunktionen waren über die öffentliche Schnittstelle ausführbar (Sperre: `drizzle/migrations/0214_restrict_stock_email_queue_helpers_to_server.sql`, Commit f7737904, live 29.11.2026 10:06:10 UTC).
- Kenntnis des Befunds: 29.11.2026, im Rahmen der Inventur Paket 2A, vor der Sperre.
- Exposition: get_user_email spätestens ab 24.07.2026; Bestandsfunktionen ab 22.09.2026; Mail-Warteschlange ab 09.11.2026; delete_email nie öffentlich.

## Betroffene Datenkategorien (belegbar)
- E-Mail-Adressen registrierter Nutzerkonten (Mitarbeiter, B2B-Portal-Kunden), abrufbar je bekannter Nutzer-ID. Eine Nutzer-ID ist nicht öffentlich, aber in einzelnen Antworten enthalten. Anzahl der Konten im Bericht nicht genannt, ermittelbar.
- Inhalte der Mail-Warteschlange seit 09.11.2026 (transaktionale Mails, ggf. Empfängeradresse und Inhalt). Aktuell 0 offene Einträge, 2 in der Fehlerablage, deckungsgleich mit dem Versandprotokoll.
- Bestandsmengen (keine personenbezogenen Daten).

## Nachweislage
- Zugriffslogs der Schnittstelle und Datenbank reichen nur rund 10 Minuten zurück, decken die Exposition also nicht ab. Anmeldelogs sind nicht abrufbar.
- Kein Verdachtsindikator gefunden, aber ein Zugriff ist **nicht ausschließbar**. Fehlende Logs sind keine Entlastung.

## Bewertungshinweise
- Art. 33: Die Meldung an die Aufsicht ist binnen 72 Stunden ab Kenntnis einer Verletzung erforderlich, außer wenn die Verletzung voraussichtlich nicht zu einem Risiko führt. Ob ein Verletzungsfall vorliegt und ab wann die Frist läuft, entscheiden die Verantwortlichen. Vorsorglich gilt als Bezugspunkt der Kenntniszeitpunkt 29.11.2026.
- Risikofaktoren dafür: E-Mail-Adressen ermöglichen Phishing, die Exposition lief über Monate, und es gibt keine Nachweisbarkeit.
- Risikofaktoren dagegen: Für einen Abruf war eine Nutzer-ID nötig, es gibt kein Massen-Enumerationsmerkmal, und die Daten sind wenig sensibel.
- Art. 34 (Benachrichtigung Betroffener): nur bei voraussichtlich hohem Risiko.
- Unabhängig vom Ergebnis: Dokumentation im internen Verletzungsverzeichnis (Art. 33 Abs. 5).

## Zu entscheiden
1. Meldung ja/nein, Begründung, Datum, Entscheider.
2. Benachrichtigung Betroffener ja/nein.
3. Ergebnis des physischen Bestandsabgleichs einbeziehen (Zähllisten unter `bestandsabgleich/`).
