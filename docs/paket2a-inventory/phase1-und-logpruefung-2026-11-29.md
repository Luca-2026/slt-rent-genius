# Paket 2A – Phase 1 und historische Logprüfung (29.11.2026)

## Phase 1 – angewendet (rein ergänzend)
Migration `drizzle/migrations/0215_paket2a_phase1_permission_foundation.sql` (nicht die vorbereitete Verfügbarkeitsdatei `docs/prepared/0215_*`).
- Neue Tabellen: permission_catalog (27 Rechte), role_permission_grants (48), staff_location_assignments (7 Zeilen, 5 Nutzer), permission_overrides (leer, Deny vor Allow), staff_account_flags (1 Testkonto), permission_audit_log (append-only, 56 Backfill-Einträge).
- Rollengrenzen: Kulanz NL 100 €, Kreditlimit NL 2.000 €; return.without_protocol keiner Rolle zugewiesen (Superadmin folgt in Phase 2).
- Profil ohne Standort: ausdrücklich Krefeld/Mülheim/Bonn, kein Heimatstandort. Admin-Testaccount markiert.
- Lesen: Katalog/Rollenrechte für Mitarbeiter, eigene Zuweisungen/Overrides für den Nutzer, Rest nur Admin. Schreiben nur serverseitig.
- Gate „Diff alt/neu = 0“: erfüllt, da keine bestehende Policy, Funktion oder Rolle geändert wurde und nichts die neuen Tabellen zur Durchsetzung liest. Alle 5 aktiven Profile haben Zuweisungen; 0 Nicht-Admin-Rollen ohne Standort.
- Rollback: neue Tabellen/Trigger entfernen; keine bestehenden Rechte betroffen.

## Historische Prüfung der 7 gesperrten Funktionen – Ergebnis
| Funktion | Exposition seit (frühester Beleg) | bis |
|---|---|---|
| adjust_product_stock, adjust_product_stock_delta | Migration 0004 (Repo 2026-09-22) | 29.11.2026 |
| get_user_email | spätestens 24.07.2026 | 29.11.2026 |
| enqueue_email, read_email_batch, move_to_dlq | 09.11.2026 | 29.11.2026 |
| delete_email | nie für anon/authenticated ausführbar | – |

Logquellen und Aufbewahrung (gemessen, nicht angenommen): API-, PostgREST-, Datenbank- und Verbindungslogs reichen nur bis 29.11.2026 ca. 10:20 UTC zurück, also erst nach der Sperre. Darin 0 Aufrufe der Funktionen.
Ergebnis: **Für den gesamten Expositionszeitraum ist ein Aufruf weder nachweisbar noch ausschließbar.** Fehlende Logs belegen keinen fehlenden Missbrauch.

Indirekte Indikatoren (nur Zählwerte, keine Rohdaten):
- Mailversandprotokoll: 10 Einträge seit 09.11.2026, 2 fehlgeschlagen. Ohne Queue-Historie ist nicht zu erkennen, ob Einträge gelesen oder gelöscht wurden.
- Admin-Audit seit 24.07.2026: 399 Produkteinträge. Er protokolliert nur Admin-Änderungen an Artikelfeldern, nicht die Bestandsmenge – direkte Bestandsaufrufe wären dort nicht sichtbar.
- Preis-Migrationslog: 74 Einträge, ohne Bezug zu Bestand.

## Empfohlene Folgeschritte (keine automatische Ausführung)
1. Bestandsplausibilisierung: aktuelle CMS-Mengen je Standort gegen den letzten bekannten Soll-Bestand durch die Standorte prüfen lassen (kaufmännisch, ohne Datenänderung).
2. DSGVO: Ein Zugriff auf E-Mail-Adressen von Mitarbeitern/Kunden über get_user_email ist technisch möglich gewesen, aber nicht nachweisbar. Die Verantwortlichen sollten dokumentiert entscheiden, ob dies eine meldepflichtige Verletzung ist (Art. 33: Risikoabwägung; ohne Hinweis auf tatsächlichen Abfluss ist eine Dokumentation im internen Verzeichnis üblich). Die Frist von 72 Stunden würde ab Kenntnis eines konkreten Hinweises laufen.
3. Künftig: Aufbewahrung ist kurz – ein wöchentlicher aggregierter Export sicherheitsrelevanter RPC-Aufrufe wäre eine eigene, freizugebende Erweiterung.
