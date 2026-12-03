import { SALES_PAYMENT_OPTIONS, salesPaymentTerms, salesOfferLine, type SalesFinancing } from "../../../../supabase/functions/_shared/sales-offer";
import { signAmendmentTotals } from "../../../../supabase/functions/_shared/sign-amendment";
import { RentalCreditRefund } from "./RentalCreditRefund";
import { bankDiscountPresentation, editorBankDiscount } from "@/lib/editorBankDiscount";
import { invoiceServicePeriod } from "@/lib/invoiceServicePeriod";
import { LogisticsServiceFields } from "./LogisticsServiceFields";
import { OfferTimeSelect } from "./OfferTimeSelect";
import { rentalDuration as eventCalendarDays } from "@/lib/pricing/rentalPricing";
import { appendOfferPosition } from "./offerEditorRules";
import { isLogisticsService, logisticsService, migrateServiceCosts, SERVICE_UNITS, serviceUnit, type ServiceKind } from "./logisticsServices";
import { OpenEndedPeriodFields } from "./OpenEndedPeriodFields";
import { calendarDescription, calendarDuration, inheritCalendarPeriod, withoutLegacyPeriod, undatedOfferLine } from "./offerCalendarPeriod";
import { applyOpenEndedBilling, applyOpenEndedPeriod, hasMissingOpenEndedPrice, normalizeOpenEndedUnit, normalizeOpenEndedDuration, type OpenEndedUnit } from "@/lib/installments";
import { isDraftEditEvent } from "@/lib/draftEditIntent";
import { matchesDocumentPreview } from "../../../../supabase/functions/_shared/invoice-preview";
import { CLEANING_UNIT_GROSS, CLEANING_UNIT_MINUTES, CLEANING_UNIT_NET, chargeMeasure, chargeQuantityText, literProtocolCharge, withoutLiterQuantityText, quantityFromText, cleaningChargeGross, cleaningSuggested, depositSettlementNote, settleDeposit } from "@/lib/returnCharges";
import { invokeWithAuth } from "@/lib/invokeWithAuth";
import { needsOfferDepositWarning } from "@/lib/offerDeposit";
import { OfferDepositWarning } from "@/components/b2b/OfferDepositWarning";
import { safeCustomerPaymentTerms } from "@/lib/customerPaymentTerms";
import { isStripePayment, shortPaymentReference } from "@/lib/paymentPresentation";
import { PdfPagesPreview } from "@/components/b2b/PdfPagesPreview";
import { applyCategoryDiscount, loadCategoryDiscounts, loadInquiryProfileId, type DiscountMap } from "@/lib/customerDiscounts";
import { NumberInput } from "@/components/ui/number-input";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";

import { AlertTriangle, ArrowDown, ArrowUp, CheckCircle2, Eye, FolderPlus, GripVertical, Info, Loader2, MoreVertical, Plus, Send, Trash2, X } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { ItemOverrideDialog } from "./ItemOverrideDialog";
import { moveItem } from "@/components/b2b/admin/SortableRows";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  LOCATION_LABELS,
  badgeText,
  evaluateLine,
  fetchAvailability,
  normalizeLocation,
  toIsoDate,
  type InventoryIssue,
  type InventoryResult,
} from "@/lib/inventoryAvailability";
import { InventoryWarningDialog } from "./InventoryWarningDialog";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  EXTRA_FIELD_LABELS,
  FALLBACK_GROUP_NAME,
  QUANTITY_UNITS,
  buildOfferTotals,
  cleanExtraFields,
  ensureCategoryGroup,
  formatEuro,
  groupedIndices,
  isValidOfferTotal,
  lineTotal,
  newGroupId,
  nextOrderType,
  orderItemsByGroups,
  isReturnChargeLine,
  quantityUnitShort,
  withoutBillingDuration,
  type OfferExtraFields,
  type OfferGroup,
  type OfferLine,
  type OrderType,
  type QuantityUnit,
} from "./offerMath";
import { ADDON_PRESETS, parseAddonOptions, type AddonOption } from "@/lib/offerAddons";
import { AddonSection, buildAddonsFromOptions, recalcAddons } from "./OfferAddonSection";
import {
  InquiryProductCombobox,
  categoryNameFor,
  findCatalogProductByName,
  loadCatalog,
  pickCatalogImage,
} from "./InquiryProductCombobox";
import { SalesProductCombobox } from "./SalesProductCombobox";
import { SALES_ADDON_PRESETS } from "@/lib/salesAddons";
import { loadSalesCatalog, loadSalesCosts, type SalesCatalogItem, type SalesCostRow } from "@/hooks/useSalesCatalog";
import { checkSalesPrice, findSalesArticle, minimumPrice } from "@/lib/salesPricing";
import { OFFER_UNITS, unitAbbreviation, unitLabel, type OfferUnit } from "@/lib/offerUnits";
import {
  WEEKEND_SUFFIX,
  computeRentalLinePrice,
  rentalBlockCount,
  resolveProductPrices,
  type LocationPriceRow,
  type ManagedPrices,
  type PricedProduct,
  type RentalDayOptions,
} from "@/lib/pricing/rentalPricing";
import { resolveCatalogPrice } from "@/lib/catalogPricing";
import {
  clearInquiryDraft,
  deleteServerDraft,
  fetchServerDraft,
  saveServerDraft,
  type ServerInquiryDraft,
  inquiryDraftKey,
  readInquiryDraft,
  writeInquiryDraft,
} from "./offerDraftStorage";

/** Angebotsposition inkl. der im CMS erlaubten Zusatzoptionen (nur lokal). */
type FormLine = OfferLine & {
  /** CMS-Slug des Artikels – Basis für die Bestandsprüfung. */
  product_slug?: string;
  available_addons?: AddonOption[];
  /** Woher der Einzelpreis stammt: aus dem CMS vorbelegt oder manuell überschrieben. */
  price_source?: "cms" | "manual";
  /** true = eigener Zeitraum, sonst wird der Zeitraum der ersten Position übernommen. */
  custom_period?: boolean;
  /** true = Rabatt automatisch aus den Kundenrabatten vorbelegt. */
  discount_auto?: boolean;
  /** Bereits auf Kundenrabatte geprüfte Katalogkategorie (nur im Entwurf). */
  discount_category?: string;
  /** Paket 2: CMS-Staffelpreise dieser Position (nur lokal). */
  pricing?: LinePricing;
  /** Einheit von Hand gewählt – sonst defaultUnit des Preisschemas. */
  unit_manual?: boolean;
  /** Anzeige der verwendeten Staffel, z. B. "ab 3 Miettagen". */
  tier_label?: string;
  /** Vom Kunden im Anfrageformular gewählte Zusatzoptionen – werden beim Laden vorbelegt. */
  requested_addon_keys?: string[];
  /** Public cart lines keep their requested location and weekend use during draft pricing. */
  location?: string;
  use_saturday?: boolean;
  use_sunday?: boolean;
};

/**
 * Zeitraum-Übernahme: Positionen ohne eigenen Zeitraum erben Dauer, Einheit und
 * Zeitraumtext der ersten Position, damit nichts kopiert werden muss.
 */
function applyInheritedPeriod(item: FormLine, index: number, base: FormLine | undefined): FormLine {
  if (index === 0 || item.period_free || item.custom_period || !base || isReturnChargeLine(item)) return item;
  return {
    ...inheritCalendarPeriod(item, base),
  };
}

/**
 * Auswahlliste der Zusatzoptionen einer Position: die im CMS gepflegten Optionen
 * plus die Standard-Presets (Versicherungen etc.), damit auch bei Artikeln ohne
 * CMS-Pflege immer Zusatzoptionen angeboten werden.
 */
function addonOptionsFor(item: FormLine, isSales = false): AddonOption[] {
  const fromCms = item.available_addons ?? [];
  const source = isSales
    ? SALES_ADDON_PRESETS
    : ADDON_PRESETS.filter((p) => p.key !== "custom");
  const presets: AddonOption[] = source.map((p) => ({
    key: p.key,
    label: p.label,
    price_type: p.price_type,
    price: p.price,
    deductible: (p as { deductible?: number | null }).deductible ?? null,
  }));
  const merged = [...fromCms];
  for (const p of presets) if (!merged.some((o) => o.key === p.key)) merged.push(p);
  return merged;
}

/**
 * Preis-Vorbelegung beim Artikelwechsel: CMS-Preis übernehmen, sofern hinterlegt
 * und der Preis nicht manuell überschrieben wurde. Ohne CMS-Preis bleibt das Feld
 * leer (bzw. der manuell gesetzte Preis erhalten).
 */
function resolvePricePatch(
  item: FormLine,
  resolved: { price: number; unit?: OfferUnit } | undefined,
): Partial<FormLine> {
  if (item.price_source === "manual" && item.unit_price > 0) return {};
  if (resolved) {
    return {
      unit_price: resolved.price,
      price_source: "cms",
      unit: item.unit ?? resolved.unit ?? "kalendertage",
      duration: item.duration && item.duration > 0 ? item.duration : 1,
    };
  }
  return { unit_price: 0, price_source: undefined };
}


function emptyLine(): FormLine {
  return {
    product_name: "",
    description: "",
    quantity: 1,
    duration: 1,
    unit: "kalendertage",
    unit_price: 0,
    discount_percent: 0,
  };
}

// ---------------------------------------------------------------- Paket 2: Staffelpreise

/** CMS-Preisdaten einer Position (nur lokal, wird nicht gesendet). */
interface LinePricing {
  scheme: string | null;
  prices: ManagedPrices;
  /** Artikelname ohne Wochenendtarif-Zusatz */
  base_name: string;
  /** kundenspezifischer Einzelpreis (b2b_customer_prices) – ersetzt den Staffelsatz ganz */
  customer_price?: number | null;
}

interface CustomerPriceRow {
  product_id: string | null;
  product_name: string;
  unit_price: number;
}

/** iOS Safari gives native date/time inputs a fixed min width – force them into their grid cell. */
const DT_INPUT = "w-full min-w-0 max-w-full appearance-none px-2 text-left [&::-webkit-date-and-time-value]:text-left [&::-webkit-date-and-time-value]:min-h-[1.25rem]";

const PRICE_COLUMNS =
  "id,pricing_scheme,prices_same_all_locations,price_per_day,price_from_1_rd,price_from_3_rd,price_from_10_rd,price_from_20_rd,price_weekend_num,price_base_1_3_cd,surcharge_per_cd_from_4,surcharge_per_cd_from_8,price_short_1_3_rd,price_from_1_week,price_from_2_weeks,price_from_3_weeks,price_from_4_weeks";

async function loadRentalPricing(
  slug: string | null | undefined,
  location: string | null,
): Promise<{ id: string; scheme: string | null; prices: ManagedPrices } | null> {
  if (!slug) return null;
  const { data } = await supabase.from("b2b_managed_products").select(PRICE_COLUMNS).eq("slug", slug).limit(1).maybeSingle();
  const product = data as (PricedProduct & { id: string }) | null;
  if (!product) return null;
  let rows: LocationPriceRow[] = [];
  if (product.prices_same_all_locations === false) {
    const { data: loc } = await supabase
      .from("b2b_managed_product_location_prices")
      .select("*")
      .eq("managed_product_id", product.id);
    rows = (loc ?? []) as LocationPriceRow[];
  }
  return { id: product.id, scheme: product.pricing_scheme ?? null, prices: resolveProductPrices(product, location, rows) };
}

/**
 * Dauer und Einzelpreis einer Position aus Zeitraum + Staffel neu setzen.
 * Reihenfolge: Staffelsatz → Kundenpreis ersetzt ihn ganz ODER Kategorierabatt (discount_percent) darauf.
 * Positionen mit price_manual bleiben unverändert.
 */
function applyRentalPricing(item: FormLine, dayOpts: RentalDayOptions): FormLine {
  if (item.period_free) return calendarDuration(item, dayOpts);
  item = calendarDuration(item, { use_saturday: item.use_saturday ?? dayOpts.use_saturday, use_sunday: item.use_sunday ?? dayOpts.use_sunday });
  const p = item.pricing;
  if (!p || item.price_manual || ((!item.rental_start || !item.rental_end) && !item.undated_offer)) return item;
  const r = computeRentalLinePrice({
    prices: p.prices,
    scheme: p.scheme,
    start: { date: item.rental_start, time: item.rental_start_time },
    end: { date: item.rental_end, time: item.rental_end_time },
    unit: item.unit_manual || item.undated_offer ? ((item.unit ?? null) as OfferUnit | null) : null,
    durationOverride: item.undated_offer ? item.duration ?? 1 : item.duration_override,
    opts: { use_saturday: item.use_saturday ?? dayOpts.use_saturday, use_sunday: item.use_sunday ?? dayOpts.use_sunday },
  });
  const base: FormLine = { ...item, product_name: p.base_name, rental_period_label: p.scheme === "event" ? (r.kind === "weekend" ? "Wochenende" : eventCalendarDays({ date: item.rental_start }, { date: item.rental_end }, "kalendertage") <= 3 ? "1 bis 3 Kalendertage" : `${eventCalendarDays({ date: item.rental_start }, { date: item.rental_end }, "kalendertage")} Kalendertage`) : p.scheme === "woche" && r.kind === "tier" ? r.label : undefined };
  if (r.kind === "weekend") {
    return { ...base, product_name: p.base_name + WEEKEND_SUFFIX, unit: "pauschal", duration: 1, unit_price: r.unit_price, price_source: "cms", price_basis: "weekend", tier_label: r.label };
  }
  if (r.kind === "duration_only") return { ...base, unit: r.unit, duration: r.duration, price_basis: undefined, tier_label: undefined };
  if (p.customer_price && p.customer_price > 0) {
    return {
      ...base,
      unit: r.unit,
      duration: r.duration,
      unit_price: p.customer_price,
      price_source: "cms",
      price_basis: "customer",
      tier_label: "Kundenpreis",
      // Nie beides: ein automatisch vorbelegter Kategorierabatt entfällt beim Kundenpreis.
      ...(item.discount_auto ? { discount_percent: 0, discount_auto: false } : {}),
    };
  }
  return { ...base, unit: r.unit, duration: r.duration, unit_price: r.unit_price, price_source: "cms", price_basis: p.scheme === "woche" ? "week" : p.scheme === "event" ? "event" : "tier", tier_label: r.label };
}

const PAYMENT_OPTIONS: Record<"business" | "private", { value: string; label: string }[]> = {
  business: [
    { value: "net_14", label: "Rechnung – 14 Tage netto" },
    { value: "net_7", label: "Rechnung – 7 Tage netto" },
    { value: "net_30", label: "Rechnung – 30 Tage netto" },
    { value: "anzahlung_30", label: "30 % Anzahlung – Überweisung oder online" },
    { value: "vorkasse", label: "Vorkasse komplett – Überweisung oder online" },
    { value: "custom", label: "Individuelle Zahlungsbedingungen …" },
  ],
  private: [
    { value: "anzahlung_30", label: "30 % Anzahlung – Überweisung oder online" },
    { value: "vorkasse", label: "Vorkasse komplett – Überweisung oder online" },
  ],
};

/** Zahlungsziele für Rechnungen – Zahlungslink-Varianten gelten nur für Angebote. */
const INVOICE_PAYMENT_OPTIONS = [
  { value: "net_14", label: "Zahlbar innerhalb von 14 Tagen" },
  { value: "net_7", label: "Zahlbar innerhalb von 7 Tagen" },
  { value: "net_30", label: "Zahlbar innerhalb von 30 Tagen" },
  { value: "vorkasse", label: "Sofort fällig ohne Abzug" },
  { value: "custom", label: "Individuelle Zahlungsbedingungen …" },
];

export interface OfferDeliveryAddress {
  requested: boolean;
  street: string;
  postal_code: string;
  city: string;
}

interface Props {
  discountPolicy?: unknown;
  inquiryType: "rental" | "sales";
  inquiryId: string;
  defaultCouponCode?: string;
  financingRequest?: { desired?: boolean | null; term?: string | null; downPayment?: string | null };
  location: string | null;
  defaultItems: (OfferLine & { custom_period?: boolean; product_slug?: string })[];
  /** Vom Kunden im Anfrageformular angegebene Lieferadresse (im Portal änderbar). */
  defaultDelivery?: OfferDeliveryAddress;
  /** Privat- oder Geschäftskunde – steuert die Zahlungsbedingungen. */
  customerKind?: "business" | "private";
  staffName: string;
  disabled?: boolean;
  onSent?: () => void;
  /** "offer" (Standard) erzeugt ein Angebot, "invoice" eine Rechnung bzw. einen Nachtrag. */
  mode?: "offer" | "invoice" | "amendment";
  expectedRevision?: number;
  signBookingPayload?: Record<string, unknown> | null;
  invoiceKind?: "invoice" | "supplement" | "final";
  /** „Schlussrechnung“ nur nach Abschlagsrechnungen, sonst „Rechnung“. */
  finalHasInstallments?: boolean;
  parentInvoiceId?: string | null;
  parentInvoiceNumber?: string | null;
  /** Vorbelegter Leistungszeitraum (YYYY-MM-DD). */
  defaultServicePeriod?: { start?: string | null; end?: string | null };
  /** Vorbelegte Nebenkosten (z. B. aus dem angenommenen Angebot). */
  defaultCosts?: {
    delivery_cost_delivery?: number;
    delivery_cost_return?: number;
    setup_cost?: number;
    return_mode?: "customer" | "collection";
    dismantle_cost?: number;
    /** Abweichender Rückgabestandort (One-Way) und Netto-Aufpreis. */
    return_location?: string | null;
    return_location_cost?: number;
    deposit?: number;
  };
  /** Bereits geleistete Zahlungen (z. B. Vorkasse auf das Angebot) – nur Rechnungen. */
  defaultPayments?: OfferPayment[];
  /** Mietzeitraum der Anfrage (YYYY-MM-DD) – Basis für die Bestandsprüfung. */
  rentalPeriod?: { start?: string | null; end?: string | null };
  /** Verknüpfte B2B-Reservierung – Quelle für offene Schäden/Zusatzkosten aus dem Rücknahmeprotokoll. */
  reservationId?: string | null;
  /** Angebotsnummer der Fassung, die überarbeitet wird (nur Angebotsmodus). */
  reviseOf?: string | null;
  /** Vorbelegung aus dem überarbeiteten Angebot. */
  defaultMeta?: {
    payment_terms?: string | null;
    payment_terms_custom?: string | null;
    valid_days?: number | null;
    notes?: string | null;
    open_ended?: boolean | null;
    undated_offer?: boolean;
    min_months?: number | null;
    minimum_duration?: number | null;
    open_ended_unit?: OpenEndedUnit;
    open_ended_independent_pricing?: boolean;
    use_saturday?: boolean;
    use_sunday?: boolean;
    /** Paket 3b – fehlen bei alten Angeboten. */
    groups?: OfferGroup[];
    /** Nur Gruppensummen statt Einzelpreise auf Angebot, AB und Rechnung (manuell, Standard aus). */
    hide_item_prices?: boolean;
    extra_fields?: OfferExtraFields;
    order_type?: OrderType;
    /** Paket 4: geänderte Angebotsbedingungen (null = Textbaustein). */
    terms_text?: string | null;
    financing?: SalesFinancing;
  };
  /** Vollseite: Aktionsleiste oben angeheftet statt am Formularende (nur Anordnung). */
  stickyActions?: boolean;
  /** Zusätzliche Elemente links in der angehefteten Aktionsleiste (z. B. Status). */
  stickyActionsLead?: ReactNode;
  /** Versand gesperrt (z. B. Kaution noch nicht abgerechnet) – Warnung mit Sprung zur Lösung. */
  sendBlock?: { message: string; actionLabel: string; onAction: () => void } | null;
  /** Gespeicherten Entwurf nicht wiederherstellen (z. B. Schlussrechnung nach Kautionsabrechnung). */
  ignoreDraft?: boolean;
}

