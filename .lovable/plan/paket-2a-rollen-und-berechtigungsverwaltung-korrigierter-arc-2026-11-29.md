# Paket 2A – Rollen- und Berechtigungsverwaltung (korrigierter Architekturplan zur Freigabe)

Nur Plan für die Enterprise-Rollenverwaltung. Separat am 29.11.2026 freigegeben ist ausschließlich die Sperrung der ungeschützten Bestands-/E-Mail-Hilfsfunktionen für Nichtserver-Aufrufer; keine Rollenimplementierung oder Veröffentlichung.

## 1. Lesend belegter Ist-Stand (29.11.2026)

Zahlen neu gezählt. Korrekturen gegenüber dem ersten Entwurf sind markiert.

| Objekt | Anzahl | Beleg |
|---|---|---|
| RLS-Policies public | 235 | pg_policies |
| davon mit has_role / is_staff_member / can_edit_operations / direkt user_roles / Standortbezug | 84 / 68 / 23 / 2 / 6 | Textsuche in qual/with_check |
| Storage-Policies | 22 | 8 Buckets, nur `brand-assets` öffentlich |
| SECURITY-DEFINER-Funktionen | 182 | davon 89 für angemeldete Nutzer und 59 für anonyme Aufrufer ausführbar |
| Trigger / Views | 153 / 5 | pg_trigger, pg_views |
| Tabellen ohne RLS | 0 | |
| Tabellen mit RLS ohne Policy (nur Server) | 10 | u. a. stripe_webhook_events, internal_cron_secret, delivery_signature_links |
| Edge Functions | **84** (vorher 86, falsch) | Ordner ohne _shared |
| davon Service-Role / mit JWT-Prüfung / Cron-Secret / Webhook-Signatur | 66 / 52 / 7 / 4 | rg |
| verify_jwt=false | 40 | config.toml |
| Service-Role ohne erkennbare Aufruferprüfung | 7 | fonio-live-lookup, fonio-call-webhook, check-public-coupon, notify-feedback, send-application-email, google-reviews, public-rental-quote |
| Mitarbeiterseiten src/pages/b2b | **33** (vorher 34, falsch) | |
| direkte RPC-Aufrufe im Frontend | 30 | rg `.rpc(` |
| Cron-Jobs | 9 | cron.job |

Rollen und Standorte:
- `user_roles`: 3 admin, 1 niederlassungsleiter, 2 standort_mitarbeiter. `buchhaltung` und `readonly` existieren im Enum, haben keine Nutzer und sind kaum verdrahtet.
- `is_super_admin` ist heute identisch mit admin. Superadmin ist also keine eigene Rolle.
- Standort steht nur in `staff_profiles.location`. 5 aktive Profile; **1 aktives Profil hat keinen Standort**, **1 Rollennutzer hat kein aktives Profil**. Beides muss bei der Umstellung fail-closed behandelt werden.
- `finance-scope.ts` liest bereits mehrere Profilzeilen und damit mehrere Standorte. `assertFinanceLocation` verlangt can_edit_operations und Standortgleichheit; admin gilt standortübergreifend. Mit `requireManager` ist es heute nur Admin/NL.
- Kreditlimit: `apply_staff_credit_limit`, Bonität: `can_manage_credit_checks` (Admin/NL), Gutscheine: `can_issue_rental_coupon`, Sonderauszahlung: `can_approve_rental_payout` (admin + `rental_payout_approvers`), Standortwechsel: `change_rental_inquiry_location`.

Wichtige Grenze: Die Zahlen sind vollständig gezählt, aber noch nicht Zeile für Zeile einer fachlichen Aktion zugeordnet. Diese Zuordnung erfolgt in Phase 0 als maschinell erzeugte Datei, nicht als Stichprobe.

## 2. Verbindliche Entscheidungen (von dir bestätigt)

