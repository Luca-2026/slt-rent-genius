import type { SalesFinancing } from "../../../../supabase/functions/_shared/sales-offer";
import { normalizeOpenEndedUnit, normalizeOpenEndedDuration, type OpenEndedUnit } from "@/lib/installments";
import { DepositSettlementCard } from "./DepositSettlementCard";
import { SalesDeliverySection } from "@/components/b2b/protocols/SalesDeliverySection";
import { salesDeliveryAllowed } from "../../../../supabase/functions/_shared/sales-delivery-eligibility";
import { RentalCancellationDialog } from "./RentalCancellationDialog";
import { OrderRefundOverview } from "./OrderRefundOverview";
import { CreditNoteRefund } from "./CreditNoteRefund";
import { ReturnReminderActions } from "./ReturnReminderActions";
import { ResendOfferButton } from "./ResendOfferButton";
import { InvoicePdfButton } from "./InvoicePdfButton";
import { requestedCoupon } from "@/lib/requestedCoupon";
import { ReturnChargesSummary } from "./ReturnChargesSummary";
import { depositBlocksInvoice, paymentsUpToRent, useDepositState } from "./useDepositState";
import { useStaffAccess } from "@/hooks/useStaffAccess";
import { ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { ChevronDown, ChevronUp, ExternalLink, FileCheck2, FilePlus2, PenLine, Pencil, Receipt, Trash2, UserCheck, UserMinus, Wallet } from "lucide-react";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { INQUIRY_STATUSES, canTransition, type InquiryStatus } from "@/lib/inquiryStatus";
import { InquiryStatusBadge } from "./InquiryStatusBadge";
import { OrderCodeBadge } from "./OrderCodeBadge";
import { InquiryLocationSection } from "./InquiryLocationSection";
import { requestedItemsOf } from "./types";
import { OfferDecisionHistory } from "./OfferDecisionHistory";
import { inquiryDraftKey, listServerDraftsForInquiry, readInquiryDraft } from "./offerDraftStorage";
import { InquiryOfferForm, type OfferDeliveryAddress } from "./InquiryOfferForm";
import { OfferAcceptanceNotice } from "./OfferAcceptanceNotice";
import { OnSiteOfferSignDialog } from "./OnSiteOfferSignDialog";
import { canSignOfferOnSite } from "@/lib/onsiteSign";
import { useInquiryActions } from "./useInquiryActions";
import { InquiryCustomerCard, type CustomerKind } from "./InquiryCustomerCard";
import { DesktopOnly, MobileCollapsible } from "./ResponsiveSlot";
import { RejectInquiryDialog } from "./RejectInquiryDialog";
import { OrderConfirmationCard } from "./OrderConfirmationCard";
import { SignBookingStatus } from "./SignBookingStatus";
import { InquiryPaymentsCard, parseInquiryPayments } from "./InquiryPaymentsCard";
import { StripePaymentCard } from "./StripePaymentCard";
import type { OfferLine, OfferLineAddon } from "./offerMath";
import { formatEuro, parseGroups, cleanExtraFields, quantityUnitShort, withoutBillingDuration, type OfferGroup, type OfferExtraFields, type OrderType, type QuantityUnit } from "./offerMath";
import { useAuth } from "@/hooks/useAuth";
import { InstallmentCard } from "./InstallmentCard";

import type { OfferUnit } from "@/lib/offerUnits";
import { unitLabel } from "@/lib/offerUnits";
import { bankDiscountPresentation } from "@/lib/editorBankDiscount";

/** Einheitenbezeichnung aus dem Angebots-Snapshot zurück auf den Schlüssel mappen. */
const UNIT_BY_LABEL: Record<string, OfferUnit> = {
  "stück": "stueck",
  pauschal: "pauschal",
  arbeitstag: "arbeitstage",
  arbeitstage: "arbeitstage",
  miettag: "miettage",
  miettage: "miettage",
  kalendertag: "kalendertage",
  kalendertage: "kalendertage",
  woche: "wochen",
  wochen: "wochen",
  monat: "monate",
  monate: "monate",
  jahr: "jahre",
  jahre: "jahre",
};

/**
 * Im Angebots-Snapshot steht `quantity` bereits als Artikel × Dauer und die Dauer
 * nur noch als Text ("3 Artikel × 5 Kalendertage") in der Beschreibung.
 * Daraus Artikelzahl, Dauer und Einheit zurückgewinnen, damit die Rechnung
 * dieselben Positionstexte zeigt wie das Angebot.
 */
const PERIOD_SUFFIX = /\s*(\d+)\s*Artikel\s*[×x]\s*(\d+)\s*([A-Za-zÄÖÜäöüß]+)\s*$/;

function splitQuantity(
  description: string,
  quantity: number,
  unitLabelText: string,
): { quantity: number; duration: number; unit: OfferUnit; description: string } {
  const fallbackUnit = UNIT_BY_LABEL[unitLabelText.trim().toLowerCase()] ?? "stueck";
  const match = description.match(PERIOD_SUFFIX);
  if (match) {
    const articles = Number(match[1]) || 1;
    const duration = Number(match[2]) || 1;
    const unit = UNIT_BY_LABEL[match[3].trim().toLowerCase()] ?? fallbackUnit;
    return {
      quantity: articles,
      duration,
      unit,
      description: description.replace(PERIOD_SUFFIX, "").trim(),
    };
  }
  // Ohne Suffix enthielt das Angebot genau einen Artikel; `quantity` ist dann
  // bei Zeiteinheiten die Mietdauer (z. B. 5 Kalendertage), nicht die Stückzahl.
  // Pauschalpositionen haben immer Dauer 1 – dort ist `quantity` die Stückzahl.
  const qty = quantity || 1;
  if (fallbackUnit !== "stueck" && fallbackUnit !== "pauschal") {
    return { quantity: 1, duration: qty, unit: fallbackUnit, description };
  }
  return { quantity: qty, duration: 1, unit: fallbackUnit, description };
}

/** Angebots-Snapshot in Formular-Positionen übersetzen (inkl. Zusatzoptionen). */
export function offerPayloadToLines(payload: unknown): {
  items: (OfferLine & { custom_period?: boolean })[];
  costs?: {
    delivery_cost_delivery: number;
    delivery_cost_return: number;
    setup_cost: number;
    return_mode?: "customer" | "collection";
    dismantle_cost: number;
    return_location: string | null;
    return_location_cost: number;
    deposit: number;
  };
  meta: {
    payment_terms: string | null; payment_terms_custom: string | null; valid_days: number | null; notes: string | null; open_ended: boolean; min_months?: number; minimum_duration?: number; open_ended_unit?: OpenEndedUnit;
    financing?: SalesFinancing; undated_offer?: boolean; use_saturday?: boolean; use_sunday?: boolean;
    open_ended_independent_pricing?: boolean;
    /** Paket 3b – fehlen bei alten Angeboten. */
    groups?: OfferGroup[]; extra_fields?: OfferExtraFields; order_type?: OrderType; terms_text?: string; hide_item_prices?: boolean;
  };
  delivery: OfferDeliveryAddress | null;
} | null {
  const p = payload as
    | {
        items?: Array<Record<string, unknown>>;
        delivery_cost_delivery?: number;
        delivery_cost_return?: number;
        setup_cost?: number;
        return_mode?: "customer" | "collection";
        dismantle_cost?: number;
        return_location?: string | null;
        return_location_cost?: number;
        deposit?: number;
        payment_terms?: string;
        payment_terms_custom?: string | null;
        valid_days?: number;
        notes?: string | null;
        open_ended?: boolean;
        open_ended_independent_pricing?: boolean;
        financing?: SalesFinancing;
        undated_offer?: boolean;
        use_saturday?: boolean; use_sunday?: boolean;
        min_months?: number; minimum_duration?: number; open_ended_unit?: OpenEndedUnit;
        groups?: unknown;
        extra_fields?: unknown;
        order_type?: unknown; terms_text?: unknown; hide_item_prices?: boolean;
        delivery_requested?: boolean;
        delivery_address?: { street?: string; postal_code?: string; city?: string };
      }
    | null
    | undefined;
  if (!p || !Array.isArray(p.items) || p.items.length === 0) return null;
  const items: (OfferLine & { custom_period?: boolean })[] = p.items.map((raw) => {
    const legacy = splitQuantity(
      typeof raw.description === "string" ? raw.description : "",
      Number(raw.quantity) || 1,
      String(raw.unit ?? ""),
    );
    // Neuere Angebote speichern Stückzahl (articles), Dauer und Einheitencode getrennt –
    // dann diese direkt nehmen, sonst würde quantity (= Stück × Dauer) als Stückzahl gelesen.
    const articles = Number(raw.articles);
    const dur = Number(raw.duration);
    const split = articles > 0 && dur > 0 && typeof raw.unit_code === "string" && raw.unit_code
      ? { ...legacy, quantity: articles, duration: dur, unit: raw.unit_code as typeof legacy.unit }
      : legacy;
    return ({
    product_name: String(raw.product_name ?? ""),
    period_free: raw.period_free === true,
    vat_rate: raw.vat_rate === 0 ? 0 : 19,
    ...(["rental", "damage", "municipal", "deposit"].includes(String(raw.payment_cost_kind)) ? { payment_cost_kind: raw.payment_cost_kind as OfferLine["payment_cost_kind"] } : {}),
    description: split.description,
    ...(["week", "event", "weekend", "customer", "tier"].includes(String(raw.price_basis)) ? { price_basis: raw.price_basis as OfferLine["price_basis"] } : {}),
    ...(typeof raw.rental_period_label === "string" ? { rental_period_label: raw.rental_period_label } : {}),
    quantity: split.quantity,
    duration: split.duration,
    duration_override: Number(raw.duration_override) > 0 ? Number(raw.duration_override) : undefined,
    ...(typeof raw.use_saturday === "boolean" ? { use_saturday: raw.use_saturday } : {}),
    ...(typeof raw.use_sunday === "boolean" ? { use_sunday: raw.use_sunday } : {}),
    unit: split.unit,
    // Jede Position behält ihre eigene Einheit/Dauer aus dem Angebot.
    custom_period: true,
    unit_price: Number(raw.unit_price) || 0,
    discount_percent: Number(raw.discount_percent) || 0,
    rental_start: typeof raw.rental_start === "string" ? raw.rental_start : typeof raw.start_date === "string" ? raw.start_date : undefined,
    rental_end: typeof raw.rental_end === "string" ? raw.rental_end : typeof raw.end_date === "string" ? raw.end_date : undefined,
    delivery_at: typeof raw.delivery_at === "string" ? raw.delivery_at : undefined,
    collection_at: typeof raw.collection_at === "string" ? raw.collection_at : undefined,
    ...(typeof raw.rental_start_time === "string" ? { rental_start_time: raw.rental_start_time } : {}),
    ...(typeof raw.rental_end_time === "string" ? { rental_end_time: raw.rental_end_time } : {}),
    ...(typeof raw.product_slug === "string" ? { product_slug: raw.product_slug } : {}),
    image_url: typeof raw.image_url === "string" ? raw.image_url : undefined,
    // Paket 3b (fehlen bei alten Angeboten)
    ...(typeof raw.group_id === "string" ? { group_id: raw.group_id } : {}),
    ...(raw.quantity_unit === "m2" || raw.quantity_unit === "lfm" || raw.quantity_unit === "liter" ? { quantity_unit: raw.quantity_unit as QuantityUnit } : {}),
    ...(raw.measure && typeof raw.measure === "object" ? { measure: raw.measure as OfferLine["measure"] } : {}),
    ...(typeof raw.name_override === "string" && raw.name_override ? { name_override: raw.name_override } : {}),
    ...(typeof raw.description_override === "string" && raw.description_override ? { description_override: raw.description_override } : {}),
    addons: Array.isArray(raw.addons)
      ? (raw.addons as Array<Record<string, unknown>>).map((a) => ({
          key: String(a.key ?? "addon"),
          ...(["rental", "damage", "municipal", "deposit"].includes(String(a.payment_cost_kind)) ? { payment_cost_kind: a.payment_cost_kind as OfferLineAddon["payment_cost_kind"] } : {}),
          label: String(a.label ?? "Zusatzoption"),
          amount: Number(a.amount) || 0,
          note: typeof a.note === "string" ? a.note : undefined,
          ...(typeof a.price_type === "string" && typeof a.basis === "string"
            ? {
                price_type: a.price_type as "flat" | "per_unit" | "percent",
                basis: a.basis as "line" | "full_period" | "once",
                rate: Number(a.rate) || 0,
                days: a.days != null ? Number(a.days) : null,
                period_start: typeof a.period_start === "string" ? a.period_start : null,
                period_end: typeof a.period_end === "string" ? a.period_end : null,
                // Übernommene Beträge bleiben exakt wie im Angebot.
                manual: a.manual === true,
                ...(a.days_manual === true ? { days_manual: true } : {}),
                ...(typeof a.days_reason === "string" ? { days_reason: a.days_reason } : {}),
                ...(a.optional === true
                  ? {
                      optional: true,
                      per_day: Number(a.per_day) || Number(a.rate) || 0,
                      ...(typeof a.of_key === "string" ? { of_key: a.of_key } : {}),
                      ...(Number(a.surcharge_percent) > 0 ? { surcharge_percent: Number(a.surcharge_percent) } : {}),
                    }
                  : {}),
              }
            : {}),
        }))
      : undefined,
    });
  });
  return {
    items,
    costs: {
      delivery_cost_delivery: Number(p.delivery_cost_delivery) || 0,
      delivery_cost_return: Number(p.delivery_cost_return) || 0,
      setup_cost: Number(p.setup_cost) || 0,
      return_mode: p.return_mode ?? (Number(p.delivery_cost_return) > 0 ? "collection" : "customer"),
      dismantle_cost: Number(p.dismantle_cost) || 0,
      return_location: typeof p.return_location === "string" ? p.return_location : null,
      return_location_cost: Number(p.return_location_cost) || 0,
      deposit: Number(p.deposit) || 0,
    },
    meta: {
      payment_terms: typeof p.payment_terms === "string" ? p.payment_terms : null,
      payment_terms_custom: typeof p.payment_terms_custom === "string" ? p.payment_terms_custom : null,
      valid_days: Number(p.valid_days) > 0 ? Number(p.valid_days) : null,
      notes: typeof p.notes === "string" ? p.notes : null,
      financing: p.financing,
      open_ended: p.open_ended === true,
      open_ended_independent_pricing: p.open_ended_independent_pricing === true,
      undated_offer: p.undated_offer === true,
      ...(typeof p.use_saturday === "boolean" ? { use_saturday: p.use_saturday } : {}),
      ...(typeof p.use_sunday === "boolean" ? { use_sunday: p.use_sunday } : {}),
      open_ended_unit: normalizeOpenEndedUnit(p.open_ended_unit),
      minimum_duration: normalizeOpenEndedDuration(p.minimum_duration ?? p.min_months, normalizeOpenEndedUnit(p.open_ended_unit)),
      min_months: Number(p.min_months) >= 1 ? Math.floor(Number(p.min_months)) : 1,
      ...(parseGroups(p.groups).length ? { groups: parseGroups(p.groups) } : {}),
      ...(p.hide_item_prices === true ? { hide_item_prices: true } : {}),
      ...(cleanExtraFields(p.extra_fields) ? { extra_fields: cleanExtraFields(p.extra_fields) } : {}),
      ...(p.order_type === "delivery" || p.order_type === "pickup" ? { order_type: p.order_type as OrderType } : {}),
      ...(typeof p.terms_text === "string" && p.terms_text.trim() ? { terms_text: p.terms_text } : {}),
    },
    delivery:
      typeof p.delivery_requested === "boolean"
        ? {
            requested: p.delivery_requested,
            street: p.delivery_address?.street ?? "",
            postal_code: p.delivery_address?.postal_code ?? "",
            city: p.delivery_address?.city ?? "",
          }
        : null,
  };
}

/** Offener Betrag richtet sich nach ausgestellten Rechnungen, sobald es sie gibt – nicht nach dem Angebot. */
export function issuedInvoiceGross(invoices: { invoice_kind: string; status: string; gross_amount: number | null; credited_amount: number | null }[]): number | null {
  const issued = invoices.filter((i) => !["draft", "cancelled"].includes(i.status) && !["credit_note", "deposit_settlement"].includes(i.invoice_kind) && i.gross_amount != null);
  if (issued.length === 0) return null;
  return Math.round(issued.reduce((s, i) => s + Number(i.gross_amount) - (Number(i.credited_amount) || 0), 0) * 100) / 100;
}

/** Kurzform einer Rechnung für die Übersicht im Anfragen-Detail. */

interface InvoiceRow {
  id: string;
  invoice_number: string | null;
  offer_number?: string | null;
  invoice_kind: string;
  invoice_date: string | null;
  gross_amount: number | null;
  status: string;
  file_url: string | null;
  net_amount: number | null;
  vat_amount: number | null;
  credited_amount: number | null;
  installment_number: number | null;
}

const KIND_LABEL: Record<string, string> = {
  invoice: "Rechnung",
  supplement: "Nachtrag",
  credit_note: "Gutschrift",
  installment: "Abschlagsrechnung",
  final: "Schlussrechnung",
};

interface Props {
  table: "rental_inquiries" | "sales_inquiries";
  inquiryType: "rental" | "sales";
  inquiry: {
    id: string;
    status: string;
    location: string | null;
    assigned_to: string | null;
    assigned_name: string | null;
    internal_notes: string | null;
    offer_number: string | null;
    /** Snapshot des versendeten Angebots – Grundlage für die Rechnung. */
    offer_payload?: unknown;
    original_accepted_offer?: { offer_total_gross?: number; offer_file_url?: string; offer_number?: string } | null;
    raw_payload?: unknown;
    feedback_coupon_code?: string | null;
    order_code?: string | null;
    order_confirmed_at?: string | null;

    offer_file_url: string | null;
    offer_total_gross: number | null;
    offer_sent_at: string | null;
    customer_kind?: string | null;
    customer_email?: string | null;
    customer_phone?: string | null;
    customer_name?: string | null;
    financing_desired?: boolean | null;
    financing_term?: string | null;
    financing_down_payment?: string | null;
    first_name?: string | null;
    last_name?: string | null;
    company_name?: string | null;
    vat_id?: string | null;
    customer_street?: string | null;
    customer_postal_code?: string | null;
    customer_city?: string | null;
    billing_street?: string | null;
    billing_postal_code?: string | null;
    billing_city?: string | null;
    /** Mietzeitraum der Anfrage – Basis für die Bestandsprüfung im Angebot. */
    start_date?: string | null;
    end_date?: string | null;
    /** Mietanfragen: angefragte Positionen (für die Standort-Verfügbarkeitsprüfung). */
    requested_items?: unknown;
    use_saturday?: boolean;
    use_sunday?: boolean;
    /** Mietanfragen: verknüpfte B2B-Reservierung (wird beim Standortwechsel mitgezogen). */
    b2b_reservation_id?: string | null;
  };
  defaultItems: (OfferLine & { product_slug?: string })[];
  /** Lieferadresse aus dem öffentlichen Anfrageformular (im Angebot änderbar). */
  defaultDelivery?: OfferDeliveryAddress;
  details: ReactNode;
  onChanged: () => void;
  /** Wird nach dem endgültigen Löschen aufgerufen (nur Super-Admins). */
  onDeleted?: () => void;
  /** "page" = Vollseite mit zwei Spalten (Mietanfragen), Standard = gestapelt (Sheet/Verkauf). */
  layout?: "stacked" | "page";
  /** Vollseite: eingeklappte Kundenanfrage für schmale Bildschirme. */
  mobileDetails?: ReactNode;
  /** Vollseite: Protokollbereich als Karte in der linken Spalte. */
  protocolSection?: ReactNode;
}


type DocMode = "amendment" | "offer" | "revise" | "invoice" | "final" | "order" | "deposit";
const DOC_MODE_PREFIX = "slt.inquiry-doc-mode.v1:";

function rememberDocMode(inquiryId: string, mode: DocMode) {
  try {
    window.sessionStorage.setItem(DOC_MODE_PREFIX + inquiryId, mode);
  } catch {
    /* ignorieren */
  }
}

/**
 * Startansicht des Dokumentformulars: Gibt es einen angefangenen Entwurf zur Überarbeitung,
 * öffnet sich dieser wieder – sonst die zuletzt gewählte Ansicht dieser Sitzung.
 */
function initialDocMode(inquiryType: string, inquiryId: string, offerNumber: string | null | undefined, hasSnapshot: boolean): DocMode {
  try {
    if (offerNumber && hasSnapshot && readInquiryDraft(inquiryDraftKey(`revise-${offerNumber}`, inquiryType, inquiryId))) {
      return "revise";
    }
    const saved = window.sessionStorage.getItem(DOC_MODE_PREFIX + inquiryId);
    if (saved === "revise") return offerNumber && hasSnapshot ? "revise" : "offer";
    if (saved === "invoice" || saved === "final" || saved === "offer") return saved as DocMode;
  } catch {
    /* ignorieren */
  }
  // Mit versendetem Angebot startet die Ansicht beim Auftrag (Überarbeiten), nicht bei einem leeren Neuangebot.
  return offerNumber && hasSnapshot ? "revise" : "offer";
}

export function InquiryDetailPanel({ table, inquiryType, inquiry, defaultItems, defaultDelivery, details, onChanged, onDeleted, layout = "stacked", mobileDetails, protocolSection }: Props) {
  const { user, isAdmin } = useAuth();
  const { isBranchManager, canManageInventory } = useStaffAccess();
  const { toast } = useToast();
  const canDelete = isAdmin;
  const [deleting, setDeleting] = useState(false);
  const [refundActionTarget, setRefundActionTarget] = useState<HTMLDivElement | null>(null);
  // Paket 4: Anrede-Form der verknüpften Kundenakte (Quelle der Wahrheit, sonst die Anfrage)
  const [crmAddressForm, setCrmAddressForm] = useState<string | null>(null);
  const crmCustomerId = (inquiry as { crm_customer_id?: string | null }).crm_customer_id ?? null;
  useEffect(() => {
    setCrmAddressForm(null);
    if (!crmCustomerId) return;
    let alive = true;
    supabase.from("crm_customers").select("address_form").eq("id", crmCustomerId).maybeSingle()
      .then(({ data }) => { if (alive && data?.address_form) setCrmAddressForm(data.address_form); });
    return () => { alive = false; };
  }, [crmCustomerId]);
  const [serverDrafts, setServerDrafts] = useState<{ draft_key: string; updated_by_name: string | null; updated_at: string }[]>([]);
  useEffect(() => {
    let off = false;
    listServerDraftsForInquiry(inquiry.id).then((d) => !off && setServerDrafts(d));
    return () => { off = true; };
    // Nach Versand/Statuswechsel neu laden, damit gelöschte Entwürfe nicht weiter angezeigt werden.
  }, [inquiry.id, inquiry.status, inquiry.offer_number]);

  const handleDelete = async () => {
    setDeleting(true);
    const { error } = await supabase.from(table).delete().eq("id", inquiry.id);
    setDeleting(false);
    if (error) {
      toast({
        title: "Löschen nicht möglich",
        description: error.message,
        variant: "destructive",
      });
      return;
    }
    toast({ title: "Anfrage gelöscht" });
    onDeleted?.();
    onChanged();
  };

  const { busy, actorName, claim, release, setStatus, saveNotes, update } = useInquiryActions(table, onChanged);
  const [notes, setNotes] = useState(inquiry.internal_notes ?? "");

  useEffect(() => setNotes(inquiry.internal_notes ?? ""), [inquiry.id, inquiry.internal_notes]);

  /** Positionen und Nebenkosten aus dem versendeten Angebot (inkl. Zusatzoptionen). */
  const deposit = useDepositState(inquiry as Record<string, any>, inquiryType === "rental");
  const offerSnapshot = useMemo(() => offerPayloadToLines(inquiry.offer_payload), [inquiry.offer_payload]);

  /** Bereits erfasste Zahlungen zur Anfrage (z. B. Vorkasse auf das Angebot). */
  const inquiryPayments = useMemo(
    () =>
      parseInquiryPayments((inquiry as { payments?: unknown }).payments).map((p) => ({
        date: p.date ?? new Date().toISOString().slice(0, 10),
        amount: p.amount,
        label: p.label ?? "Zahlungseingang",
        reference: p.reference,
      })),
    [inquiry],
  );


  /** Angebot oder Rechnung – steuert das Formular unten. */
  const [onSiteSignOpen, setOnSiteSignOpen] = useState(false);
  const offerAcceptedAt = (inquiry as { offer_accepted_at?: string | null }).offer_accepted_at ?? null;
  const [docMode, setDocModeState] = useState<DocMode>(() =>
    initialDocMode(inquiryType, inquiry.id, inquiry.offer_number, !!offerSnapshot),
  );
  const [editorOpen, setEditorOpen] = useState(inquiryType !== "rental");
  const [editorActivated, setEditorActivated] = useState(inquiryType !== "rental");
  const setDocMode = useCallback(
    (mode: DocMode) => {
      setEditorOpen(true);
      setEditorActivated(true);
      setDocModeState(mode);
      rememberDocMode(inquiry.id, mode);
    },
    [inquiry.id],
  );
  const lastInquiryId = useRef(inquiry.id);
  const [invoices, setInvoices] = useState<InvoiceRow[]>([]);
  const docSectionRef = useRef<HTMLDivElement | null>(null);

  // Angefragte Artikel der Mietanfrage – Grundlage der Verfügbarkeitsprüfung beim Standortwechsel.
  const rentalRequestedItems = useMemo(
    () => (inquiryType === "rental" ? requestedItemsOf(inquiry as unknown as Parameters<typeof requestedItemsOf>[0]) : []),
    [inquiryType, inquiry],
  );

  // Nach dem Wechsel der Dokumentart zum Formular springen, damit der Klick sichtbar wirkt.
  const docModeMounted = useRef(false);
  useEffect(() => {
    // Nicht beim ersten Anzeigen springen – nur bei einem echten Wechsel.
    if (!docModeMounted.current) { docModeMounted.current = true; return; }
    docSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [docMode]);

  const loadInvoices = useCallback(async () => {
    const column = inquiryType === "rental" ? "rental_inquiry_id" : "sales_inquiry_id";
    const { data } = await supabase
      .from("inquiry_invoices")
      .select("id, invoice_number, invoice_kind, invoice_date, gross_amount, net_amount, vat_amount, credited_amount, installment_number, status, file_url, offer_number")
      .eq(column, inquiry.id)
      .order("created_at", { ascending: false });
    setInvoices((data ?? []) as InvoiceRow[]);
  }, [inquiry.id, inquiryType]);

  useEffect(() => {
    // Nur beim Wechsel auf eine andere Anfrage zurücksetzen – nicht beim Neuladen derselben,
    // sonst springt eine angefangene Überarbeitung zurück auf das leere Neu-Angebot.
    if (lastInquiryId.current !== inquiry.id) {
      lastInquiryId.current = inquiry.id;
      setEditorOpen(inquiryType !== "rental");
      setEditorActivated(inquiryType !== "rental");
      setDocModeState(initialDocMode(inquiryType, inquiry.id, inquiry.offer_number, !!offerSnapshot));
    }
    loadInvoices();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inquiry.id, loadInvoices]);

  const mine = inquiry.assigned_to === user?.id;

  const draftsEl = (
    <>
      {serverDrafts.map((d) => {
        const kind = d.draft_key.includes(":invoice:") ? "Rechnung" : d.draft_key.includes(":revise-") ? "Angebotsüberarbeitung" : "Angebot";
        return (
          <div key={d.draft_key} className="rounded-lg border border-primary/40 bg-primary/5 p-3 text-sm">
            <span className="font-medium">Offener Entwurf ({kind})</span> von {d.updated_by_name ?? "einem Kollegen"}, zuletzt{" "}
            {new Date(d.updated_at).toLocaleString("de-DE")}. Bitte im Dokumentbereich weiterbearbeiten statt neu anzufangen.
          </div>
        );
      })}
    </>
  );
  const headerEl = (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <OrderCodeBadge code={inquiry.order_code} />
        <InquiryStatusBadge status={inquiry.status} />
        {inquiry.assigned_name ? (
          <span className="text-sm text-muted-foreground">
            Bearbeitet von <strong>{inquiry.assigned_name}</strong>
          </span>
        ) : (
          <span className="text-sm text-muted-foreground">Noch niemand zugewiesen</span>
        )}
        {mine ? (
          <Button size="sm" variant="outline" onClick={() => release(inquiry.id)} disabled={busy}>
            <UserMinus className="h-3.5 w-3.5 mr-1" /> Freigeben
          </Button>
        ) : (
          <Button size="sm" onClick={() => claim(inquiry.id, inquiry.status)} disabled={busy}>
            <UserCheck className="h-3.5 w-3.5 mr-1" /> Übernehmen
          </Button>
        )}
        {inquiry.status !== "cancelled" && <Select
          value=""
          onValueChange={(value) => setStatus(inquiry.id, inquiry.status, value as InquiryStatus)}
        >
          <SelectTrigger className="w-[190px] h-9">
            <SelectValue placeholder="Status ändern" />
          </SelectTrigger>
          <SelectContent>
            {INQUIRY_STATUSES.filter((s) => canTransition(inquiry.status, s)).map((s) => (
              <SelectItem key={s} value={s}>
                {s === "in_progress" ? "In Bearbeitung" :
                  s === "offer_sent" ? "Angebot gesendet" :
                  s === "accepted" ? "Angenommen" :
                  s === "rejected" ? "Abgelehnt" :
                  s === "done" ? "Erledigt" : "Neu"}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>}
        {inquiryType === "rental" && canManageInventory && <RentalCancellationDialog key={`${inquiry.id}:${inquiry.status}`} cancelled={inquiry.status === "cancelled"} inquiryId={inquiry.id} business={inquiry.customer_kind === "business"} onChanged={() => { loadInvoices(); onChanged(); }} />}
        {inquiry.status !== "rejected" && inquiry.status !== "cancelled" && (
          <RejectInquiryDialog
            inquiryType={inquiryType}
            inquiryId={inquiry.id}
            customerEmail={inquiry.customer_email ?? null}
            location={(inquiry as any).location ?? null}
            items={inquiryType === "rental" ? requestedItemsOf(inquiry as any).map((i) => ({ name: i.product_name, quantity: i.quantity })) : undefined}
            disabled={busy}
            onDone={onChanged}
          />
        )}
        {canDelete && (
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button size="sm" variant="outline" className="h-9 border-destructive/50 text-destructive hover:bg-destructive/10 hover:text-destructive" disabled={busy || deleting}>
                <Trash2 className="h-3.5 w-3.5 mr-1" /> Löschen
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Anfrage endgültig löschen?</AlertDialogTitle>
                <AlertDialogDescription>
                  Die Anfrage wird unwiderruflich entfernt. Bereits erstellte Angebots-PDFs bleiben im
                  Speicher erhalten. Diese Aktion ist nur für Super-Admins möglich.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Abbrechen</AlertDialogCancel>
                <AlertDialogAction
                  onClick={handleDelete}
                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                >
                  Endgültig löschen
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        )}
      </div>
    </>
  );
  const customerEl = (
    <>
      <InquiryCustomerCard
        inquiryType={inquiryType}
        customerKind={inquiry.customer_kind ?? null}
        customerName={
          inquiryType === "rental"
            ? inquiry.customer_name ?? ""
            : [inquiry.first_name, inquiry.last_name].filter(Boolean).join(" ")
        }
        customerEmail={inquiry.customer_email ?? null}
        customerPhone={inquiry.customer_phone ?? null}
        companyName={inquiry.company_name ?? null}
        vatId={inquiry.vat_id ?? null}
        street={(inquiryType === "rental" ? inquiry.customer_street : inquiry.billing_street) ?? null}
        postalCode={(inquiryType === "rental" ? inquiry.customer_postal_code : inquiry.billing_postal_code) ?? null}
        city={(inquiryType === "rental" ? inquiry.customer_city : inquiry.billing_city) ?? null}
        salutation={inquiryType === "rental" ? ((inquiry as { customer_salutation?: string | null }).customer_salutation ?? null) : undefined}
        mobile={inquiryType === "rental" ? ((inquiry as { customer_mobile?: string | null }).customer_mobile ?? null) : undefined}
        addressForm={inquiryType === "rental" ? (crmAddressForm ?? (inquiry as { address_form?: string }).address_form ?? "du") : undefined}
        busy={busy}
        onSave={async (values) => {
          const patch: Record<string, unknown> = {
            customer_kind: values.customer_kind as CustomerKind,
            customer_email: values.email.trim() || null,
            customer_phone: values.phone.trim() || null,
            company_name: values.customer_kind === "business" ? values.company_name.trim() || null : null,
            vat_id: values.customer_kind === "business" ? values.vat_id.trim() || null : null,
          };
          if (inquiryType === "rental") {
            patch.customer_street = values.street.trim() || null;
            patch.customer_postal_code = values.postal_code.trim() || null;
            patch.customer_city = values.city.trim() || null;
          } else {
            patch.billing_street = values.street.trim() || null;
            patch.billing_postal_code = values.postal_code.trim() || null;
            patch.billing_city = values.city.trim() || null;
          }
          if (inquiryType === "rental") {
            patch.customer_name = values.name.trim() || null;
            // Paket 3b: Anrede (Ausgabe folgt in Paket 4)
            patch.customer_salutation = values.salutation === "herr" || values.salutation === "frau" ? values.salutation : null;
            patch.customer_mobile = values.mobile.trim() || null;
            patch.address_form = values.address_form;
            // Anrede-Form gehört zum Kunden: an der Kundenakte speichern, wenn verknüpft
            const crmId = (inquiry as { crm_customer_id?: string | null }).crm_customer_id;
            if (crmId) {
              const { error: crmErr } = await supabase.from("crm_customers").update({ address_form: values.address_form }).eq("id", crmId);
              if (crmErr) return false;
              setCrmAddressForm(values.address_form);
            }
          } else {
            const parts = values.name.trim().split(/\s+/);
            patch.first_name = parts.slice(0, -1).join(" ") || parts[0] || null;
            patch.last_name = parts.length > 1 ? parts[parts.length - 1] : null;
          }
          return await update(inquiry.id, patch);
        }}
      />
    </>
  );
  const locationEl = (
    <>
      {/* Standort der Mietanfrage – nachträglich änderbar, inkl. Verfügbarkeitsprüfung am Zielstandort. */}
      {inquiryType === "rental" && (
        <InquiryLocationSection
          inquiryId={inquiry.id}
          location={inquiry.location}
          startDate={inquiry.start_date ?? null}
          endDate={inquiry.end_date ?? null}
          items={rentalRequestedItems}
          reservationId={inquiry.b2b_reservation_id ?? null}
          offerSent={!!inquiry.offer_sent_at}
          customerEmail={inquiry.customer_email ?? null}
          disabled={busy}
          onChanged={onChanged}
          onReviseSuggested={inquiry.offer_number ? () => {
            setDocMode("revise");
            toast({
              title: "Neue Angebotsfassung senden",
              description: "Das versendete Angebot bleibt unverändert – bitte dem Kunden eine neue Fassung mit dem neuen Standort senden.",
            });
          } : undefined}
        />
      )}
    </>
  );
  const notesEl = (
    <>
      <div>
        <Label className="text-xs">Interne Notizen</Label>
        <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} />
        <Button
          size="sm"
          variant="outline"
          className="mt-2"
          onClick={() => saveNotes(inquiry.id, notes)}
          disabled={busy || notes === (inquiry.internal_notes ?? "")}
        >
          Notiz speichern
        </Button>
      </div>
    </>
  );
  const offerEl = (
    <>
      {inquiry.offer_number && (
        <div className="rounded-lg border border-border p-3 text-sm space-y-1">
          <div className="font-semibold">Angebot {inquiry.offer_number}</div>
          <div className="text-muted-foreground">
            {inquiry.offer_sent_at ? new Date(inquiry.offer_sent_at).toLocaleString("de-DE") : "—"}
            {(inquiry.original_accepted_offer?.offer_total_gross ?? inquiry.offer_total_gross) != null && ` · ${formatEuro(Number(inquiry.original_accepted_offer?.offer_total_gross ?? inquiry.offer_total_gross))} brutto`}
          </div>
          {inquiry.offer_file_url && (
            <a
              href={inquiry.offer_file_url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-primary underline"
            >
              PDF öffnen <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}
          {inquiry.status !== "cancelled" && inquiry.offer_file_url && <div className="pt-2"><ResendOfferButton inquiryId={inquiry.id} inquiryType={inquiryType} onChanged={onChanged} /></div>}
        </div>
      )}
    </>
  );
  const paymentsEl = (
    <>
      <InquiryPaymentsCard
        table={table}
        inquiryId={inquiry.id}
        payments={(inquiry as { payments?: unknown }).payments}
        offerTotalGross={inquiry.offer_total_gross}
        invoiceGross={issuedInvoiceGross(invoices)}
        deposit={Number((inquiry.offer_payload as { deposit?: unknown } | null)?.deposit) || 0}
        offerNumber={inquiry.offer_number}
        discountPolicy={(inquiry.offer_payload as { bank_transfer_discount?: unknown } | null)?.bank_transfer_discount}
        offerPayload={inquiry.offer_payload as Record<string, unknown> | null}
        customerEmail={(inquiry as { customer_email?: string | null }).customer_email ?? null}
        lastReminderAt={(inquiry as { payment_reminder_manual_at?: string | null }).payment_reminder_manual_at ?? null}
        disabled={busy}
        onChanged={onChanged}
      />
    </>
  );
  const stripeEl = (
    <>
      {inquiryType === "rental" && <StripePaymentCard
        showRefundActions={false}
        table={table}
        inquiryId={inquiry.id}
        offerNumber={inquiry.offer_number}
        payments={(inquiry as { payments?: unknown }).payments}
        offerTotalGross={inquiry.offer_total_gross}
        deposit={Number((inquiry.offer_payload as { deposit?: unknown } | null)?.deposit) || 0}
        cancelled={inquiry.status === "cancelled"}
        rentalRefundInvoiceId={invoices.find(inv => inv.invoice_kind === "invoice" && !["draft", "cancelled"].includes(inv.status))?.id}
        onChanged={onChanged}
      />}
    </>
  );
  const orderEl = (
    <>
      {(inquiry.offer_payload as { direct_booking?: boolean } | null)?.direct_booking && <SignBookingStatus inquiryId={inquiry.id} amended={Number((inquiry as Record<string, unknown>).order_revision ?? 0) > 0} />}
      {(!(inquiry.offer_payload as { direct_booking?: boolean } | null)?.direct_booking || Number((inquiry as Record<string, unknown>).order_revision ?? 0) > 0) && <OrderConfirmationCard
        inquiryType={inquiryType}
        inquiry={inquiry as Record<string, any>}
        senderName={actorName}
        onDone={() => { setEditorOpen(false); onChanged(); }}
        onEdit={() => setDocMode("amendment")}
      />}
    </>
  );
  const installmentEl = (
    <>
      <InstallmentCard
        key={`${inquiry.id}:${(inquiry as any).installment_next_due ?? ""}:${(inquiry as any).installment_enabled ? 1 : 0}`}
        table={table}
        inquiryType={inquiryType}
        inquiry={inquiry as Record<string, any>}
        invoices={invoices}
        staffName={actorName}
        onChanged={() => {
          loadInvoices();
          onChanged();
        }}
        onFinalInvoice={() => setDocMode("final")}
      />
    </>
  );
  const invoicesEl = (
    <>
      {invoices.length > 0 && (
        <div className="rounded-lg border border-border p-3 text-sm space-y-2">
          <div className="font-semibold">Rechnungen zu diesem {inquiryType === "rental" ? "Mietvorgang" : "Vorgang"}</div>
          {invoices.map((inv) => (
            <div key={inv.id} className="flex flex-wrap items-center gap-2">
              <span className="font-medium">{(inv.invoice_kind === "final" && !invoices.some((x) => x.invoice_kind === "installment") ? "Rechnung" : KIND_LABEL[inv.invoice_kind]) ?? "Rechnung"} {inv.invoice_number}</span>
              <span className="text-muted-foreground">
                {inv.invoice_date ? new Date(inv.invoice_date).toLocaleDateString("de-DE") : "—"}
                {inv.gross_amount != null && ` · ${formatEuro(Number(inv.gross_amount))} brutto`}
                {inv.offer_number && ` · zu Angebot ${inv.offer_number}`}
              </span>
              <InquiryStatusBadge status={inv.status} />
              {inquiryType === "rental" && inv.invoice_kind === "credit_note" && !["draft", "cancelled"].includes(inv.status) && <CreditNoteRefund creditId={inv.id} onChanged={() => { loadInvoices(); onChanged(); }} />}
              {inv.file_url && inv.invoice_kind !== "credit_note" ? <InvoicePdfButton invoiceId={inv.id} /> : inv.file_url && (
                <a
                  href={inv.file_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-primary underline"
                >
                  PDF öffnen <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
            </div>
          ))}
        </div>
      )}
    </>
  );
  const docEl = (
    <>
      <div ref={docSectionRef}>
        {inquiryType === "rental" && inquiry.status !== "cancelled" && (
          <Button
            variant="outline"
            className="mb-3 min-h-12 w-full justify-between gap-3 px-4 py-3"
            aria-label={editorOpen ? "Dokumentbearbeitung einklappen" : "Positionen bearbeiten"}
            aria-expanded={editorOpen}
            aria-controls={`rental-document-editor-${inquiry.id}`}
            onClick={() => {
              if (editorOpen) setEditorOpen(false);
              else setDocMode(editorActivated ? docMode : inquiry.status === "accepted" && inquiry.offer_number ? "amendment" : docMode);
            }}
          >
            <span className="flex min-w-0 items-center gap-2 text-left font-semibold"><Pencil />{editorOpen ? "Positionen einklappen" : "Positionen bearbeiten"}</span>
            {editorOpen ? <ChevronUp /> : <ChevronDown />}
          </Button>
        )}
        {inquiryType === "rental" && <OfferDecisionHistory inquiryId={inquiry.id} status={inquiry.status} />}
        {inquiryType === "rental" && <ReturnChargesSummary inquiryId={inquiry.id} reloadKey={deposit.settled} />}
        <div className="mb-4 space-y-3 rounded-lg border border-primary/30 bg-primary/5 p-3">
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {([
            { mode: "offer", label: inquiry.offer_number ? "Neues Angebot" : "Angebot erstellen", icon: FilePlus2, show: inquiry.status !== "cancelled" },
            { mode: "revise", label: "Angebot überarbeiten", icon: Pencil, show: inquiry.status !== "cancelled" && !!(offerSnapshot && inquiry.offer_number) },
            { mode: "invoice", label: "Rechnung erstellen", icon: Receipt, show: true },
            { mode: "amendment", label: "AB bearbeiten", icon: Pencil, show: inquiry.status === "accepted" && !!inquiry.offer_number },
            { mode: "order", label: "Auftragsbestätigung", icon: FileCheck2, show: layout === "page" && inquiry.status === "accepted" && !!inquiry.offer_number },
          ] as { mode: DocMode; label: string; icon: typeof Pencil; show: boolean }[])
            .filter((b) => b.show)
            .map(({ mode, label, icon: Icon }) => (
              <Button
                key={mode}
                size="sm"
                variant={editorOpen && (docMode === mode || (mode === "invoice" && docMode === "final")) ? "default" : "outline"}
                className="min-h-11 w-full justify-start"
                onClick={() => setDocMode(mode)}
              >
                <Icon className="h-4 w-4 mr-2 shrink-0" />
                <span className="min-w-0 break-words">{label}</span>
              </Button>
            ))}
          {inquiryType === "rental" && <div ref={setRefundActionTarget} className="empty:hidden" />}
        </div>
        {canSignOfferOnSite({ offerNumber: inquiry.offer_number, status: inquiry.status, alreadyAccepted: !!offerAcceptedAt }) && (
          <Button size="sm" variant="outline" className="h-9 w-full justify-start border-primary/50" onClick={() => setOnSiteSignOpen(true)}>
            <PenLine className="h-4 w-4 mr-2 shrink-0" />
            <span className="truncate">Vor Ort unterschreiben lassen</span>
          </Button>
        )}
        {inquiry.status !== "cancelled" && protocolSection}
        {inquiryType === "rental" && inquiry.status !== "cancelled" && (isAdmin || isBranchManager) && <ReturnReminderActions key={`${inquiry.id}:${inquiry.status}`} inquiryId={inquiry.id} />}
        {editorOpen && <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="font-semibold text-sm">
            {docMode === "amendment" ? "Auftragsbestätigung bearbeiten" : docMode === "offer" ? "Angebot erstellen" : docMode === "revise" ? `Angebot ${inquiry.offer_number} überarbeiten` : docMode === "final" && invoices.some((inv) => inv.invoice_kind === "installment") ? "Schlussrechnung erstellen" : docMode === "final" ? "Rechnung erstellen" : docMode === "order" ? "Auftragsbestätigung erstellen" : docMode === "deposit" ? "Kautionsabrechnung" : "Rechnung erstellen"}
          </div>
          <p className="text-xs text-muted-foreground">
            {docMode === "amendment" ? "Mündlich vereinbarte Änderungen erfassen. Originalangebot bleibt erhalten; anschließend neue AB senden, ohne neues Angebot." : docMode === "revise"
              ? "Alle Angaben aus dem zuletzt versendeten Angebot sind übernommen. Anpassen und als neue Fassung senden – sie erhält die Stammnummer mit Fassungszusatz und den Hinweis, welches Angebot sie ersetzt."
              : docMode === "final"
              ? "Gesamtabrechnung des Auftrags: Positionen und Leistungszeitraum an die tatsächliche Miete anpassen. Alle nicht stornierten Abschlagsrechnungen werden beim Versand automatisch mit Netto, USt. und Brutto abgezogen."
              : docMode === "offer"
              ? "Positionen prüfen und das Angebot per E-Mail senden."
              : docMode === "deposit"
              ? "Zahlung zählt zuerst auf die Miete. Kosten aus dem Rückgabeprotokoll werden mit der Kaution verrechnet – der Rest geht an den Kunden zurück."
              : docMode === "order"
              ? "Zahlungseingänge prüfen, ggf. Verfügbarkeit klären und die Auftragsbestätigung per E-Mail senden – der Auftrag kommt damit verbindlich zustande."
              : "Endabrechnung: Positionen und Leistungszeitraum an die tatsächliche Miete anpassen (z. B. Verlängerung). Bereits erfasste Zahlungen werden abgezogen, die Rechnungsnummer wird beim Versand vergeben."}
          </p>
        </div>
        {inquiryType !== "rental" && <Button variant="ghost" size="icon" aria-label="Dokumentbearbeitung einklappen" title="Dokumentbearbeitung einklappen" onClick={() => setEditorOpen(false)}><ChevronUp className="h-4 w-4" /></Button>}
        </div>}
        </div>
        {!editorOpen && inquiryType === "rental" && (
          <section aria-label="Positionen im Mietvorgang" className="space-y-2">
            <h3 className="text-sm font-semibold">Positionen im Mietvorgang</h3>
            <ul className="divide-y divide-border border-y border-border">
              {(offerSnapshot?.items ?? defaultItems).map((item, index) => <li key={index} className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1 py-3 text-sm">
                <span className="min-w-0 break-words font-medium">{item.name_override || item.product_name}</span>
                <span className="tabular-nums">{item.quantity} {quantityUnitShort(item.quantity_unit)}</span>
                <span className="col-span-2 text-xs text-muted-foreground">{withoutBillingDuration(item) ? "Ohne Mietdauer" : `${item.duration ?? 1} ${unitLabel(item.duration ?? 1, item.unit ?? "miettage")}`}{inquiry.offer_number ? ` · ${formatEuro(item.unit_price)} netto${item.discount_percent ? ` · ${item.discount_percent} % Rabatt` : ""}` : ""}</span>
                {bankDiscountPresentation(item).discountNet < 0 && <span className="col-span-2 text-xs font-medium">3 % Überweisungsrabatt: {formatEuro(bankDiscountPresentation(item).discountNet)} netto · bereits berücksichtigt</span>}
              </li>)}
            </ul>
            {inquiry.offer_total_gross != null && <div className="flex justify-between gap-3 text-sm"><span>Auftragssumme brutto</span><strong className="tabular-nums">{formatEuro(inquiry.offer_total_gross)}</strong></div>}
          </section>
        )}
        {editorActivated && <div id={`rental-document-editor-${inquiry.id}`} hidden={!editorOpen}>
        {docMode === "order" ? (
          orderEl
        ) : docMode === "deposit" ? (
          <DepositSettlementCard
            showRentalRefunds={false}
            inquiry={inquiry as Record<string, any>}
            staffName={actorName}
            canMarkStripePayout={canManageInventory}
            onDone={() => { setEditorOpen(false); loadInvoices(); onChanged(); void deposit.reload(); }}
          />
        ) : (
        <InquiryOfferForm
          discountPolicy={(inquiry.offer_payload as { bank_transfer_discount?: unknown } | null)?.bank_transfer_discount}
          key={`${inquiry.id}:${docMode}:${deposit.loaded ? `${deposit.settled ? "s" : "o"}${deposit.chargeLines.length}` : "-"}:${docMode === "revise" ? inquiry.offer_number : ""}`}
          inquiryType={inquiryType}
          inquiryId={inquiry.id}
          financingRequest={{ desired: inquiry.financing_desired, term: inquiry.financing_term, downPayment: inquiry.financing_down_payment }}
          defaultCouponCode={inquiryType === "rental" ? inquiry.feedback_coupon_code ?? requestedCoupon(inquiry.raw_payload) : ""}
          location={inquiry.location}
          // Bestehender Auftrag: immer mit den zuletzt angebotenen Positionen/Beträgen starten, nie bei 0 €.
          defaultItems={(() => {
            let base = offerSnapshot?.items?.length ? offerSnapshot.items : defaultItems;
            const raw = inquiry.raw_payload as Record<string, unknown> | null;
            if (!offerSnapshot && raw?.undated_offer === true) base = base.map((item) => ({ ...item, duration: Number(raw.quote_duration) || 1, unit: (raw.quote_unit ?? "miettage") as OfferLine["unit"] }));
            // Rechnung ohne Kaution: Rückgabekosten automatisch als Positionen übernehmen.
            return (docMode === "invoice" || docMode === "final") && deposit.chargeLines.length
              ? [...base, ...deposit.chargeLines]
              : base;
          })()}
          ignoreDraft={(docMode === "invoice" || docMode === "final") && deposit.chargeLines.some((l) => l.protocol_charge_source === "settlement")}
          defaultCosts={offerSnapshot?.costs}
          reviseOf={docMode === "revise" ? inquiry.offer_number : null}
          defaultMeta={(docMode === "revise" || docMode === "amendment") ? offerSnapshot?.meta : docMode === "offer" ? (() => {
            const raw = inquiry.raw_payload as Record<string, unknown> | null;
            const weekend = {
              undated_offer: raw?.undated_offer === true,
              use_saturday: typeof inquiry.use_saturday === "boolean" ? inquiry.use_saturday : undefined,
              use_sunday: typeof inquiry.use_sunday === "boolean" ? inquiry.use_sunday : undefined,
            };
            if (raw?.open_ended !== true) return weekend;
            const unit = normalizeOpenEndedUnit(raw.open_ended_unit);
            return { ...weekend, open_ended: true, open_ended_independent_pricing: true, open_ended_unit: unit, minimum_duration: normalizeOpenEndedDuration(raw.minimum_duration, unit) };
          })() : { payment_terms: offerSnapshot?.meta.payment_terms, payment_terms_custom: offerSnapshot?.meta.payment_terms_custom, extra_fields: offerSnapshot?.meta.extra_fields }}
          defaultPayments={docMode === "invoice" || docMode === "final"
            ? deposit.settled
              ? [
                  ...paymentsUpToRent(inquiryPayments as any[], Number(inquiry.offer_total_gross) || 0),
                  ...(deposit.offset > 0
                    ? [{ date: new Date().toISOString().slice(0, 10), amount: deposit.offset, label: "Kaution verrechnet", reference: inquiry.order_code ? `Auftrag ${inquiry.order_code}` : "" }]
                    : []),
                ] as typeof inquiryPayments
              : inquiryPayments
            : undefined}
          sendBlock={(docMode === "invoice" || docMode === "final") && depositBlocksInvoice(deposit) ? {
            message: `Kaution von ${formatEuro(deposit.depositHeld)} noch nicht abgerechnet. Bitte zuerst die Kaution abrechnen – Rückgabekosten werden dort automatisch verrechnet. Danach kann die Rechnung versendet werden.`,
            actionLabel: "Zur Kautionsabrechnung",
            onAction: () => setDocMode("deposit"),
          } : null}
          defaultDelivery={offerSnapshot?.delivery ?? defaultDelivery}
          rentalPeriod={{ start: inquiry.start_date ?? null, end: inquiry.end_date ?? null }}
          reservationId={(inquiry as any).b2b_reservation_id ?? null}

          customerKind={inquiry.customer_kind === "business" ? "business" : "private"}
          mode={docMode === "amendment" ? "amendment" : docMode === "invoice" || docMode === "final" ? "invoice" : "offer"}
          expectedRevision={Number((inquiry as Record<string, unknown>).order_revision ?? 0)}
          signBookingPayload={(inquiry.offer_payload as Record<string, unknown> | null)?.direct_booking ? inquiry.offer_payload as Record<string, unknown> : null}
          invoiceKind={docMode === "final" ? "final" : "invoice"}
          finalHasInstallments={invoices.some((inv) => inv.invoice_kind === "installment")}
          staffName={actorName}
          disabled={busy}
          stickyActions={layout === "page"}
          onSent={() => {
            if(docMode === "amendment") setDocMode("order");
            else setEditorOpen(false);
            loadInvoices();
            onChanged();
          }}
        />
        )}
        </div>}
        {inquiry.offer_number && (
          <OnSiteOfferSignDialog
            open={onSiteSignOpen}
            onOpenChange={setOnSiteSignOpen}
            inquiryId={inquiry.id}
            inquiryTable={inquiryType === "rental" ? "rental_inquiries" : "sales_inquiries"}
            offerNumber={inquiry.offer_number}
            customerName={inquiry.company_name || inquiry.customer_name || ""}
            onAccepted={() => { loadInvoices(); onChanged(); }}
          />
        )}
      </div>
    </>
  );

  if (layout === "page") {
    return (
      <div className="flex flex-col gap-5 lg:grid lg:grid-cols-3 lg:items-start">
        {/* Unter 1024 px: Kundenanfrage eingeklappt ganz oben. */}
        {mobileDetails && <div className="lg:hidden">{mobileDetails}</div>}
        <MobileCollapsible title="Kundendaten & Standort">
          {customerEl}
          {locationEl}
        </MobileCollapsible>
        <aside className="order-last space-y-5 lg:order-none lg:col-span-1 lg:sticky lg:top-32 lg:max-h-[calc(100vh-9rem)] lg:overflow-y-auto lg:pr-1">
          <DesktopOnly>
            {customerEl}
            {locationEl}
          </DesktopOnly>
          <div className="hidden lg:block">{details}</div>
          {inquiry.status !== "cancelled" && <OfferAcceptanceNotice inquiryId={inquiry.id} />}
          {paymentsEl}
          {stripeEl}
          {installmentEl}
          {offerEl}
          {invoicesEl}
          {notesEl}
        </aside>
        <section className="min-w-0 space-y-5 lg:col-span-2">
          {headerEl}
          {inquiryType === "rental" && <OrderRefundOverview onPrepareRentalBasis={() => setDocMode("final")} actionTarget={refundActionTarget} inquiry={inquiry as Record<string, any>} invoiceIds={invoices.filter(inv => ["invoice", "final"].includes(inv.invoice_kind) && !["draft", "cancelled"].includes(inv.status)).map(inv => inv.id)} onChanged={() => { loadInvoices(); onChanged(); }} />}
          {draftsEl}
          {docEl}
        </section>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {inquiry.status !== "cancelled" && <OfferAcceptanceNotice inquiryId={inquiry.id} />}
      {draftsEl}
      {headerEl}
      {inquiryType === "rental" && <OrderRefundOverview onPrepareRentalBasis={() => setDocMode("final")} actionTarget={refundActionTarget} inquiry={inquiry as Record<string, any>} invoiceIds={invoices.filter(inv => ["invoice", "final"].includes(inv.invoice_kind) && !["draft", "cancelled"].includes(inv.status)).map(inv => inv.id)} onChanged={() => { loadInvoices(); onChanged(); }} />}
      {customerEl}
      {locationEl}
      {details}
      <Separator />
      {notesEl}
      <Separator />
      {offerEl}
      {paymentsEl}
      {stripeEl}
      {orderEl}
      {inquiryType === "sales" && canManageInventory && <SalesDeliverySection inquiryId={inquiry.id} confirmed={salesDeliveryAllowed(inquiry, invoices)} />}
      {installmentEl}
      {invoicesEl}
      {docEl}
    </div>
  );
}
