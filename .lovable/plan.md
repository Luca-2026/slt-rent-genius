# Paket 2A – Kontenidentität, historische Sicherheitsprüfung, Kulanz, Rollback, Phase 1

Stand 29.11.2026 10:40 UTC. Nur lesende Untersuchung; dieser Bericht ändert nichts.

## 0. Wichtige Klarstellung (Widerspruch zum Auftrag)

Phase 1 ist bereits live. Nach „Leg los – Freigabe erteilt“ wurde sie heute um 10:30:37 UTC angewendet (Datei `drizzle/migrations/0215_paket2a_phase1_permission_foundation.sql`, Hash 757b2cd87ea4, Commits a496c4f4…f838ee4f, AGENTS.md ergänzt). Sie ist nur ergänzend: 6 neue Tabellen und Backfill. Keine bestehende Policy, Funktion oder Rolle wurde geändert, und nichts setzt die neuen Tabellen durch. Der Auftrag „Phase 1 nur planen“ ist damit überholt. Abschnitt 5 beschreibt deshalb die Abweichungen der Live-Version vom jetzt konkretisierten Soll und den Rückbau.

## 1. Identität der beiden Konten (minimiert, privat)

| Fall | Kennung | Befund |
|---|---|---|
| Admin ohne aktives Profil | user_id e35753b4…, Domain slt-rental.de | Admin-Rolle seit 07.02.2026, kein Mitarbeiterprofil, letzte Anmeldung 08.03.2026. Laut Auftraggeber Testaccount, als Test markiert |
| Standortmitarbeiter ohne Standort | user_id 8bce308b…, Initialen A. S., Domain slt-rental.de | Rolle seit 16.08.2026, letzte Anmeldung 22.09.2026, laut Auftraggeber standortübergreifend |

Risiko: Der Testaccount hat volle Admin-Rechte im echten Betrieb und ist seit über 8 Monaten nicht genutzt. Empfehlung zur Auftraggeberentscheidung: Rolle entziehen oder Passwort-/MFA-Prüfung. Keine Änderung erfolgt.

## 2. Historische Sicherheitsprüfung – Ergebnis

### 0214-Verwechslung aufgelöst
- Sperrfix: `drizzle/migrations/0214_restrict_stock_email_queue_helpers_to_server.sql`, Commit f7737904, live angewendet 29.11.2026 10:06:10 UTC (Hash 94abb827df8e stimmt mit der Datei überein).
- `docs/prepared/0214_managed_article_url_history.sql` ist eine andere, weiterhin inaktive Datei.
- Drizzle 0213 (Hash 7161a6ac4145, 28.11. 15:42) ist der Verfügbarkeits-Hotfix, nicht die Finanz-0213 (weiterhin inaktiv).

### Expositionszeitraum (frühester Beleg im Repository)
| Funktion | offen ab | bis |
|---|---|---|
| adjust_product_stock, adjust_product_stock_delta | 22.09.2026 (Commit 7a73b912) | 29.11.2026 10:06 UTC |
| get_user_email | spätestens 24.07.2026 | 29.11.2026 10:06 UTC |
| enqueue_email, read_email_batch, move_to_dlq | 09.11.2026 | 29.11.2026 10:06 UTC |
| delete_email | nie für anon/authenticated ausführbar | – |

### Logquellen und Aufbewahrung (gemessen)
| Quelle | ältester Eintrag | deckt Exposition ab |
|---|---|---|
| API-/Edge-Zugriffslogs | ca. 10 Minuten zurück (rollierend) | nein |
| PostgREST-, Datenbank-, Verbindungslogs | ca. 10 Minuten zurück | nein |
| Anmeldelogs | keine Einträge abrufbar | nein |
| Admin-Audit | 24.07.2026 | nur Admin-Artikeländerungen, keine Bestandsmengen |
| Mailversandprotokoll | 09.11.2026 | teilweise |
| Mailwarteschlange (aktiv/Archiv/Fehler) | 09.11.2026 | teilweise |

### Indikatoren (nur Zählwerte)
- Mail: aktive Warteschlangen und Archive leer; 2 Einträge in der Fehlerablage, und genau diese 2 Fehlschläge stehen auch im Versandprotokoll (4 Nachrichten-IDs). Konsistent, kein Hinweis auf eingeschleuste oder verschobene Nachrichten. Gelesene und gelöschte Nachrichten hinterlassen jedoch keine Spur.
- E-Mail-Abfrage: Es gibt keine Quelle, die Aufrufe festhält.
- Bestand: Es gibt keine Bestandshistorie. Manipulation ist nur durch einen kaufmännischen Abgleich mit dem Ist-Bestand der Standorte erkennbar.