- Standortmitarbeiter bearbeiten nachgewiesene Erstattungsansprüche (Kaution, Miete, Gutschrift) vollständig, ohne Betragsgrenze und ohne Managerfreigabe. Kulanz ist ein eigenes Recht.
- Sichtbare Kasse folgt dem Standort: Krefeld und Mülheim teilen sich die Kasse, sind aber getrennt berechtigt; Bonn hat eine eigene Kasse.
- Mehrere Standorte sind individuell zuweisbar, der Heimatstandort ist getrennt geführt.
- Preise und Rabatte nur innerhalb der bestehenden Regeln.
- B2B-Freischaltung ist ein Zusatzrecht und erhöht nie automatisch das Kreditlimit.
- Kreditlimitfreigabe durch die Niederlassungsleitung am berechtigten Standort bis einschließlich 2.000 € bleibt erhalten; darüber entscheidet Admin. Mitarbeitende beantragen. Kauf auf Rechnung bleibt gesondert geschützt.
- NL sieht Standortumsätze, Mitarbeitende optional; EK und Margen sind ein eigenes Recht.
- CMS und Produktverwaltung als Zusatzrecht; Veröffentlichung nur Admin.
- Rollen- und Rechteverwaltung nur Admin, ohne Selbsteskalation.
- Rückgabe ohne Protokoll nur Superadmin, mit Pflichtbegründung und Audit (wie heute).
- Superadmin wird als eigene Standardrolle geplant, ausschließlich für Benedikt und Luca. Geschützte Nutzer-IDs werden vor Backfill eindeutig bestätigt; keine E-Mail-/Namensliste als Autorisierung, keine Rollenzuweisung durch diese Planänderung.

## 3. Zielarchitektur

```text
                   ┌────────── public.user_roles (bleibt: Standardrolle je Nutzer)
auth.uid ──────────┼── access_role_members (Custom-Rollen, optional)
                   ├── access_grants (allow|deny, Recht, Scope: global | Standort, Grenze optional)
                   └── staff_locations (home genau 1, weitere Standorte)
                               │
             public.authorize(uid, permission, location, amount) → bool
                               │   (einzige Entscheidungsstelle, SECURITY DEFINER, stable)
   RLS · RPC · Trigger · Storage · Edge (_shared/authz.ts → rpc authorize) · UI nur Anzeige
```

**Kanonische Quelle:** `user_roles` bleibt die Rolle (kein `staff_role_assignments` daneben). Neu ist nur, was fehlt:
- `access_permissions`: Katalog fester Schlüssel.
- `access_role_permissions`: Rolle oder Custom-Rolle → Recht.
- `access_custom_roles` mit `access_role_members`.
- `access_grants`: individuelle allow/deny.
- `staff_locations`.
- `access_audit`: append-only.

**Priorität (fest, testbar):**
1. Nutzer inaktiv oder ohne Profil: nein. Ausnahme ist admin.
2. Individuelles Deny mit passendem Scope: nein. Ein Standort-Deny schlägt ein globales Allow.
3. Systemsperren der Fachlogik: nein (siehe 4).
4. Individuelles Allow, sonst Recht aus Standard- oder Custom-Rolle.
5. Standortprüfung: Der Auftragsstandort wird serverseitig gelesen. Er muss Heimat- oder Zusatzstandort sein, sonst wird abgelehnt. Admin gilt global.
6. Optionale Grenze: Betrag ≤ Grenze. Ohne Grenze gilt bis zum Anspruch.

**Recht ist nie Anspruch.** `authorize` sagt nur, *wer* handeln darf. Was gezahlt werden darf, entscheiden weiterhin die bestehenden Prüfungen. Unverändert bleiben:
- Anspruch und Übererstattung: `guard_combined_refund_capacity`, `guard_shared_stripe_refund_capacity`
- Idempotenz und Optimistic Version: `record_rental_staff_payments`
- Kassenjournal append-only
- geschlossene Perioden
- Rechnungsimmutabilität

**Sofortiger Entzug:** `authorize` liest bei jedem Aufruf live, ohne Rechte im Token oder Cache. Damit wirkt ein Entzug beim nächsten Request, auch in laufenden Sitzungen. Die UI lädt Rechte beim Fokus und bei 403 neu. Optional sperrt der Admin per `admin-manage-staff` alle Sitzungen.

**Eskalationsschutz:**
- Grants, Rollen und Standorte schreibt nur eine RPC, die `access.manage` prüft (= admin).
- Keine direkten Tabellenrechte für authenticated.
- Niemand ändert die eigenen Rechte.
- Die letzte Admin-Rolle ist nicht entfernbar.
- Jede Änderung landet in `access_audit` mit Akteur, Vorher, Nachher und Grund.

**Kompatibilität:** Bestehende Funktionen behalten Signatur und ACL, nämlich `has_role`, `is_super_admin`, `is_staff_member`, `can_edit_operations`, `can_manage_credit_checks`, `can_issue_rental_coupon`, `can_manage_b2b_onboarding` und `can_send_rental_return_reminder`. Nur ihr Inhalt ruft später `authorize` auf. Die 235 Policies bleiben zunächst unverändert.

