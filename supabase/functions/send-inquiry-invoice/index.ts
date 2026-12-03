import { resolveInvoiceRecipient } from "../_shared/invoice-recipient.ts";
import { codedSubject } from "../_shared/order-code.ts";
import { completeTestInvoiceDocuments } from "../_shared/test-invoice-documents.ts";
import { allPaymentsByBank, hasBankDiscountPolicy } from "../_shared/bank-transfer-discount.ts";
import { invoiceBankDiscount } from "../_shared/invoice-bank-discount.ts";
import { rentalFeedbackEmail } from "../_shared/feedback-coupons.ts";
import { invoiceNumberForGeneration } from "../_shared/invoice-preview.ts";
import { buildInstallmentPositions } from "../_shared/installment-positions.ts";
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};
import { byForm, resolveAddressForm, salutationLine } from "../_shared/salutation.ts";
/**
 * Erstellt und versendet eine Rechnung, einen Nachtrag, eine Abschlags- oder
 * Schlussrechnung zu einer Miet- oder Verkaufsanfrage aus dem internen Portal.
 *
 * - Aufrufer muss Admin oder aktiver Mitarbeiter sein (JWT-Prüfung).
 * - Das PDF entsteht mit dem gemeinsamen Angebots-/Rechnungsgenerator,
 *   damit Layout und Aufbau identisch zum Angebot sind.
 * - Rechnungsnummern kommen aus der Datenbank, getrennt nach Geschäftsart:
 *   Miete RE-M-JJJJ-MM-0001, Verkauf RE-V-JJJJ-MM-0001.
 */
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.4";
import { allowsCustomerPaymentTerms } from "../_shared/customer-payment-terms.ts";
import { encodeBase64 } from "https://deno.land/std@0.224.0/encoding/base64.ts";
import { generateOfferPdf } from "../_shared/offer-pdf.ts";
import { invoiceWithRefunds } from "../_shared/invoice-with-refunds.ts";
import { settledInvoiceBalance } from "../_shared/invoice-refund-balance.ts";
import { depositSummary, depositSummaryNote, inferChargeMeasure, measureUnitLabel, settlementAppliesToNewInvoice, settlementPayments, type DepositSummary, type SettlementRow } from "../_shared/final-invoice-deposit.ts";
import { addonExplanation, invoiceExtraFields } from "../_shared/inquiry-offer-math.ts";
import { SLT_COMPANY } from "../_shared/offer-company.ts";
import {
  nextInstallmentDate,
  billedInstallmentNet,
  deductionNote,
  installmentDeductions,
  invoiceSeries,
  nextInstallmentNumber,
  validateInstallment,
  type InstallmentDeduction,
  type InstallmentInvoiceRow,
} from "../_shared/installments.ts";

const DOC_LABEL = {
  invoice: "Rechnung",
  supplement: "Nachtragsrechnung",
  installment: "Abschlagsrechnung",
  final: "Schlussrechnung",
} as const;

import { normalizeImageUrl, resolveImagesByName } from "../_shared/product-images.ts";
import {
  LOCATION_CONTACTS,
  assertPositiveTotal,
  buildOfferTotals,
  normalizeInquiryOfferItems,
  resolveLocationKey,
  resolveReturnLocation,
  type InquiryOfferItem,
} from "../_shared/inquiry-offer-math.ts";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

