# Paket 2A – Konsolidierter Architekturplan Rollen & Rechte

Stand 29.11.2026, nur Planung. Keine Implementierung, Konten-, Rechte- oder Produktivänderung.

## 1. Verbindliche Entscheidungen (konsolidiert)

| Bereich | Entscheidung |
|---|---|
| Standardrollen | `user_roles` bleibt Quelle der Standardprofile (admin, niederlassungsleiter, standort_mitarbeiter, buchhaltung, readonly, user) |
| Superadmin | Eigene Rolle, getrennt von Admin, ausschließlich Benedikt und Luca; nie aus Name/E-Mail abgeleitet |
| Erstattungen | Standortmitarbeiter erstatten nachgewiesene Ansprüche (Kaution, Miete, Gutschrift) vollständig, ohne Betragsgrenze/Managerfreigabe |
| Kulanz | Eigenständiges Zusatzrecht; NL standardmäßig bis einschließlich 100 € je Vorgang, darüber Admin; Schutz gegen Aufteilung; Audit. Ansprüche unberührt |
| Kreditlimit | NL am berechtigten Standort bis einschließlich 2.000 €, darüber Admin; Mitarbeiter beantragen; Kauf auf Rechnung gesondert geschützt |
| Buchhaltung | Standortübergreifend; Korrekturen nur als nachvollziehbare Korrekturbuchung; abgeschlossene Buchungen nie löschen |
| Nur-Lesen | Individuell freigegebene Seiten und Standorte; keinerlei Schreibrechte; sensible Finanzdaten separat geschützt |
| Standorte | Mehrere individuell zuweisbar, Heimatstandort getrennt; Krefeld/Mülheim gemeinsame Kasse, getrennte Autorisierung; Bonn separat |
| Zusatzrechte | B2B-Freischaltung (keine automatische Limiterhöhung), CMS-Pflege (Veröffentlichung nur Admin), Standortumsatz für Mitarbeiter optional, EK/Margen gesondert |
| Admin-only | Rechteverwaltung (keine Selbsteskalation), System-/Zahlungseinstellungen, endgültige Kundenlöschung, Publish |
| Sonderfall | Rückgabe ohne Protokoll nur Superadmin mit Pflichtbegründung und Audit |
| Finanz-Fail-closed | Bar-Storno-Erstattung bleibt gesperrt ohne Kassenjournal-/Periodennachweis; Bank-Storno-Kaution separater Pfad; 0213/0214 nicht aktivieren |

### Ausdrücklich dokumentierte Widersprüche

1. Kreditlimit: Auftrag 2A „Admin entscheidet“ ↔ bestehende Regel NL bis 2.000 €. Entschieden: NL-Grenze bleibt.
2. Superadmin: bisher `is_super_admin` als Admin-Alias ↔ neu eigene Rolle. Umstellung erst in Phase 2; bis dahin gilt der bestehende Prüfpfad unverändert.
3. Kulanz: bestehende Mitarbeiterrechte-Notiz „Kulanz separat“ ohne Grenze ↔ neu 100 € NL. Neu gilt; heutiger Code hat keine Kulanz-Summengrenze (in Phase 3 zu bauen, bis dahin keine Ausweitung).
4. Buchhaltung „Korrekturen“: heutige `can_edit_operations`-Pfade erlauben teils direkte Updates; Soll nur Korrekturbuchung. Kein stillschweigendes Lockern; Lücken werden in Phase 4 gesperrt.
5. Bezeichnung „Migration 0214“ für den Sicherheitsfix: 0214 ist die vorbereitete URL-History. Der Sperrfix vom 29.11. ist separat (`docs/paket2a-inventory/security-fix-2026-11-29.md`); 0214 bleibt inaktiv.

## 2. Verifizierte Zahlen (lesend, heute)

- 235 public-RLS-Policies, 22 Storage-Policies: bestätigt.
- „19 review-Regeln“: Die Inventur enthält 20 review-Zeilen, nämlich 19 public plus 1 Storage-Policy (Bewerbungsupload). Die frühere Zahl 19 zählte nur public.
- „5 unklare Edge Functions“: Nachprüfung ergibt 7 Kandidaten ohne automatisch erkannten Schutz; 2 davon sind bei Codeprüfung geschützt bzw. stillgelegt, 5 bleiben bewertungspflichtig (siehe 4).
- Konten: 1 aktives Profil ohne Standort (Rolle standort_mitarbeiter), 1 Rollennutzer ohne aktives Profil (Rolle admin). Bestätigt, keine Namen.

## 3. Die 20 review-Policies – Ist/Soll

