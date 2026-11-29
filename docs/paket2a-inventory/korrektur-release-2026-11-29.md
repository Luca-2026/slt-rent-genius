# Paket 2A – Korrektur- und Release-Abnahme (29.11.2026)

Ausgang fa8367af. Kein Publish.

## Befunde und Fixes
| # | Befund (live belegt) | Fix |
|---|---|---|
| 1 | Die Phase-1-Tabellen hatten über Default-Privilegien ALL inkl. TRUNCATE für anon/authenticated/service_role. TRUNCATE umgeht RLS und den Audit-Trigger. | `drizzle/migrations/0216_paket2a_phase1_hardening.sql`: alles entzogen; authenticated nur SELECT (RLS), service_role ohne TRUNCATE und auf dem Audit nur SELECT/INSERT; TRUNCATE-Sperrtrigger auf 6 Tabellen; Audit auch für permission_catalog und user_roles; db_role-Spalte; search_path pg_catalog,public; Betragslimits ≥ 0; ein aktiver Override je Nutzer/Recht/Wirkung/Standort |
| 1b | Der Backfill in 0215 vergab pauschal 3 Standorte | Historische Datei bleibt unverändert. 0216 bricht ab, falls ein anderes als das genehmigte Profil 8bce308b… 3 Standorte ohne Heimat hat. Live erfüllt: nur dieses Profil |
| 2 | Testaccount e35753b4… (einziges Konto mit diesem Präfix, kein Profil, letzte Anmeldung 08.03.2026, 0 Sessions, 0 gültige Refresh-Tokens, kein Auszahlungsfreigeber) hatte die Admin-Rolle | Admin-Rolle entzogen (auditiert in permission_audit_log, Vermerk in staff_account_flags, Konto erhalten). 2 aktive Admins verbleiben, kein Lockout. Superadmin wird über has_role(admin) geprüft und ist damit mit entfallen. Rollenprüfung erfolgt live je Request, daher keine Wirkung alter JWTs |
| 3 | A. S.: Position „Aushilfe Mülheim“, Zeiteinträge Krefeld | Widersprüchliche Evidenz, Heimatstandort bleibt NULL, 3 Standortrechte bleiben |
| 6a | Die vier öffentlichen Formular-Mailfunktionen hatten kein Ratenlimit (die frühere Angabe zu geo-address war falsch: es hatte schon Limits) | 20 Anfragen je IP und Stunde → 429 |
| 6b | google-reviews: verify- und Refresh-Pfad verbrauchten Kontingent ohne Budget | Globales Tagesbudget (verify 10, Refresh 20); bei Erschöpfung wird der alte Cache ausgeliefert |

Deploy: send-purchase-inquiry e83b9d13…, send-used-inquiry 98aa2182…, send-inquiry-email 93dde7bd…, send-contact-email 568fb458…, google-reviews e53bdcdf… (offiziell erfolgreich). Live: google-reviews 200 aus dem Cache, send-purchase-inquiry `{}` → 400, keine Mail versendet.

## Tests (tatsächlich ausgeführt)
- Vitest Standard: 1.796/1.796 Tests bestanden. Die eine fehlschlagende Datei war die PGlite-Datei `serverOnlyFunctions.test.ts` unter jsdom; sie ist nun aus der Standard-Config ausgeschlossen und läuft nur in der Security-Config.
- Security-Config: 37/37 bestanden (21 Server-only, 7 neue Phase-1-Tests: ACL, TRUNCATE, Audit unveränderbar, Audit von Rolle/Katalog, Standort-Backfill, fail-closed-Rollback, Betragslimit; 9 bestehende).
- Live-Negativtests mit anonymem Schlüssel: INSERT/DELETE auf permission_overrides, permission_audit_log und user_roles → 401; SELECT → 42501 bzw. leer.
- Deno check der 5 geänderten Funktionen: Exit 0.
- Nicht ausgeführt: 54 Browserchecks, 24 PostgreSQL-Parallelitätsprüfungen, e2e/isolated-*.py, Produktionsbuild/Export.

## Artefakte
- Matrix-Entwurf `matrix/`: 263 Policies (241 public + 22 storage, live; +6 durch Phase 1), 183 Definer (+1 log_permission_change), 84 Edge, 33 UI-Seiten. **89 Einträge sind als MANUELL markiert** (36 Policies, 28 Definer, 25 Edge); die automatische Zuordnung ist heuristisch.
- `datenschutz-art33-entscheidungsvorlage-2026-11-29.md`, `bestandsabgleich/` (3 Zähllisten + Anleitung).

## Rollback
- 0216: Rechte neu vergeben nur mit einer erneuten Migration; eine Rückkehr zu ALL ist nicht vorgesehen. Edge: vorige Version aus Git (fa8367af) neu deployen.
- Testaccount: `INSERT INTO user_roles(user_id, role) VALUES ('e35753b4-…','admin')`, nur nach ausdrücklicher Entscheidung. Rollback stellt entzogene Rechte nie automatisch her.

## GO/NO-GO
- Phase 1 inkl. Härtung: GO (live, getestet).
- Phase 2: NO-GO, bis die 89 MANUELL-Einträge der Matrix fachlich zugeordnet und abgenommen sind.
- Sicherheitsbefund historische Exposition: offen, Entscheidung nach Art. 33 bei den Verantwortlichen.
- Publish: NO-GO, bis 54 Browserchecks und Produktionsbuild für den Endcommit gelaufen sind. Die Frontend-Änderungen dieses Auftrags sind nur Test-Config; Backend und Edge sind bereits live, unabhängig vom Publish.
