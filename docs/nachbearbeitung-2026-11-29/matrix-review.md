# Semantische Prüfung der 89 MANUELL-Einträge (29.11.2026)

Quelle: Live-Definitionen (`live-definer-manuell.txt`, `live-policies-manuell.txt`) und Edge-Quellcode. Jeder Eintrag einzeln gelesen; Verdikt je Zugriffspfad. „Phase 2“ = Standortbindung ist Soll der Matrix, heute bewusst global (Rollenmodell unverändert, kein Release-Blocker, keine Phase-2-Aktivierung).

## Datenbankfunktionen (28)
| Funktion | Ausführbar | Interne Prüfung | Verdikt |
|---|---|---|---|
| approve_onsite_b2b_profile | authenticated | can_manage_b2b_onboarding(uid, Standort) | OK |
| can_edit_operations | alle | Bool-Prädikat | OK |
| can_manage_b2b_onboarding | authenticated | Bool-Prädikat | OK |
| can_manage_credit_checks | authenticated | Bool-Prädikat | OK |
| check_availability | authenticated | can_edit_operations, global | OK heute / Phase 2 Standort |
| confirm_order | authenticated | can_edit_operations, global | OK heute / Phase 2 Standort |
| ensure_repair_list | war PUBLIC/anon | keine | **GAP behoben (0218: EXECUTE entzogen, nur intern)** |
| generate_order_code | nur Server | ACL | OK |
| get_authorized_person_limit | alle | keine Aufruferprüfung | **GAP behoben (0218: nur selbst/Admin/Server)** |
| get_authorized_profile_ids | alle | selbst/Admin/Server | OK |
| get_b2b_profile_id_for_user | alle | keine | **GAP behoben (0218: nur selbst/Admin/Server; alle 21 Policies nutzen auth.uid())** |
| get_b2b_profile_locked_fields | authenticated | Eigentümer/Admin/Server | OK |
| guard_b2b_profile_insert | Trigger | bereinigt Nicht-Staff-Felder | OK |
| guard_bank_discount_payments | Trigger | Zahlungskonsistenz | OK |
| guard_branch_b2b_profile_update | Trigger | NL-Kredit/Standort | OK |
| guard_onsite_b2b_approval | Trigger | Freigabevoraussetzungen | OK |
| has_role / is_approved_b2b / is_authorized_person / is_super_admin | alle | Bool-Prädikate | OK (is_super_admin prüft heute admin; eigene Rolle = Phase 2) |
| link_onsite_b2b_profile | nur Server | ACL + Standortprüfung | OK |
| log_admin_login | PUBLIC | nur eigene uid | OK |
| move_to_dlq / onsite_b2b_password_set | nur Server | ACL | OK |
| slt_cms_all_claims / slt_cms_statement_guard / slt_cms_validate_delta | nur Server/Trigger | ACL, Sperren | OK (24 PG-Tests) |
| update_b2b_profile_with_pending | PUBLIC | uid = _user_id | OK |

## Policies (36)
| Tabelle / Policy | Verdikt |
|---|---|
| b2b_admin_messages: Admin ALL, beide SELECT | OK |
| b2b_admin_messages: beide „mark as read“ UPDATE | **GAP behoben (Trigger: Kunde ändert nur read_at; isoliert T5–T8)** |
| migration_price_log, test_order_registry Admin-Read | OK |
| newsletter_subscribers Admin ALL, öffentlicher validierter INSERT | OK |
| project_requests Admin SELECT/UPDATE, Owner SELECT | OK (internal_notes aktuell 0 Zeilen befüllt; Spaltenschutz Phase 2) |
| project_requests Owner INSERT/UPDATE | **GAP behoben (Trigger: Status/interne Notizen/Eigentümer nur Admin; T1–T4)** |
| storage Admin-Policies (Rechnungen, Produktbilder, Brand, b2b-documents) | OK |
| storage Bewerbungen öffentlich (Bucket, Endung, kein „..“), Admin-Read | OK, Größen-/Inhaltsprüfung Bucketebene als Restpunkt |
| storage Ops-Produktbilder/Brand-Assets global | OK heute (Katalog global) |
| storage NL-Rechnungen, Mitarbeiter-Rechnungsdownload, sign_permit_staff_download | OK heute global / Phase 2 Standort |
| storage protocol-damages Upload, eigene Dokumente Upload/Read, eigene Stundenzettel | OK; Pfad-Normalisierung Phase-2-Test |

## Edge Functions (25)
| Funktion | Aufrufer | Verdikt |
|---|---|---|
| admin-generate-sales-content, admin-manage-staff, admin-reset-password, gsc-verify-site, invite-authorized-person, notify-google-indexing, resend-confirmation, send-admin-message, send-super-admin-report | Admin / Cron | OK |
| decline-credit-limit, grant-credit-limit, notify-profile-approval | Admin/NL standortgeprüft | OK |
| fonio-live-lookup | Webhook-Secret | OK |
| notify-profile-change, send-b2b-welcome | Eigentümer | OK |
| send-order-confirmation, send-location-notice | can_edit_operations global | OK heute / Phase 2 Standort |
| sitemap | öffentlich, fester Upstream | OK |
| analyze-phone-call | war jeder aktive Staff inkl. Nur-Lesen | **GAP behoben (can_edit_operations)** |
| payment-reminder | war Staff inkl. Nur-Lesen | **GAP behoben (manuell/Dry-Run nur can_edit_operations; Cron unverändert)** |
| b2b-chat | jedes Konto, KI unbegrenzt | **GAP behoben (40/h je Konto + 1500/Tag global, fail-closed)** |
| notify-b2b-registration, notify-credit-limit-request | Eigentümer, Mail unbegrenzt | **GAP behoben (3/Tag je Konto, fail-closed)** |
| request-password-reset | öffentlich, Limiter fail-open | **GAP behoben (IP 10/h, Empfänger 3/h, global 300/Tag, alle fail-closed)** |
| create-b2b-profile | frische, unbestätigte Registrierung ohne Session | Akzeptiertes Restrisiko: erfordert die nur dem Registrierenden bekannte Nutzer-UUID + E-Mail binnen 15 min, Staff ausgeschlossen, Bestandsprofil-Prüfung; Änderung würde Registrierung mit E-Mail-Bestätigung brechen |