function escapeHtml(input: unknown): string {
  if (input === null || input === undefined) return "";
  return String(input)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

const money = (n: number) =>
  new Intl.NumberFormat("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n) + " €";

const fmtDE = (d: Date) => d.toLocaleDateString("de-DE");
const isoDate = (d: Date) => d.toISOString().slice(0, 10);

import { invoicePaymentAgreement, invoicePaymentDueDate } from "../_shared/customer-payment-terms.ts";

interface RecordedPayment {
  date: string;
  amount: number;
  label: string;
  reference: string;
}

const PAYMENT_EMAIL: Record<string, string> = {
  vorkasse: "Der Rechnungsbetrag ist sofort ohne Abzug zur Zahlung fällig.",
  net_7: "Bitte begleichen Sie den Rechnungsbetrag innerhalb von 7 Tagen ohne Abzug.",
  net_14: "Bitte begleichen Sie den Rechnungsbetrag innerhalb von 14 Tagen ohne Abzug.",
  net_30: "Bitte begleichen Sie den Rechnungsbetrag innerhalb von 30 Tagen ohne Abzug.",
};
const PAYMENT_EMAIL_DU: Record<string, string> = {
  vorkasse: PAYMENT_EMAIL.vorkasse,
  net_7: "Bitte begleiche den Rechnungsbetrag innerhalb von 7 Tagen ohne Abzug.",
  net_14: "Bitte begleiche den Rechnungsbetrag innerhalb von 14 Tagen ohne Abzug.",
  net_30: "Bitte begleiche den Rechnungsbetrag innerhalb von 30 Tagen ohne Abzug.",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) return json({ error: "Unauthorized" }, 401);

    const token = authHeader.replace("Bearer ", "");
    const service = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
      { auth: { persistSession: false } },
    );

    const { data: userData, error: userErr } = await service.auth.getUser(token);
    const user = userData?.user;
    if (userErr || !user) return json({ error: "Unauthorized" }, 401);

    const { data: isStaff } = await service.rpc("is_staff_member", { _user_id: user.id });
    if (!isStaff) return json({ error: "Forbidden" }, 403);

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") return json({ error: "Ungültige Anfrage" }, 400);
    if (body.preview !== undefined && typeof body.preview !== "boolean") return json({ error: "Ungültiger Vorschau-Modus" }, 400);
    const isPreview = body.preview === true;
    const prepareRefund = body.prepare_refund === true;
    if (prepareRefund && !isPreview) return json({ error: "Erstattungsgrundlage nur zusammen mit Vorschau vorbereiten" }, 400);
    if (isPreview && body.resend_invoice_id) return json({ error: "Vorschau und erneuter Versand sind getrennte Aktionen" }, 400);

    const resendKey = Deno.env.get("RESEND_API_KEY");
    const str = (v: unknown, max = 200) => (typeof v === "string" ? v.trim().slice(0, max) : "");

    if (typeof body.sync_order_payments === "string") {
      if (!/^[0-9a-f-]{36}$/i.test(body.sync_order_payments)) return json({ error: "Ungültige Auftrags-ID" }, 400);
      const { data, error } = await service.rpc("sync_single_rental_invoice_receipts", { _inquiry: body.sync_order_payments });
      if (error) return json({ error: "Zahlungen konnten nicht abgeglichen werden" }, 409);
      return json({ success: true, result: data });
    }

    if (typeof body.invoice_pdf_id === "string") {
      if (!/^[0-9a-f-]{36}$/i.test(body.invoice_pdf_id)) return json({ error: "Ungültige Rechnungs-ID" }, 400);
      const { data: invoice, error } = await service.from("inquiry_invoices").select("*").eq("id", body.invoice_pdf_id).single();
      if (error || !invoice || ["draft", "cancelled"].includes(invoice.status)) return json({ error: "Keine ausgestellte Rechnung gefunden" }, 404);
      return json({ success: true, pdf_base64: encodeBase64(await invoiceWithRefunds(service, invoice)) });
    }
    // ── Erneut versenden: ursprüngliche Rechnung mit aktuellem Erstattungszahlungsstand ──
    if (typeof body.resend_invoice_id === "string") {
      const { data: inv } = await service
        .from("inquiry_invoices")
        .select("*")
        .eq("id", body.resend_invoice_id)
        .maybeSingle();
      if (!inv) return json({ error: "Rechnung nicht gefunden" }, 404);
      if (!inv.file_path) return json({ error: "Zu dieser Rechnung existiert kein PDF" }, 400);

      const invoiceEmail = await resolveInvoiceRecipient(service, inv);
      const currentInvoiceBytes = await invoiceWithRefunds(service, inv);
      let invSalutation: string | null = null;
      let invFormSrc: { crm_customer_id?: string | null; address_form?: string | null } = { crm_customer_id: inv.crm_customer_id };
      if (inv.rental_inquiry_id) {
        const { data: ri } = await service.from("rental_inquiries").select("address_form, customer_salutation, crm_customer_id").eq("id", inv.rental_inquiry_id).maybeSingle();
        if (ri) { invFormSrc = { crm_customer_id: inv.crm_customer_id ?? ri.crm_customer_id, address_form: ri.address_form }; invSalutation = ri.customer_salutation; }
      } else if (inv.sales_inquiry_id) {
        const { data: si } = await service.from("sales_inquiries").select("salutation, crm_customer_id").eq("id", inv.sales_inquiry_id).maybeSingle();
        if (si) { invFormSrc = { crm_customer_id: inv.crm_customer_id ?? si.crm_customer_id }; invSalutation = si.salutation; }
      }
      const rForm = await resolveAddressForm(service, invFormSrc);
      const rt = (du: string, sie: string) => byForm(rForm, du, sie);
      const bytes = currentInvoiceBytes;
      const loc = LOCATION_CONTACTS[resolveLocationKey(inv.location)];

      if (!resendKey) return json({ error: "E-Mail-Versand ist nicht konfiguriert" }, 500);
      const feedbackHtml = await rentalFeedbackEmail(service, "inquiry", inv.id);
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${resendKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          from: `SLT-Rental <noreply@${Deno.env.get("RESEND_DOMAIN") || "slt-rental.de"}>`,
          to: [invoiceEmail],
          cc: [loc.email].filter((e) => e && e !== invoiceEmail),
          reply_to: loc.email,
          subject: await codedSubject(service, `${rt("Deine", "Ihre")} Rechnung von SLT Rental – ${inv.invoice_number}`, { table: inv.rental_inquiry_id ? "rental_inquiries" : "sales_inquiries", id: inv.rental_inquiry_id || inv.sales_inquiry_id }),
          html:
            `<p>${escapeHtml(salutationLine({ address_form: rForm, salutation: invSalutation, name: inv.customer_name }))}</p>` +
            `<p>anbei ${rt("erhältst du", "erhalten Sie")} erneut unsere Rechnung ${escapeHtml(inv.invoice_number)} über ${money(Number(inv.gross_amount))} brutto.</p>` +
             (Number(inv.paid_amount) > 0 || Number(inv.credited_amount) > 0
               ? `<p>Bereits erhalten: ${money(Number(inv.paid_amount))}` +
                 (Number(inv.credited_amount) > 0 ? ` – gutgeschrieben: ${money(Number(inv.credited_amount))}` : "") +
                 ` – offener Restbetrag: <strong>${money(Math.max(0, Number(inv.gross_amount) - Number(inv.paid_amount) - Number(inv.credited_amount)))}</strong>.</p>`
              : "") +

            feedbackHtml + `<p>${rt("Viele Grüße", "Freundliche Grüße")}<br>${rt("Dein", "Ihr")} SLT Rental Team – Standort ${escapeHtml(loc.name)}</p>`,
          attachments: [{ filename: inv.file_name || `${inv.invoice_number}.pdf`, content: encodeBase64(bytes) }],
        }),
      });
      if (!res.ok) {
        console.error("Resend error:", res.status, await res.text());
        return json({ error: "E-Mail konnte nicht gesendet werden" }, 500);
      }
      await service
        .from("inquiry_invoices")
        .update({ email_sent: true, email_sent_at: new Date().toISOString() })
        .eq("id", inv.id);
      return json({ success: true, invoice_number: inv.invoice_number, email_sent: true });
    }

    const inquiryType = body.inquiry_type;
    const inquiryId = body.inquiry_id;
    if (inquiryType !== "rental" && inquiryType !== "sales") {
      return json({ error: "inquiry_type muss 'rental' oder 'sales' sein" }, 400);
    }
    if (typeof inquiryId !== "string" || inquiryId.length < 10) {
      return json({ error: "inquiry_id fehlt" }, 400);
    }

    const invoiceKind: "invoice" | "supplement" | "installment" | "final" =
      ["supplement", "installment", "final"].includes(body.invoice_kind) ? body.invoice_kind : "invoice";
    const parentInvoiceId = typeof body.parent_invoice_id === "string" ? body.parent_invoice_id : null;
    if (invoiceKind === "supplement" && !parentInvoiceId) {
      return json({ error: "Für einen Nachtrag wird die Ursprungsrechnung benötigt" }, 400);
    }

    const table = inquiryType === "rental" ? "rental_inquiries" : "sales_inquiries";
    const { data: inquiry, error: inqErr } = await service
      .from(table)
      .select("*")
      .eq("id", inquiryId)
      .maybeSingle();
    if (inqErr || !inquiry) return json({ error: "Anfrage nicht gefunden" }, 404);
    const cancellationInvoice = inquiryType === "rental" && Boolean(inquiry.cancelled_at);
    if (cancellationInvoice) {
      const { data: canEdit, error: canEditError } = await service.rpc("can_edit_operations", { _user_id: user.id });
      if (canEditError || !canEdit) return json({ error: "Keine Berechtigung für Stornoabrechnungen" }, 403);
      if (!inquiry.cancelled_at || !inquiry.cancellation_payload?.invoice_items) return json({ error: "Zuerst den Auftrag verbindlich stornieren" }, 409);
      const { data: prior, error: priorError } = await service.from("inquiry_invoices").select("id,invoice_number").eq("rental_inquiry_id", inquiryId).neq("status", "draft").neq("status", "cancelled");
      if (priorError || prior?.length) return json({ error: "Stornorechnung oder weitere Belege bereits vorhanden. Bitte bestehende Rechnung öffnen." }, 409);
      if (invoiceKind !== "invoice") return json({ error: "Stornoabrechnung verwendet eine Einzelrechnung" }, 400);
      body.items = inquiry.cancellation_payload.invoice_items;
      body.payments = inquiry.payments;
      body.notes = `Stornierung: ${inquiry.cancellation_payload.reason}`;
      for (const key of ["delivery_cost_delivery", "delivery_cost_return", "setup_cost", "dismantle_cost", "deposit", "return_location_cost"]) body[key] = 0;
      body.return_location = null;
      body.deposit_settlement = false;
    }
    if (!allowsCustomerPaymentTerms(inquiry.customer_kind, body.payment_terms)) {
      return json({ error: "Privatkunden zahlen nicht auf Rechnung. Bitte sofortige Zahlung wählen." }, 400);
    }

    const customerEmail: string | null = inquiry.customer_email;
    if (!customerEmail) return json({ error: "Anfrage hat keine E-Mail-Adresse" }, 400);

    const invoiceEmail = isPreview ? customerEmail : await resolveInvoiceRecipient(service, inquiry);

    // Bisherige Rechnungen zum Auftrag – Grundlage für Abschlagsnummer und Schlussrechnung
    const linkColumn = inquiryType === "rental" ? "rental_inquiry_id" : "sales_inquiry_id";
    let installmentNumber: number | null = null;
    let deductions: InstallmentDeduction[] = [];
    // „Schlussrechnung“ nur, wenn zuvor Abschlagsrechnungen geschrieben wurden – sonst „Rechnung“.
    let hasInstallmentInvoices = false;
    if (invoiceKind === "installment" || invoiceKind === "final") {
      const { data: prior } = await service
        .from("inquiry_invoices")
        .select("id, invoice_number, invoice_kind, invoice_date, status, net_amount, vat_amount, gross_amount, credited_amount, installment_number")
        .eq(linkColumn, inquiryId);
      const priorRows = (prior ?? []) as InstallmentInvoiceRow[];
      hasInstallmentInvoices = priorRows.some((r) => r.invoice_kind === "installment");
      if (invoiceKind === "installment") {
        installmentNumber = nextInstallmentNumber(priorRows);
        let net = Math.round((Number(body.installment_net) || 0) * 100) / 100;
        if (body.installment_positions !== undefined) {
          if (body.installment_offer_updated_at !== inquiry.updated_at) return json({ error: "Der Auftrag wurde zwischenzeitlich geändert. Bitte neu laden und die Abschlagsrechnung erneut prüfen." }, 409);
          try {
            const calculated = buildInstallmentPositions(inquiry.offer_payload, body.installment_positions);
            body.items = calculated.items;
            net = calculated.totals.netAmount;
          } catch (error) { return json({ error: error instanceof Error ? error.message : "Ungültige Abschlagspositionen" }, 400); }
        }
        const offerNet = Number((inquiry.offer_payload as { totals?: { netAmount?: number } } | null)?.totals?.netAmount) || null;
        const problem = validateInstallment(net, {
          openEnded: Boolean(inquiry.installment_open_ended),
          orderNet: offerNet,
          alreadyBilledNet: billedInstallmentNet(priorRows),
        });
        if (problem) return json({ error: problem }, 400);
        if (!inquiry.offer_number) return json({ error: "Abschlagsrechnungen setzen ein Angebot voraus" }, 400);
        const ps = str(body.service_period_start, 10);
        const pe = str(body.service_period_end, 10);
        if (body.installment_positions === undefined) body.items = [{
          product_name: `${installmentNumber}. Abschlag auf Angebot ${inquiry.offer_number}`,
          description: ps
            ? `Abschlagszahlung für den Leistungszeitraum ${new Date(ps).toLocaleDateString("de-DE")}${pe ? ` – ${new Date(pe).toLocaleDateString("de-DE")}` : ""}`
            : "Abschlagszahlung gemäß Auftrag",
          quantity: 1,
          unit: "Pauschal",
          unit_price: net,
          discount_percent: 0,
        }];
        // Abschläge enthalten keine Nebenkosten – diese stehen in der Schlussrechnung.
        for (const k of ["delivery_cost_delivery", "delivery_cost_return", "setup_cost", "dismantle_cost", "deposit", "return_location_cost"]) body[k] = 0;
        body.return_location = null;
      } else {
        deductions = installmentDeductions(priorRows);
      }
    }

    let items: InquiryOfferItem[];
    try {
      items = normalizeInquiryOfferItems(body.items)
        // Paket 3b: optionale Versicherungsstufen aus dem Angebot werden nie berechnet.
        .map((it) => (it.addons?.some((a) => a.optional) ? { ...it, addons: it.addons.filter((a) => !a.optional) } : it))
        // Reinigung/Kraftstoff ohne Einheit (z. B. alter Entwurf): Einheit aus Mengenangabe ergänzen.
        .map((it) => {
          const m = inferChargeMeasure(it as any);
          return m ? { ...it, measure: m } : it;
        });
    } catch (e) {
      return json({ error: (e as Error).message }, 400);
    }
    // Schlussrechnung: bereits berechnete Abschläge als Minuspositionen (Netto) abziehen.
    for (const d of deductions) {
      items.push({
        product_name: `Abzüglich Abschlagsrechnung ${d.invoice_number}`,
        description: d.invoice_date ? `vom ${new Date(d.invoice_date).toLocaleDateString("de-DE")} – netto ${money(d.net)}, USt. ${money(d.vat)}` : undefined,
        quantity: 1,
        unit: "Pauschal",
        unit_price: -d.net,
        discount_percent: 0,
      });
    }

    const deliveryCostDelivery = Math.max(0, Number(body.delivery_cost_delivery) || 0);
    const deliveryCostReturn = Math.max(0, Number(body.delivery_cost_return) || 0);
    const setupCost = Math.max(0, Number(body.setup_cost) || 0);
    const dismantleCost = Math.max(0, Number(body.dismantle_cost) || 0);
    const returnLoc = inquiryType === "rental"
      ? resolveReturnLocation(body.return_location, body.location || inquiry.location, body.return_location_cost)
      : null;
    const returnLocationCost = returnLoc?.cost ?? 0;
    let deposit = Math.max(0, Number(body.deposit) || 0);
    const userNotes: string | null = typeof body.notes === "string" && body.notes.trim() ? body.notes.trim() : null;
    let notes: string | null =
      [userNotes, deductionNote(deductions, (iso) => new Date(iso).toLocaleDateString("de-DE"))].filter(Boolean).join("\n\n") || null;

    const discountPolicy = inquiryType === "rental" && !cancellationInvoice ? inquiry.offer_payload?.bank_transfer_discount : null;
    if (hasBankDiscountPolicy(discountPolicy)) {
      if (discountPolicy.selected === "bank" && body.deposit_settlement !== true) {
        if (!allPaymentsByBank(inquiry.payments)) return json({ error: "Gemischte Zahlungen: zuerst Zahlungsart und Belege korrigieren." }, 409);
      }
      if (invoiceKind !== "installment" || body.installment_positions === undefined) {
        const invoiceDiscount = invoiceBankDiscount(items, deliveryCostDelivery + deliveryCostReturn + setupCost + dismantleCost + returnLocationCost, discountPolicy, invoiceKind, body.deposit_settlement === true);
        items = invoiceDiscount.items;
        notes = [notes, invoiceDiscount.note].filter(Boolean).join("\n\n");
      }
    }
    const totals = buildOfferTotals(
      items,
      deliveryCostDelivery + deliveryCostReturn + setupCost + dismantleCost + returnLocationCost,
    );
    const displayKind = invoiceKind === "final" && !hasInstallmentInvoices ? "invoice" : invoiceKind;
    if (invoiceKind === "final") {
      // Sind alle Leistungen schon per Abschlag bezahlt, darf die Schlussrechnung 0 € betragen.
      if (totals.netAmount < 0) {
        return json({ error: "Die Abschläge übersteigen den Gesamtbetrag – bitte Positionen prüfen oder einen Abschlag per Gutschrift korrigieren." }, 400);
      }
    } else if (!cancellationInvoice || totals.netAmount !== 0) {
      try {
        assertPositiveTotal(totals.netAmount);
      } catch (e) {
        return json({ error: e instanceof Error ? e.message : "Ungültige Rechnungssumme" }, 400);
      }
    }

    // ── Doppelklick-/Retry-Schutz ──
    const twoMinutesAgo = new Date(Date.now() - 2 * 60 * 1000).toISOString();
    const dupColumn = inquiryType === "rental" ? "rental_inquiry_id" : "sales_inquiry_id";
    const { data: recent } = await service
      .from("inquiry_invoices")
      .select("id, invoice_number, file_url, gross_amount")
      .eq(dupColumn, inquiryId)
      .eq("invoice_kind", invoiceKind)
      .gte("created_at", twoMinutesAgo)
      .order("created_at", { ascending: false })
      .limit(1);
    const duplicate = recent?.[0];
    if (!isPreview && duplicate && Math.abs(Number(duplicate.gross_amount) - totals.grossAmount) < 0.01) {
      console.log("Duplicate invoice suppressed for inquiry", inquiryId);
      return json({
        success: true,
        duplicate_suppressed: true,
        invoice_number: duplicate.invoice_number,
        file_url: duplicate.file_url,
        email_sent: true,
      });
    }

    let parentInvoiceNumber: string | null = null;
    if (parentInvoiceId) {
      const { data: parent } = await service
        .from("inquiry_invoices")
        .select("invoice_number")
        .eq("id", parentInvoiceId)
        .maybeSingle();
      parentInvoiceNumber = parent?.invoice_number ?? null;
    }

    const locationKey = resolveLocationKey(body.location || inquiry.location);
    const loc = LOCATION_CONTACTS[locationKey];

    // Angebotsnummer der Anfrage übernehmen, damit Vorkasse-Zahlungen zum
    // Angebot zugeordnet werden können (Steuerberater).
    const sourceOfferNumber: string | null =
      typeof inquiry.offer_number === "string" && inquiry.offer_number.trim()
        ? inquiry.offer_number.trim()
        : null;

    const customerName = inquiryType === "rental"
      ? (inquiry.customer_name || "")
      : [inquiry.first_name, inquiry.last_name].filter(Boolean).join(" ");
    const companyName: string | null = inquiry.company_name || null;
    const isBusiness = inquiry.customer_kind === "business";

    const agreement = invoicePaymentAgreement(inquiry.customer_kind, body.payment_terms, inquiry.offer_payload?.payment_terms, body.payment_terms_custom, inquiry.offer_payload?.payment_terms_custom);
    const paymentTerms = agreement.terms;
    const paymentTermsCustom = agreement.custom;
    const paymentDueDays = agreement.days;
    if (paymentDueDays === null) return json({ error: "Aus den individuellen Zahlungsbedingungen lässt sich kein eindeutiges Fälligkeitsdatum berechnen. Bitte ein Zahlungsziel wie „innerhalb von 3 Kalendertagen nach Rechnungsdatum“ oder eine feste Zahlungsfrist auswählen. Es wurde keine Rechnung erstellt." }, 400);

    const invoiceDate = new Date();
    const dueDate = invoicePaymentDueDate(invoiceDate, paymentDueDays);

    const servicePeriodStart = str(body.service_period_start, 10) || null;
    const servicePeriodEnd = str(body.service_period_end, 10) || null;

    // ── Bereits geleistete (Teil-)Zahlungen, z. B. Vorkasse auf das Angebot ──
    const stripePayment = (p: any) => /^(cs_|pi_)/.test(String(p?.reference ?? "")) || /stripe/i.test(String(p?.label ?? ""));
    // Kautionsabrechnung: nur die übergebene Verrechnung zählt, Stripe-Zahlungen der Miete nicht erneut anrechnen.
    const isDepositSettlement = body.deposit_settlement === true;
    const confirmedPayments = isDepositSettlement ? [] : (Array.isArray(inquiry.payments) ? inquiry.payments : []).filter(stripePayment);
    const rawPayments = Array.isArray(body.payments) ? body.payments.slice(0, 20) : [];
    let payments: RecordedPayment[] = [...(isDepositSettlement ? rawPayments : rawPayments.filter((p: any) => !stripePayment(p))), ...confirmedPayments]
      .map((entry: unknown) => {
        const p = (entry ?? {}) as Record<string, unknown>;
        const amount = Math.round((Number(p.amount) || 0) * 100) / 100;
        return {
          date: str(p.date, 10) || isoDate(new Date()),
          amount,
          label: str(p.label, 80) || "Zahlungseingang",
          reference: str(p.reference, 255) || "",
        };
      })
      .filter((p: RecordedPayment) => p.amount > 0);
    // ── Schlussrechnung nach Kautionsabrechnung: Zahlungen und Kaution serverseitig festlegen ──
    let depositInfo: DepositSummary | null = null;
    if (inquiryType === "rental" && !isDepositSettlement && (invoiceKind === "invoice" || invoiceKind === "final")) {
      const { data: srow } = await service
        .from("deposit_settlements")
        .select("deposit_held, offset_amount, balance, payout_method, payout_status, payout_date, settled_at, invoice_id")
        .eq("rental_inquiry_id", inquiryId)
        .maybeSingle();
      if (srow) {
        const { data: invs } = await service
          .from("inquiry_invoices")
          .select("status, invoice_kind, created_at")
          .eq("rental_inquiry_id", inquiryId);
        if (settlementAppliesToNewInvoice(srow as SettlementRow, invs ?? [])) {
          depositInfo = depositSummary(srow as SettlementRow);
          const storedPayments: RecordedPayment[] = (Array.isArray(inquiry.payments) ? inquiry.payments : []).map((p: any) => ({
            date: str(p.date, 10) || isoDate(new Date()), amount: Math.round((Number(p.amount) || 0) * 100) / 100,
            label: str(p.label, 80) || "Zahlungseingang", reference: str(p.reference, 255) || "",
          })).filter((p: RecordedPayment) => p.amount > 0);
          const storedTotal = storedPayments.reduce((sum, p) => sum + p.amount, 0);
          payments = settlementPayments(storedPayments, storedTotal, depositInfo, (inquiry as { order_code?: string | null }).order_code ?? null);
          deposit = depositInfo.held;
        }
      } else {
        // Before return settlement, rental invoices must not call the deposit rental credit.
        const storedPayments: RecordedPayment[] = (Array.isArray(inquiry.payments) ? inquiry.payments : []).map((p: any) => ({
          date: str(p.date, 10) || isoDate(new Date()), amount: Math.round((Number(p.amount) || 0) * 100) / 100,
          label: str(p.label, 80) || "Zahlungseingang", reference: str(p.reference, 255) || "",
        })).filter((p: RecordedPayment) => p.amount > 0);
        const storedTotal = storedPayments.reduce((sum, p) => sum + p.amount, 0);
        const agreed = inquiry.offer_payload?.deposit;
        const surplus = Math.max(0, storedTotal - (Number(inquiry.offer_total_gross) || 0));
        const held = agreed == null ? surplus : Math.min(surplus, Math.max(0, Number(agreed) || 0));
        if (held > 0) {
          let summary: DepositSummary = { held, offset: 0, refund: 0, due: 0, payoutMethod: null, payoutStatus: null, payoutDate: null, settledDate: isoDate(new Date()) };
          if (cancellationInvoice) {
            const { data: links, error: linksError } = await service.from("offer_payment_links").select("id").eq("inquiry_id", inquiryId).eq("status", "paid");
            if (linksError) return json({ error: "Kautionsnachweise nicht lesbar" }, 409);
            const { data: refunds, error: refundsError } = links?.length ? await service.from("deposit_refunds").select("amount_cents,status,created_at").in("link_id", links.map(l => l.id)).eq("status", "succeeded") : { data: [], error: null };
            const { data: combined, error: combinedError } = await service.from("order_refund_requests").select("deposit_cents,payout_method,completed_at").eq("inquiry_id", inquiryId).eq("status", "succeeded");
            if (refundsError || combinedError) return json({ error: "Kautionserstattungen nicht lesbar" }, 409);
            const refunded = (refunds ?? []).reduce((sum,r) => sum+r.amount_cents,0)+(combined ?? []).reduce((sum,r) => sum+r.deposit_cents,0);
            summary = { ...summary, refund: refunded/100, payoutMethod: links?.length ? "stripe" : combined?.[0]?.payout_method ?? null, payoutStatus: refunded >= Math.round(held*100) ? "paid" : "pending", payoutDate: combined?.[0]?.completed_at?.slice(0,10) ?? refunds?.[0]?.created_at.slice(0,10) ?? null };
            depositInfo = summary;
          }
          payments = settlementPayments(storedPayments, storedTotal, summary, (inquiry as { order_code?: string | null }).order_code ?? null);
        }
      }
    }
    const amountPaid = Math.round(payments.reduce((s: number, p: RecordedPayment) => s + p.amount, 0) * 100) / 100;
    let refundBasisId: string | null = null;
    let rentalRefund: { amount: number; method: string; date: string } | undefined;
    let refundBlock: string | null = null;
    if (inquiryType === "rental" && !isDepositSettlement && ["invoice", "final"].includes(invoiceKind) && (cancellationInvoice || depositInfo || invoiceKind === "final")) {
      if (prepareRefund) {
        const { data: basis, error: basisError } = await service.from("rental_refund_bases").upsert({ inquiry_id: inquiryId, gross_amount: totals.grossAmount, paid_amount: amountPaid, payments, updated_at: new Date().toISOString() }, { onConflict: "inquiry_id" }).select("id").single();
        if (basisError || !basis) return json({ error: basisError?.message ?? "Erstattungsgrundlage nicht gespeichert" }, 409);
        refundBasisId = basis.id;
      }
      const { data: basis, error: basisReadError } = await service.from("rental_refund_bases").select("id,gross_amount,paid_amount").eq("inquiry_id", inquiryId).maybeSingle();
      if (basisReadError) return json({ error: "Erstattungsgrundlage konnte nicht geprüft werden" }, 409);
      if (basis) {
        refundBasisId = basis.id;
        const { data: claim, error: claimError } = await service.from("rental_order_refunds").select("status,amount_cents,payout_method,updated_at").eq("basis_id", basis.id).maybeSingle();
        if (claimError) return json({ error: "Erstattungsstatus konnte nicht geprüft werden" }, 409);
        if (claim?.status === "succeeded" && Number(basis.gross_amount) === totals.grossAmount && Number(basis.paid_amount) === amountPaid) rentalRefund = { amount: claim.amount_cents / 100, method: claim.payout_method, date: claim.updated_at.slice(0, 10) };
        const { data: combined, error: combinedError } = await service.rpc("order_confirmed_rental_refunds", { _inquiry: inquiryId });
        if (combinedError) return json({ error: "Gemeinsame Erstattungsnachweise nicht lesbar" },409);
        if (combined?.amount_cents > 0) rentalRefund = { amount: (rentalRefund?.amount ?? 0)+combined.amount_cents/100, method: combined.method, date: String(combined.date).slice(0,10) };
      }
      // A cancellation may still be invoiced first. Once a pre-invoice refund
      // basis exists, it must be completed and printed, never refunded twice.
      if (!cancellationInvoice || basis || prepareRefund) {
        const { error: checkError } = await service.rpc("check_rental_invoice_refunds", { _inquiry: inquiryId, _gross: totals.grossAmount, _paid: amountPaid });
        refundBlock = checkError?.message ?? null;
      }
      if (!isPreview && refundBlock) return json({ error: refundBlock }, 409);
    }


    const addrIn = body.delivery_address && typeof body.delivery_address === "object"
      ? body.delivery_address as Record<string, unknown>
      : null;
    const deliveryAddress = {
      street: addrIn ? str(addrIn.street) : str(inquiry.delivery_street),
      postal_code: addrIn ? str(addrIn.postal_code) : str(inquiry.delivery_postal_code),
      city: addrIn ? str(addrIn.city) : str(inquiry.delivery_city),
    };
    const deliveryRequested = body.delivery_requested === false
      ? false
      : Boolean(deliveryAddress.street || deliveryAddress.city);

    // ── Rechnungsnummer erst jetzt ziehen ──
    // Getrennte Nummernkreise: Miete RE-M-JJJJ-MM-0001, Verkauf RE-V-JJJJ-MM-0001
    const invoiceNumber = await invoiceNumberForGeneration(isPreview, async () => {
      const { data: numberData, error: numErr } = await service.rpc("generate_inquiry_invoice_number_for", { _series: invoiceSeries(inquiryType) });
      if (numErr || !numberData) throw new Error("Rechnungsnummer konnte nicht erzeugt werden");
      return String(numberData);
    });

    const profile = {
      id: "",
      company_name: companyName || customerName || "Kunde",
      legal_form: null,
      contact_first_name:
        companyName && companyName.trim() === (customerName || "").trim()
          ? ""
          : inquiryType === "rental" ? customerName : (inquiry.first_name || ""),
      contact_last_name:
        companyName && companyName.trim() === (customerName || "").trim()
          ? ""
          : inquiryType === "rental" ? "" : (inquiry.last_name || ""),
      street: inquiryType === "rental" ? (inquiry.customer_street || "") : (inquiry.billing_street || inquiry.delivery_street || ""),
      house_number: "",
      postal_code: inquiryType === "rental" ? (inquiry.customer_postal_code || "") : (inquiry.billing_postal_code || inquiry.delivery_postal_code || ""),
      city: inquiryType === "rental" ? (inquiry.customer_city || "") : (inquiry.billing_city || inquiry.delivery_city || ""),
      country: "Deutschland",
      tax_id: inquiry.vat_id || null,
      show_tax_id: isBusiness && Boolean(inquiry.vat_id),
      contact_email: customerEmail,
      contact_phone: inquiry.customer_phone || null,
      credit_limit: 0,
      payment_due_days: paymentDueDays,
    };

    // Nur-Gruppenpreise: Gruppe je Position aus dem Angebot übernehmen (auch wenn der Editor sie nicht mitschickt).
    const offerPayloadForGroups = (inquiry.offer_payload ?? {}) as { hide_item_prices?: boolean; groups?: { id: string; name: string }[]; items?: { product_name?: string; group_id?: string }[] };
    const groupByName = new Map((offerPayloadForGroups.items ?? []).filter((x) => x.group_id && x.product_name).map((x) => [String(x.product_name), String(x.group_id)]));
    const pdfItems = items.map((i) => ({
      group_id: (i as { group_id?: string }).group_id || groupByName.get(String(i.product_name)) || undefined,
      product_name: i.name_override || i.product_name,
      description: i.description_override || i.description,
      quantity: i.quantity,
      articles: i.articles,
      quantity_unit: i.quantity_unit,
      period_free: i.period_free,
      unit: i.unit,
      unit_code: i.unit_code,
      duration: i.duration,
      price_basis: i.price_basis,
      rental_period_label: i.rental_period_label,
      unit_price: i.unit_price,
      discount_percent: i.discount_percent,
      total_price: Math.round(i.quantity * i.unit_price * (1 - (i.discount_percent || 0) / 100) * 100) / 100,
      rental_start: i.rental_start,
      rental_end: i.rental_end,
      vat_rate: i.vat_rate ?? 19,
      // Einheit nur ausweisen, solange Menge × Einzelpreis noch zur (ggf. von Hand geänderten) Position passt.
      measure: i.measure && Math.abs(i.measure.quantity * i.measure.unit_price - i.quantity * i.unit_price) < 0.015 ? i.measure : undefined,
      image_url: normalizeImageUrl(i.image_url) as string | null,
    }));

    const servicesWithPrices: Parameters<typeof generateOfferPdf>[0]["servicesWithPrices"] = items.flatMap((item, idx) =>
      (item.addons ?? [])
        .filter((a) => a.amount !== 0)
        .map((a, ai) => ({
          id: `${idx}-${a.key || ai}`,
          name: a.note ? `${a.label} (${a.note})` : a.label,
          description: (addonExplanation(a, item) || undefined) as string | undefined,
          pricePercent: null,
          amount: a.amount,
          days: a.basis === "full_period" && Number(a.days) > 0 ? Number(a.days) : undefined,
          allocations: [{ itemIndex: idx, amount: a.amount }],
        })),
    );
    if (setupCost > 0) {
      servicesWithPrices.push({ id: "setup", name: "Aufbau / Montage vor Ort", description: undefined, pricePercent: null, amount: setupCost, allocations: [] });
    }
    if (dismantleCost > 0) {
      servicesWithPrices.push({ id: "dismantle", name: "Abbau / Demontage vor Ort", description: undefined, pricePercent: null, amount: dismantleCost, allocations: [] });
    }
    if (returnLoc && returnLoc.cost > 0) {
      servicesWithPrices.push({ id: "return-location", name: `Rückgabe an anderem Standort (${returnLoc.name})`, description: undefined, pricePercent: null, amount: returnLoc.cost, allocations: [] });
    }
    const servicesSurcharge = servicesWithPrices.reduce((sum, s) => sum + s.amount, 0);

    const missingImages = pdfItems.filter((i) => !i.image_url).map((i) => i.product_name);
    if (missingImages.length) {
      try {
        const resolved = await resolveImagesByName(service, missingImages);
        for (const item of pdfItems) {
          if (item.image_url) continue;
          item.image_url = resolved.get((item.product_name || "").trim().toLowerCase()) || null;
        }
      } catch (err) {
        console.error("Bildauflösung fehlgeschlagen:", err);
      }
    }

    let staffName = str(body.staff_name, 120);
    if (!staffName) {
      const { data: sp } = await service
        .from("staff_profiles")
        .select("first_name, last_name")
        .eq("user_id", user.id)
        .maybeSingle();
      staffName = [sp?.first_name, sp?.last_name].filter(Boolean).join(" ").trim();
    }
    if (!staffName) staffName = "SLT Rental";

    if (depositInfo) {
      const dn = depositSummaryNote(depositInfo);
      if (dn && !(notes ?? "").includes("Kautionsabrechnung vom")) notes = [notes, dn].filter(Boolean).join("\n\n");
    }
    if (rentalRefund) notes = [notes, `Mietguthaben ${money(rentalRefund.amount)} bereits am ${rentalRefund.date} ${rentalRefund.method === "transfer" ? "per Überweisung" : "über Stripe auf das ursprüngliche Zahlungsmittel"} erstattet. Zahlungsstand nach Erstattung: ${money(Math.max(0, settledInvoiceBalance(totals.grossAmount, amountPaid, rentalRefund.amount)))}.`].filter(Boolean).join("\n\n");
    const form = await resolveAddressForm(service, inquiry);
    const pdfBytes = await generateOfferPdf({
      documentGreeting: { addressForm: form, salutation: salutationLine({ address_form: form, salutation: inquiry.customer_salutation ?? inquiry.salutation, name: customerName }) },
      extraFields: invoiceExtraFields(inquiry.offer_payload, body.extra_fields),
      depositSettlement: depositInfo ?? undefined,
      orderCode: (inquiry as { order_code?: string | null }).order_code ?? null,
      documentType: displayKind,
      hideItemPrices: inquiryType === "rental" && offerPayloadForGroups.hide_item_prices === true,
      priceGroups: Array.isArray(offerPayloadForGroups.groups) ? offerPayloadForGroups.groups.map((g) => ({ id: String(g.id), name: String(g.name ?? "") })) : undefined,
      businessType: inquiryType,
      offerNumber: invoiceNumber,
      offerDate: isoDate(invoiceDate),
      validUntil: isoDate(dueDate),
      dueDate: isoDate(dueDate),
      servicePeriodStart: servicePeriodStart ?? undefined,
      servicePeriodEnd: servicePeriodEnd ?? undefined,
      parentInvoiceNumber: parentInvoiceNumber ?? undefined,
      sourceOfferNumber: sourceOfferNumber ?? undefined,
      profile,
      items: pdfItems,
      deliveryCost: deliveryCostDelivery + deliveryCostReturn,
      deliveryCostDelivery,
      deliveryCostReturn,
      servicesSurcharge,
      servicesWithPrices,
      netAmount: totals.netAmount,
      vatRate: totals.vatRate,
      vatAmount: totals.vatAmount,
      grossAmount: totals.grossAmount,
      nonTaxableNet: totals.nonTaxableNet,
      isReverseCharge: false,
      notes,
      validDays: paymentDueDays,
      deposit,
      additionalServices: [],
      staffName,
      issuingLocation: locationKey,
      deliveryAddress: deliveryRequested ? deliveryAddress : undefined,
      paymentTerms,
      paymentTermsCustom: paymentTerms === "custom" ? paymentTermsCustom : undefined,
      payments,
      rentalRefund,

    });

    // Return before any storage, invoice, payment, schedule or mail mutation.
    if (isPreview) return json({ preview: true, pdf_base64: encodeBase64(pdfBytes), gross_amount: totals.grossAmount, refund_block: refundBlock, refund_basis_id: refundBasisId });

    const safeName = (profile.company_name || "Kunde")
      .replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue")
      .replace(/Ä/g, "Ae").replace(/Ö/g, "Oe").replace(/Ü/g, "Ue").replace(/ß/g, "ss")
      .replace(/[^a-zA-Z0-9_\- ]/g, "_").replace(/\s+/g, "_");
    const fileName = `${DOC_LABEL[displayKind]}_SLTRental_${invoiceNumber}_${safeName}.pdf`;
    const filePath = `inquiry-invoices/${inquiryType}/${inquiry.id}/${fileName}`;

    const { error: uploadError } = await service.storage
      .from("b2b-invoices")
      .upload(filePath, pdfBytes, { contentType: "application/pdf", upsert: true });
    if (uploadError) {
      console.error("Upload error:", uploadError.message);
      return json({ error: "Rechnungs-PDF konnte nicht gespeichert werden" }, 500);
    }
    const { data: signed } = await service.storage
      .from("b2b-invoices")
      .createSignedUrl(filePath, 60 * 60 * 24 * 365);
    const fileUrl = signed?.signedUrl || "";

    // ── E-Mail an den Kunden (persönlich formuliert, mit Bankdaten und Restbetrag) ──
    const balanceDue = settledInvoiceBalance(totals.grossAmount, amountPaid, rentalRefund?.amount);
    const fullyPaid = balanceDue <= 0.009;

    const rowsHtml = items.map((i) => {
      const pct = Number(i.discount_percent) || 0;
      const gross = Math.round(i.quantity * i.unit_price * 100) / 100;
      const savings = Math.round(gross * (pct / 100) * 100) / 100;
      const net = Math.round((gross - savings) * 100) / 100;
      const addonsHtml = (i.addons ?? [])
        .filter((a) => Number(a.amount) !== 0)
        .map(
          (a) =>
            `<div style="color:#6b7280;font-size:12px;margin-top:2px;">&#8627; ${escapeHtml(a.label)}${a.note ? ` (${escapeHtml(a.note)})` : ""} – ${money(Number(a.amount))}${addonExplanation(a, i) ? `<br><span style="font-size:11px;">${escapeHtml(addonExplanation(a, i))}</span>` : ""}</div>`,
        )
        .join("");
      return `
      <div style="padding:10px 0;border-bottom:1px solid #e5e7eb;">
        <div style="font-weight:bold;font-size:14px;">${escapeHtml(i.product_name)}</div>
        ${i.description ? `<div style="color:#6b7280;font-size:12px;margin-top:2px;">${escapeHtml(i.description)}</div>` : ""}
        ${Number(i.vat_rate) === 0 ? `<div style="color:#6b7280;font-size:12px;margin-top:2px;">Nicht steuerbarer Schadensersatz (0 % USt)</div>` : ""}
        ${addonsHtml}
        <table style="width:100%;border-collapse:collapse;margin-top:6px;font-size:13px;"><tr>
          <td style="color:#6b7280;padding:0;">${i.quantity}${i.unit ? ` ${escapeHtml(i.unit)}` : ""} &times; ${money(i.unit_price)}</td>
          <td style="text-align:right;padding:0;"><strong>${money(net)}</strong></td>
        </tr></table>
      </div>`;
    }).join("");

    const paymentsHtml = payments
      .map(
        (p: RecordedPayment) =>
          `<div style="font-size:13px;color:#6b7280;overflow-wrap:anywhere;">${escapeHtml(p.label)} vom ${escapeHtml(new Date(p.date).toLocaleDateString("de-DE"))}${p.reference ? ` (${escapeHtml(p.reference.length > 24 ? `${p.reference.slice(0, 12)}...${p.reference.slice(-8)}` : p.reference)})` : ""}: − ${money(p.amount)}</div>`,
      )
      .join("");

    const t = (du: string, sie: string) => byForm(form, du, sie);
    const paymentEmailText = paymentTerms === "custom"
      ? escapeHtml(paymentTermsCustom).replace(/\n/g, "<br>")
      : form === "du"
      ? (PAYMENT_EMAIL_DU[paymentTerms] ?? PAYMENT_EMAIL_DU.net_14)
      : (PAYMENT_EMAIL[paymentTerms] ?? PAYMENT_EMAIL.net_14);

    const headline = `${t("Deine", "Ihre")} ${DOC_LABEL[displayKind]} ${invoiceNumber}`;

    const greetingName = (customerName || "").trim();
    const intro = invoiceKind === "supplement"
      ? `vielen Dank, dass ${t("du die Miete bei uns verlängert hast. Anbei erhältst du", "Sie die Miete bei uns verlängert haben. Anbei erhalten Sie")} den Nachtrag${parentInvoiceNumber ? ` zur Rechnung ${escapeHtml(parentInvoiceNumber)}` : ""} mit den zusätzlichen Leistungen.`
      : invoiceKind === "installment"
      ? `vielen Dank für die laufende Zusammenarbeit. Anbei ${t("erhältst du", "erhalten Sie")} die ${installmentNumber}. Abschlagsrechnung zu unserem Auftrag${sourceOfferNumber ? ` ${escapeHtml(sourceOfferNumber)}` : ""}. Der Abschlag wird später in der Schlussrechnung verrechnet.`
      : displayKind === "final"
      ? `herzlichen Dank für ${t("deinen Auftrag. Anbei erhältst du", "Ihren Auftrag. Anbei erhalten Sie")} die Schlussrechnung${sourceOfferNumber ? ` zu unserem Auftrag ${escapeHtml(sourceOfferNumber)}` : ""}.${deductions.length ? ` ${t("Deine", "Ihre")} ${deductions.length === 1 ? "Abschlagsrechnung ist" : `${deductions.length} Abschlagsrechnungen sind`} darin bereits abgezogen.` : ""}`
      : t("herzlichen Dank für deinen Auftrag und das Vertrauen in SLT Rental – es hat uns gefreut, dich mit unserer Technik zu unterstützen. Anbei findest du deine Rechnung als PDF.",
          "herzlichen Dank für Ihren Auftrag und das Vertrauen in SLT Rental – es hat uns gefreut, Sie mit unserer Technik zu unterstützen. Anbei finden Sie Ihre Rechnung als PDF.");

    const bankBlock = `
    <div style="background:#f1f5f9;border-left:4px solid #00507d;padding:12px 16px;margin:20px 0;border-radius:4px;font-size:14px;">
      ${fullyPaid
        ? `<strong>Nichts mehr zu tun:</strong><br>${t("Deine", "Ihre")} Zahlung${payments.length > 1 ? "en" : ""} über ${money(amountPaid)} ${payments.length > 1 ? "haben" : "hat"} den Rechnungsbetrag vollständig ausgeglichen. Vielen Dank!`
        : `<strong>Offener Betrag: ${money(balanceDue)}</strong><br>${paymentEmailText}<br>
      Fällig am <strong>${escapeHtml(fmtDE(dueDate))}</strong><br><br>
      <strong>Unsere Bankverbindung</strong><br>
      Kontoinhaber: ${escapeHtml(SLT_COMPANY.name)}<br>
      Bank: ${escapeHtml(SLT_COMPANY.bankName)}<br>
      IBAN: <strong>${escapeHtml(SLT_COMPANY.iban)}</strong><br>
      BIC: ${escapeHtml(SLT_COMPANY.bic)}<br>
      Verwendungszweck: <strong>${escapeHtml(invoiceNumber)}</strong>`}
      ${sourceOfferNumber ? `<br><span style="color:#6b7280;font-size:13px;">Diese Rechnung gehört zu unserem Angebot ${escapeHtml(sourceOfferNumber)}.</span>` : ""}
    </div>`;

    const emailHtml = `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;padding:16px;background:#ffffff;font-family:Arial,Helvetica,sans-serif;color:#1a1a1a;">
<div style="max-width:600px;margin:0 auto;">
  <h2 style="color:#00507d;margin:0 0 16px;">${escapeHtml(headline)}</h2>
  <p>${escapeHtml(salutationLine({ address_form: form, salutation: inquiry.customer_salutation ?? inquiry.salutation, name: greetingName }))}</p>
  <p>${intro}</p>
  ${servicePeriodStart ? `<p style="font-size:14px;"><strong>Leistungszeitraum:</strong> ${escapeHtml(new Date(servicePeriodStart).toLocaleDateString("de-DE"))}${servicePeriodEnd ? ` – ${escapeHtml(new Date(servicePeriodEnd).toLocaleDateString("de-DE"))}` : ""}</p>` : ""}
  <div style="margin:16px 0;border-top:2px solid #00507d;">
    ${rowsHtml}
    ${deliveryCostDelivery > 0 ? `<div style="padding:10px 0;border-bottom:1px solid #e5e7eb;font-size:14px;">Transportkosten Anlieferung <strong style="float:right;">${money(deliveryCostDelivery)}</strong></div>` : ""}
    ${deliveryCostReturn > 0 ? `<div style="padding:10px 0;border-bottom:1px solid #e5e7eb;font-size:14px;">Transportkosten Abholung <strong style="float:right;">${money(deliveryCostReturn)}</strong></div>` : ""}
    ${setupCost > 0 ? `<div style="padding:10px 0;border-bottom:1px solid #e5e7eb;font-size:14px;">Aufbau / Montage <strong style="float:right;">${money(setupCost)}</strong></div>` : ""}
    ${dismantleCost > 0 ? `<div style="padding:10px 0;border-bottom:1px solid #e5e7eb;font-size:14px;">Abbau / Demontage <strong style="float:right;">${money(dismantleCost)}</strong></div>` : ""}
    ${returnLoc && returnLoc.cost > 0 ? `<div style="padding:10px 0;border-bottom:1px solid #e5e7eb;font-size:14px;">Rückgabe an anderem Standort (${escapeHtml(returnLoc.name)}) <strong style="float:right;">${money(returnLoc.cost)}</strong></div>` : ""}
  </div>
  <p style="font-size:15px;"><strong>Rechnungsbetrag brutto: ${money(totals.grossAmount)}</strong><br>
  <span style="color:#6b7280;font-size:13px;">Netto ${money(totals.netAmount)} zzgl. ${totals.vatRate}% MwSt. (${money(totals.vatAmount)})${totals.nonTaxableNet > 0 ? ` – davon nicht steuerbarer Schadensersatz: ${money(totals.nonTaxableNet)}` : ""}</span></p>
  ${amountPaid > 0 ? `<div style="margin:12px 0;padding:10px 14px;background:#f8fafc;border-radius:4px;">
    <div style="font-size:14px;font-weight:bold;">Bereits erhaltene Zahlungen: − ${money(amountPaid)}</div>
    ${paymentsHtml}
    <div style="margin-top:6px;font-size:15px;font-weight:bold;color:${fullyPaid ? "#0b7a42" : "#b45309"};">
      ${fullyPaid ? "Rechnung vollständig ausgeglichen" : `Noch zu zahlen: ${money(balanceDue)}`}
    </div>
  </div>` : ""}
  ${bankBlock}
  ${notes ? `<p style="white-space:pre-wrap;">${escapeHtml(notes)}</p>` : ""}
  <p>${t("Wenn du Fragen zur Rechnung hast oder wieder Technik benötigst, melde dich einfach – wir sind gerne für dich da.", "Wenn Sie Fragen zur Rechnung haben oder wieder Technik benötigen, melden Sie sich einfach – wir sind gerne für Sie da.")}</p>
  <p style="margin-top:24px;">Herzliche Grüße<br>${escapeHtml(staffName)}<br>${t("Dein", "Ihr")} SLT Rental Team – Standort ${escapeHtml(loc.name)}<br>
  Tel. ${escapeHtml(loc.phone)} · <a href="mailto:${escapeHtml(loc.email)}" style="color:#00507d;">${escapeHtml(loc.email)}</a></p>
</div></body></html>`;


    let emailSent = false;

    // ── Rechnung speichern (direkt finalisiert) ──
    const { data: inserted, error: insErr } = await service
      .from("inquiry_invoices")
      .insert({
        invoice_number: invoiceNumber,
        rental_refund_basis_id: refundBasisId,
        invoice_kind: invoiceKind,
        parent_invoice_id: parentInvoiceId,
        offer_number: sourceOfferNumber,
        inquiry_type: inquiryType,
        rental_inquiry_id: inquiryType === "rental" ? inquiry.id : null,
        sales_inquiry_id: inquiryType === "sales" ? inquiry.id : null,
        crm_customer_id: inquiry.crm_customer_id ?? null,
        location: locationKey,
        location_email: loc.email,
        customer_kind: isBusiness ? "business" : "private",
        company_name: companyName,
        customer_name: customerName || null,
        customer_email: customerEmail,
        customer_phone: inquiry.customer_phone ?? null,
        vat_id: inquiry.vat_id ?? null,
        customer_street: profile.street || null,
        customer_postal_code: profile.postal_code || null,
        customer_city: profile.city || null,
        delivery_requested: deliveryRequested,
        delivery_street: deliveryRequested ? deliveryAddress.street || null : null,
        delivery_postal_code: deliveryRequested ? deliveryAddress.postal_code || null : null,
        delivery_city: deliveryRequested ? deliveryAddress.city || null : null,
        service_period_start: servicePeriodStart,
        service_period_end: servicePeriodEnd,
        invoice_date: isoDate(invoiceDate),
        due_date: isoDate(dueDate),
        payment_terms: paymentTerms,
        payment_terms_custom: paymentTerms === "custom" ? paymentTermsCustom : null,
        payment_due_days: paymentDueDays,
        net_amount: totals.netAmount,
        vat_rate: totals.vatRate,
        vat_amount: totals.vatAmount,
        gross_amount: totals.grossAmount,
        delivery_cost_delivery: deliveryCostDelivery,
        delivery_cost_return: deliveryCostReturn,
        setup_cost: setupCost,
        dismantle_cost: dismantleCost,
        return_location: returnLoc?.key ?? null,
        return_location_cost: returnLocationCost,
        deposit,
        notes,
        paid_amount: amountPaid,
        payments,
        installment_number: installmentNumber,
        deducted_installments: deductions,

        // Zuerst als Entwurf anlegen, damit die Positionen noch gespeichert werden dürfen
        // (GoBD-Trigger sperrt Positionen finalisierter Rechnungen). Direkt danach finalisieren.
        status: "draft",
        file_url: fileUrl,
        file_name: fileName,
        file_path: filePath,
        email_sent: false,
        email_sent_at: null,
        created_by: user.id,
        created_by_name: staffName,
      })
      .select("id")
      .single();

    if (insErr || !inserted) {
      console.error("Rechnung konnte nicht gespeichert werden:", insErr?.message);
      return json({ error: "Rechnung konnte nicht gespeichert werden" }, 500);
    }

    const itemRows = items.map((i, index) => ({
      invoice_id: inserted.id,
      position: index + 1,
      product_name: i.name_override || i.product_name,
      description: i.description_override || i.description || null,
      // Mit echter Einheit (Liter / 15 Min) speichern, wie sie auf dem PDF steht.
      quantity: pdfItems[index]?.measure ? pdfItems[index].measure!.quantity : i.quantity,
      unit: pdfItems[index]?.measure ? measureUnitLabel(pdfItems[index].measure!.unit) : i.unit ?? null,
      unit_price: pdfItems[index]?.measure ? pdfItems[index].measure!.unit_price : i.unit_price,
      discount_percent: i.discount_percent,
      total_price: Math.round(i.quantity * i.unit_price * (1 - (i.discount_percent || 0) / 100) * 100) / 100,
      rental_start: i.rental_start ?? null,
      rental_end: i.rental_end ?? null,
      vat_rate: i.vat_rate ?? 19,
      addons: i.addons ?? [],
      image_url: pdfItems[index]?.image_url ?? null,
    }));
    const { error: itemErr } = await service.from("inquiry_invoice_items").insert(itemRows);
    if (itemErr) {
      console.error("Positionen konnten nicht gespeichert werden:", itemErr.message);
      return json({ error: "Rechnungspositionen konnten nicht gespeichert werden" }, 500);
    }

    // Erst jetzt finalisieren – ab hier sind Rechnung und Positionen unveränderlich.
    const { error: finalErr } = await service
      .from("inquiry_invoices")
      .update(
        fullyPaid
          ? { status: "paid", paid_at: new Date().toISOString() }
          : { status: "open" },
      )
      .eq("id", inserted.id);
    if (finalErr) {

      console.error("Rechnung konnte nicht finalisiert werden:", finalErr.message);
      return json({ error: "Rechnung konnte nicht finalisiert werden" }, 500);
    }

    const testCredits = await completeTestInvoiceDocuments(service, "inquiry_invoices", inserted.id);
    if (testCredits.length) return json({ success: true, invoice_id: inserted.id, invoice_number: invoiceNumber,
      file_url: fileUrl, gross_amount: totals.grossAmount, email_sent: false, test_credits: testCredits });

    // Abschlag gestellt → nächste Fälligkeit im Abschlagsplan weiterschieben.
    if (invoiceKind === "installment" && inquiry.installment_enabled) {
      const interval = Math.max(1, Number(inquiry.installment_interval_months) || 1);
      const today = isoDate(new Date());
      const base = inquiry.installment_next_due && inquiry.installment_next_due > today ? inquiry.installment_next_due : (inquiry.installment_next_due || today);
      let next = nextInstallmentDate(base, interval, inquiry.installment_interval_days);
      while (next <= today) next = nextInstallmentDate(next, interval, inquiry.installment_interval_days);
      const { error: planErr } = await service
        .from(table)
        .update({ installment_next_due: next, installment_reminded_on: null })
        .eq("id", inquiry.id);
      if (planErr) console.error("Abschlagsplan konnte nicht fortgeschrieben werden:", planErr.message);
    }

    // Erst nach vollständig gespeicherten und finalisierten Positionen versenden.
    const feedbackHtml = await rentalFeedbackEmail(service, "inquiry", inserted.id);
    if (resendKey) {
      try {
        const res = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: { Authorization: `Bearer ${resendKey}`, "Content-Type": "application/json" },
          body: JSON.stringify({
            from: `SLT-Rental <noreply@${Deno.env.get("RESEND_DOMAIN") || "slt-rental.de"}>`,
            to: [invoiceEmail],
            cc: Array.from(new Set([loc.email, str(inquiry.location_email)].filter((e) => e && e !== invoiceEmail))),
            reply_to: loc.email,
            subject: await codedSubject(service, `${DOC_LABEL[displayKind]} von SLT Rental – ${invoiceNumber}`, { table, id: inquiry.id }),
            html: emailHtml.replace("</div></body>", `${feedbackHtml}</div></body>`),
            attachments: [{ filename: fileName, content: encodeBase64(pdfBytes) }],
          }),
        });
        if (res.ok) {
          emailSent = true;
          await service.from("inquiry_invoices").update({ email_sent: true, email_sent_at: new Date().toISOString() }).eq("id", inserted.id);
        } else {
          console.error("Resend error:", res.status, await res.text());
        }
      } catch (err) {
        console.error("Resend exception:", err);
      }
    } else {
      console.log("RESEND_API_KEY fehlt – Rechnung wurde nur erzeugt, nicht versendet");
    }


    return json({
      success: true,
      invoice_id: inserted.id,
      invoice_number: invoiceNumber,
      file_url: fileUrl,
      gross_amount: totals.grossAmount,
      email_sent: emailSent,
    });
  } catch (err) {
    console.error("send-inquiry-invoice error:", err);
    return json({ error: "Unerwarteter Fehler" }, 500);
  }
});
