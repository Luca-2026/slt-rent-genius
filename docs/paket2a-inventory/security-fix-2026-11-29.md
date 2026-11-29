# Freigegebene Sicherheitskorrektur – 29.11.2026

## Umfang und Ergebnis

Die ausdrückliche Freigabe „Ja, sofort sperren“ betrifft direkte Nichtserver-Aufrufe von Bestandsänderung, Nutzer-E-Mail-Abfrage und Mailwarteschlange. Nur EXECUTE-ACLs geändert, keine Funktionskörper, Rollen oder Geschäftsdaten. Kein Edge-Deployment, kein Publish, kein Mail-/Zahlungs-/Buchungsaufruf.

Angewendet: `drizzle/migrations/0214_restrict_stock_email_queue_helpers_to_server.sql`. Diese automatisch nummerierte ACL-Migration ist **nicht** die weiterhin inaktive URL-History-Datei `docs/prepared/0214_managed_article_url_history.sql`. Die vorbereitete Finanzmigration wurde ebenfalls nicht angewendet.

| Funktion | Live vorher anon/authenticated | Live nachher anon/authenticated | service_role nachher | unveränderter Funktionshash (MD5) |
|---|---|---|---|---|
| adjust_product_stock(text,text,integer) | ja/ja | nein/nein | ja | 45c7a91902996ea3f4fb00ddc604a7eb |
| adjust_product_stock_delta(text,text,integer) | ja/ja | nein/nein | ja | 427d599bf4c58c6812b98f17712286f6 |
| get_user_email(uuid) | ja/ja | nein/nein | ja | f0f69e204f4a07edc517e2bb45a75e7f |
| enqueue_email(text,jsonb) | ja/ja | nein/nein | ja | 53705ac45a1c0df25a115e6c54bdda23 |
| read_email_batch(text,integer,integer) | ja/ja | nein/nein | ja | c5bec084c6e89585ef17bf9a4ad2c434 |
| move_to_dlq(text,text,bigint,jsonb) | ja/ja | nein/nein | ja | 50a0c37d0e0eba114187f6fece447aa4 |
| delete_email(text,bigint) | nein/nein | nein/nein | ja | bfe58e57523d3a567dd57893d77a6850 |

PUBLIC-EXECUTE wurde ebenfalls entzogen: eine bloße Sperre von anon/authenticated würde die über PUBLIC geerbte Berechtigung nicht entfernen. Funktionsbesitzer und bestehende interne Serverberechtigungen bleiben erhalten.

## Kompatibilitätsnachweise

- Quelltextsuche: kein Frontend-Aufruf dieser sieben Funktionen; `process-email-queue` ruft read_email_batch, move_to_dlq und delete_email mit Serverclient auf.
- Live-Katalog: alle sieben gefundenen internen SQL-Aufrufer sind SECURITY DEFINER mit Besitzer postgres: apply_material_transfer_stock, approve_onsite_b2b_profile, audit_row_change, change_rental_inquiry_location, log_admin_login, stamp_inquiry_payments und sync_inventory_damage. Owner-Zugriff auf die Hilfsfunktionen bleibt bestehen.
- 21 neue PGlite-Tests: für jede der sieben Signaturen anon/authenticated mit SQLSTATE 42501 abgewiesen; service_role führt isolierten Dummy-Körper erfolgreich aus. Kein Aufruf produktiver Funktionen.
- Gesamte vorhandene Sicherheitskonfiguration: 30/30 Tests bestanden. Erstversuch mit Standardkonfiguration scheiterte am Browser-Setup im Node-Test; passende bestehende Sicherheitskonfiguration verwendet.
- Nach Anwendung: Live has_function_privilege für alle sieben Signaturen nein/nein/ja, Funktionsdefinitionen vorher/nachher hashgleich; Vorschauprotokoll zuletzt build OK.
- Nicht getestet: echter produktiver Geschäftsablauf/Mailversand; bewusst keine Schreibtests in Produktion. Keine umfassende neue Sicherheitsfreigabe über diesen eng begrenzten Befund hinaus.

## Rücknahme

Keine automatische Wiederherstellung der unsicheren PUBLIC-/Client-Grants. Bei einem tatsächlich nachgewiesenen fehlenden internen Aufrufer dessen geschützten Serverpfad gezielt korrigieren; der direkte Nichtserver-Zugriff bleibt gesperrt. Funktionskörper und Daten benötigen keine Rücknahme, da unverändert.

## Bestätigte Planentscheidungen (nicht implementiert)

NL-Kreditlimitfreigabe bis einschließlich 2.000 € am berechtigten Standort bleibt. Superadmin wird getrennt von normalen Admins geplant, nur Benedikt und Luca; sichere Nutzer-ID-Zuordnung vor späterem Backfill. Keine Rolle oder Nutzerzuweisung jetzt geändert. Archivierter Architekturplan entsprechend punktuell aktualisiert.