## 4. Widersprüche zu 1B.2/1B.3 und finance-scope gelöst

- `requireManager` in finance-scope verlangt heute Admin/NL. Deine Entscheidung erlaubt Standortmitarbeitenden die Erstattung, deshalb wird daraus das Recht `refund.claim`, das Standardprofile Standort, NL und Admin bekommen. ★ Das ist eine Rechteerweiterung; sie wird einzeln freigegeben und getestet.
- **Bar-Storno-Erstattung bleibt gesperrt** (fail-closed laut 1B.3), bis Kassenjournal- und Periodenregeln freigegeben sind. Ein Recht hebt eine Systemsperre nie auf (Priorität 3).
- **Bank-Storno-Kaution** bleibt der separate, in 1B.2/1B.3 erlaubte Pfad: reine Kaution, nach tatsächlicher Auszahlung, mit Nachweis.
- 0213 und 0214 werden weder angewendet noch vorausgesetzt.
- Kasse: Sichtbarkeit über `cash_register_for_location(standort)`. Wer Krefeld oder Mülheim hat, sieht die Kasse Krefeld; die Standortautorisierung für Aufträge bleibt getrennt.

## 5. Soll-Matrix je Aktion (★ = Änderung zum Ist)

| Recht | Standort | NL | Buchh. | Lesen | Admin |
|---|---|---|---|---|---|
| rental/sales.operate, customer.edit, handover/return, damage | S | S | – ★ | – | G |
| payment.record, cancel, contract.amend | S | S | – | – | G |
| invoice.issue/correct | S | S | G ★ | – | G |
| refund.claim (Kaution/Miete/Gutschrift bis Anspruch) | S ★ | S ★ | G ★ | – | G |
| refund.goodwill (Kulanz) | optional ★ | optional ★ | – | – | G |
| cash.view (zugeordnete Kasse) | S ★ | S | G ★ | – | G |
| datev.export, cash.reconcile | – | – | G ★ | – | G |
| revenue.view.location | optional ★ | S | G ★ | – | G |
| cost.view (EK/Marge) | – | optional ★ | optional ★ | – | G |
| location.change, b2b.activate, credit.check, coupon.issue, inventory.correct | optional ★ | wie heute | – | – | G |
| credit_limit.request | S ★ | S | – | – | G |
| credit_limit.decide | – | S bis einschließlich 2.000 € (unverändert) | – | – | G |
| invoice_terms.grant | – | bestehender geschützter Prozess | – | – | G |
| payout.special | – | – | – | – | Admin + Freigeberliste |
| cms.edit | optional ★ | optional ★ | – | – | G |
| cms.publish, settings.*, access.manage, customer.delete_final, site.publish | – | – | – | – | G |
| return_without_protocol | – | – | – | – | Superadmin, Begründung |
| readonly.* | – | – | – | nur freigegebene Seiten ★ | G |

S = eigene Standorte, G = global.

Kreditlimitentscheidung geklärt am 29.11.2026: bestehende NL-Freigabe bis einschließlich 2.000 € bleibt; keine Rechteverengung. Superadmin-Abgrenzung ist dagegen eine separat abzunehmende Rechteänderung: normale Admins verlieren Superadmin-Sonderaktionen, Benedikt und Luca behalten sie nach geschütztem Backfill. `is_super_admin` prüft dann die eigene Rolle serverseitig; ein Rollback darf diesen Entzug nicht durch den bisherigen Admin-Alias aufheben.

## 6. Phasen mit GO/NO-GO

**Phase 0 – Inventur (nur lesend)**
- Ein Skript erzeugt eine Datei mit allen 235 + 22 Policies, 182 Definer-Funktionen inklusive anonymer Ausführbarkeit, 153 Triggern, 5 Views, 84 Edge Functions (Aufruferprüfung, Service-Role-Pfade), 33 Seiten mit Menüs, Dialogen und Aktionen sowie 30 RPC-Aufrufen, jeweils zugeordnet zu einem Recht.
- GO, wenn jede Zeile ein Recht oder die Kennzeichnung „öffentlich begründet“ hat. Die 7 Service-Role-Funktionen ohne erkennbare Prüfung und die 59 anonym ausführbaren Definer-Funktionen werden einzeln begründet.

