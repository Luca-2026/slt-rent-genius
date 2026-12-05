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
Nur das Formular ist im App-Quellcode geändert. Die beiden serverseitigen Quellen bleiben hier vorbereitet, bis eine ausdrückliche Freigabe vorliegt; vorher wird der Firmenname beim bestehenden Live-Versand noch nicht übernommen. Kein Deployment und kein Publish ausgeführt. Nach Freigabe beide Quellen exakt übernehmen, erneut prüfen und `send-inquiry-email` deployen. Formular danach separat veröffentlichen.