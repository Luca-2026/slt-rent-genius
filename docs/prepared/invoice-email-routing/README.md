# Invoice recipient fix (activated 2026-12-03)

The current B2B profile billing address is resolved through explicit profile/CRM/order IDs for inquiry invoice and credit-note mail. Historical invoice/PDF contact snapshots are preserved. Failed lookups block sends. The owner explicitly approved activation on 2026-12-03; the deployed entrypoints and shared helper exactly match these tested staged sources.

## Reproduce checks

```sh
bunx vitest run src/test/invoiceRecipient.test.ts src/test/invoicePreview.test.ts src/test/invoiceReferences.test.ts src/test/invoicePaymentAgreement.test.ts --maxWorkers=2
mkdir -p /tmp/invoice-email-verify/validation
cp -R supabase/functions /tmp/invoice-email-verify/functions
cp docs/prepared/invoice-email-routing/_shared/invoice-recipient.ts /tmp/invoice-email-verify/functions/_shared/
cp docs/prepared/invoice-email-routing/send-inquiry-invoice/index.ts /tmp/invoice-email-verify/functions/send-inquiry-invoice/
cp docs/prepared/invoice-email-routing/send-inquiry-credit-note/index.ts /tmp/invoice-email-verify/functions/send-inquiry-credit-note/
cp docs/prepared/invoice-email-routing/validation/* /tmp/invoice-email-verify/validation/
deno check --no-config /tmp/invoice-email-verify/functions/send-inquiry-invoice/index.ts /tmp/invoice-email-verify/functions/send-inquiry-credit-note/index.ts
deno run --allow-env --config /tmp/invoice-email-verify/validation/config.json /tmp/invoice-email-verify/validation/verify-resends.ts
```

Validation uses synthetic fixtures and intercepts email/network and database access. It covers the actual resend handlers, not full new invoice issuance or a live authenticated staff UI flow. Current portal generate-invoice/send-invoice-email already prioritize billing_email and are unchanged.

Before activation retain original sources for rollback, check drift against staged sources, then activate only the two entrypoints and the new shared helper. Keep billing-recipient regression tests synchronized with the activated helper.