**Phase 1 – Schema additiv, ohne Wirkung**
- Neue Tabellen und `authorize`.
- Backfill: Rollenrechte entsprechen exakt dem heutigen Verhalten. `staff_locations.home` kommt aus `staff_profiles.location`.
- Profile ohne Standort bekommen keinen Standort und damit keine Standortrechte (fail-closed); sie werden im Bericht genannt.
- GO, wenn die Äquivalenzmatrix alt gleich neu ist, für alle Nutzer, Rechte und Standorte.

**Phase 2 – Durchsetzung**
- `can_*`-Inhalte und `finance-scope.ts` rufen `authorize` auf; Edge Functions nutzen `_shared/authz.ts`.
- Ein Schalter `access_v2_enabled` fällt nur bei technischem Fehler auf die Altlogik zurück und verweigert sonst.
- GO, wenn alle Bestands- und Negativtests grün sind.

**Phase 3 – Admin-Oberfläche** „Rollen & Rechte“: Rollen, Custom-Rollen, Allow/Deny, Standorte, Grenzen, Audit-Ansicht.

**Phase 4 – Erweiterungen (★)** einzeln aktivieren, zuerst `refund.claim` für Standortmitarbeitende, dann Buchhaltung und Nur-Lesen.

**Phase 5 – UI** auf `usePermission` umstellen, nur zur Anzeige.

**Rollback:**
- Rücknahme ist rein technisch (Funktionsinhalte und Schalter).
- Die Grant-Tabellen bleiben bestehen.
- Ein Rollback darf nie ein entzogenes Recht wiederherstellen. Rücknahme-SQL setzt Altlogik plus alle aktiven Denies als Sperre, und Entzüge im Audit bleiben wirksam.
- Buchungen, Zahlungen, Rechnungen und Perioden werden nie angefasst.

## 7. Tests und Abnahmekriterien

- Äquivalenz alt/neu zu 100 % vor Phase 2.
- Negativtests: fremder Standort, Deny vor Allow, Standort-Deny gegen globales Allow, inaktiv, ohne Standort, Selbstvergabe, letzte-Admin-Sperre, Grenze überschritten, abgelaufene Sitzung nach Entzug (nächster Request 403).
- Finanzinvarianten unverändert: keine Übererstattung, Idempotenz bei Mehrfachklick, Bar-Storno weiter gesperrt, geschlossene Periode unveränderlich, Rechnungen immutabel; bestehende Refund-, Kassen- und PGlite-Tests grün.
- Bestätigte Fachentscheidungen: NL darf am berechtigten Standort 2.000 € Kreditlimit freigeben, 2.000,01 € nicht; normale Admins dürfen keine Superadmin-Sonderaktion, nur die geschützten Konten von Benedikt und Luca. Selbstvergabe, fremde Standorte und Rückfall auf den bisherigen Admin-Alias müssen abgelehnt werden.
- Parallelität auf echter PostgreSQL: gleichzeitiger Entzug und Aktion; zwei Erstattungen auf denselben Anspruch, von denen genau eine gelingt.
- Edge: je Funktion und Rolle erwartete 401/403/200; Cron und Webhooks unverändert.
- Browser: alle 33 Seiten je Testprofil mit isolierten Konten, keine produktiven Schreibvorgänge.

## 8. Offene Entscheidungen

1. Geklärt: NL-Freigabe bis einschließlich 2.000 € bleibt am berechtigten Standort.
2. Was korrigiert die Buchhaltung konkret (stornieren und neu ausstellen ja, Beträge ändern nein)?
3. Welche Seiten sind für „Nur Lesen“ freigegeben?
4. Geklärt: eigene Superadmin-Rolle nur für Benedikt und Luca; sichere ID-Zuordnung vor Umsetzung erforderlich.
5. Wer bekommt Kulanz standardmäßig, mit welcher Grenze?

## 9. Risiken und Aufwand

- 68 Policies mit `is_staff_member` erlauben heute jedem aktiven Profil Zugriff ohne Standortbezug. Eine Verengung wäre eine Rechteänderung und wird nur einzeln mit Freigabe vorgenommen.
- 66 Service-Role-Pfade umgehen RLS und müssen alle über `authz.ts` laufen.
- Aufwand grob: Phase 0 eine Runde, Phasen 1–2 zwei bis drei, Phasen 3–5 je ein bis zwei Runden. Credits lassen sich nicht belastbar schätzen.

Befund und Annahme: Abschnitt 1 ist gemessen. Die Matrix-★, das Rollback-Design und der Aufwand sind Vorschläge.