### Bewertung
- Kein Verdachtsindikator gefunden.
- Ein Missbrauch im Expositionszeitraum ist nicht ausschließbar, weil die Zugriffslogs den Zeitraum nicht abdecken. Das ist kein Entlastungsbeweis.
- DSGVO: Mögliche, nicht nachweisbare Abfrage von E-Mail-Adressen. Empfehlung: an die Verantwortlichen zur dokumentierten Art.-33/34-Prüfung eskalieren. Wir melden nicht selbst.

### Beweissicherung
Gesichert sind nur die oben genannten Zeitstempel, Hashes und Zählwerte. Ein Export der Logrohdaten ist nicht möglich: Die Logs sind älter als die Aufbewahrung, also schon verloren.

### Nächste Handlungen (Freigabe nötig)
1. Bestandsabgleich je Standort (zählen, keine Datenänderung).
2. Eskalation an die Datenschutzverantwortlichen mit diesem Abschnitt.
3. Optional als spätere Erweiterung: dauerhafte, aggregierte Protokollierung sicherheitsrelevanter Aufrufe.

## 3. Kulanzregel (neu konkretisiert)

- Grenze: 100 € je tatsächlichem wirtschaftlichem Vorgang (Auftrag bzw. Reklamationsfall) für die Niederlassungsleitung; darüber entscheidet ein Admin.
- Keine rollierende 30-Tage-Grenze. **Widerspruch:** Der vorige Plan sah 30 Tage vor; das wird ersetzt.
- Aufteilungsschutz: Die Summe aller Kulanzbuchungen je Vorgangsschlüssel wird serverseitig unter Sperre der Vorgangszeile geprüft, sodass parallele Anfragen serialisiert werden. Ein Idempotenzschlüssel je Anfrage verhindert Doppelungen. Jede Buchung wird im Audit festgehalten.
- Berechtigte Erstattungen laufen über ein getrenntes Recht und werden nie auf die Grenze angerechnet.

## 4. Rollback-Konzept und Prioritäten

- Prioritätsregel: 1. Profil inaktiv oder Konto gesperrt → alles verweigert. 2. Individuelles Deny (passender Scope oder global). 3. Admin-only-Recht nur für admin bzw. superadmin. 4. Individuelles Allow mit Scope und Betrag. 5. Rollenrecht. 6. Sonst Verweigerung.
- Scope: Ein Standortrecht verlangt eine Standortzuweisung, kein Standort heißt kein Recht. Ein Kassenrecht wird über `cash_register_for_location` abgebildet (Mülheim → Krefeld).
- Rollback setzt nur Schema und Code zurück, nie Daten aus Widerrufen. Entzogene Rechte, Denies und Audit bleiben erhalten. Vor jedem Rückbau wird `permission_audit_log` gesichert, und die alten Funktions-Hashes werden archiviert.
- Matrix-Quellen: `docs/paket2a-inventory/policies.csv` (257 Policies), `definer_functions.csv`, `edge_functions.csv`, `staff_pages.csv`, `storage_paths.txt`. Die vollständige Soll-Matrix je Aktion wird in Phase 2 als Tabelle permission_key → Policy/RPC/Edge/UI geführt. Sie fehlt noch und ist ein Blocker für Phase 2.

## 5. Phase 1 – Live-Stand vs. Soll

| Punkt | Live | Soll | Maßnahme |
|---|---|---|---|
| Kulanz | Betragsgrenze 100 € ohne Vorgangsbezug | je Vorgang, mit Aufteilungsschutz | erst in Phase 3 durchgesetzt; keine Durchsetzung live, daher kein Risiko |
| Superadmin | nicht vorhanden | eigene Rolle | Phase 2 |
| Testaccount | markiert, Admin aktiv | Auftraggeberentscheidung | offen |
| Diff alt/neu | 0, keine Durchsetzung | – | erfüllt |
| Rückbau | neue Tabellen/Trigger entfernbar | Audit vorher sichern | vorbereitet, nicht ausgeführt |

Nicht getestet: keine automatisierten Tests für die Phase-1-Tabellen, kein Browsertest. Geprüft sind nur Zählwerte per Abfrage.

## 6. GO/NO-GO

- Phase 1: GO, bereits live. Sie bleibt ohne Wirkung auf bestehende Rechte. Eine nachträgliche Bestätigung durch dich wird erbeten.
- Phase 2 (Durchsetzung): NO-GO, bis die Soll-Matrix je Aktion fertig ist, über den Testaccount entschieden ist und der Heimatstandort für A. S. festgelegt ist.
- Sicherheitsbefund: Kein Indikator gefunden, nicht ausschließbar. NO-GO für einen Abschluss als „unbedenklich“; Eskalation an die Datenschutzverantwortlichen und Bestandsabgleich empfohlen.