| Gruppe | Policies | Ist | Soll | Risiko |
|---|---|---|---|---|
| Öffentlicher Katalog | b2b_managed_products, b2b_managed_product_location_prices, b2b_local_category_content, products, product_categories, new_machines, used_machines | anon/authenticated SELECT auf veröffentlicht/aktiv | bleibt öffentlich; Klasse „public_read“; Spaltenprüfung, dass keine EK-/internen Felder lesbar sind | mittel: Spalten wie interne Notizen über `select *` |
| Google-Bewertungen | google_reviews_cache | public SELECT true | bleibt öffentlich | gering |
| Feedback-Einreichung | customer_feedback INSERT | anon mit Feldbeschränkungen | bleibt; Abnahme: keine Gutschein-/Statusfelder setzbar | gering |
| Service-only Mail | email_send_log (3), email_send_state, email_unsubscribe_tokens (3), suppressed_emails (2) | Rolle public, Bedingung `auth.role()='service_role'` | wirksam service-only; Soll: Policies auf Rolle service_role umstellen, kein Recht für Mitarbeiter außer Admin-Lesen des Logs | gering (Bedingung greift), Wartbarkeit |
| Nummernkreis | credit_note_number_counters | service_role ALL | bleibt service-only | gering |
| Bewerbungsupload | storage.objects bewerbungen INSERT | public, Pfad-/Endungsfilter | bleibt; ergänzt Größen-/Ratenlimit prüfen; kein Lesen für anon | mittel: Spam/Speicherkosten |

Abnahme: Jede der 20 Policies hat eine Klasse, Test anon/authenticated/Mitarbeiter je Klasse, keine Policy ohne Klasse.

## 4. Edge Functions – Aufruferschutz

| Funktion | Befund (Code) | Soll | Risiko |
|---|---|---|---|
| auth-email-hook | Signaturprüfung `verifyWebhookRequest` | ok | – |
| preview-transactional-email | Bearer-Prüfung gegen Plattformschlüssel | ok | – |
| send-feedback-voucher | stillgelegt, antwortet ohne Aktion | ok, später löschen | – |
| send-purchase-inquiry | öffentlich, versendet Mail, kein Ratenlimit erkennbar | `check_public_rate_limit` + Pflichtfeldprüfung | mittel: Mail-Spam, Absenderruf |
| geo-address | öffentlich, ruft kostenpflichtige Kartendienste, kein Ratenlimit | Ratenlimit, Eingabelängen | mittel: Kosten |
| google-reviews | verify_jwt=false, Service-Rolle schreibt Cache, Parameter `verify` | Schreibpfad nur Cron/Admin, öffentlich nur Cache lesen | mittel: Kosten/Cachemanipulation |
| mcp | automatisch erzeugt, nur Standortdaten | ok, öffentlich lesend | gering |

Hinweis: Zählung „5“ = die drei mittleren Funde plus mcp und auth-email-hook vor Codeprüfung. Abnahme: anonymer Aufruf ohne Gültigkeit → 401/429, keine Mail/kein Fremdaufruf.

## 5. Inkonsistente Konten (nicht ändern)

| Fall | Ist | Soll | Abnahme |
|---|---|---|---|
| Aktives Standortprofil ohne Standort | erhält über `staff_any`-Policies Zugriff ohne Standortbezug | fail-closed: kein Standortzugriff bis Admin Standort zuweist | Testkonto ohne Standort sieht keine standortgebundenen Daten |
| Admin-Rolle ohne aktives Profil | Admin-Rechte über `user_roles` weiter wirksam | Entscheidung Admin: Profil anlegen oder Rolle entziehen; neue `authorize` verlangt aktives Profil | deaktiviertes Profil = keine Rechte, sofort |

## 6. Zielarchitektur

```text
user_roles (Standard) ─┐
role_definitions/custom ├─> authorize(user, permission, location?, amount?) ─> RLS / RPC / Edge / Storage
permission_overrides ──┤        Deny > Allow > Rolle; aktiv-Profil Pflicht
staff_locations ───────┘        Live je Request, kein Token-Cache
```

- Rechtekatalog mit Scope (global/standort/kasse) und optionaler Betragsgrenze (Kulanz 100 €, Kredit 2.000 €).
- Kulanz-Umgehungsschutz: Summe je Auftrag und Kunde über rollierende 30 Tage; zusätzlicher Vorgang über der Grenze → Admin.
- Audit append-only für jede Rechte-, Kulanz-, Kredit- und Korrekturentscheidung.
- Rollback setzt nie entzogene Rechte zurück.

## 7. Phasen mit GO/NO-GO

