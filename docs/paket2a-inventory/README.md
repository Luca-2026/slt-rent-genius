# Paket 2A – Phase 0: Ist-Inventur der Berechtigungen (29.11.2026, nur lesend)

Erzeugt aus dem Live-Katalog (`catalog.sql`) und dem Quellstand. Rohdaten: CSV-Dateien in diesem Ordner. Keine Änderung an Daten, Rechten oder Funktionen.

## Zählung (verifiziert)
- Policies: 235 public + 22 storage
- SECURITY-DEFINER-Funktionen: 182; anon ausführbar 59; authenticated 89; Triggerfunktionen 54
- Tabellen: 106, alle mit RLS; ohne Policy (nur Server): credit_note_series_counters, delivery_signature_links, internal_cron_secret, invoice_series_counters, offer_series_counters, public_rate_limits, rental_feedback_invitations, sign_booking_processor_config, stripe_refund_receipts, stripe_webhook_events
- Edge Functions: 84; Service-Role 67; nutzen finance-scope 1
- Mitarbeiterseiten: 33; Trigger 153; Views 5; Cron-Jobs 9 (7 mit Cron-Secret, google-reviews 2× ohne)

## Policies nach Zugriffsklasse (Ist → Soll-Recht)

| Klasse | Anzahl | Soll |
|---|---|---|
| admin | 105 | admin-Rechte (global), unverändert |
| owner_or_b2b | 57 | Eigentümer/B2B-Kunde, nicht Teil des Mitarbeiterrechtemodells |
| staff_any | 45 | jedes aktive Profil, ohne Standort → Phase 4 einzeln je Recht |
| operations | 26 | can_edit_operations → rental.operate u. a. |
| review | 19 | manuelle Einzelzuordnung |
| public | 3 | öffentlich begründet |
| nl | 2 | revenue.view.location |

### Manuell zuzuordnen (review)

- `public.b2b_local_category_content` – Published readable by all (SELECT)
- `public.b2b_managed_product_location_prices` – Public can select published location prices (SELECT)
- `public.b2b_managed_products` – Public can select published managed products (SELECT)
- `public.credit_note_number_counters` – Nur Service-Rolle verwaltet Gutschriftnummern (ALL)
- `public.email_send_log` – Service role can insert send log (INSERT)
- `public.email_send_log` – Service role can read send log (SELECT)
- `public.email_send_log` – Service role can update send log (UPDATE)
- `public.email_send_state` – Service role can manage send state (ALL)
- `public.email_unsubscribe_tokens` – Service role can insert tokens (INSERT)
- `public.email_unsubscribe_tokens` – Service role can mark tokens as used (UPDATE)
- `public.email_unsubscribe_tokens` – Service role can read tokens (SELECT)
- `public.google_reviews_cache` – Anyone can read cached reviews (SELECT)
- `public.new_machines` – Anyone can view active new machines (SELECT)
- `public.product_categories` – Anyone can view product categories (SELECT)
- `public.products` – Anyone can view active products (SELECT)
- `public.suppressed_emails` – Service role can insert suppressed emails (INSERT)
- `public.suppressed_emails` – Service role can read suppressed emails (SELECT)
- `public.used_machines` – Anyone can view available used machines (SELECT)
- `storage.objects` – Anyone can upload application documents (INSERT)

## Edge Functions ohne Mitarbeiter-JWT (Aufruferschutz geprüft)

| Funktion | Schutz laut Quelltext |
|---|---|
| stripe-webhook | Stripe-Signatur |
| fonio-call-webhook | FONIO_SHARED_SECRET |
| fonio-live-lookup | FONIO_SHARED_SECRET |
| handle-email-suppression | Webhook-HMAC |
| handle-email-unsubscribe | Abmelde-Token |
| offer-pay | Angebots-Token |
| sign-booking | Token + Rate-Limit |
| public-rental-quote | Rate-Limit, nur öffentliche Daten |
| public-chat | Rate-Limit, lesende Tools |
| request-password-reset | Rate-Limit |
| process-email-queue | interner Aufruf (prüfen) |
| check-public-coupon | kein erkennbarer Schutz (prüfen: nur Gutscheinprüfung, kein Einlösen) |
| google-reviews | kein Cron-Secret (öffentliche Bewertungen) |
| notify-feedback | prüfen |
| send-application-email | prüfen (öffentliches Bewerbungsformular) |