/** Offene Position aus einem Rücknahmeprotokoll, die noch nicht abgerechnet wurde. */
interface PendingProtocolCharge {
  id: string;
  source: "damage" | "extra_charge" | "suggestion";
  label: string;
  description?: string;
  /** Bruttobetrag laut Protokoll */
  gross: number;
  /** Nur Reinigungsvorschlag: Anzahl 15-Minuten-Einheiten (anpassbar). */
  cleaningUnits?: number;
}

/** Erfasste (Teil-)Zahlung, die auf der Rechnung abgezogen wird. */
export interface OfferPayment {
  date: string;
  amount: number;
  label: string;
  reference?: string;
}


export function InquiryOfferForm({
  discountPolicy,
  inquiryType,
  inquiryId,
  location,
  defaultItems,
  defaultDelivery,
  customerKind = "private",
  staffName,
  disabled,
  onSent,
  mode = "offer",
  expectedRevision = 0,
  signBookingPayload = null,
  invoiceKind = "invoice",
  finalHasInstallments,
  parentInvoiceId = null,
  parentInvoiceNumber = null,
  defaultServicePeriod,
  defaultCosts,
  defaultPayments,
  rentalPeriod,
  reservationId = null,
  reviseOf = null,
  defaultMeta,
  defaultCouponCode = "",
  financingRequest,
  stickyActions = false,
  stickyActionsLead,
  sendBlock = null,
  ignoreDraft = false,
}: Props) {
  const isInvoice = mode === "invoice";
  const isSalesOffer = inquiryType === "sales" && (mode === "offer" || mode === "amendment");
  const [financingEnabled, setFinancingEnabled] = useState(false);
  const [financingNote, setFinancingNote] = useState("");
  const isAmendment = mode === "amendment";
  const isSupplement = isInvoice && invoiceKind === "supplement";
  const { toast } = useToast();

  // Zwischengespeicherter Entwurf (Tabwechsel / Reload) – einmalig beim Mount gelesen.
  const draftKey = inquiryDraftKey(reviseOf && !isInvoice ? `revise-${reviseOf}` : mode, inquiryType, inquiryId);
  // Nach der Kautionsabrechnung gilt nur der aktuelle Stand – ein älterer Entwurf würde Abzüge und Zahlungen verfälschen.
  const draftRef = useRef(ignoreDraft ? null : readInquiryDraft<Record<string, any>>(draftKey));
  const draft = draftRef.current;
  const currentAgreementTime = () => { const now = new Date(); return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 16); };
  const [agreementNote, setAgreementNote] = useState<string>(draft?.agreementNote ?? "");
  const [agreedAt, setAgreedAt] = useState<string>(draft?.agreedAt ?? currentAgreementTime());
  const agreementMissing = isAmendment && (agreementNote.trim().length < 5 || !Number.isFinite(Date.parse(agreedAt)));
  const [periodRecalculations, setPeriodRecalculations] = useState<Record<number, FormLine>>(draft?.periodRecalculations ?? {});
  const [draftRestored, setDraftRestored] = useState(!!draft);
  const [couponCode, setCouponCode] = useState(draft?.couponCode ?? defaultCouponCode);

  const [items, setItems] = useState<FormLine[]>(
    Array.isArray(draft?.items) && draft.items.length
      ? migrateServiceCosts(draft.items as FormLine[], draft.setupCost ?? 0, draft.dismantleCost ?? 0) as FormLine[]
      : defaultItems.length
        ? migrateServiceCosts(defaultItems, defaultCosts?.setup_cost ?? 0, defaultCosts?.dismantle_cost ?? 0) as FormLine[]
        : [emptyLine()],
  );
  const emptyDelivery: OfferDeliveryAddress = { requested: false, street: "", postal_code: "", city: "" };
  const [delivery, setDelivery] = useState<OfferDeliveryAddress>(
    (draft?.delivery as OfferDeliveryAddress) ?? defaultDelivery ?? emptyDelivery,
  );
  const [deliveryCostDelivery, setDeliveryCostDelivery] = useState(
    draft?.deliveryCostDelivery ?? defaultCosts?.delivery_cost_delivery ?? 0,
  );
  const [deliveryCostReturn, setDeliveryCostReturn] = useState(
    draft?.deliveryCostReturn ?? defaultCosts?.delivery_cost_return ?? 0,
  );
  /** Paket 3b: Positionsgruppen, Zusatzfelder (Besteller, Kostenstelle, Bauvorhaben) und Auftragsart. */
  const [groups, setGroups] = useState<OfferGroup[]>((draft?.groups as OfferGroup[]) ?? defaultMeta?.groups ?? []);
  const [hideItemPrices, setHideItemPrices] = useState<boolean>(typeof draft?.hideItemPrices === "boolean" ? (draft.hideItemPrices as boolean) : defaultMeta?.hide_item_prices === true);
  const [extraFields, setExtraFields] = useState<Partial<Record<keyof OfferExtraFields, string>>>(
    { ...defaultMeta?.extra_fields, ...(draft?.extraFields as Partial<Record<keyof OfferExtraFields, string>> | undefined) },
  );
  const [orderType, setOrderType] = useState<OrderType>(() =>
    nextOrderType(
      (draft?.orderType as OrderType) ?? defaultMeta?.order_type ?? (defaultDelivery?.requested ? "delivery" : "pickup"),
      draft?.deliveryCostDelivery ?? defaultCosts?.delivery_cost_delivery ?? 0,
      0,
    ),
  );
  const [overrideIdx, setOverrideIdx] = useState<number | null>(null);
  /** Lieferbetrag > 0 schaltet auf Lieferung; 0 schaltet nicht zurück. */
  const changeDeliveryCost = (v: number) => { setDeliveryCostDelivery(v); setOrderType((t) => nextOrderType(t, v, 0)); };
  const changeReturnCost = (v: number) => { setDeliveryCostReturn(v); };
  /** Pauschalen für Auf- und Abbau (Montage/Demontage vor Ort). */
  const setupCost = 0;
  const dismantleCost = 0;
  const [returnMode, setReturnMode] = useState<"customer" | "collection">(draft?.returnMode ?? defaultCosts?.return_mode ?? ((draft?.deliveryCostReturn ?? defaultCosts?.delivery_cost_return ?? 0) > 0 ? "collection" : "customer"));
  const [differentReturn, setDifferentReturn] = useState(!!(draft?.returnLocation ?? defaultCosts?.return_location));
  const changeOrderType = (type: OrderType) => { setOrderType(type); if (type === "pickup") setDeliveryCostDelivery(0); setDelivery(d => ({ ...d, requested: type === "delivery" })); };
  const changeReturnMode = (value: "customer" | "collection") => { setReturnMode(value); if (value === "customer") setDeliveryCostReturn(0); else { setDifferentReturn(false); setReturnLocation(""); setReturnLocationCost(0); } };
  const toggleService = (kind: ServiceKind, enabled: boolean) => setItems(prev => enabled ? prev.some(i => isLogisticsService(i, kind)) ? prev : [...prev, { ...logisticsService(kind), custom_period: true }] : prev.filter(i => !isLogisticsService(i, kind)));
  const patchService = (kind: ServiceKind, patch: Partial<OfferLine>) => setItems(prev => prev.map(i => isLogisticsService(i, kind) ? { ...i, ...patch } : i));
  /** Rückgabe an anderem Standort als die Abholung ("" = gleicher Standort) inkl. Netto-Aufpreis. */
  const [returnLocation, setReturnLocation] = useState<string>(draft?.returnLocation ?? defaultCosts?.return_location ?? "");
  const [returnLocationCost, setReturnLocationCost] = useState<number>(draft?.returnLocationCost ?? defaultCosts?.return_location_cost ?? 0);
  const [deposit, setDeposit] = useState(draft?.deposit ?? defaultCosts?.deposit ?? 0);
  const [depositAcknowledged, setDepositAcknowledged] = useState(false);
  const depositWarning = needsOfferDepositWarning(deposit, !isInvoice && inquiryType === "rental");
  useEffect(() => { setDepositAcknowledged(false); }, [deposit, inquiryId]);
  const [validDays, setValidDays] = useState(draft?.validDays ?? defaultMeta?.valid_days ?? 14);
  /** Unbefristete Monatsmiete: Mietpositionen gelten pro Monat, kein Enddatum (nur Mietangebote). */
  const canOpenEnded = !isInvoice && inquiryType === "rental";
  const canUndated = mode === "offer" && inquiryType === "rental";
  const [undatedOffer, setUndatedOffer] = useState(canUndated && !!(draft?.undatedOffer ?? defaultMeta?.undated_offer));
  const [openEnded, setOpenEnded] = useState<boolean>(canOpenEnded && !!(draft?.openEnded ?? defaultMeta?.open_ended));
  const [independentPricing, setIndependentPricing] = useState<boolean>(draft?.independentPricing ?? defaultMeta?.open_ended_independent_pricing ?? !(draft?.openEnded ?? defaultMeta?.open_ended));
  const [openEndedUnit, setOpenEndedUnit] = useState<OpenEndedUnit>(normalizeOpenEndedUnit(draft?.openEndedUnit ?? defaultMeta?.open_ended_unit));
  const [minMonths, setMinMonths] = useState<number>(normalizeOpenEndedDuration(draft?.minMonths ?? defaultMeta?.minimum_duration ?? defaultMeta?.min_months ?? 1, openEndedUnit));
  /** Paket 2: Staffel-/Dauerrechnung nur im Mietangebot (Rechnungen übernehmen die Angebotswerte). */
  const pricingActive = inquiryType === "rental" && !isInvoice;
  /** Einsatz am Samstag/Sonntag (Bau ab 5 Miettagen) – im offer_payload als use_saturday/use_sunday. */
  const [useSaturday, setUseSaturday] = useState<boolean>(!!(draft?.items?.[0]?.use_saturday ?? draft?.useSaturday ?? defaultItems[0]?.use_saturday ?? defaultMeta?.use_saturday));
  const [useSunday, setUseSunday] = useState<boolean>(!!(draft?.items?.[0]?.use_sunday ?? draft?.useSunday ?? defaultItems[0]?.use_sunday ?? defaultMeta?.use_sunday));
  const dayOpts: RentalDayOptions = { use_saturday: useSaturday, use_sunday: useSunday };
  /** Bereits erhaltene (Teil-)Zahlungen – werden auf der Rechnung abgezogen. */
  const [payments, setPayments] = useState<OfferPayment[]>(
    [...((draft?.payments as OfferPayment[]) ?? defaultPayments ?? []).filter((p) => !isStripePayment(p)),
      ...(defaultPayments ?? []).filter(isStripePayment)],
  );
  /** Leistungszeitraum der Rechnung (nur im Rechnungsmodus sichtbar). */
  const initialServicePeriod = invoiceServicePeriod(
    { start: draft?.servicePeriodStart, end: draft?.servicePeriodEnd }, defaultServicePeriod,
    inquiryType === "rental" ? rentalPeriod : undefined, inquiryType === "rental" ? defaultItems : [],
  );
  const [servicePeriodStart, setServicePeriodStart] = useState(
    initialServicePeriod.start,
  );
  const [servicePeriodEnd, setServicePeriodEnd] = useState(
    initialServicePeriod.end,
  );

  // Standard immer Vorkasse (auch Geschäftskunden), damit nie versehentlich „auf Rechnung“ rausgeht.
  const defaultTerms = () =>
    isSalesOffer || isInvoice || customerKind === "business" ? "vorkasse" : "anzahlung_30";
  const [paymentTerms, setPaymentTerms] = useState<string>(() => {
    const t = draft?.paymentTerms ?? defaultMeta?.payment_terms ?? defaultTerms();
    // Alte Variante „Vorkasse über Zahlungslink“ ist jetzt Teil von „Vorkasse komplett“.
    return isSalesOffer ? salesPaymentTerms(customerKind, t) : safeCustomerPaymentTerms(customerKind, t, isInvoice);
  });
  /** Freitext für „Individuelle Zahlungsbedingungen“ (nur Geschäftskunden). */
  const [paymentTermsCustom, setPaymentTermsCustom] = useState<string>(draft?.paymentTermsCustom ?? defaultMeta?.payment_terms_custom ?? "");
  const sendLock = useRef(false);
  /** Entwurfs-Werte dürfen von den „Standardwerte setzen“-Effekten nicht überschrieben werden. */
  const skipDefaults = useRef(!!draft || !!defaultMeta?.payment_terms);

  useEffect(() => {
    if (isSalesOffer) { setPaymentTerms((terms) => salesPaymentTerms(customerKind, terms)); return; }
    if (customerKind === "private") {
      setPaymentTerms((terms) => safeCustomerPaymentTerms(customerKind, terms, isInvoice));
      return;
    }
    if (skipDefaults.current) return;
    setPaymentTerms(defaultTerms());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [customerKind, isInvoice]);
  const [notes, setNotes] = useState<string>(draft?.notes ?? defaultMeta?.notes ?? "");
  // Paket 4: Angebotsbedingungen – Vorbelegung aus dem Textbaustein nach Kundenart, je Angebot änderbar.
  const showTerms = inquiryType === "rental" && !isInvoice;
  const [termsDefault, setTermsDefault] = useState("");
  const [termsText, setTermsText] = useState<string | null>(defaultMeta?.terms_text ?? null);
  useEffect(() => {
    if (!showTerms) return;
    let alive = true;
    supabase.from("text_blocks").select("text_business,text_private").eq("key", "offer_terms").maybeSingle()
      .then(({ data }) => {
        if (!alive || !data) return;
        setTermsDefault(String((customerKind === "business" ? data.text_business : data.text_private) ?? "").trim());
      });
    return () => { alive = false; };
  }, [showTerms, customerKind]);
  const [sending, setSending] = useState(false);

  /** Offene Schäden/Zusatzkosten aus dem Rücknahmeprotokoll dieser Anfrage. */
  const [pendingCharges, setPendingCharges] = useState<PendingProtocolCharge[]>([]);
  /** Bereits in die Rechnung übernommene Protokollposten (werden nach Versand als abgerechnet markiert). */
  const takenChargesRef = useRef<PendingProtocolCharge[]>([]);
  const [takenCharges, setTakenCharges] = useState<PendingProtocolCharge[]>([]);
  const [protocolNumbers, setProtocolNumbers] = useState<string[]>([]);

  useEffect(() => {
    const byInquiry = inquiryType === "rental" && !!inquiryId;
    if (!isInvoice || (!reservationId && !byInquiry)) {
      setPendingCharges([]);
      return;
    }
    let active = true;
    (async () => {
      let q = supabase.from("b2b_return_protocols").select("id, return_protocol_number, protocol_data, extra_charges_total");
      q = reservationId && byInquiry
        ? q.or(`reservation_id.eq.${reservationId},rental_inquiry_id.eq.${inquiryId}`)
        : reservationId ? q.eq("reservation_id", reservationId) : q.eq("rental_inquiry_id", inquiryId);
      const { data: protocols } = await q;
      const ids = (protocols ?? []).map((p) => p.id);
      if (active) setProtocolNumbers((protocols ?? []).map((p) => p.return_protocol_number).filter(Boolean));
      if (!ids.length) {
        if (active) setPendingCharges([]);
        return;
      }
      const [{ data: damages }, { data: charges }] = await Promise.all([
        supabase
          .from("b2b_protocol_damages")
          .select("id, item_name, category, description, amount")
          .in("return_protocol_id", ids)
          .eq("billed", false),
        supabase
          .from("b2b_return_extra_charges")
          .select("id, label, quantity, unit_price, notes")
          .in("return_protocol_id", ids)
          .eq("billed", false),
      ]);
      if (!active) return;
      const list: PendingProtocolCharge[] = [
        ...(damages ?? [])
          .filter((d) => Number(d.amount) > 0)
          .map((d) => ({
            id: d.id,
            source: "damage" as const,
            label: `Schadensersatz${d.item_name ? ` – ${d.item_name}` : ""}`,
            description: [d.category, d.description].filter(Boolean).join(": "),
            gross: Number(d.amount),
          })),
        ...(charges ?? []).map((c) => ({
          id: c.id,
          source: "extra_charge" as const,
          label: c.label,
          description: [chargeQuantityText(c.label, Number(c.quantity) || 0, Number(c.unit_price) || 0), c.notes].filter(Boolean).join(" · ") || undefined,
          gross: Math.round(Number(c.quantity) * Number(c.unit_price) * 100) / 100,
        })),
      ];
      // Ältere Protokolle ohne erfasste Zusatzkosten: Reinigung aus der Sauberkeit vorschlagen.
      for (const p of protocols ?? []) {
        const rating = Number((p.protocol_data as { cleanliness_rating?: unknown } | null)?.cleanliness_rating) || 0;
        const hasCharges = (charges ?? []).length > 0 || Number(p.extra_charges_total) > 0;
        if (!hasCharges && cleaningSuggested(rating)) {
          list.push({
            id: `suggest-clean-${p.id}`, source: "suggestion",
            label: "Reinigung (Mehraufwand laut AGB)",
            description: `Rückgabeprotokoll ${p.return_protocol_number}: Sauberkeit ${rating}/5 · 1 × 15 Min à ${CLEANING_UNIT_NET.toFixed(2).replace(".", ",")} € netto je 15 Min`,
            gross: cleaningChargeGross(1),
            cleaningUnits: 1,
          });
        }
      }
      const takenIds = new Set(takenChargesRef.current.map((t) => t.id));
      // Bereits als Position vorbelegte Protokollposten (aus der Kautionslogik) nicht erneut anbieten.
      for (const d of defaultItems) if (d.protocol_charge_id) takenIds.add(d.protocol_charge_id);
      setPendingCharges(list.filter((c) => !takenIds.has(c.id)));
    })();
    return () => { active = false; };
  }, [isInvoice, reservationId, inquiryId, inquiryType]);

  /** Protokollposten als Rechnungsposition übernehmen (Brutto → Netto). */
  const takeProtocolCharge = (charge: PendingProtocolCharge) => {
    takenChargesRef.current = [...takenChargesRef.current, charge];
    setTakenCharges(takenChargesRef.current);
    setPendingCharges((prev) => prev.filter((c) => c.id !== charge.id));
    const netTotal = charge.source === "damage" ? charge.gross : Math.round((charge.gross / 1.19) * 100) / 100;
    const liter = charge.source === "damage" ? null : literProtocolCharge(charge.label, charge.description, charge.gross);
    setItems((prev) => [
      ...prev,
      {
        product_name: charge.label,
        description: liter ? liter.description : charge.description ?? "",
        quantity: liter?.quantity ?? 1,
        quantity_unit: liter ? "liter" : undefined,
        duration: 1,
        unit: liter ? "stueck" : "pauschal",
        period_free: !!liter,
        custom_period: !!liter,
        // Schadensersatz ist nicht steuerbar (brutto = netto), Service mit 19 % USt.
        unit_price: liter?.unit_price ?? netTotal,
        price_manual: true,
        discount_percent: 0,
        vat_rate: charge.source === "damage" ? 0 : 19,
        measure: charge.source === "damage" || liter ? undefined
          : chargeMeasure(charge.label, quantityFromText(charge.description), netTotal),
        protocol_charge_source: charge.source === "suggestion" ? "settlement" : charge.source,
      } as FormLine,
    ]);
  };

  // Bei Wechsel der Anfrage die Lieferadresse aus dem Anfrageformular übernehmen.
  useEffect(() => {
    if (skipDefaults.current) {
      skipDefaults.current = false;
      return;
    }
    setDelivery(defaultDelivery ?? emptyDelivery);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inquiryId, defaultDelivery?.requested, defaultDelivery?.street, defaultDelivery?.postal_code, defaultDelivery?.city]);

  /** Erster Autosave-Lauf beim Öffnen schreibt nicht auf den Server (nur echte Änderungen). */
  const dirtyRef = useRef(false);
  /** Server-Entwurf nur nach echter Bedienung durch den Nutzer – reines Öffnen legt nie einen Entwurf an. */
  const userTouchedRef = useRef(false);
  const markTouched = () => { userTouchedRef.current = true; };
  const [remoteDraft, setRemoteDraft] = useState<ServerInquiryDraft | null>(null);
  const [myUserId, setMyUserId] = useState<string | null>(null);

  useEffect(() => {
    if (!isSalesOffer) return;
    const saved = draft?.financing ?? defaultMeta?.financing;
    setFinancingEnabled(saved ? saved.enabled === true : financingRequest?.desired === true);
    setFinancingNote(saved?.note ?? [financingRequest?.term ? `Gewünschte Laufzeit: ${financingRequest.term} Monate` : "", financingRequest?.downPayment ? `Gewünschte Anzahlung: ${financingRequest.downPayment}` : ""].filter(Boolean).join(" · "));
  }, []);

  const applyDraftData = (d: Record<string, any>) => {
    if (isAmendment) {
      setAgreementNote(typeof d.agreementNote === "string" ? d.agreementNote : "");
      setAgreedAt(typeof d.agreedAt === "string" && d.agreedAt ? d.agreedAt : currentAgreementTime());
    }
    setPeriodRecalculations(d.periodRecalculations ?? {});
    if (isSalesOffer) { setFinancingEnabled(d.financing?.enabled === true); setFinancingNote(d.financing?.note ?? ""); }
    if (Array.isArray(d.items) && d.items.length) setItems(migrateServiceCosts(d.items as FormLine[], d.setupCost ?? 0, d.dismantleCost ?? 0) as FormLine[]);
    if (d.delivery) setDelivery(d.delivery as OfferDeliveryAddress);
    setDeliveryCostDelivery(d.deliveryCostDelivery ?? 0);
    setDeliveryCostReturn(d.deliveryCostReturn ?? 0);
    setReturnMode(d.returnMode ?? (d.deliveryCostReturn > 0 ? "collection" : "customer"));
    setDifferentReturn(!!d.returnLocation);
    setReturnLocation(d.returnLocation ?? "");
    setReturnLocationCost(d.returnLocationCost ?? 0);
    setDeposit(d.deposit ?? 0);
    setValidDays(d.validDays ?? 14);
    setPayments(((d.payments as OfferPayment[]) ?? []).filter((p) => !isStripePayment(p)));
    const restoredServicePeriod = invoiceServicePeriod({ start: d.servicePeriodStart, end: d.servicePeriodEnd }, defaultServicePeriod,
      inquiryType === "rental" ? rentalPeriod : undefined, inquiryType === "rental" ? (d.items ?? defaultItems) : []);
    setServicePeriodStart(restoredServicePeriod.start);
    setServicePeriodEnd(restoredServicePeriod.end);
    if (d.paymentTerms) setPaymentTerms(isSalesOffer ? salesPaymentTerms(customerKind, d.paymentTerms) : safeCustomerPaymentTerms(customerKind, d.paymentTerms, isInvoice));
    setPaymentTermsCustom(d.paymentTermsCustom ?? "");
    setNotes(d.notes ?? "");
    setCouponCode(d.couponCode ?? defaultCouponCode);
    setOpenEnded(canOpenEnded && !!d.openEnded);
    setIndependentPricing(d.independentPricing ?? !d.openEnded);
    setUndatedOffer(canUndated && !!d.undatedOffer);
    setOpenEndedUnit(normalizeOpenEndedUnit(d.openEndedUnit));
    setMinMonths(normalizeOpenEndedDuration(d.minMonths ?? 1, normalizeOpenEndedUnit(d.openEndedUnit)));
    setUseSaturday(!!(d.items?.[0]?.use_saturday ?? d.useSaturday ?? defaultItems[0]?.use_saturday ?? defaultMeta?.use_saturday));
    setUseSunday(!!(d.items?.[0]?.use_sunday ?? d.useSunday ?? defaultItems[0]?.use_sunday ?? defaultMeta?.use_sunday));
    setGroups(Array.isArray(d.groups) ? (d.groups as OfferGroup[]) : []);
    setHideItemPrices(d.hideItemPrices === true);
    setExtraFields({ ...defaultMeta?.extra_fields, ...(d.extraFields as Partial<Record<keyof OfferExtraFields, string>> | undefined) });
    setOrderType(d.orderType === "delivery" ? "delivery" : "pickup");
    setTermsText(typeof d.termsText === "string" ? d.termsText : null);
  };

  /** Beim Öffnen prüfen, ob auf dem Server ein Entwurf (ggf. von Kollegen) liegt. */
  useEffect(() => {
    if (disabled) return;
    let cancelled = false;
    (async () => {
      const [{ data: u }, remote] = await Promise.all([supabase.auth.getUser(), fetchServerDraft(draftKey)]);
      if (cancelled) return;
      const uid = u.user?.id ?? null;
      setMyUserId(uid);
      if (userTouchedRef.current) return;
      if (!remote || ignoreDraft) return;
      const localAt = draftRef.current?.savedAt ?? 0;
      const remoteAt = new Date(remote.updatedAt).getTime();
      if (remote.updatedBy === uid && localAt >= remoteAt) return;
      if (remote.updatedBy === uid) {
        applyDraftData(remote.data);
        setDraftRestored(true);
        return;
      }
      setRemoteDraft(remote);
      // Ohne eigenen lokalen Stand: Kollegen-Entwurf direkt laden, damit nichts doppelt erfasst wird.
      if (!draftRef.current) {
        applyDraftData(remote.data);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftKey, disabled]);

  /** Entwurf laufend sichern (leicht verzögert, damit Tippen nicht bremst). */
  useEffect(() => {
    if (disabled) return;
    const snapshot = {
        ...(isAmendment ? { agreementNote, agreedAt } : {}),
        periodRecalculations,
        couponCode,
        ...(isSalesOffer ? { financing: { enabled: financingEnabled, note: financingNote } } : {}),
        items,
        delivery,
        deliveryCostDelivery,
        deliveryCostReturn,
        setupCost,
        dismantleCost,
        returnLocation,
        returnLocationCost,
        deposit,
        validDays,
        payments,
        servicePeriodStart,
        servicePeriodEnd,
        paymentTerms,
        paymentTermsCustom,
        notes,
        openEnded,
        independentPricing,
        undatedOffer,
        minMonths,
        openEndedUnit,
        useSaturday,
        useSunday,
        groups,
        hideItemPrices,
        extraFields,
        orderType,
        returnMode,
        differentReturn,
        termsText,
      };
    // Lokale Sicherung darf nicht auf den verzögerten Serverlauf warten.
    if (userTouchedRef.current || draftRef.current) writeInquiryDraft(draftKey, snapshot);
    const timer = window.setTimeout(() => {
      if (userTouchedRef.current) {
        void saveServerDraft(draftKey, inquiryType, inquiryId, snapshot).catch(() => {
          toast({ title: "Gemeinsamer Entwurf nicht gespeichert", description: "Die Eingaben bleiben auf diesem Gerät erhalten. Bitte Verbindung und Anmeldung prüfen und erneut versuchen.", variant: "destructive" });
        });
      }
      dirtyRef.current = true;
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [
    isAmendment,
    agreementNote,
    agreedAt,
    periodRecalculations,
    couponCode,
    financingEnabled,
    financingNote,
    draftKey,
    disabled,
    items,
    delivery,
    deliveryCostDelivery,
    deliveryCostReturn,
    setupCost,
    dismantleCost,
    returnLocation,
    returnLocationCost,
    deposit,
    validDays,
    payments,
    servicePeriodStart,
    servicePeriodEnd,
    paymentTerms,
    paymentTermsCustom,
    notes,
    openEnded,
    independentPricing,
    undatedOffer,
    minMonths,
    openEndedUnit,
    useSaturday,
    useSunday,
    groups,
    hideItemPrices,
    extraFields,
    orderType,
    returnMode,
    differentReturn,
    termsText,
  ]);

  /** Entwurf verwerfen und Formular auf die Ausgangswerte zurücksetzen. */
  const discardDraft = () => {
    userTouchedRef.current = false;
    setAgreementNote("");
    setAgreedAt(currentAgreementTime());
    clearInquiryDraft(draftKey);
    void deleteServerDraft(draftKey).catch(() => {
      toast({ title: "Gemeinsamer Entwurf nicht gelöscht", description: "Bitte erneut verwerfen, bevor du den Auftrag verlässt.", variant: "destructive" });
    });
    dirtyRef.current = false;
    setRemoteDraft(null);
    draftRef.current = null;
    setDraftRestored(false);
    setCouponCode(defaultCouponCode);
    if (isSalesOffer) { setFinancingEnabled(defaultMeta?.financing ? defaultMeta.financing.enabled : financingRequest?.desired === true); setFinancingNote(defaultMeta?.financing?.note ?? ""); }
    setPeriodRecalculations({});
    setItems(defaultItems.length ? migrateServiceCosts(defaultItems, defaultCosts?.setup_cost ?? 0, defaultCosts?.dismantle_cost ?? 0) as FormLine[] : [emptyLine()]);
    setDelivery(defaultDelivery ?? emptyDelivery);
    setDeliveryCostDelivery(defaultCosts?.delivery_cost_delivery ?? 0);
    setDeliveryCostReturn(defaultCosts?.delivery_cost_return ?? 0);
    setReturnMode(defaultCosts?.return_mode ?? ((defaultCosts?.delivery_cost_return ?? 0) > 0 ? "collection" : "customer"));
    setDifferentReturn(!!defaultCosts?.return_location);
    setReturnLocation(defaultCosts?.return_location ?? "");
    setReturnLocationCost(defaultCosts?.return_location_cost ?? 0);
    setDeposit(defaultCosts?.deposit ?? 0);
    setValidDays(defaultMeta?.valid_days ?? 14);
    setPayments(defaultPayments ?? []);
    const resetServicePeriod = invoiceServicePeriod(undefined, defaultServicePeriod,
      inquiryType === "rental" ? rentalPeriod : undefined, inquiryType === "rental" ? defaultItems : []);
    setServicePeriodStart(resetServicePeriod.start);
    setServicePeriodEnd(resetServicePeriod.end);
    setPaymentTerms(safeCustomerPaymentTerms(customerKind, defaultMeta?.payment_terms ?? defaultTerms(), isInvoice));
    setPaymentTermsCustom(defaultMeta?.payment_terms_custom ?? "");
    setNotes(defaultMeta?.notes ?? "");
    setTermsText(defaultMeta?.terms_text ?? null);
    setOpenEnded(canOpenEnded && !!defaultMeta?.open_ended);
    setIndependentPricing(defaultMeta?.open_ended_independent_pricing ?? !defaultMeta?.open_ended);
    setUndatedOffer(canUndated && !!defaultMeta?.undated_offer);
    setOpenEndedUnit(normalizeOpenEndedUnit(defaultMeta?.open_ended_unit));
    setMinMonths(normalizeOpenEndedDuration(defaultMeta?.minimum_duration ?? defaultMeta?.min_months ?? 1, normalizeOpenEndedUnit(defaultMeta?.open_ended_unit)));
    setUseSaturday(!!(defaultItems[0]?.use_saturday ?? defaultMeta?.use_saturday));
    setUseSunday(!!(defaultItems[0]?.use_sunday ?? defaultMeta?.use_sunday));
    setGroups(defaultMeta?.groups ?? []);
    setHideItemPrices(defaultMeta?.hide_item_prices === true);
    setExtraFields(defaultMeta?.extra_fields ?? {});
    setOrderType(nextOrderType(defaultMeta?.order_type ?? (defaultDelivery?.requested ? "delivery" : "pickup"), defaultCosts?.delivery_cost_delivery ?? 0, 0));
  };

  /** Positionen inkl. übernommenem Zeitraum – Basis für Summen, Anzeige und Versand. */
  const unpricedEffectiveItems = useMemo(
    () =>
      items.map((item, i) => {
        if (isSalesOffer) return recalcAddons(salesOfferLine(item));
        const inherited = undatedOffer ? applyRentalPricing({ ...undatedOfferLine(item), undated_offer: true }, dayOpts) : openEnded && independentPricing ? item : applyInheritedPeriod(item, i, items[0]);
        const calendar = pricingActive && !openEnded ? calendarDuration(inherited, { use_saturday: inherited.use_saturday ?? useSaturday, use_sunday: inherited.use_sunday ?? useSunday }) : inherited;
        const manualCalendar = inherited.unit_manual ? { ...calendar, duration: inherited.duration } : calendar;
        const unit = inherited.unit ?? "kalendertage";
        // Unbefristet: zeitabhängige Positionen werden als Preis pro Monat geführt.
        const monthly = openEnded && !inherited.period_free && unit !== "pauschal" && unit !== "stueck"
          ? independentPricing ? applyOpenEndedBilling(inherited) : applyOpenEndedPeriod(inherited, openEndedUnit, minMonths)
          : manualCalendar;
        return recalcAddons(monthly);
      }),
    [items, isSalesOffer, openEnded, independentPricing, undatedOffer, minMonths, openEndedUnit, pricingActive, useSaturday, useSunday],
  );

  // ----------------------------------------------------------------
  // Bestandsprüfung je Position (nur Mietgeschäft, nur mit Zeitraum)
  // ----------------------------------------------------------------
  /** Für die Prüfung maßgeblicher Zeitraum: Leistungszeitraum schlägt Anfragezeitraum. */
  const checkStart = toIsoDate(
    (isInvoice ? servicePeriodStart : "") || rentalPeriod?.start || servicePeriodStart || "",
  );
  const checkEnd =
    toIsoDate((isInvoice ? servicePeriodEnd : "") || rentalPeriod?.end || servicePeriodEnd || "") || checkStart;

  const [availability, setAvailability] = useState<Record<number, InventoryResult | null>>({});
  const [checking, setChecking] = useState(false);
  const [warningOpen, setWarningOpen] = useState(false);
  const inventoryAckRef = useRef(false);

  /** Prüfsteckbrief: ändert sich nur, wenn Artikel, Menge oder Zeitraum wechseln. */
  const checkSignature = useMemo(
    () =>
      JSON.stringify(
        unpricedEffectiveItems.map((i) => [i.product_slug ?? "", i.product_name.trim().toLowerCase(), i.quantity, i.rental_start, i.rental_end]),
      ) + `|${location ?? ""}|${checkStart ?? ""}|${checkEnd ?? ""}`,
    [unpricedEffectiveItems, location, checkStart, checkEnd],
  );

  useEffect(() => {
    if (inquiryType !== "rental" || !checkStart || undatedOffer) {
      setAvailability({});
      setChecking(false);
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setChecking(true);
      const next: Record<number, InventoryResult | null> = {};
      await Promise.all(
        unpricedEffectiveItems.map(async (item, index) => {
          const name = item.product_name.trim();
          if (!name || item.period_free || isReturnChargeLine(item)) return;
          let slug = item.product_slug;
          if (!slug) {
            const match = await findCatalogProductByName(name);
            slug = match?.slug;
          }
          if (!slug) {
            // Freitext-Position ohne CMS-Artikel: Bestand ist nicht prüfbar.
            next[index] = { stock: null, stockSource: "none", booked: 0, conflicts: [] };
            return;
          }
          try {
            next[index] = await fetchAvailability({
              slug,
              location,
              start: item.rental_start || checkStart,
              end: item.rental_end || checkEnd,
              excludeInquiryId: inquiryId,
            });
          } catch {
            next[index] = null;
          }
        }),
      );
      if (!cancelled) {
        setAvailability(next);
        setChecking(false);
      }
    }, 400);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [checkSignature, inquiryType, inquiryId, undatedOffer]);

  /** Alle offenen Bestandsprobleme – Grundlage für den Bestätigungsdialog. */
  const inventoryIssues = useMemo<InventoryIssue[]>(() => {
    if (inquiryType !== "rental") return [];
    const list: InventoryIssue[] = [];
    items.forEach((item, index) => {
      const result = availability[index];
      if (!result || !item.product_name.trim()) return;
      const issue = evaluateLine(item.product_name.trim(), item.quantity || 1, location, result);
      if (issue) list.push(issue);
    });
    return list;
  }, [items, availability, location, inquiryType]);

  // Ändert sich etwas an der Lage, muss erneut bestätigt werden.
  useEffect(() => {
    inventoryAckRef.current = false;
  }, [checkSignature]);

  /** Nur gültig, wenn abweichend vom Abholstandort (bei Standortwechsel fällt sie ggf. weg). */
  const activeReturnLocation =
    inquiryType === "rental" && returnMode === "customer" && differentReturn && returnLocation && returnLocation !== normalizeLocation(location) ? returnLocation : "";
  const activeReturnCost = activeReturnLocation ? Math.max(0, Number(returnLocationCost) || 0) : 0;

  const effectiveItems = useMemo(() => inquiryType === "rental" && (isAmendment || isInvoice)
    ? editorBankDiscount(unpricedEffectiveItems, deliveryCostDelivery + deliveryCostReturn + setupCost + dismantleCost + activeReturnCost, discountPolicy, isAmendment ? "amendment" : invoiceKind, ignoreDraft)
    : unpricedEffectiveItems,
    [unpricedEffectiveItems, inquiryType, isAmendment, isInvoice, discountPolicy, invoiceKind, ignoreDraft, deliveryCostDelivery, deliveryCostReturn, setupCost, dismantleCost, activeReturnCost]);

  const totals = useMemo(
    () => isAmendment && signBookingPayload?.direct_booking === true
      ? signAmendmentTotals(signBookingPayload, effectiveItems.slice(Array.isArray(signBookingPayload.items) ? signBookingPayload.items.length : 0).map(item => ({ ...item, quantity: item.quantity * (item.unit === "pauschal" ? 1 : item.duration || 1), unit_price: Math.round(item.unit_price * 100) / 100 })))
      : buildOfferTotals(effectiveItems, deliveryCostDelivery + (isSalesOffer ? 0 : deliveryCostReturn) + setupCost + (isSalesOffer ? 0 : dismantleCost) + activeReturnCost),
    [effectiveItems, isAmendment, signBookingPayload, isSalesOffer, deliveryCostDelivery, deliveryCostReturn, setupCost, dismantleCost, activeReturnCost],
  );
  const bankDiscountNet = Math.round(effectiveItems.reduce((sum, line) => sum + bankDiscountPresentation(line).discountNet, 0) * 100) / 100;
  const editableAddonsNet = Math.round((totals.addonsNet - bankDiscountNet) * 100) / 100;

  /** Summe der erfassten Teilzahlungen und daraus der offene Restbetrag. */
  const amountPaid = useMemo(
    () => Math.round(payments.reduce((s, p) => s + (Number(p.amount) || 0), 0) * 100) / 100,
    [payments],
  );
  const balanceDue = Math.round((totals.grossAmount - amountPaid) * 100) / 100;
  /** Zusatzkosten aus dem Rücknahmeprotokoll immer mit gezahlter Kaution verrechnen. */
  const takenChargesGross = Math.round(takenCharges.reduce((s, c) => s + c.gross, 0) * 100) / 100;
  const settlement = settleDeposit({
    deposit: Math.max(deposit || 0, Number(defaultCosts?.deposit) || 0),
    amountPaid, grossWithoutCharges: totals.grossAmount - takenChargesGross, chargesGross: takenChargesGross,
  });
  const settlementNote = isInvoice && takenChargesGross > 0 ? depositSettlementNote(settlement, takenChargesGross, protocolNumbers) : "";


  const patchItem = (index: number, patch: Partial<FormLine>) =>
    setItems((prev) => prev.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  const decidePeriod = (index: number, accept: boolean) => {
    const candidate = periodRecalculations[index];
    if (!candidate) return;
    if (accept) setItems(prev => prev.map((item, i) => i === index ? candidate : item));
    setPeriodRecalculations(prev => { const next = { ...prev }; delete next[index]; return next; });
  };
  const decideAllPeriods = (accept: boolean) => {
    if (accept) setItems(prev => prev.map((item, i) => periodRecalculations[i] ?? item));
    setPeriodRecalculations({});
  };
  const patchPriced = (index: number, patch: Partial<FormLine>) => {
    const changesPeriod = ["rental_start", "rental_end", "rental_start_time", "rental_end_time", "custom_period"].some(key => key in patch);
    const next = items.map((item, i) => i === index ? { ...item, ...patch } : item);
    const pending = { ...periodRecalculations };
    const updated = next.map((item, i) => {
      if (i !== index && (index !== 0 || item.custom_period)) return item;
      if (openEnded && independentPricing) return patch.unit && patch.unit !== items[i]?.unit && !item.period_free ? { ...item, unit_price: 0, price_source: undefined, price_manual: true, tier_label: undefined } : item;
      const inherited = applyInheritedPeriod(item, i, next[0]);
      if (changesPeriod && ["event", "woche"].includes(item.pricing?.scheme ?? "") && (item.price_manual || item.unit_manual)) {
        pending[i] = applyRentalPricing({ ...inherited, price_manual: false, unit_manual: false, duration_override: undefined }, dayOpts);
        return item.unit_manual ? { ...calendarDuration(inherited, dayOpts), duration: item.duration } : calendarDuration(inherited, dayOpts);
      }
      return pricingActive && !undatedOffer ? applyRentalPricing(inherited, dayOpts) : inherited;
    });
    setItems(updated);
    setPeriodRecalculations(pending);
  };
  const changeDayOpts = (next: RentalDayOptions) => {
    setUseSaturday(!!next.use_saturday);
    setUseSunday(!!next.use_sunday);
    // A staff change is explicit: replace the selected flag on each line, rather
    // than letting the original per-line request silently override the checkbox.
    const changed = {
      ...(next.use_saturday !== useSaturday ? { use_saturday: !!next.use_saturday } : {}),
      ...(next.use_sunday !== useSunday ? { use_sunday: !!next.use_sunday } : {}),
    };
    setItems((prev) => prev.map((item, i) => applyRentalPricing({ ...applyInheritedPeriod(item, i, prev[0]), ...changed }, next)));
  };
  const showDayBoxes =
    pricingActive &&
    !undatedOffer &&
    items.some(
      (i) =>
        i.pricing?.scheme === "bau" &&
        (i.unit ?? "") === "miettage" &&
        rentalBlockCount({ date: i.rental_start, time: i.rental_start_time }, { date: i.rental_end, time: i.rental_end_time }) >= 5,
    );

  // Verkauf: Katalog + interne Einkaufspreise für Soll-/Mindestpreis-Hinweise.
  const [salesCatalogList, setSalesCatalogList] = useState<SalesCatalogItem[]>([]);
  const [salesCosts, setSalesCosts] = useState<Map<string, SalesCostRow>>(new Map());
  useEffect(() => {
    if (inquiryType !== "sales") return;
    let cancelled = false;
    Promise.all([loadSalesCatalog(), loadSalesCosts()]).then(([cat, costs]) => {
      if (cancelled) return;
      setSalesCatalogList(cat);
      setSalesCosts(costs);
    });
    return () => {
      cancelled = true;
    };
  }, [inquiryType]);
  const salesPriceRefFor = (item: FormLine) => {
    const hit = findSalesArticle(salesCatalogList, { slug: item.product_slug, name: item.product_name });
    if (!hit) return null;
    const cost = salesCosts.get(`${hit.kind}:${hit.id}`);
    return {
      target: hit.net_price,
      minimum: minimumPrice(cost?.purchase_price_net, cost?.overhead_percent),
    };
  };

  // Kundenrabatte (Portal-Kategorierabatte) nur für neue Mietangebote vorbelegen –
  // überarbeitete Angebote und Rechnungen übernehmen die Werte der Vorlage.
  const discountsRef = useRef<Promise<DiscountMap> | null>(null);
  const autoDiscounts = inquiryType === "rental" && mode === "offer" && !reviseOf;
  const ensureDiscounts = (): Promise<DiscountMap> => {
    if (!autoDiscounts) return Promise.resolve({});
    if (!discountsRef.current) {
      discountsRef.current = loadInquiryProfileId(inquiryId)
        .then(loadCategoryDiscounts)
        .catch(() => {
          discountsRef.current = null;
          toast({ title: "Kundenrabatte konnten nicht geladen werden", description: "Bitte das Angebot erneut öffnen, bevor du es versendest.", variant: "destructive" });
          return {};
        });
    }
    return discountsRef.current;
  };
  const withCustomerDiscount = (item: FormLine, category: string | undefined | null, discounts: DiscountMap): Partial<FormLine> => {
    const next = applyCategoryDiscount(item, category, discounts);
    return next === item ? {} : { discount_percent: next.discount_percent, discount_auto: true };
  };

  // Paket 2: kundenspezifische Preise (b2b_customer_prices) ersetzen den Staffelsatz ganz.
  const customerPricesRef = useRef<Promise<CustomerPriceRow[]> | null>(null);
  const ensureCustomerPrices = (): Promise<CustomerPriceRow[]> => {
    if (!pricingActive || reviseOf) return Promise.resolve([]);
    if (!customerPricesRef.current) {
      customerPricesRef.current = loadInquiryProfileId(inquiryId)
        .then(async (profileId) => {
          if (!profileId) return [];
          const { data } = await supabase
            .from("b2b_customer_prices")
            .select("product_id, product_name, unit_price")
            .eq("b2b_profile_id", profileId);
          return (data ?? []) as CustomerPriceRow[];
        })
        .catch(() => []);
    }
    return customerPricesRef.current;
  };
  const buildLinePricing = async (slug: string | null | undefined, name: string, requestedLocation?: string): Promise<LinePricing | null> => {
    const loaded = await loadRentalPricing(slug, requestedLocation ?? location);
    if (!loaded) return null;
    const baseName = name.endsWith(WEEKEND_SUFFIX) ? name.slice(0, -WEEKEND_SUFFIX.length) : name;
    const cps = await ensureCustomerPrices();
    const hit = cps.find((c) => (c.product_id && c.product_id === loaded.id) || c.product_name.trim().toLowerCase() === baseName.trim().toLowerCase());
    return { scheme: loaded.scheme, prices: loaded.prices, base_name: baseName, customer_price: hit ? Number(hit.unit_price) : null };
  };

  const [recalculating, setRecalculating] = useState(false);
  /** „Preise neu berechnen“: alle Positionen ohne Handpreis-Marker neu nach Staffel/Wochenendtarif. */
  const recalcAllPrices = async () => {
    setRecalculating(true);
    try {
      const withPricing = await Promise.all(
        items.map(async (item) => {
          if (item.price_manual || !item.product_name.trim()) return item;
          // Vorbelegte Positionen (z. B. nach „Entwurf verwerfen“) haben evtl. noch keinen CMS-Bezug – per Name nachschlagen.
          const slug = item.product_slug ?? (item.pricing ? undefined : (await findCatalogProductByName(item.product_name))?.slug);
          const pricing = item.pricing ?? (await buildLinePricing(slug, item.product_name, item.location));
          return pricing ? { ...item, product_slug: item.product_slug ?? slug, pricing } : item;
        }),
      );
      setItems(withPricing.map((it, i) => applyRentalPricing(undatedOffer ? { ...undatedOfferLine(it), undated_offer: true } : applyInheritedPeriod(it, i, withPricing[0]), dayOpts)));
    } finally {
      setRecalculating(false);
    }
  };

  // Vorbelegte Positionen automatisch mit Bild (und ggf. Preis) aus dem CMS anreichern.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const salesCatalog = inquiryType === "sales" ? await loadSalesCatalog() : [];
      const discounts = await ensureDiscounts();
      const enriched = await Promise.all(
        items.map(async (item) => {
          if (!item.product_name.trim()) return item;
          if (item.available_addons && (!autoDiscounts || item.discount_category !== undefined)) return item;
          if (inquiryType === "sales") {
            const hit = findSalesArticle(salesCatalog, {
              slug: item.product_slug,
              articleNumber: item.description?.split(" · ")[0] ?? null,
              name: item.product_name,
            });
            if (!hit) return { ...item, available_addons: [] };
            const salesPrice = hit.net_price ?? undefined;
            const useSalesCms = item.unit_price <= 0 && salesPrice !== undefined;
            return {
              ...item,
              product_slug: item.product_slug ?? hit.slug,
              image_url: item.image_url ?? hit.image ?? undefined,
              unit_price: useSalesCms ? salesPrice! : item.unit_price,
              price_source: useSalesCms ? ("cms" as const) : item.price_source,
              unit: item.unit ?? "stueck",
              duration: item.duration && item.duration > 0 ? item.duration : 1,
              available_addons: [],
            };
          }
          const catalog = await loadCatalog();
          const baseName = item.product_name.endsWith(WEEKEND_SUFFIX) ? item.product_name.slice(0, -WEEKEND_SUFFIX.length) : item.product_name;
          const match = catalog.find((p) => p.slug === item.product_slug) ?? await findCatalogProductByName(baseName);
          if (!match) return item;
          const image = pickCatalogImage(match.images);
          const resolved = await resolveCatalogPrice(match);
          const useCms = item.unit_price <= 0 && resolved !== undefined;
          const pricing = pricingActive ? await buildLinePricing(item.product_slug ?? match.slug, item.product_name, item.location) : null;
          const cmsAddons = parseAddonOptions(match.addon_options);
          const next: FormLine = {
            ...item,
            image_url: item.image_url ?? image,
            unit_price: useCms ? resolved!.price : item.unit_price,
            price_source: useCms ? ("cms" as const) : item.price_source,
            ...(() => {
              // Vorbelegte Positionen ohne Einheit: Einheit + Dauer nach Preisschema (Bau = Miettage, Event = Kalendertage).
              if (!item.unit && pricing && item.rental_start && item.rental_end) {
                const r = computeRentalLinePrice({
                  prices: pricing.prices,
                  scheme: pricing.scheme,
                  start: { date: item.rental_start, time: item.rental_start_time },
                  end: { date: item.rental_end, time: item.rental_end_time },
                  unit: null,
                  opts: { use_saturday: item.use_saturday ?? dayOpts.use_saturday, use_sunday: item.use_sunday ?? dayOpts.use_sunday },
                });
                if (r.kind !== "weekend") return { unit: r.unit, duration: r.duration };
              }
              return {
                unit: item.unit ?? resolved?.unit ?? "kalendertage",
                duration: item.duration && item.duration > 0 ? item.duration : 1,
              };
            })(),
            product_slug: item.product_slug ?? match.slug,
            available_addons: item.available_addons ?? cmsAddons,
            discount_category: match.category,
            ...(!pricing?.customer_price ? withCustomerDiscount(item, match.category, discounts) : {}),
            pricing: pricing ?? undefined,
          };
          // Vom Kunden im Anfrageformular gewählte Zusatzoptionen vorbelegen
          // (nur solange die Position noch keine Addons hat und der Key im CMS gepflegt ist).
          // Pflichtversicherung (Standardstufe) immer, sonstige nur wenn im CMS gepflegt –
          // gleiche Logik wie das Dropdown: Kalendertage über den Zeitraum + Selbstbehalt-Stufen.
          if (!next.addons?.length && item.requested_addon_keys) {
            const requestedKeys = item.requested_addon_keys ?? [];
            const picked = cmsAddons.filter((o) => o.is_default || requestedKeys.includes(o.key));
            if (picked.length) {
              next.addons = buildAddonsFromOptions(picked, cmsAddons, next as OfferLine, next.rental_start ?? null, next.rental_end ?? null);
            }
          }
          // Paket 2: nur neue Positionen (noch ohne Preis) automatisch nach Staffel rechnen;
          // gespeicherte Preise bestehender Angebote bleiben bis „Preise neu berechnen“ stehen.
          return item.unit_price <= 0 ? applyRentalPricing(next, dayOpts) : next;
        }),
      );
      if (!cancelled && enriched.some((item, i) => item !== items[i])) setItems(enriched);
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inquiryId, items]);

  const buildBody = () => ({
        ...(isAmendment ? {amendment:true,expected_revision:expectedRevision,agreement_note:agreementNote,agreed_at:agreedAt ? new Date(agreedAt).toISOString() : null} : {}),
        ...(isInvoice
          ? {
              invoice_kind: invoiceKind,
              parent_invoice_id: parentInvoiceId,
              service_period_start: servicePeriodStart || null,
              service_period_end: servicePeriodEnd || null,
              payments: payments
                .filter((p) => Number(p.amount) > 0)
                .map((p) => ({
                  date: p.date,
                  amount: Number(p.amount),
                  label: p.label?.trim() || "Zahlungseingang",
                  reference: p.reference?.trim() || "",
                })),
            }
          : {}),

        inquiry_type: inquiryType,
        ...(!isInvoice && inquiryType === "rental" && couponCode.trim() ? { coupon_code: couponCode.trim().toUpperCase() } : {}),
        inquiry_id: inquiryId,
        ...(!isInvoice && reviseOf ? { revise_of: reviseOf } : {}),
        location,
        // Paket 3b: Positionen in Gruppenreihenfolge (PDF ohne Überschriften, die folgen in Paket 4).
        items: orderItemsByGroups(groups, effectiveItems).map(({ available_addons: _unused, discount_category: _dc, price_source: _src, custom_period: _cp, pricing: _pr, unit_manual: _um, tier_label: _tl, requested_addon_keys: _rak, ...rest }) => {
          if (isSalesOffer) {
            const sale = salesOfferLine(rest);
            return { ...sale, articles: sale.quantity, quantity: sale.quantity, duration: 1, unit_code: "stueck", unit: quantityUnitShort(sale.quantity_unit), description: sale.description_override?.trim() || sale.description };
          }
          const unit = (rest.unit ?? "kalendertage") as OfferUnit;
          const noDuration = withoutBillingDuration(rest);
          // Pauschal- und ausdrücklich dauerfreie Positionen werden nur über ihre Menge berechnet.
          const duration = unit === "pauschal" || noDuration ? 1 : rest.duration && rest.duration > 0 ? rest.duration : 1;
          const articles = rest.quantity || 1;
          const qUnit = rest.quantity_unit ?? "stk";
          // Beschreibung nur für diesen Auftrag hat Vorrang vor der Stammbeschreibung.
          const baseDescription = pricingActive && !openEnded && !isReturnChargeLine(rest) ? calendarDescription(rest) : rest.description_override?.trim() || rest.description;
          // Die PDF-Zeile zeigt Menge × Einheit; mehrere Artikel (bzw. m²/lfm) werden in der
          // Beschreibung ausgewiesen, damit die Summe nachvollziehbar bleibt.
          const description =
            !isLogisticsService(rest) && !noDuration && (articles > 1 || qUnit !== "stk") && unit !== "pauschal"
              ? [baseDescription, `${articles} ${qUnit === "stk" ? "Artikel" : quantityUnitShort(qUnit)} × ${duration} ${unitLabel(duration, unit)}`]
                  .filter(Boolean)
                  .join(" · ")
              : baseDescription;
          return {
            ...rest,
            ...(_um && !noDuration ? { duration_override: duration } : noDuration ? { duration_override: undefined } : {}),
            description,
            // Für die spätere Bestandsprüfung: echte Stückzahl und Zeitraum
            // getrennt mitschreiben (quantity ist Artikel × Dauer).
            articles,
            rental_start: undatedOffer || rest.period_free ? undefined : rest.rental_start ?? checkStart ?? undefined,
            rental_end: undatedOffer || openEnded || rest.period_free ? undefined : rest.rental_end ?? checkEnd ?? undefined,
            quantity: articles * duration,
            unit: isLogisticsService(rest) ? SERVICE_UNITS.find(u => u.value === serviceUnit(rest))?.label ?? "Pauschale" : noDuration ? quantityUnitShort(qUnit) : unitLabel(articles * duration, unit),
            unit_code: unit,
            // Paket 3b: Dauer separat (quantity bleibt Artikel × Dauer für die Summenfunktionen).
            duration,
            ...(rest.quantity_unit && rest.quantity_unit !== "stk" ? { quantity_unit: rest.quantity_unit } : noDuration ? { quantity_unit: "stk" } : { quantity_unit: undefined }),
            name_override: rest.name_override || undefined,
            description_override: rest.description_override ? baseDescription : undefined,
            // Optionale Stufen bleiben im Angebot (Betrag zählt nicht), in Rechnungen entfallen sie.
            addons: (rest.addons ?? []).filter((a) => (a.optional ? !isInvoice : Number(a.amount) !== 0)),
          };
        }),
        payment_terms: isSalesOffer ? salesPaymentTerms(customerKind, paymentTerms) : safeCustomerPaymentTerms(customerKind, paymentTerms, isInvoice),
        payment_terms_custom: customerKind === "business" && paymentTerms === "custom" ? paymentTermsCustom.trim() : null,
        delivery_cost_delivery: deliveryCostDelivery,
        delivery_cost_return: isSalesOffer ? 0 : deliveryCostReturn,
        setup_cost: setupCost,
        dismantle_cost: isSalesOffer ? 0 : dismantleCost,
        return_location: activeReturnLocation || null,
        return_location_cost: activeReturnCost,
        delivery_requested: delivery.requested,
        delivery_address: delivery.requested
          ? {
              street: delivery.street.trim(),
              postal_code: delivery.postal_code.trim(),
              city: delivery.city.trim(),
            }
          : null,
        deposit: isSalesOffer ? 0 : deposit,
        ...(isSalesOffer ? { financing: { enabled: financingEnabled, note: financingNote } } : {}),
        valid_days: validDays,
        ...(canUndated ? { undated_offer: undatedOffer } : {}),
        ...(canOpenEnded ? { open_ended: openEnded, ...(openEnded ? { open_ended_independent_pricing: independentPricing, open_ended_unit: openEndedUnit, minimum_duration: minMonths, ...(openEndedUnit === "monate" ? { min_months: minMonths } : {}) } : {}) } : {}),
        ...(pricingActive ? { use_saturday: useSaturday, use_sunday: useSunday } : {}),
        notes: [notes.trim(), settlementNote].filter(Boolean).join("\n\n"),
        ...(groups.length ? { groups } : {}),
        ...(inquiryType === "rental" ? { hide_item_prices: hideItemPrices } : {}),
        ...(cleanExtraFields(extraFields) ? { extra_fields: cleanExtraFields(extraFields) } : {}),
        ...(showTerms ? { terms_text: termsText !== null && termsText.trim() && termsText.trim() !== termsDefault ? termsText.trim() : null } : {}),
        order_type: orderType,
        return_mode: returnMode,
        staff_name: staffName,
      });

  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [overIdx, setOverIdx] = useState<number | null>(null);
  const reorder = (from: number, to: number) => setItems((prev) => moveItem(prev, from, to));
  /** Paket 3b: Position einer Gruppe zuordnen; Liste bleibt in Gruppenreihenfolge. */
  const assignGroup = (index: number, groupId: string | undefined, list: OfferGroup[] = groups) =>
    setItems((prev) => orderItemsByGroups(list, prev.map((it, i) => (i === index ? { ...it, group_id: groupId } : it))));
  /** Drag-and-drop: auf eine Position einer anderen Gruppe → in deren Gruppe an diese Stelle. */
  const dropOn = (from: number, to: number) =>
    setItems((prev) => {
      const target = prev[to];
      const moved = moveItem(prev.map((it, i) => (i === from ? { ...it, group_id: target?.group_id } : it)), from, to);
      return orderItemsByGroups(groups, moved);
    });
  const addManualGroup = () => {
    const g: OfferGroup = {
      id: newGroupId(),
      name: `Gruppe ${groups.length + 1}`,
      sort_order: groups.length ? Math.max(...groups.map((x) => x.sort_order)) + 1 : 0,
      source: "manual",
    };
    setGroups((prev) => [...prev, g]);
  };
  const renameGroup = (id: string, name: string) => setGroups((prev) => prev.map((g) => (g.id === id ? { ...g, name } : g)));
  const removeGroup = (id: string) => {
    const next = groups.filter((g) => g.id !== id);
    setGroups(next);
    setItems((prev) => orderItemsByGroups(next, prev.map((it) => (it.group_id === id ? { ...it, group_id: undefined } : it))));
  };
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const [previewedKey, setPreviewedKey] = useState<string | null>(null);
  const [couponPreviewTotal, setCouponPreviewTotal] = useState<number | null>(null);
  const [refundBlock, setRefundBlock] = useState<string | null>(null);
  const [refundBasisReady, setRefundBasisReady] = useState(false);
  useEffect(() => () => { if (previewUrl) URL.revokeObjectURL(previewUrl); }, [previewUrl]);

  const preview = async (prepareRefund = false) => {
    if (agreementMissing) {
      toast({ title: "Vereinbarung fehlt", description: "Bitte die vereinbarte Änderung kurz beschreiben (mindestens 5 Zeichen) und das Vereinbarungsdatum ergänzen.", variant: "destructive" });
      return;
    }
    if (Object.keys(periodRecalculations).length) return;
    if (openEnded && independentPricing && hasMissingOpenEndedPrice(items)) {
      toast({ title: "Mietpreis fehlt", description: "Bitte für jede Mietposition den Preis der gewählten Einheit festlegen.", variant: "destructive" });
      return;
    }
    if (items.some((i) => !i.product_name.trim() || i.quantity <= 0 || i.unit_price < 0)) {
      toast({ title: "Bitte alle Positionen ausfüllen", description: "Bezeichnung, Menge und Preis werden für die Vorschau benötigt.", variant: "destructive" });
      return;
    }
    if (!isValidOfferTotal(totals.netAmount)) {
      toast({ title: "Angebotssumme ungültig", description: "Die Summe muss größer als 0 € sein.", variant: "destructive" });
      return;
    }
    setPreviewing(true);
    const previewBody = buildBody();
    const { data, error } = await invokeWithAuth(isAmendment ? "send-order-confirmation" : isInvoice ? "send-inquiry-invoice" : "send-inquiry-offer", { ...previewBody, preview: true, ...(prepareRefund ? { prepare_refund: true } : {}) });
    setPreviewing(false);
    const b64 = (data as any)?.pdf_base64 as string | undefined;
    if (error || !b64) {
      toast({ title: "Vorschau nicht möglich", description: (data as any)?.error ?? error?.message ?? "Unbekannter Fehler", variant: "destructive" });
      return;
    }
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(URL.createObjectURL(new Blob([bytes], { type: "application/pdf" })));
    setPreviewedKey(JSON.stringify(previewBody));
    setCouponPreviewTotal((data as any)?.totals?.grossAmount ?? null);
    setRefundBlock((data as any)?.refund_block ?? null);
    setRefundBasisReady(Boolean((data as any)?.refund_basis_id));
  };
  // Versand erst nach Vorschau des aktuellen Stands (jede Änderung verlangt eine neue Vorschau).
  const previewOk = matchesDocumentPreview(previewedKey, buildBody());

  const send = async () => {
    if (agreementMissing) return;
    if (Object.keys(periodRecalculations).length) return;
    if (refundBlock) return;
    if (sendBlock) return;
    if (!matchesDocumentPreview(previewedKey, buildBody())) return;
    const invalid = items.some((i) => !i.product_name.trim() || i.quantity <= 0 || i.unit_price < 0);
    if (invalid) {
      toast({ title: "Bitte alle Positionen ausfüllen", description: "Bezeichnung, Menge und Preis werden benötigt.", variant: "destructive" });
      return;
    }
    if (delivery.requested && !delivery.street.trim() && !delivery.city.trim()) {
      toast({
        title: "Lieferadresse fehlt",
        description: "Bitte Straße und Ort der Lieferadresse ergänzen oder „Lieferung“ deaktivieren.",
        variant: "destructive",
      });
      return;
    }
    if (paymentTerms === "custom" && paymentTermsCustom.trim().length < 5) {
      toast({
        title: "Zahlungsbedingungen fehlen",
        description: "Bitte die individuellen Zahlungsbedingungen ausformulieren.",
        variant: "destructive",
      });
      return;
    }
    if (!isValidOfferTotal(totals.netAmount)) {
      toast({
        title: "Angebotssumme ungültig",
        description: "Die Summe muss größer als 0 € sein – bitte Abzüge (z. B. Inzahlungnahme) prüfen.",
        variant: "destructive",
      });
      return;
    }
    // Bestandsprüfung: nicht ausreichende oder ungepflegte Mengen müssen
    // bewusst bestätigt werden – der Versand bleibt danach möglich.
    if (inventoryIssues.length > 0 && !inventoryAckRef.current) {
      setWarningOpen(true);
      return;
    }
    if (depositWarning && !depositAcknowledged) {
      toast({ title: "Keine Kaution hinterlegt", description: "Bitte Kaution ergänzen oder im Kautionshinweis bewusst bestätigen, dass das Angebot ohne Kaution versendet werden soll.", variant: "destructive" });
      return;
    }
    // Zusätzlicher Klick-Lock verhindert doppelte Requests.
    if (sendLock.current) return;
    sendLock.current = true;
    setSending(true);
    const { data, error } = await invokeWithAuth(
      isAmendment ? "send-order-confirmation" : isInvoice ? "send-inquiry-invoice" : "send-inquiry-offer",
      buildBody(),
    );

    setSending(false);
    sendLock.current = false;

    const docLabel = isAmendment ? "Auftragsänderung" : isSupplement ? "Nachtrag" : invoiceKind === "final" && isInvoice && finalHasInstallments !== false ? "Schlussrechnung" : isInvoice ? "Rechnung" : "Angebot";
    if (error || (data as any)?.error) {
      toast({
        title: `${docLabel} konnte nicht gesendet werden`,
        description: (data as any)?.error ?? error?.message ?? "Unbekannter Fehler",
        variant: "destructive",
      });
      return;
    }
    toast({
      title: isAmendment ? "Auftragsänderung gespeichert – neue AB jetzt prüfen und senden" : `${docLabel} gesendet`,
      description: `${isAmendment ? `Fassung ${(data as any)?.version}` : (data as any)?.invoice_number ?? (data as any)?.offer_number} · ${formatEuro((data as any)?.totals?.grossAmount ?? totals.grossAmount)} brutto`,
    });
    // Übernommene Protokollposten als abgerechnet markieren – sowohl manuell
    // übernommene als auch automatisch vorbelegte Positionen (Kautionslogik),
    // damit Schäden/Zusatzkosten nicht auf Folgerechnungen erneut erscheinen.
    if (isInvoice) {
      const billedMarkers = [
        ...takenChargesRef.current.map((c) => ({ id: c.id, source: c.source })),
        ...items
          .filter((i) => i.protocol_charge_id && (i.protocol_charge_source === "damage" || i.protocol_charge_source === "extra_charge"))
          .map((i) => ({ id: i.protocol_charge_id as string, source: i.protocol_charge_source as "damage" | "extra_charge" })),
      ];
      const damageIds = [...new Set(billedMarkers.filter((c) => c.source === "damage").map((c) => c.id))];
      const chargeIds = [...new Set(billedMarkers.filter((c) => c.source === "extra_charge").map((c) => c.id))];
      if (damageIds.length) {
        await supabase.from("b2b_protocol_damages").update({ billed: true }).in("id", damageIds);
      }
      if (chargeIds.length) {
        await supabase.from("b2b_return_extra_charges").update({ billed: true }).in("id", chargeIds);
      }
      takenChargesRef.current = [];
    }
    // Entwurf ist abgearbeitet – Zwischenspeicher leeren.
    userTouchedRef.current = false;
    dirtyRef.current = false;
    clearInquiryDraft(draftKey);
    void deleteServerDraft(draftKey).catch(() => {
      toast({ title: "Alter Entwurf noch vorhanden", description: "Der Abschluss war erfolgreich, aber der alte gemeinsame Entwurf konnte nicht entfernt werden. Bitte diesen nicht erneut übernehmen.", variant: "destructive" });
    });
    draftRef.current = null;
    setDraftRestored(false);
    onSent?.();
  };

  // Aktionen (Vorschau, Senden) – in der Vollseite oben angeheftet, sonst wie bisher am Ende.
  const previewButton = (
    <Button type="button" data-draft-neutral variant="outline" onClick={() => void preview()} disabled={disabled || previewing || sending} className={stickyActions ? "h-9 w-full sm:w-auto" : "w-full"}>
      {previewing ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Eye className="h-4 w-4 mr-2" />}
      {previewing ? "Vorschau wird erstellt …" : "PDF-Vorschau anzeigen"}
    </Button>
  );
  const sendButton = (
    <Button data-draft-neutral onClick={send} disabled={disabled || Object.keys(periodRecalculations).length > 0 || sending || checking || !previewOk || !!sendBlock || !!refundBlock || agreementMissing} className={stickyActions ? "h-9 w-full sm:w-auto" : "w-full"}>
      <Send className="h-4 w-4 mr-2" />
      {isAmendment ? (sending ? "Auftragsänderung wird gespeichert …" : "Auftragsänderung speichern") : isInvoice
        ? sending
          ? `${isSupplement ? "Nachtrag" : "Rechnung"} wird gesendet …`
          : `${isSupplement ? "Nachtrag" : "Rechnung"} final erstellen und senden`
        : sending
          ? "Angebot wird gesendet …"
          : "Angebot per E-Mail senden"}
    </Button>
  );
  const blockNotice = sendBlock && (
    <div role="alert" className="rounded-md border border-destructive/50 bg-destructive/10 p-2 text-sm text-destructive">
      <p className="font-medium">{sendBlock.message}</p>
      <Button type="button" size="sm" variant="outline" className="mt-2 h-8" onClick={sendBlock.onAction}>{sendBlock.actionLabel}</Button>
    </div>
  );
  const previewHint = agreementMissing
    ? <p role="alert" className="text-xs text-destructive">Vereinbarung fehlt: Bitte Änderung und Vereinbarungsdatum ergänzen.</p>
    : !previewOk && <p className="text-xs text-muted-foreground">Vor dem Senden bitte die PDF-Vorschau des aktuellen Stands ansehen.</p>;
  const refundNotice = isInvoice && inquiryType === "rental" && refundBlock && <div role="alert" className="space-y-2 border-t border-border pt-2 text-sm">
    <p className="text-destructive">{refundBlock}</p>
    <div className="flex flex-wrap gap-2">
      <Button type="button" variant="outline" disabled={previewing || sending || !previewOk} onClick={() => void preview(true)}>Erstattungsgrundlage vorbereiten</Button>
      {refundBasisReady && <RentalCreditRefund inquiryId={inquiryId} onDone={() => void preview()} />}
    </div>
  </div>;
  const actionText = (
    <p className="text-xs text-muted-foreground">
      {undatedOffer ? "Unverbindliches Preisangebot: keine Reservierung, keine Online-Annahme und keine Zahlungsaufforderung." : isAmendment ? "Auftragsänderung speichern und anschließend die neue AB senden. Kein neues Angebot und keine erneute Online-Annahme." : isInvoice
        ? "Die Vorschau vergibt keine Rechnungsnummer und versendet nichts. Erst beim finalen Erstellen wird die Rechnung unveränderlich; Korrekturen erfolgen per Gutschrift."
        : isSalesOffer ? "Verkaufsangebot: Annahme per Unterschrift; Zahlung ausschließlich per Banküberweisung gemäß den vereinbarten Bedingungen." : "Der Kunde kann das Angebot über den Button in der E-Mail online annehmen und unterschreiben – ihr bekommt dann einen Hinweis hier in der Anfrage. Danach den Job manuell in Rentware anlegen."}
    </p>
  );
  const actionBar = stickyActions ? (
    <div className="sticky top-28 lg:top-32 z-20 rounded-lg border border-border bg-background/95 p-2 shadow-sm backdrop-blur" data-testid="offer-action-bar">
      <div className="flex flex-wrap items-center gap-2">
        {stickyActionsLead}
        <div className="grid w-full grid-cols-1 gap-2 sm:ml-auto sm:flex sm:w-auto">{previewButton}{sendButton}</div>
      </div>
      {previewHint && <div className="mt-1 sm:text-right">{previewHint}</div>}
      {blockNotice && <div className="mt-2">{blockNotice}</div>}
      {refundNotice}
    </div>
  ) : (
    <>
      {previewButton}
    </>
  );
  const actionHint = stickyActions ? actionText : (
    <>
      {previewHint}
      {blockNotice}
      {refundNotice}
      {sendButton}
      {actionText}
    </>
  );

  return (
    <div
      className="space-y-4"
      onInputCapture={(e) => { if (isDraftEditEvent(e.target, "input")) markTouched(); }}
      onChangeCapture={(e) => { if (isDraftEditEvent(e.target, "input")) markTouched(); }}
      onKeyDownCapture={(e) => { if (isDraftEditEvent(e.target, "key", e.key)) markTouched(); }}
      onPointerDownCapture={(e) => { if (isDraftEditEvent(e.target, "pointer")) markTouched(); }}
    >
      {stickyActions && <div data-draft-neutral>{actionBar}</div>}
      {isAmendment && <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 my-3"><div><Label htmlFor="order-agreement-note">Telefonische / mündliche Vereinbarung *</Label><Input id="order-agreement-note" value={agreementNote} onChange={e=>setAgreementNote(e.target.value)} placeholder="Änderungen mit Kunde vereinbart …" /></div><div><Label htmlFor="order-agreed-at">Vereinbart am *</Label><Input id="order-agreed-at" type="datetime-local" value={agreedAt} onChange={e=>setAgreedAt(e.target.value)} /></div></div>}
      {remoteDraft && !disabled && remoteDraft.updatedBy !== myUserId && (
        <div data-draft-neutral className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-primary/40 bg-primary/5 p-3 text-sm">
          <span>
            <span className="font-medium">Entwurf von {remoteDraft.updatedByName ?? "einem Kollegen"}</span>
            {` (zuletzt ${new Date(remoteDraft.updatedAt).toLocaleString("de-DE")})`}
            {draftRef.current ? " – du hast zusätzlich einen eigenen Stand auf diesem Gerät geöffnet." : " wurde geladen. Änderungen speichern den gemeinsamen Entwurf."}
          </span>
          {draftRef.current && (
            <Button type="button" variant="outline" size="sm" onClick={() => { applyDraftData(remoteDraft.data); dirtyRef.current = true; userTouchedRef.current = true; }}>
              Entwurf des Kollegen laden
            </Button>
          )}
        </div>
      )}
      {draftRestored && !disabled && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-muted/50 p-3 text-sm">
          <span>
            Nicht gesendeter Entwurf wiederhergestellt
            {draft?.savedAt ? ` (${new Date(draft.savedAt).toLocaleString("de-DE")})` : ""}.
          </span>
          <Button type="button" variant="outline" size="sm" onClick={discardDraft}>
            Entwurf verwerfen
          </Button>
        </div>
      )}
      <EditorSection step={1} title="Positionen" testId="section-items">
      {isInvoice && (
        <div className="space-y-2 rounded-md bg-muted/40 p-3">
          <Label className="text-xs">Leistungszeitraum (erscheint auf der Rechnung)</Label>
          <div className="grid gap-2 sm:grid-cols-2">
            <Input
              type="date"
              value={servicePeriodStart}
              aria-label="Leistungszeitraum von"
              onChange={(e) => setServicePeriodStart(e.target.value)}
              disabled={disabled}
            />
            <Input
              type="date"
              value={servicePeriodEnd}
              aria-label="Leistungszeitraum bis"
              onChange={(e) => setServicePeriodEnd(e.target.value)}
              disabled={disabled}
            />
          </div>
          {isSupplement && parentInvoiceNumber ? (
            <p className="text-xs text-muted-foreground">
              Nachtrag zu Rechnung {parentInvoiceNumber} – nur die zusätzlichen Leistungen erfassen.
            </p>
          ) : null}
        </div>
      )}
      {canOpenEnded && (
        <div className="space-y-3 rounded-md bg-muted/40 p-3 text-sm">
          {canUndated && <label className="flex items-center gap-2 cursor-pointer">
            <Checkbox aria-label="Ohne festen Mietzeitraum" checked={undatedOffer} disabled={disabled}
              onCheckedChange={(v) => { setUndatedOffer(v === true); if (v === true) setOpenEnded(false); }} />
            <span className="font-medium">Ohne festen Mietzeitraum (unverbindliches Preisangebot)</span>
          </label>}
          <label className="flex items-start gap-2 cursor-pointer">
            <Checkbox aria-label="Unbefristete Miete" checked={openEnded} disabled={disabled || undatedOffer} onCheckedChange={(v) => { setOpenEnded(v === true); if (v === true) setIndependentPricing(true); }} className="mt-0.5" />
            <span>
              <span className="font-medium">Unbefristete Miete (ohne Enddatum)</span>
              <span className="block text-xs text-muted-foreground">
                Mietpreise und Einheiten je Position. Die Mindestmietzeit wird separat vereinbart;
                nach Rückgabe erfolgt die Schlussrechnung mit Verrechnung der Abschläge.
              </span>
            </span>
          </label>
          {openEnded && (
            <div className="space-y-2 pl-6">
              <OpenEndedPeriodFields unit={openEndedUnit} duration={minMonths} disabled={disabled}
                onChange={(unit, duration) => { setOpenEndedUnit(unit); setMinMonths(duration); }} />
              {!independentPricing && <Button variant="outline" onClick={() => { setItems(unpricedEffectiveItems); setIndependentPricing(true); }}>Preiseinheiten separat bearbeiten</Button>}
            </div>
          )}
        </div>
      )}
      {showDayBoxes && (
        <div className="flex flex-wrap gap-x-6 gap-y-2 rounded-md bg-muted/40 p-3 text-sm" data-testid="weekend-use">
          <span className="w-full text-xs text-muted-foreground">Bau-Artikel ab 5 Miettagen: Samstag und Sonntag zählen nur bei Einsatz.</span>
          <label className="flex items-center gap-2 cursor-pointer">
            <Checkbox checked={useSaturday} disabled={disabled} onCheckedChange={(v) => changeDayOpts({ ...dayOpts, use_saturday: v === true })} />
            Einsatz Samstag
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <Checkbox checked={useSunday} disabled={disabled} onCheckedChange={(v) => changeDayOpts({ ...dayOpts, use_sunday: v === true })} />
            Einsatz Sonntag
          </label>
        </div>
      )}
      {inquiryType === "rental" && (
        <label className="flex items-start gap-2 rounded-md border border-border p-3 text-sm cursor-pointer" data-testid="hide-item-prices">
          <Checkbox checked={hideItemPrices} disabled={disabled} onCheckedChange={(v) => setHideItemPrices(v === true)} className="mt-0.5" />
          <span>
            <span className="font-medium">Nur Gruppenpreise zeigen</span>
            <span className="block text-xs text-muted-foreground">Kunde sieht auf Angebot, Auftragsbestätigung und Rechnung keine Einzelpreise, nur je Gruppe eine Summe. Positionen ohne Gruppe werden unter „Positionen“ zusammengefasst.</span>
          </span>
        </label>
      )}
      <div className="space-y-3">
        {groupedIndices(groups, items).map(({ group, indices }) => (
        <div key={group?.id ?? "__loose"} className="space-y-3" data-testid="offer-group">
          {(groups.length > 0 || group) && (
            <div
              className="flex items-center gap-2 border-b border-border pb-1"
              onDragOver={(e) => { if (dragIdx === null) return; e.preventDefault(); }}
              onDrop={(e) => { e.preventDefault(); if (dragIdx !== null) assignGroup(dragIdx, group?.id); setDragIdx(null); setOverIdx(null); }}
            >
              {group ? (
                <Input value={group.name} disabled={disabled} aria-label="Gruppenname" className="h-8 max-w-xs text-sm font-semibold"
                  onChange={(e) => renameGroup(group.id, e.target.value)} />
              ) : (
                <span className="text-sm font-semibold">{FALLBACK_GROUP_NAME}</span>
              )}
              <span className="text-xs text-muted-foreground">{indices.length} {indices.length === 1 ? "Position" : "Positionen"}</span>
              {group && (
                <Button type="button" variant="ghost" size="icon" className="ml-auto h-8 w-8" aria-label="Gruppe entfernen" disabled={disabled}
                  onClick={() => removeGroup(group.id)}>
                  <X className="h-4 w-4" />
                </Button>
              )}
            </div>
          )}
          {indices.length === 0 && (
            <p className="rounded-md border border-dashed border-border p-2 text-xs text-muted-foreground"
              onDragOver={(e) => { if (dragIdx === null) return; e.preventDefault(); }}
              onDrop={(e) => { e.preventDefault(); if (dragIdx !== null) assignGroup(dragIdx, group?.id); setDragIdx(null); setOverIdx(null); }}>
              Position hierher ziehen oder an der Position die Gruppe wählen.
            </p>
          )}
        {Object.keys(periodRecalculations).length > 1 && <div className="flex gap-2"><Button type="button" variant="outline" onClick={() => decideAllPeriods(true)}>Alle übernehmen</Button><Button type="button" variant="outline" onClick={() => decideAllPeriods(false)}>Alle ablehnen</Button></div>}
        {indices.map((index) => {
          const item = items[index];
          if (isLogisticsService(item)) return null;
          const eff = effectiveItems[index] ?? item;
          const inherited = !undatedOffer && !(openEnded && independentPricing) && index > 0 && !item.custom_period;
          /** Pauschalposition: fester Preis, keine Mietdauer-Multiplikation. */
          const isFlatRate = (eff.unit ?? "kalendertage") === "pauschal";
          const noDuration = withoutBillingDuration(eff);
          return (
          <div
            key={index}
            data-testid="offer-position"
            onDragOver={(e) => { if (dragIdx === null) return; e.preventDefault(); if (overIdx !== index) setOverIdx(index); }}
            onDrop={(e) => { e.preventDefault(); if (dragIdx !== null) dropOn(dragIdx, index); setDragIdx(null); setOverIdx(null); }}
            onDragEnd={() => { setDragIdx(null); setOverIdx(null); }}
            className={`rounded-lg border border-border p-3 space-y-2 transition-colors ${dragIdx === index ? "opacity-40" : ""} ${overIdx === index && dragIdx !== null && dragIdx !== index ? "ring-2 ring-primary/50" : ""}`}
          >
            {periodRecalculations[index] && <div className="border border-primary bg-muted p-3 space-y-2" role="alert">
              <p className="font-medium text-sm">Achtung: Zeitraum angepasst. Preis neu berechnen?</p>
              <p className="text-sm">Bisher: {item.quantity} Stk, {formatEuro(item.quantity * (item.duration ?? 1) * item.unit_price)} {item.unit === "pauschal" ? "pauschal" : item.unit} (manuell). Neu nach Staffel: {item.quantity} Stk, {formatEuro(item.quantity * periodRecalculations[index].unit_price)} pauschal.</p>
              <div className="flex gap-2"><Button type="button" size="sm" onClick={() => decidePeriod(index, true)}>Übernehmen</Button><Button type="button" size="sm" variant="outline" onClick={() => decidePeriod(index, false)}>Ablehnen</Button></div>
            </div>}
            <div className="flex flex-wrap gap-2 items-start sm:flex-nowrap">
              {!isInvoice && (
                <div className="flex shrink-0 flex-row items-center sm:flex-col">
                  <button
                    type="button"
                    draggable={!disabled && !Object.keys(periodRecalculations).length}
                    disabled={disabled}
                    aria-label={`Position ${index + 1} verschieben`}
                    title="Ziehen zum Verschieben"
                    className="hidden md:block cursor-grab active:cursor-grabbing rounded p-1 text-muted-foreground hover:text-foreground disabled:opacity-40"
                    onDragStart={(e) => {
                      setDragIdx(index);
                      e.dataTransfer.effectAllowed = "move";
                      e.dataTransfer.setData("text/plain", String(index));
                      const card = (e.currentTarget as HTMLElement).closest('[data-testid="offer-position"]');
                      if (card) e.dataTransfer.setDragImage(card as Element, 16, 16);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "ArrowUp" && index > 0) { e.preventDefault(); reorder(index, index - 1); }
                      if (e.key === "ArrowDown" && index < items.length - 1) { e.preventDefault(); reorder(index, index + 1); }
                    }}
                  >
                    <GripVertical className="h-4 w-4" />
                  </button>
                  <span className="text-xs font-semibold text-muted-foreground">{index + 1}</span>
                  <button type="button" aria-label={`Position ${index + 1} nach oben`} disabled={disabled || index === 0} onClick={() => reorder(index, index - 1)} className="rounded p-1.5 text-muted-foreground hover:text-foreground disabled:opacity-30">
                    <ArrowUp className="h-4 w-4" />
                  </button>
                  <button type="button" aria-label={`Position ${index + 1} nach unten`} disabled={disabled || index === items.length - 1} onClick={() => reorder(index, index + 1)} className="rounded p-1.5 text-muted-foreground hover:text-foreground disabled:opacity-30">
                    <ArrowDown className="h-4 w-4" />
                  </button>
                </div>
              )}
              {item.image_url ? (
                <img
                  src={item.image_url}
                  alt=""
                  loading="lazy"
                  className="h-10 w-10 rounded object-cover border border-border shrink-0"
                />
              ) : null}
              <div className="order-last min-w-0 basis-full sm:order-none sm:basis-auto sm:flex-1">
                {inquiryType === "sales" ? (
                <SalesProductCombobox
                  value={item.product_name}
                  disabled={disabled}
                  onSelect={(product, freeText) => {
                    const netPrice = product?.net_price ?? undefined;
                    patchItem(index, {
                      product_name: freeText,
                      product_slug: product?.slug,
                      image_url: product?.image ?? undefined,
                      ...resolvePricePatch(
                        item,
                        netPrice !== undefined ? { price: netPrice, unit: "stueck" } : undefined,
                      ),
                      available_addons: [],
                      addons: [],
                    });
                  }}
                />
                ) : (
                <InquiryProductCombobox
                  value={item.product_name}
                  location={location}
                  disabled={disabled}
                  onSelect={async (product, freeText) => {
                    const resolved = product?.offer_unit ? (product.offer_unit_price != null ? { price: Number(product.offer_unit_price), unit: product.offer_unit } : undefined) : product ? await resolveCatalogPrice(product) : undefined;
                    const discounts = await ensureDiscounts();
                    const base = item.discount_auto ? { ...item, discount_percent: 0, discount_auto: undefined } : item;
                    const pricing = pricingActive && product && !product.offer_unit ? await buildLinePricing(product.slug, freeText) : null;
                    const next: FormLine = {
                      ...item,
                      discount_percent: base.discount_percent,
                      discount_auto: base.discount_auto,
                      ...(!pricing?.customer_price ? withCustomerDiscount(base, product?.category, discounts) : {}),
                      discount_category: product?.category,
                      product_name: freeText,
                      image_url: product ? pickCatalogImage(product.images) : undefined,
                      ...resolvePricePatch(item, resolved),
                      product_slug: product?.slug,
                      available_addons: product ? parseAddonOptions(product.addon_options) : [],
                      addons: [],
                      pricing: pricing ?? undefined,
                      unit_manual: !!product?.offer_unit,
                      period_free: !!product?.offer_unit,
                      vat_rate: product?.offer_vat_rate === 0 ? 0 : 19,
                      ...(product?.offer_unit ? { unit: product.offer_unit, duration: 1, custom_period: true, price_manual: true, rental_start: undefined, rental_end: undefined } : {}),
                      price_basis: undefined,
                      tier_label: undefined,
                      rental_start: product?.offer_unit ? undefined : item.rental_start ?? items[0]?.rental_start ?? rentalPeriod?.start ?? undefined,
                      rental_end: product?.offer_unit ? undefined : item.rental_end ?? items[0]?.rental_end ?? rentalPeriod?.end ?? undefined,
                      rental_start_time: item.rental_start_time ?? items[0]?.rental_start_time,
                      rental_end_time: item.rental_end_time ?? items[0]?.rental_end_time,
                    };
                    // Paket 3b: CMS-Artikel automatisch in die Gruppe seiner Kategorie (anlegen oder wiederverwenden);
                    // eine von Hand gewählte eigene Gruppe bleibt erhalten.
                    const currentGroup = groups.find((g) => g.id === item.group_id);
                    let nextGroups = groups;
                    if (product && !isInvoice && !currentGroup) {
                      const catName = await categoryNameFor(product.category);
                      const ensured = ensureCategoryGroup(groups, catName);
                      nextGroups = ensured.groups;
                      next.group_id = ensured.id;
                      if (nextGroups !== groups) setGroups(nextGroups);
                    }
                    setItems((prev) => orderItemsByGroups(nextGroups, prev.map((it, i) => (i === index ? applyRentalPricing(next, dayOpts) : it))));
                  }}
                />
                )}
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="ml-auto sm:ml-0"
                onClick={() => setItems((prev) => prev.filter((_, i) => i !== index))}
                disabled={disabled || items.length === 1 || Object.keys(periodRecalculations).length > 0}
                aria-label="Position entfernen"
              >
                <Trash2 className="h-4 w-4" />
              </Button>
              {inquiryType === "rental" && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button type="button" variant="ghost" size="icon" aria-label="Weitere Aktionen" disabled={disabled}>
                      <MoreVertical className="h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onSelect={() => setOverrideIdx(index)}>Für diesen Auftrag bearbeiten</DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
            </div>
            {(item.name_override || item.description_override) && (
              <p className="text-xs text-primary">
                Nur in diesem Angebot: {item.name_override ? <strong>{item.name_override}</strong> : null}
                {item.name_override && item.description_override ? " · " : ""}
                {item.description_override ?? ""}
              </p>
            )}
            {inquiryType === "rental" && groups.length > 0 && (
              <div className="flex items-center gap-2">
                <Label className="text-xs shrink-0">Gruppe</Label>
                <Select
                  value={item.group_id && groups.some((g) => g.id === item.group_id) ? item.group_id : "__loose"}
                  disabled={disabled}
                  onValueChange={(v) => assignGroup(index, v === "__loose" ? undefined : v)}
                >
                  <SelectTrigger className="h-8 max-w-xs text-xs" aria-label="Gruppe der Position"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__loose">{FALLBACK_GROUP_NAME}</SelectItem>
                    {groups.map((g) => <SelectItem key={g.id} value={g.id}>{g.name || "Ohne Namen"}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            )}
            {(!pricingActive || !!withoutLegacyPeriod(item.description)) && <Input
              value={pricingActive ? withoutLegacyPeriod(item.description) : (inherited ? (eff.description ?? "") : (item.description ?? ""))}
              onChange={(e) => patchItem(index, { description: e.target.value })}
              placeholder={pricingActive || isSalesOffer ? "Beschreibung (optional)" : "Beschreibung / Zeitraum (optional)"}
              disabled={disabled || inherited || (openEnded && !isFlatRate && eff.unit !== "stueck")}
            />}
            {pricingActive && !openEnded && !undatedOffer && !item.period_free && (
              <div className="grid min-w-0 grid-cols-[minmax(0,3fr)_minmax(0,2fr)] gap-x-2 gap-y-2" data-testid="position-period">
                <div className="min-w-0">
                  <Label className="text-xs">Mietbeginn</Label>
                  <Input type="date" aria-label="Mietbeginn" className={DT_INPUT} value={eff.rental_start ?? ""} disabled={disabled || inherited}
                    onChange={(e) => patchPriced(index, { rental_start: e.target.value || undefined, custom_period: true })} />
                </div>
                <div className="min-w-0">
                  <Label className="text-xs">Uhrzeit</Label>
                  <OfferTimeSelect label="Uhrzeit Mietbeginn" value={eff.rental_start_time ?? ""} disabled={disabled || inherited}
                    onChange={value => patchPriced(index, { rental_start_time: value || undefined, custom_period: true })} />
                </div>
                <div className="min-w-0">
                  <Label className="text-xs">Mietende</Label>
                  <Input type="date" aria-label="Mietende" className={DT_INPUT} value={eff.rental_end ?? ""} disabled={disabled || inherited}
                    onChange={(e) => patchPriced(index, { rental_end: e.target.value || undefined, custom_period: true })} />
                </div>
                <div className="min-w-0">
                  <Label className="text-xs">Uhrzeit</Label>
                  <OfferTimeSelect label="Uhrzeit Mietende" value={eff.rental_end_time ?? ""} disabled={disabled || inherited}
                    onChange={value => patchPriced(index, { rental_end_time: value || undefined, custom_period: true })} />
                </div>
              </div>
            )}
            {pricingActive && !openEnded && !undatedOffer && !item.period_free && !isReturnChargeLine(item) && (
              <div className="space-y-2">
                <label className="flex items-center gap-2 text-xs cursor-pointer">
                  <Checkbox checked={item.delivery_at !== undefined || item.collection_at !== undefined} disabled={disabled}
                    onCheckedChange={(v) => patchItem(index, { delivery_at: v === true ? "" : undefined, collection_at: v === true ? "" : undefined })} />
                  <span>Lieferung / Rückholung abweichend</span>
                </label>
                {(item.delivery_at !== undefined || item.collection_at !== undefined) && (
                  <div className="grid min-w-0 grid-cols-1 gap-2 sm:grid-cols-2">
                    <div className="min-w-0">
                      <Label className="text-xs">Lieferzeitpunkt</Label>
                      <div className="grid grid-cols-[minmax(0,3fr)_minmax(0,2fr)] gap-2">
                        <Input type="date" aria-label="Lieferdatum" className={DT_INPUT} value={item.delivery_at?.slice(0, 10) ?? ""} disabled={disabled}
                          onChange={e => patchItem(index, { delivery_at: e.target.value ? `${e.target.value}T${item.delivery_at?.slice(11, 16) || "08:00"}` : "" })} />
                        <OfferTimeSelect label="Uhrzeit Lieferung" value={item.delivery_at?.slice(11, 16) ?? ""} disabled={disabled || !item.delivery_at?.slice(0, 10)}
                          onChange={value => patchItem(index, { delivery_at: value ? `${item.delivery_at?.slice(0, 10)}T${value}` : "" })} />
                      </div>
                    </div>
                    <div className="min-w-0">
                      <Label className="text-xs">Rückholzeitpunkt</Label>
                      <div className="grid grid-cols-[minmax(0,3fr)_minmax(0,2fr)] gap-2">
                        <Input type="date" aria-label="Rückholdatum" className={DT_INPUT} value={item.collection_at?.slice(0, 10) ?? ""} disabled={disabled}
                          onChange={e => patchItem(index, { collection_at: e.target.value ? `${e.target.value}T${item.collection_at?.slice(11, 16) || "17:00"}` : "" })} />
                        <OfferTimeSelect label="Uhrzeit Rückholung" value={item.collection_at?.slice(11, 16) ?? ""} disabled={disabled || !item.collection_at?.slice(0, 10)}
                          onChange={value => patchItem(index, { collection_at: value ? `${item.collection_at?.slice(0, 10)}T${value}` : "" })} />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
            {!isSalesOffer && index > 0 && !undatedOffer && !item.period_free && (
              <label className="flex items-center gap-2 text-xs cursor-pointer">
                <Checkbox
                  checked={!!item.custom_period}
                  disabled={disabled}
                  onCheckedChange={(v) =>
                    patchPriced(index, {
                      custom_period: v === true,
                      ...(v === true
                        ? {
                            rental_start: eff.rental_start,
                            rental_end: eff.rental_end,
                            rental_start_time: eff.rental_start_time,
                            rental_end_time: eff.rental_end_time,
                          }
                        : {}),
                    })
                  }
                />
                <span>
                  Abweichender Zeitraum
                  {inherited ? (
                    <span className="ml-1 text-muted-foreground">
                      (aktuell wie Position 1: {eff.duration ?? 1}{" "}
                      {unitLabel(eff.duration ?? 1, (eff.unit ?? "kalendertage") as OfferUnit)})
                    </span>
                  ) : null}
                </span>
              </label>
            )}
            <div className="grid grid-cols-1 items-start gap-3 sm:grid-cols-2 [&>div]:min-w-0 [&>div>label]:mb-1 [&>div>label]:block [&>div>label]:min-h-4" data-testid="position-columns">
              <div>
                <Label className="text-xs">Menge</Label>
                <div className="flex gap-1">
                  <NumberInput
                    type="number"
                    min={item.quantity_unit === "liter" ? 0.01 : 1}
                    step={item.quantity_unit === "liter" ? 0.01 : 1}
                    className="min-w-0 flex-1"
                    value={item.quantity}
                    onChange={(e) => patchItem(index, { quantity: Number(e.target.value) || 0 })}
                    disabled={disabled}
                  />
                  <Select
                    value={item.quantity_unit ?? "stk"}
                    disabled={disabled}
                    onValueChange={(v) => {
                      const quantityUnit = v as QuantityUnit;
                      if (quantityUnit !== "liter") {
                        patchItem(index, { quantity_unit: quantityUnit });
                        return;
                      }
                      const measured = item.measure?.unit === "liter" ? item.measure : undefined;
                      patchItem(index, {
                        quantity_unit: "liter",
                        period_free: true,
                        custom_period: true,
                        unit: "stueck",
                        unit_manual: true,
                        price_manual: true,
                        duration: 1,
                        duration_override: undefined,
                        rental_start: undefined,
                        rental_end: undefined,
                        rental_start_time: undefined,
                        rental_end_time: undefined,
                        delivery_at: undefined,
                        collection_at: undefined,
                        ...(measured ? { quantity: measured.quantity, unit_price: measured.unit_price, measure: undefined, description: withoutLiterQuantityText(item.description) } : {}),
                      });
                    }}
                  >
                    <SelectTrigger className="h-10 w-[4.5rem] shrink-0" aria-label="Mengeneinheit"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {QUANTITY_UNITS.map((q) => <SelectItem key={q.value} value={q.value}>{q.short}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              {!isSalesOffer && <div className="min-w-0">
                <Label className="text-xs">{openEnded && independentPricing ? "Abrechnungseinheiten" : "Dauer"}</Label>
                <div className="flex gap-1">
                  {isFlatRate || noDuration ? (
                    <div className="flex h-10 flex-1 items-center rounded-md border border-input bg-muted/40 px-3 text-sm text-muted-foreground" data-testid={noDuration ? "duration-none" : "duration-flat"}>
                      {noDuration ? "ohne Dauer" : "pauschal"}
                    </div>
                  ) : (
                    <NumberInput
                      type="number"
                      min={1}
                      className="w-20 shrink-0"
                      value={eff.duration ?? 1}
                      aria-label="Abgerechnete Dauer"
                      onChange={(e) => !undatedOffer && item.duration_override !== undefined
                        ? patchPriced(index, { duration_override: Math.min(10000, Math.max(1, Number(e.target.value) || 1)) })
                        : patchItem(index, { duration: Number(e.target.value) || 0 })}
                      disabled={disabled || (!undatedOffer && inherited) || (pricingActive && !openEnded && !undatedOffer && !!eff.rental_start && !!eff.rental_end && item.duration_override === undefined && !item.unit_manual) || (openEnded && !independentPricing && !isFlatRate && eff.unit !== "stueck")}
                    />
                  )}
                  <Select
                    value={noDuration ? "__none" : eff.unit ?? "kalendertage"}
                    disabled={disabled || (!undatedOffer && inherited) || (openEnded && !independentPricing && !isFlatRate && eff.unit !== "stueck")}
                    onValueChange={(v) => {
                      if (v === "__none") {
                        patchItem(index, {
                          unit: "stueck",
                          unit_manual: true,
                          price_manual: true,
                          period_free: true,
                          custom_period: true,
                          duration: 1,
                          duration_override: undefined,
                          rental_start: undefined,
                          rental_end: undefined,
                          rental_start_time: undefined,
                          rental_end_time: undefined,
                          delivery_at: undefined,
                          collection_at: undefined,
                        });
                        return;
                      }
                      patchPriced(index, {
                        unit: v as OfferUnit,
                        unit_manual: true,
                        price_manual: true,
                        duration_override: undefined,
                        // Pauschalpreis gilt für den gesamten Auftrag – Dauer fest 1.
                        ...(["pauschal", "stueck", "stunden"].includes(v) && !["woche", "event"].includes(item.pricing?.scheme ?? "") ? { period_free: true, custom_period: true, rental_start: undefined, rental_end: undefined, rental_start_time: undefined, rental_end_time: undefined, delivery_at: undefined, collection_at: undefined, ...(v !== "stunden" ? { duration: 1 } : {}) } : { period_free: false }),
                      });
                    }}
                  >
                    <SelectTrigger className="h-10 min-w-0 flex-1" aria-label="Einheit der Dauer"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__none">Ohne Dauer</SelectItem>
                      {OFFER_UNITS.map((u) => (
                        <SelectItem key={u.value} value={u.value}>{u.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                {pricingActive && !openEnded && !undatedOffer && !isFlatRate && !noDuration && eff.unit !== "stueck" && (
                  <div className="mt-2 flex items-start gap-2 text-xs">
                    <Checkbox aria-label="Dauer manuell festlegen" checked={item.duration_override !== undefined} disabled={disabled || inherited}
                      onCheckedChange={(checked) => patchPriced(index, { duration_override: checked === true ? (eff.duration ?? 1) : undefined })} />
                    <span>Dauer manuell festlegen</span>
                  </div>
                )}
                <p className="mt-1 text-[11px] text-muted-foreground">
                  {item.quantity || 0} {quantityUnitShort(item.quantity_unit)}
                  {!noDuration && <> ×{" "}{isFlatRate ? "pauschal" : `${eff.duration ?? 1} ${unitAbbreviation((eff.unit ?? "kalendertage") as OfferUnit)}`}</>}
                </p>
              </div>}
              <div>
                <Label className="text-xs">{isFlatRate ? "Pauschalpreis netto" : noDuration && (item.quantity_unit ?? "stk") !== "stk" ? `Preis netto je ${quantityUnitShort(item.quantity_unit)}` : openEnded && independentPricing ? `Preis netto je ${unitLabel(1, eff.unit ?? "kalendertage")}` : "Einzelpreis netto"}</Label>
                <NumberInput
                  type="number"
                  min={0}
                  step="0.01"
                  value={eff.unit_price}
                  onChange={(e) =>
                    patchItem(index, { unit_price: Number(e.target.value) || 0, price_source: "manual", price_manual: true })
                  }
                  disabled={disabled}
                />
                {item.price_manual && pricingActive ? (
                  <p className="mt-1 text-[11px] text-muted-foreground">Von Hand geändert – wird nicht neu berechnet</p>
                ) : item.price_source === "cms" ? (
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    {inquiryType === "sales"
                      ? "Preis aus CMS (netto) – anpassbar"
                      : item.price_basis === "event" ? `Aus CMS: ${item.tier_label} netto` : `Aus CMS: ${formatEuro(item.unit_price)} netto${item.tier_label ? ` (${item.tier_label})` : ""} – anpassbar`}
                  </p>
                ) : null}
                {openEnded && independentPricing && item.pricing?.scheme === "bau" && <div className="mt-2 flex flex-wrap gap-1">
                  {([1, 3, 10, 20] as const).map((days) => {
                    const price = item.pricing?.prices[days === 1 ? "price_from_1_rd" : days === 3 ? "price_from_3_rd" : days === 10 ? "price_from_10_rd" : "price_from_20_rd"];
                    if (price == null || price <= 0) return null;
                    return <Button key={days} variant="outline" size="sm" onClick={() => patchItem(index, { unit: "miettage", unit_manual: true, unit_price: price, price_manual: true, tier_label: `ab ${days} Miettagen`, price_source: "cms" })} disabled={disabled}>Ab {days} MT · {formatEuro(price)}/MT</Button>;
                  })}
                </div>}

              </div>
              <div>
                <Label className="text-xs">Rabatt %</Label>
                <NumberInput
                  type="number"
                  min={0}
                  max={100}
                  value={item.discount_percent}
                  onChange={(e) => patchItem(index, { discount_percent: Number(e.target.value) || 0, discount_auto: false })}
                  disabled={disabled}
                />
              </div>
              <div><Label className="text-xs">Mehrwertsteuer</Label><Select value={String(item.vat_rate ?? 19)} disabled={disabled} onValueChange={v => patchItem(index, { vat_rate: Number(v) === 0 ? 0 : 19 })}><SelectTrigger className="h-10" aria-label="Mehrwertsteuer der Position"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="19">19 % – Leistung</SelectItem><SelectItem value="0">0 % – echter Schadensersatz</SelectItem></SelectContent></Select></div>
              {!isSalesOffer && <div>
                <Label className="text-xs">Kostenart für Zahlungsrabatt</Label>
                <Select value={item.payment_cost_kind ?? (item.vat_rate === 0 ? "damage" : "rental")} disabled={disabled} onValueChange={value => patchItem(index, { payment_cost_kind: value as OfferLine["payment_cost_kind"] })}>
                  <SelectTrigger className="h-10" aria-label="Kostenart für Zahlungsrabatt"><SelectValue /></SelectTrigger>
                  <SelectContent><SelectItem value="rental">Miete / Zusatzleistung</SelectItem><SelectItem value="municipal">Städtische Gebühren (kein Rabatt)</SelectItem><SelectItem value="damage">Schadensersatz (kein Rabatt)</SelectItem><SelectItem value="deposit">Kaution (kein Rabatt)</SelectItem></SelectContent>
                </Select>
                <p className="mt-1 text-xs text-muted-foreground">Legt fest, ob diese Position zum 3-%-Überweisungsrabatt zählt: Miete und Zusatzleistungen (z. B. Lieferung oder Versicherung) ja; Kaution, Schadensersatz und städtische Gebühren nein. Das Feld gewährt keinen zusätzlichen Rabatt und ändert nicht die Mehrwertsteuer. Der Rabatt gilt nur, wenn der Kunde zwischen Online-Zahlung und Überweisung wählen kann.</p>
              </div>}
              <div className="flex items-baseline justify-between gap-2 border-t border-border pt-2 text-sm sm:col-span-2">
                <span className="text-xs text-muted-foreground">Positionssumme netto</span>
                <span className="font-semibold tabular-nums">{formatEuro(lineTotal(eff))}</span>
              </div>
            </div>

            {/* Interner Preisrahmen (nur Mitarbeiter, erscheint nicht im Angebot) */}
            {inquiryType === "sales" && item.product_name.trim() ? (
              (() => {
                const ref = salesPriceRefFor(item);
                if (!ref) return null;
                const c = checkSalesPrice({
                  unitPrice: item.unit_price,
                  discountPercent: item.discount_percent,
                  quantity: item.quantity,
                  minimum: ref.minimum,
                  target: ref.target,
                });
                return (
                  <div
                    className={`rounded-md border px-2 py-1.5 text-xs ${
                      c.belowMinimum ? "border-destructive bg-destructive/10 text-destructive" : "border-border bg-muted/40 text-muted-foreground"
                    }`}
                  >
                    <div className="flex flex-wrap gap-x-3 gap-y-0.5">
                      <span>Intern – nicht im Angebot:</span>
                      <span>Soll-VK {ref.target != null ? formatEuro(ref.target) : "–"}</span>
                      <span>Mindestpreis {ref.minimum != null ? formatEuro(ref.minimum) : "kein EK gepflegt"}</span>
                      {c.marginTotal != null ? (
                        <span className="font-semibold">
                          Bonusbasis (über Mindestpreis): {formatEuro(c.marginTotal)}
                        </span>
                      ) : null}
                    </div>
                    {c.belowMinimum ? (
                      <p className="mt-1 font-semibold">
                        Achtung: Preis liegt {formatEuro(Math.abs(c.marginPerUnit ?? 0))} je Stück unter dem Mindestpreis.
                      </p>
                    ) : null}
                  </div>
                );
              })()
            ) : null}


            {/* Bestandslage am Standort im gewählten Zeitraum */}
            {inquiryType === "rental" && !undatedOffer && item.product_name.trim() && availability[index] ? (
              (() => {
                const result = availability[index]!;
                const issue = evaluateLine(item.product_name.trim(), item.quantity || 1, location, result);
                const tone =
                  issue?.severity === "over"
                    ? "text-destructive"
                    : issue?.severity === "unknown"
                      ? "text-amber-600"
                      : "text-muted-foreground";
                const Icon = issue ? (issue.severity === "over" ? AlertTriangle : Info) : CheckCircle2;
                return (
                  <p className={`flex items-start gap-1.5 text-[11px] ${tone}`}>
                    <Icon className="h-3.5 w-3.5 shrink-0 mt-px" />
                    <span className="min-w-0 break-words">
                      {badgeText(result, item.quantity || 1, location)}
                      {checkStart ? (
                        <span className="text-muted-foreground">
                          {" "}
                          ({new Date(checkStart).toLocaleDateString("de-DE")}
                          {checkEnd && checkEnd !== checkStart
                            ? ` – ${new Date(checkEnd).toLocaleDateString("de-DE")}`
                            : ""}
                          )
                        </span>
                      ) : null}
                    </span>
                  </p>
                );
              })()
            ) : inquiryType === "rental" && item.product_name.trim() && (undatedOffer || !checkStart) ? (
              <p className="flex items-start gap-1.5 text-[11px] text-muted-foreground">
                <Info className="h-3.5 w-3.5 shrink-0 mt-px" />
                <span>Ohne Mietzeitraum ist keine Bestandsprüfung möglich.</span>
              </p>
            ) : null}

            {/* Zusatzoptionen dieser Position (CMS-Optionen + Standardauswahl + Freifeld) */}
            <AddonSection
              item={{ ...eff, addons: bankDiscountPresentation(eff).editableAddons }}
              options={addonOptionsFor(item, inquiryType === "sales")}
              isSales={inquiryType === "sales"}
              disabled={disabled}
              periodStart={undatedOffer ? undefined : eff.delivery_at?.slice(0, 10) || eff.rental_start || checkStart || undefined}
              periodEnd={undatedOffer ? undefined : eff.collection_at?.slice(0, 10) || eff.rental_end || checkEnd || undefined}
              onChange={(addons) => patchItem(index, { addons: [...addons, ...bankDiscountPresentation(eff).automaticAddons] })}
            />
            {bankDiscountPresentation(eff).discountNet < 0 && (
              <div className="flex flex-wrap justify-between gap-2 border-t border-border pt-2 text-sm">
                <span>3 % Überweisungsrabatt · automatisch berücksichtigt</span>
                <span className="font-semibold tabular-nums">{formatEuro(bankDiscountPresentation(eff).discountNet)} netto</span>
              </div>
            )}
          </div>
          );
        })}
        </div>
        ))}
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() =>
              setItems((prev) => appendOfferPosition(prev, {
                ...emptyLine(),
                ...(isSalesOffer ? { unit: "stueck" as const, duration: 1 } : {}),
                rental_start: prev[0]?.rental_start ?? rentalPeriod?.start ?? undefined,
                rental_end: prev[0]?.rental_end ?? rentalPeriod?.end ?? undefined,
                rental_start_time: prev[0]?.rental_start_time,
                rental_end_time: prev[0]?.rental_end_time,
              }, groups))
            }
            disabled={disabled}
          >
            <Plus className="h-4 w-4 mr-1" /> Position hinzufügen
          </Button>
          {inquiryType === "rental" && !isInvoice && (
            <Button type="button" variant="outline" size="sm" onClick={addManualGroup} disabled={disabled}>
              <FolderPlus className="h-4 w-4 mr-1" /> Gruppe anlegen
            </Button>
          )}
          {pricingActive && (
            <Button type="button" variant="outline" size="sm" onClick={() => void recalcAllPrices()} disabled={disabled || recalculating}>
              {recalculating ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : null}
              Preise neu berechnen
            </Button>
          )}
        </div>
        {(() => {
          const used = Array.from(new Set(effectiveItems.map((i) => (i.unit ?? "kalendertage") as OfferUnit)));
          if (isSalesOffer || !used.length) return null;
          const qUsed = QUANTITY_UNITS.filter((q) => effectiveItems.some((i) => (i.quantity_unit ?? "stk") === q.value));
          return (
            <p className="text-[11px] text-muted-foreground" data-testid="unit-legend">
              {[...qUsed.map((q) => `${q.short} = ${q.label}`), ...used.filter((u) => u !== "pauschal").map((u) => `${unitAbbreviation(u)} = ${unitLabel(2, u)}`)].join(" · ")}
              {used.includes("miettage") || effectiveItems.some(item => item.price_basis === "week") ? " · 1 Miettag = 24 Std. gem. AGB" : ""}
            </p>
          );
        })()}
      </div>
      {isInvoice && pendingCharges.length > 0 && (
        <div className="rounded-lg border border-accent/40 bg-accent/5 p-3 space-y-2">
          <Label className="text-xs">Offene Posten aus dem Rücknahmeprotokoll</Label>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-muted-foreground">
              Beträge sind im Protokoll brutto erfasst und werden als Nettoposition übernommen.
            </p>
            {pendingCharges.length > 1 && (
              <Button type="button" size="sm" variant="outline" disabled={disabled} onClick={() => pendingCharges.forEach(takeProtocolCharge)}>
                Alle übernehmen
              </Button>
            )}
          </div>
          {pendingCharges.map((charge) => (
            <div
              key={charge.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-background p-2 text-sm"
            >
              <div className="min-w-0">
                <p className="font-medium">{charge.label}</p>
                {charge.description && (
                  <p className="text-xs text-muted-foreground">{charge.description}</p>
                )}
                {charge.cleaningUnits !== undefined && (
                  <div className="mt-1 flex items-center gap-2">
                    <Label className="text-xs">Einheiten à {CLEANING_UNIT_MINUTES} Min</Label>
                    <Input
                      type="number" inputMode="numeric" min={1} step={1} className="h-9 w-20 text-sm"
                      value={charge.cleaningUnits || ""} disabled={disabled}
                      onChange={(e) => {
                        const units = Math.max(0, Math.floor(Number(e.target.value) || 0));
                        setPendingCharges((prev) => prev.map((c) => c.id === charge.id
                          ? { ...c, cleaningUnits: units, gross: cleaningChargeGross(units),
                              label: "Reinigung (Mehraufwand laut AGB)",
                              description: chargeQuantityText("Reinigung", units, CLEANING_UNIT_GROSS) ?? "" }
                          : c));
                      }}
                    />
                    <span className="text-xs text-muted-foreground">= {charge.cleaningUnits * CLEANING_UNIT_MINUTES} Min</span>
                  </div>
                )}
              </div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold">{formatEuro(charge.gross)}</span>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={disabled || charge.gross <= 0}
                  onClick={() => takeProtocolCharge(charge)}
                >
                  Übernehmen
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
      </EditorSection>

      <EditorSection step={2} title={inquiryType === "rental" ? "Abholung, Lieferung & Rückgabe" : "Lieferung"} testId="section-logistics">
      <div className="flex flex-wrap items-center gap-2" data-testid="order-type">
        <span className="text-xs text-muted-foreground">Auftragsart</span>
        {(["pickup", "delivery"] as const).map((t) => (
          <Button key={t} type="button" size="sm" variant={orderType === t ? "default" : "outline"} disabled={disabled}
            aria-pressed={orderType === t} onClick={() => changeOrderType(t)}>
            {t === "pickup" ? "Abholung" : "Lieferung"}
          </Button>
        ))}
        {orderType === "delivery" && deliveryCostDelivery + deliveryCostReturn <= 0 && (
          <span className="text-xs text-muted-foreground">Kostenfreie Lieferung</span>
        )}
      </div>
      <div className="grid grid-cols-1 items-start gap-3 sm:grid-cols-2">
        {orderType === "delivery" && <div className="space-y-1">
          <Label className="text-xs">Lieferkosten</Label>
          <NumberInput aria-label="Lieferkosten netto" type="number" min={0} step="0.01" value={deliveryCostDelivery}
            onChange={(e) => changeDeliveryCost(Number(e.target.value) || 0)} disabled={disabled} />
        </div>}
      </div>
      {!isSalesOffer && <div className="space-y-3 border-t border-border pt-4">
        <Label className="text-xs">Rückweg</Label>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {(["customer", "collection"] as const).map(value => <Button key={value} type="button" variant={returnMode === value ? "default" : "outline"} aria-pressed={returnMode === value} disabled={disabled} onClick={() => changeReturnMode(value)}>{value === "customer" ? "Kunde bringt zurück" : "Rückholung durch SLT"}</Button>)}
        </div>
        {returnMode === "collection" && <div className="space-y-1"><Label className="text-xs">Rückholkosten netto</Label><NumberInput aria-label="Rückholkosten netto" type="number" min={0} step="0.01" value={deliveryCostReturn} onChange={e => changeReturnCost(Number(e.target.value) || 0)} disabled={disabled} /></div>}
      </div>}
      <LogisticsServiceFields kind="setup" line={items.find(i => isLogisticsService(i, "setup"))} disabled={disabled} onToggle={v => toggleService("setup", v)} onChange={p => patchService("setup", p)} />
      {!isSalesOffer && <LogisticsServiceFields kind="dismantle" line={items.find(i => isLogisticsService(i, "dismantle"))} disabled={disabled} onToggle={v => toggleService("dismantle", v)} onChange={p => patchService("dismantle", p)} />}
      {(orderType === "delivery" || returnMode === "collection") && <div className="space-y-3 border-t border-border pt-4">
        <label className="flex items-start gap-2 text-sm font-medium cursor-pointer">
          <Checkbox
            checked={delivery.requested}
            onCheckedChange={(v) => setDelivery({ ...delivery, requested: v === true })}
            disabled={disabled}
            className="mt-0.5"
          />
          <span>
            Lieferadresse im {isInvoice ? "Rechnungsdokument" : "Angebot"} ausweisen
            {defaultDelivery?.requested ? (
              <span className="block text-xs font-normal text-muted-foreground">
                Vom Kunden im Anfrageformular angegeben – hier änderbar.
              </span>
            ) : null}
          </span>
        </label>
        {delivery.requested && (
          <div className="grid gap-2 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Label className="text-xs">Straße und Hausnummer</Label>
              <Input
                value={delivery.street}
                onChange={(e) => setDelivery({ ...delivery, street: e.target.value })}
                placeholder="Baustelle Nord 4"
                disabled={disabled}
              />
            </div>
            <div>
              <Label className="text-xs">PLZ</Label>
              <Input
                value={delivery.postal_code}
                onChange={(e) => setDelivery({ ...delivery, postal_code: e.target.value })}
                inputMode="numeric"
                disabled={disabled}
              />
            </div>
            <div>
              <Label className="text-xs">Ort</Label>
              <Input
                value={delivery.city}
                onChange={(e) => setDelivery({ ...delivery, city: e.target.value })}
                disabled={disabled}
              />
            </div>
          </div>
        )}
      </div>}
      {inquiryType === "rental" && returnMode === "customer" && (
        <div className="space-y-2 border-t border-border pt-4">
          <label className="flex items-center gap-2 text-sm"><Checkbox aria-label="Rückgabe an anderem Standort" checked={differentReturn} disabled={disabled} onCheckedChange={v => { setDifferentReturn(v === true); if (v !== true) { setReturnLocation(""); setReturnLocationCost(0); } }} />Rückgabe an anderem Standort</label>
          {differentReturn && <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div>
              <Label className="text-xs">Rückgabe</Label>
              <Select
                value={activeReturnLocation || "same"}
                onValueChange={(v) => setReturnLocation(v === "same" ? "" : v)}
                disabled={disabled}
              >
                <SelectTrigger aria-label="Rückgabestandort"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="same">Am Abholstandort ({LOCATION_LABELS[normalizeLocation(location) ?? ""] ?? location ?? "–"})</SelectItem>
                  {(["krefeld", "bonn", "muelheim"] as const)
                    .filter((k) => k !== normalizeLocation(location))
                    .map((k) => (
                      <SelectItem key={k} value={k}>Rückgabe in {LOCATION_LABELS[k]}</SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>
            {activeReturnLocation && (
              <div>
                <Label className="text-xs">Aufpreis Rückgabe (netto, €)</Label>
                <NumberInput type="number" min={0} step="0.01" value={returnLocationCost}
                  onChange={(e) => setReturnLocationCost(Number(e.target.value) || 0)} disabled={disabled} />
              </div>
            )}
          </div>}
          {activeReturnLocation && (
            <p className="text-xs text-muted-foreground">
              Abholung {LOCATION_LABELS[normalizeLocation(location) ?? ""] ?? location}, Rückgabe {LOCATION_LABELS[activeReturnLocation]}.
              Der Aufpreis erscheint als eigene Position im Dokument (0 € = ohne Aufpreis, nur Hinweis).
            </p>
          )}
        </div>
      )}
      </EditorSection>

      <EditorSection step={3} title={isInvoice ? "Zahlung & Verrechnung" : isSalesOffer ? "Gültigkeit, Bankzahlung & Finanzierung" : "Kaution, Gültigkeit & Zahlung"} testId="section-payment">
      {!isInvoice && inquiryType === "rental" && <div className="space-y-2">
        <Label htmlFor="feedback-coupon">Feedback-Gutschein</Label>
        <Input id="feedback-coupon" value={couponCode} onChange={e => setCouponCode(e.target.value.toUpperCase())} maxLength={20} disabled={disabled} placeholder="Gutscheincode" />
      </div>}
      <div className="grid grid-cols-2 gap-3 sm:max-w-md">
        {!isSalesOffer && <div>
          <Label className="text-xs">Kaution</Label>
          <NumberInput type="number" min={0} step="0.01" value={deposit}
            onChange={(e) => setDeposit(Number(e.target.value) || 0)} disabled={disabled} />
        </div>}
        {!isInvoice && (
          <div>
            <Label className="text-xs">Gültig (Tage)</Label>
            <NumberInput type="number" min={1} max={180} value={validDays}
              onChange={(e) => setValidDays(Number(e.target.value) || 14)} disabled={disabled} />
          </div>
        )}
      </div>
      {depositWarning && (
        <OfferDepositWarning acknowledged={depositAcknowledged} onAcknowledge={setDepositAcknowledged} disabled={disabled} />
      )}
      <div className="space-y-2 border-t border-border pt-4">
        <Label className="text-xs">
          Zahlungsbedingungen ({customerKind === "business" ? "Geschäftskunde" : "Privatkunde"})
        </Label>
        <Select value={paymentTerms} onValueChange={setPaymentTerms} disabled={disabled}>
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent>
            {(isSalesOffer ? SALES_PAYMENT_OPTIONS.filter((o) => customerKind === "business" || o.value === "vorkasse") : isInvoice ? INVOICE_PAYMENT_OPTIONS.filter((o) => customerKind === "business" || o.value === "vorkasse") : PAYMENT_OPTIONS[customerKind]).map((o) => (
              <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        {paymentTerms === "custom" && (
          <Textarea
            value={paymentTermsCustom}
            onChange={(e) => setPaymentTermsCustom(e.target.value)}
            rows={3}
            maxLength={600}
            disabled={disabled}
            placeholder="z. B. 50 % Anzahlung bei Auftragserteilung, Rest 30 Tage netto nach Rechnungsstellung."
          />
        )}
        <p className="text-xs text-muted-foreground">
          {isSalesOffer ? (paymentTerms === "vorkasse" ? "Kaufpreis vollständig vor Übergabe oder Lieferung per Banküberweisung." : "Zahlung nach Rechnungsstellung per Banküberweisung innerhalb der gewählten Frist.") : undatedOffer ? "Keine Zahlung fällig. Zahlungsbedingungen werden erst im endgültigen Angebot mit festem Mietzeitraum vereinbart." : paymentTerms === "custom"
            ? "Dieser Text erscheint wortgleich im Angebots-PDF und in der E-Mail an den Kunden."
            : paymentTerms === "anzahlung_30"
            ? "Kunde zahlt mindestens 30 % der Bruttomiete vorab, Rest inkl. Kaution vor Mietbeginn. Er wählt selbst: Überweisung oder online über den Zahlungslink in der Angebotsmail."
            : paymentTerms === "vorkasse" || paymentTerms === "rentpair_vorkasse"
                ? "Vorkasse komplett vor Mietbeginn. Der Kunde wählt selbst: Überweisung oder online über den Zahlungslink in der Angebotsmail."
                : "Rechnungszahlung nach Mietende innerhalb der gewählten Frist; es gilt die Angebotsgültigkeit."}
        </p>
      </div>
      {isSalesOffer && <div className="space-y-3 border-t border-border pt-4">
        {financingRequest?.desired && <p className="text-sm text-primary">Finanzierung vom Kunden angefragt{financingRequest.term ? ` · Laufzeit: ${financingRequest.term}` : ""}{financingRequest.downPayment ? ` · Anzahlung: ${financingRequest.downPayment}` : ""}</p>}
        <label className="flex items-center gap-2 text-sm font-medium">
          <Checkbox aria-label="Finanzierungshinweis ausweisen" checked={financingEnabled} onCheckedChange={(v) => setFinancingEnabled(v === true)} disabled={disabled} /> Finanzierungshinweis ausweisen
        </label>
        {financingEnabled && <>
          <p className="text-xs text-muted-foreground">Rein informativ über eine Partnerbank; keine Finanzierungszusage durch SLT. Kaufpreis und Bankzahlung bleiben unverändert.</p>
          <Label htmlFor="sales-financing-note">Zusätzliche Angaben zur Finanzierungsanfrage (optional)</Label>
          <Textarea id="sales-financing-note" value={financingNote} onChange={(e) => setFinancingNote(e.target.value)} maxLength={1200} rows={3} disabled={disabled} />
        </>}
      </div>}
      {isInvoice && takenChargesGross > 0 && (
        <div className="space-y-1 border-t border-border pt-4 text-sm">
          <Label className="text-xs">Verrechnung mit der Kaution</Label>
          <div className="flex justify-between gap-2"><span>Zusatzkosten brutto</span><span>{formatEuro(takenChargesGross)}</span></div>
          <div className="flex justify-between gap-2"><span>Gezahlte Kaution</span><span>{formatEuro(settlement.depositHeld)}</span></div>
          {settlement.offset > 0 ? (
            <>
              <div className="flex justify-between gap-2"><span>Verrechnet</span><span>− {formatEuro(settlement.offset)}</span></div>
              <div className="flex justify-between gap-2 font-semibold"><span>Kaution zurück an Kunden</span><span>{formatEuro(settlement.refund)}</span></div>
              <p className="text-xs text-muted-foreground break-words">Erscheint als Hinweis auf der Rechnung: „{settlementNote}“</p>
            </>
          ) : (
            <p className="text-xs text-muted-foreground">Keine gezahlte Kaution erkannt – die Zusatzkosten werden als offener Betrag ausgewiesen. Ist die Kaution eingegangen, bitte unter „Bereits erhaltene Zahlungen“ erfassen.</p>
          )}
        </div>
      )}
      {isInvoice && (
        <div className="space-y-2 border-t border-border pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Label className="text-xs">Bereits erhaltene Zahlungen (z. B. Vorkasse auf das Angebot)</Label>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={disabled}
              onClick={() =>
                setPayments((prev) => [
                  ...prev,
                  {
                    date: new Date().toISOString().slice(0, 10),
                    amount: 0,
                    label: "Zahlungseingang",
                    reference: "",
                  },
                ])
              }
            >
              <Plus className="h-4 w-4 mr-1" /> Zahlung
            </Button>
          </div>
          {payments.length === 0 && (
            <p className="text-xs text-muted-foreground">
              Keine Zahlung erfasst – der volle Rechnungsbetrag wird als offen ausgewiesen.
            </p>
          )}
          {payments.map((p, index) => (
            isStripePayment(p) ? (
              <div key={index} className="min-w-0 border-b border-border pb-3 space-y-1 text-sm">
                <div className="flex flex-wrap justify-between gap-2"><span className="font-medium">Online-Zahlung (Stripe)</span><strong>{formatEuro(p.amount)}</strong></div>
                <p className="text-xs text-muted-foreground">{p.date} · Bestätigt</p>
                <p className="break-all text-xs text-muted-foreground" title={p.reference}>{shortPaymentReference(p.reference)}</p>
              </div>
            ) : <div key={index} className="grid min-w-0 grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-2 items-end">
              <div className="min-w-0">
                <Label className="text-[11px]">Datum</Label>
                <Input
                  type="date"
                  className="min-w-0 w-full max-w-full"
                  value={p.date}
                  disabled={disabled}
                  onChange={(e) =>
                    setPayments((prev) => prev.map((x, i) => (i === index ? { ...x, date: e.target.value } : x)))
                  }
                />
              </div>
              <div>
                <Label className="text-[11px]">Betrag brutto (€)</Label>
                <NumberInput
                  type="number"
                  step="0.01"
                  min="0"
                  value={p.amount || ""}
                  disabled={disabled}
                  onChange={(e) =>
                    setPayments((prev) =>
                      prev.map((x, i) => (i === index ? { ...x, amount: Number(e.target.value) || 0 } : x)),
                    )
                  }
                />
              </div>
              <div>
                <Label className="text-[11px]">Bezeichnung</Label>
                <Input
                  value={p.label}
                  placeholder="Vorkasse Angebot"
                  disabled={disabled}
                  onChange={(e) =>
                    setPayments((prev) => prev.map((x, i) => (i === index ? { ...x, label: e.target.value } : x)))
                  }
                />
              </div>
              <div className="flex min-w-0 gap-2 items-end">
                <div className="flex-1 min-w-0">
                  <Label className="text-[11px]">Verwendungszweck</Label>
                  <Input
                    value={p.reference ?? ""}
                    placeholder="ANG-2026-…"
                    disabled={disabled}
                    onChange={(e) =>
                      setPayments((prev) =>
                        prev.map((x, i) => (i === index ? { ...x, reference: e.target.value } : x)),
                      )
                    }
                  />
                </div>
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  disabled={disabled}
                  onClick={() => setPayments((prev) => prev.filter((_, i) => i !== index))}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
      </EditorSection>

      <EditorSection step={4} title="Angaben zum Auftrag & Hinweis" testId="section-notes">
      {(
        <div className="space-y-2" data-testid="extra-fields">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-muted-foreground">Kundenreferenzen</span>
            {(Object.keys(EXTRA_FIELD_LABELS) as (keyof OfferExtraFields)[]).some((k) => !(k in extraFields)) && (
              <Select value="" disabled={disabled} onValueChange={(k) => setExtraFields((prev) => ({ ...prev, [k]: prev[k as keyof OfferExtraFields] ?? "" }))}>
                <SelectTrigger className="h-8 w-auto text-xs" aria-label="Feld hinzufügen"><SelectValue placeholder="Feld hinzufügen" /></SelectTrigger>
                <SelectContent>
                  {(Object.keys(EXTRA_FIELD_LABELS) as (keyof OfferExtraFields)[])
                    .filter((k) => !(k in extraFields))
                    .map((k) => <SelectItem key={k} value={k}>{EXTRA_FIELD_LABELS[k]}</SelectItem>)}
                </SelectContent>
              </Select>
            )}
          </div>
          {Object.keys(extraFields).length > 0 && (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {(Object.keys(EXTRA_FIELD_LABELS) as (keyof OfferExtraFields)[]).filter((k) => k in extraFields).map((k) => (
                <div key={k}>
                  <Label className="text-xs">{EXTRA_FIELD_LABELS[k]}</Label>
                  <div className="flex gap-1">
                    <Input value={extraFields[k] ?? ""} disabled={disabled} maxLength={200}
                      onChange={(e) => setExtraFields((prev) => ({ ...prev, [k]: e.target.value }))} />
                    <Button type="button" variant="ghost" size="icon" aria-label={`${EXTRA_FIELD_LABELS[k]} entfernen`} disabled={disabled}
                      onClick={() => setExtraFields((prev) => { const n = { ...prev }; delete n[k]; return n; })}>
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
      <div className="space-y-1">
        <Label className="text-xs">Hinweis für den Kunden (optional)</Label>
        <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} disabled={disabled} />
      </div>
      {showTerms && (
        <div className="space-y-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Label className="text-xs">Angebotsbedingungen</Label>
            {termsText !== null && termsText.trim() !== termsDefault && (
              <Button type="button" size="sm" variant="ghost" className="h-7 px-2 text-xs" onClick={() => setTermsText(null)} disabled={disabled}>
                Textbaustein wiederherstellen
              </Button>
            )}
          </div>
          <Textarea value={termsText ?? termsDefault} onChange={(e) => setTermsText(e.target.value)} rows={5} disabled={disabled} />
          <p className="text-xs text-muted-foreground">
            Aus dem Textbaustein ({customerKind === "business" ? "Unternehmen" : "Privat"}). Ab dem zweiten Absatz wird nur gedruckt, wenn ein Bau-Artikel im Angebot ist.
          </p>
        </div>
      )}
      </EditorSection>

      <div className="rounded-lg bg-muted p-3 text-sm space-y-1">
        <div className="flex justify-between"><span>{inquiryType === "sales" ? "Verkaufsartikel" : "Mietartikel"}</span><span>{formatEuro(totals.itemsNet)}</span></div>
        {editableAddonsNet !== 0 && (
          <div className="flex justify-between"><span>Zusatzoptionen</span><span>{formatEuro(editableAddonsNet)}</span></div>
        )}
        {bankDiscountNet < 0 && <div className="flex justify-between gap-2"><span>Überweisungsrabatt</span><span>{formatEuro(bankDiscountNet)}</span></div>}
        <div className="flex justify-between"><span>Netto</span><span>{formatEuro(totals.netAmount)}</span></div>
        <div className="flex justify-between"><span>MwSt. {totals.vatRate}%</span><span>{formatEuro(totals.vatAmount)}</span></div>
        <div className="flex justify-between font-bold text-base"><span>Brutto</span><span>{formatEuro(totals.grossAmount)}</span></div>
        {isInvoice && amountPaid > 0 && (
          <>
            <div className="flex justify-between text-muted-foreground">
              <span>Bereits gezahlt</span><span>− {formatEuro(amountPaid)}</span>
            </div>
            <div className="flex justify-between font-bold text-base">
              <span>{balanceDue < 0 ? "Überzahlung vor Kautionsabrechnung / Erstattungen" : balanceDue === 0 ? "Vollständig bezahlt" : "Noch zu zahlen"}</span>
              <span>{formatEuro(Math.abs(balanceDue))}</span>
            </div>
          </>
        )}
      </div>



      {inquiryType === "rental" && inventoryIssues.length > 0 && (
        <div
          className={
            "rounded-lg border p-3 text-sm " +
            (inventoryIssues.some((i) => i.severity === "over")
              ? "border-destructive/40 bg-destructive/5"
              : "border-amber-500/40 bg-amber-500/5")
          }
        >
          <div className="flex items-start gap-2">
            <AlertTriangle
              className={
                "h-4 w-4 shrink-0 mt-0.5 " +
                (inventoryIssues.some((i) => i.severity === "over") ? "text-destructive" : "text-amber-600")
              }
            />
            <div className="min-w-0 space-y-1">
              <p className="font-medium">
                {inventoryIssues.some((i) => i.severity === "over")
                  ? "Bestand reicht im Zeitraum nicht aus"
                  : "Bestand nicht gepflegt"}
              </p>
              {inventoryIssues.map((issue, i) => (
                <p key={i} className="text-xs break-words text-muted-foreground">
                  {issue.message}
                </p>
              ))}
              <p className="text-xs text-muted-foreground">
                Der Versand ist weiterhin möglich – er muss nur einmal bestätigt werden.
              </p>
            </div>
          </div>
        </div>
      )}

      {overrideIdx !== null && items[overrideIdx] && (
        <ItemOverrideDialog
          open
          onOpenChange={(o) => { if (!o) setOverrideIdx(null); }}
          masterName={items[overrideIdx].product_name}
          masterDescription={items[overrideIdx].description}
          nameOverride={items[overrideIdx].name_override}
          descriptionOverride={items[overrideIdx].description_override}
          onSave={(v) => { markTouched(); patchItem(overrideIdx, v); }}
        />
      )}
      <InventoryWarningDialog
        open={warningOpen}
        onOpenChange={setWarningOpen}
        issues={inventoryIssues}
        documentLabel={isInvoice ? "Rechnung" : "Angebot"}
        onConfirm={() => {
          inventoryAckRef.current = true;
          setWarningOpen(false);
          void send();
        }}
      />

      {!stickyActions && actionBar}
      <Dialog open={!!previewUrl} onOpenChange={(o) => { if (!o) setPreviewUrl(null); }}>
        <DialogContent className="max-w-4xl w-[calc(100vw-1rem)] h-[90vh] flex flex-col gap-3 p-3 sm:p-6">
          <DialogHeader>
            <DialogTitle>{isInvoice ? "Rechnungsvorschau" : "PDF-Vorschau"}</DialogTitle>
            <DialogDescription>{isInvoice ? "Unverbindlicher Entwurf ohne Rechnungsnummer. Keine Rechnung wurde ausgestellt und nichts verschickt." : isAmendment ? "Vorschau der geänderten Auftragsbestätigung. Noch nichts gespeichert oder verschickt." : "So sieht das Angebot für den Kunden aus. Die Angebotsnummer wird erst beim Senden vergeben – nichts wurde verschickt."}</DialogDescription>
          </DialogHeader>
          {!isInvoice && couponCode && couponPreviewTotal !== null && <p className="text-sm font-semibold">Gesamtbetrag mit geprüftem Gutschein: {formatEuro(couponPreviewTotal)} brutto</p>}
          {refundNotice}
          {previewUrl && <PdfPagesPreview url={previewUrl} className="min-h-0 flex-1 w-full overflow-y-auto rounded border border-border bg-muted p-3" />}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            {previewUrl && (
              <Button variant="outline" asChild>
                <a href={previewUrl} target="_blank" rel="noopener noreferrer">In neuem Tab öffnen</a>
              </Button>
            )}
            <Button variant="outline" onClick={() => setPreviewUrl(null)}>Zurück zum Bearbeiten</Button>
            <Button onClick={() => { setPreviewUrl(null); void send(); }} disabled={disabled || Object.keys(periodRecalculations).length > 0 || sending || checking || !previewOk || !!sendBlock || !!refundBlock || agreementMissing}>
              <Send className="h-4 w-4 mr-2" />{isAmendment ? "Auftragsänderung speichern" : isInvoice ? "Rechnung final erstellen und senden" : "Angebot jetzt senden"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
      {!stickyActions && actionHint}
    </div>
  );
}


/** Nummerierter Editor-Abschnitt – feste Reihenfolge: Positionen → Logistik → Zahlung → Angaben → Summe. */
function EditorSection({ step, title, testId, children }: { step: number; title: string; testId?: string; children: ReactNode }) {
  return (
    <section className="min-w-0 space-y-4 rounded-lg border border-border bg-card p-3 sm:p-4" data-testid={testId}>
      <header className="flex items-center gap-2">
        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">{step}</span>
        <h3 className="text-sm font-semibold">{title}</h3>
      </header>
      {children}
    </section>
  );
}