| Phase | Inhalt | Gate |
|---|---|---|
| 1 | Tabellen Katalog/Overrides/Standorte, Backfill aus heutigen Rollen, fail-closed bei Lücken | Diff alt/neu = 0 für alle bestehenden Konten außer dokumentierten Lücken |
| 2 | `authorize` + Superadmin-Rolle, Umstellung `is_super_admin` | Negativtests Selbsteskalation |
| 3 | Kulanz- und Kreditgrenzen, Buchhaltungs-Korrekturbuchung | Finanzinvarianten, Parallelität |
| 4 | Policies/RPC/Edge auf `authorize`, Edge-Ratenlimits | 235+22 Policies klassifiziert getestet |
| 5 | Admin-Oberfläche Rechteverwaltung, Nur-Lesen-Freigaben | Abnahme durch Benedikt/Luca |

## 8. Historische Sicherheitsprüfung (nur Plan)

Gegenstand: die sieben am 29.11. gesperrten Funktionen (Bestandsänderung, E-Mail-Abfrage, Mail-Queue-Helfer).

1. Logquellen ermitteln: Datenbank-Logs, API-Zugriffslogs (Pfad `/rest/v1/rpc/<name>`), Auth-Logs, Edge-Logs, `admin_audit_log`, `migration_price_log`, Bestands-Trigger, `email_send_log`.
2. Aufbewahrung je Quelle messen (ältester verfügbarer Zeitstempel), nicht annehmen.
3. Expositionszeitraum: Erstellung bzw. letzte Rechteänderung je Funktion (Migrationshistorie) bis Sperre 29.11.2026.
4. Indikatoren: RPC-Aufrufe mit anon/fremden Tokens; Bestandsänderungen ohne passenden Auftrag/CMS-Speicherung; Abfragen der E-Mail-Funktion außerhalb Serverpfaden; Queue-Löschungen/-Lesungen ohne Versandeintrag.
5. Korrelation: IP-Häufung, Zeitmuster, Abgleich Bestand vs. Aufträge und CMS-Historie.
6. Beweissicherung: Export nur aggregiert und gehasht, Ablage mit Prüfsumme, Zugriff Admin.
7. DSGVO: Hinweis auf Abfluss von E-Mail-Adressen → Meldeprüfung innerhalb 72 Stunden durch Verantwortliche; Bestandsmanipulation → kaufmännische Prüfung.
8. Grenzen: fehlende oder abgelaufene Logs belegen keinen fehlenden Missbrauch; Bericht nennt nur „nicht nachweisbar“ für Zeiträume ohne Logs.
9. Durchführung erst nach separater Freigabe; Bericht ohne personenbezogene Rohdaten.

## 9. Abschluss

- Architektur: GO zur menschlichen Freigabe (alle Fachentscheidungen vorhanden, Widersprüche dokumentiert).
- Implementierung: NO-GO bis (a) Entscheidung zu den zwei inkonsistenten Konten, (b) Freigabe Phase 1, (c) Freigabe der historischen Prüfung, da deren Ergebnis Phase-4-Prioritäten beeinflussen kann.
- Offene Blocker: Kontenentscheidung; Ratenlimits drei öffentlicher Funktionen; Spaltenprüfung öffentlicher Katalogtabellen.
- Aufwand: grob 5 Phasen; Credits nicht belastbar schätzbar.

## Technische Details

Nachweise: `docs/paket2a-inventory/policies.csv` (Klasse review, Zeilen 45–232, 247), `edge_functions.csv`, `supabase/config.toml` (verify_jwt=false für auth-email-hook, google-reviews, preview-transactional-email), Live-Abfrage `pg_policies` 235/22, `user_roles`↔`staff_profiles`.

## Nachtrag 29.11.2026 – Entscheidung Admin-Konto ohne Profil

Auftraggeber: Konto ist ein Testaccount. Es bleibt unverändert bestehen (keine Kontenänderung).
Soll für Phase 1: als Testkonto kennzeichnen; die Admin-Rechte bleiben wirksam, solange nicht anders entschieden. Risiko: Testkonto mit vollen Admin-Rechten auf der produktiven Instanz. Abnahme: Testkonto ist in Rechteverwaltung und Audit eindeutig als Test gekennzeichnet; Testvorgänge laufen über die bestehende Testkunden-/Testrechnungsneutralisierung.

## Nachtrag 29.11.2026 – Entscheidung Profil ohne Standort

Auftraggeber: Das aktive Standortmitarbeiterprofil ohne Standort soll standortübergreifend arbeiten. Keine Kontenänderung jetzt.
Soll für Phase 1: Im Backfill werden alle drei Standorte (Krefeld, Mülheim an der Ruhr, Bonn) ausdrücklich zugewiesen. „Kein Standort“ bedeutet nie automatisch „alle“. Der Heimatstandort bleibt offen, bis er festgelegt ist. Die Fail-closed-Regel für künftige Profile ohne Standort bleibt bestehen.
Abnahme: Nach dem Backfill hat das Profil drei ausdrückliche Standortzuweisungen. Ein neues Testprofil ohne Zuweisung sieht keine standortgebundenen Daten.
