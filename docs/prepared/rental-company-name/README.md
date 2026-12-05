# Firmenname im Mietanfrageabschluss – 05.12.2026

## Ursache
Im Kontaktformular des normalen Mietanfrage-Warenkorbs fehlte der Firmenname. Der Versandhandler hatte ebenfalls kein Firmenfeld im Warenkorb-Schema; ein bloß zusätzlich gesendetes Feld wäre durch die Schema-Auswertung entfernt worden. Die bestehende Datenbankspalte `rental_inquiries.company_name` wurde lesend bestätigt.

## Umsetzung
- Geschäftskunden sehen ein optionales Firmenfeld vor dem Ansprechpartner. Keine zusätzliche Pflichtfeldregel eingeführt.
- Kontaktentwurf behält das Feld bei Rücknavigation innerhalb der unveränderten Warenkorbfrist.
- Privatkunden übermitteln keinen zuvor eingegebenen Firmennamen.
- Vorbereiteter Versandhandler akzeptiert maximal 200 Zeichen, speichert den Namen getrennt vom Ansprechpartner und zeigt ihn HTML-escaped in der internen Anfrage-E-Mail.
- Vorbereiteter inquiry-store übernimmt das bestehende company_name-Feld nur, wenn explizit mitgegeben; andere Aufrufer bleiben unverändert.

## Prüfungen
- 17/17 Tests in fünf Dateien, Exit 0: zwei neue Formularabläufe, isolierter Handler mit Geschäfts-/Privatkunden, bestehende Kontakt- und Schilder-Warenkorbtests.
- Tablet 820×1180 und Smartphone 390×844: Formular ausgefüllt, Firma separat übermittelt, Anfrageversand abgefangen. Keine echten Anfragen oder E-Mails. Serverpersistenz nur mit isolierten Test-Doubles geprüft, nicht mit produktiven Schreibvorgängen.
- Deno-Prüfung des vorbereiteten Handlers in vollständiger temporärer Funktionskopie: Exit 0.
- Preview-Build: build OK.

## Aktivierungsgrenze
Die serverseitige Übernahme wurde am 05.12.2026 nach Lucas ausdrücklicher Antwort „Ja, aktivieren“ aktiviert. Beide Quellen wurden exakt aus der Vorbereitung übernommen. Die vorherigen Fassungen liegen unter `rollback/`; ein Rückbau erfordert deren Übernahme und erneutes Deployment von `send-inquiry-email`.

## Aktivierungsnachweis
- 22/22 Tests in vier Dateien bestanden, einschließlich aktivem Versandhandler und tatsächlichem inquiry-store-Insert mit vollständig abgefangenen externen Abhängigkeiten. Firmenname und Ansprechpartner bleiben getrennt; Privatkunden speichern keinen Firmennamen; alte Store-Aufrufer ohne Firmenfeld bleiben unverändert.
- `deno check supabase/functions/send-inquiry-email/index.ts`: Exit 0.
- Aktive Quellen stimmen bytegenau mit der Vorbereitung überein: Handler SHA-256 `d05e61c7ed1a9d33b043d308f851b33f5fed17757e39fca485ce0d3990205dd8`, Store SHA-256 `4da22a88282c125de5b5446b981d269a8ec0af4f5b956d07cf80ebf07afda189`.
- Deployment von `send-inquiry-email` erfolgreich; gemeldeter Deployment-Quellhash einschließlich Dateien/Einstellungen: `2a46781367b965f6f1b95f47df695359917783d7be69450579cb5fcf8d794c8b` (kein separater Live-Quellhashabruf).
- Sicherer Live-GET liefert erwartetes HTTP 405 mit „Ungültige Anfrage“ vor Speicherung oder Versand. Keine echten Anfragen angelegt, keine E-Mails versendet; produktive Persistenz bewusst nicht mit einem Schreibvorgang geprüft.
- Preview-Build: build OK. Kein Website-Publish ausgeführt; das neue Formular benötigt weiterhin eine separate Veröffentlichung.