## Sicherheitsbefund (dringend, nicht behoben)

**Nachtrag 29.11.2026:** Die separat freigegebene Sicherheitskorrektur wurde für die sieben Bestands-/E-Mail-Hilfsfunktionen live angewendet und lesend verifiziert; unten steht der historische Erstbefund. `delete_email` war bei der erneuten Live-Prüfung bereits gesperrt. `mark_overdue_invoices` wurde nicht geändert. Details: [Sicherheitskorrektur](security-fix-2026-11-29.md).

Diese SECURITY-DEFINER-Funktionen sind für anonyme und angemeldete Aufrufer ausführbar und prüfen den Aufrufer nicht:

- `adjust_product_stock`, `adjust_product_stock_delta`: ändern CMS-Bestand je Standort.
- `get_user_email`: liefert die E-Mail-Adresse zu jeder Nutzer-ID.
- `enqueue_email`, `read_email_batch`, `move_to_dlq`, `delete_email`: lesen, löschen oder erzeugen Einträge der Mail-Warteschlange.
- `mark_overdue_invoices`: setzt fällige Portalrechnungen auf überfällig (fachlich harmlos, aber ohne Prüfung).

Aufrufer im System: nur andere SECURITY-DEFINER-Funktionen (get_user_email) und `process-email-queue` mit Service-Role; das Frontend ruft nur `mark_overdue_invoices` als Admin. Ein Entzug von EXECUTE für anon/authenticated bricht daher keinen bekannten Pfad. Wartet auf ausdrückliche Freigabe.

## Mitarbeiterseiten (Rollenprüfungen im Frontend, nur Anzeige)

| Seite | isAdmin | isSuperAdmin | Operations | NL | Umsatz | Bonität | RPC |
|---|---|---|---|---|---|---|---|
| AcceptInvitation.tsx | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| AdminDashboard.tsx | 5 | 0 | 0 | 0 | 0 | 0 | 1 |
| AvailabilityCalendar.tsx | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| B2BFAQ.tsx | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| B2BOffers.tsx | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| B2BProductDetail.tsx | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| B2BProducts.tsx | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| CompanyProfile.tsx | 0 | 0 | 0 | 0 | 0 | 0 | 1 |
| CreditChecks.tsx | 1 | 0 | 0 | 1 | 0 | 2 | 0 |
| Customers.tsx | 16 | 0 | 0 | 5 | 0 | 2 | 0 |
| Dashboard.tsx | 4 | 0 | 0 | 0 | 0 | 0 | 0 |
| DeliveryNotes.tsx | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| Downloads.tsx | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| FeedbackCoupons.tsx | 2 | 0 | 0 | 0 | 0 | 0 | 3 |
| ForgotPassword.tsx | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| InquiryInvoices.tsx | 3 | 0 | 0 | 2 | 0 | 0 | 1 |
| Invoices.tsx | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| Login.tsx | 4 | 0 | 0 | 0 | 0 | 0 | 0 |
| MyReservations.tsx | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| OfferOverview.tsx | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| PhoneCalls.tsx | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| ProjectRequest.tsx | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| Register.tsx | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| RentalInquiries.tsx | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| RentalInquiryDetail.tsx | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| ResetPassword.tsx | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| ReturnProtocols.tsx | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| RevenueAnalytics.tsx | 6 | 2 | 0 | 0 | 3 | 0 | 1 |
| SalesInquiries.tsx | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| SignBookings.tsx | 2 | 0 | 0 | 0 | 0 | 0 | 1 |
| StaffHome.tsx | 12 | 0 | 0 | 0 | 5 | 0 | 0 |
| StaffTasks.tsx | 11 | 0 | 0 | 0 | 0 | 0 | 0 |
| TransportOrders.tsx | 0 | 0 | 0 | 0 | 0 | 0 | 0 |

## GO/NO-GO Phase 0 → Phase 1

- NO-GO, bis die 19 review-Policies zugeordnet, der Sicherheitsbefund entschieden und die offenen Fachfragen 1–5 beantwortet sind.
- Datenlücken fail-closed: 1 aktives Profil ohne Standort, 1 Rollennutzer ohne aktives Profil (ohne Namen).
