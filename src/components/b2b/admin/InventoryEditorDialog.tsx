import { isStockedAt } from "@/lib/productAvailability";
/**
 * Editor-Dialog für CMS-Mietartikel. 6 Tabs: Basis, Bilder, Technik, Preise & Buchung,
 * SEO & Content, Intern (Bestand). KI-Buttons rufen `admin-generate-product-content`.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { OperatingHoursPanel } from "@/components/b2b/admin/OperatingHoursPanel";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Loader2, Plus, Trash2, Sparkles, Upload, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { cmsDraftKey, clearCmsDraft, readCmsDraft, writeCmsDraft } from "@/lib/cmsDraftStorage";
import { productCategories } from "@/data/rentalData";
import { resolveSubcategory, useAdminManagedProducts, type AdminManagedProductRow } from "@/hooks/useManagedProducts";
import { AddonOptionsEditor } from "./AddonOptionsEditor";
import { SortableRows } from "./SortableRows";
import { orderSpecs } from "@/lib/specOrder";
import { parseAddonOptions, type AddonOption } from "@/lib/offerAddons";
import {
  ManagedPriceFields, emptyPriceSet, rowToPriceSet,
  applyBauTierAutofill, recalcBauTiers, type PriceSet, type PricingScheme,
} from "./ManagedPriceFields";
import { InsuranceTiersEditor, serializeAddonOptions, type InsuranceMeta } from "./InsuranceTiersEditor";
import { changedPriceColumns, managedPricePatch } from "./managedPriceSave";
import { useArticleAutosave } from "@/hooks/useArticleAutosave";

const LOCATIONS = [
  { id: "krefeld", label: "Krefeld" },
  { id: "bonn", label: "Bonn" },
  { id: "muelheim", label: "Mülheim an der Ruhr" },
] as const;

type LocId = typeof LOCATIONS[number]["id"];

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  initial?: AdminManagedProductRow | null;
  onSaved: () => void;
}

function slugify(s: string) {
  return s
    .toLowerCase()
    .replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * Wie slugify, aber ohne Trimmen der Bindestriche am Ende – sonst lässt sich
 * beim Tippen kein "-" setzen (wird sofort wieder entfernt).
 */
function slugifyTyping(s: string) {
  return s
    .toLowerCase()
    .replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss")
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+/, "");
}

/** Preis-Eingabe normalisieren: reine Zahl → "89 €". Text bleibt unverändert. */
function normalizePriceInput(value: string): string | null {
  const v = value.trim().replace(/\s*€\s*$/, "").trim();
  if (!v) return null;
  return /^[\d.,]+$/.test(v) ? `${v} €` : value.trim();
}

interface Faq { question: string; answer: string }

interface FormState {
  slug: string;
  name: string;
  model_name: string;
  description: string;
  detailed_description: string;
  category: string;
  subcategory: string;
  available_locations: LocId[];
  images: string[];
  specifications: Array<{ key: string; value: string }>;
  features: string[];
  price_per_day: string;
  price_weekend: string;
  price_per_month: string;
  min_rental_months: string;
  deposit_amount: string;
  weight_kg: string;
  drive_type: string;
  rentware_code: Record<LocId, string>;
  /** Standorte, an denen der Artikel standardmäßig vor Ort steht; sonst „auf Anfrage aus anderem Standort“. */
  stocked_locations: LocId[];
  on_request: boolean;
  pdf_url: string;
  external_manual_url: string;
  video_url: string;
  sort_order: string;
  seo_meta_description: string;
  seo_faqs: Faq[];
  seo_local_content: Record<LocId, string>;
  seo_use_case_bau: string;
  seo_use_case_event: string;
  seo_use_case_privat: string;
  related_slugs: string[];
  suggested_accessory_slugs: string[];
  seo_draft_meta_description: string;
  seo_draft_faqs: Faq[];
  seo_draft_generated_at: string | null;
  quantities: Record<LocId, string>;
  quantity_notes: Record<LocId, string>;
  addon_options: AddonOption[];
  insurance_meta: Record<string, InsuranceMeta>;
  main_category: PricingScheme | "";
  pricing_scheme: PricingScheme;
  prices: PriceSet;
  prices_same_all_locations: boolean;
  location_prices: Record<LocId, PriceSet>;
  /** Von Hand geänderte Bau-Staffeln (werden bei Tagespreis-Änderung nicht überschrieben). */
  tier_prices_manual: string[];
  location_tiers_manual: Record<LocId, string[]>;
  offer_unit: string;
  offer_unit_price: string;
  offer_vat_rate: number;
  is_published: boolean;
  tracks_operating_hours: boolean;
  has_fuel_tank: boolean;
  tracks_battery_level: boolean;
}

const emptyForm = (): FormState => ({
  slug: "",
  name: "",
  model_name: "",
  description: "",
  detailed_description: "",
  category: "",
  subcategory: "",
  available_locations: [],
  images: [],
  specifications: [],
  features: [],
  price_per_day: "",
  price_weekend: "",
  price_per_month: "",
  min_rental_months: "",
  deposit_amount: "",
  weight_kg: "",
  drive_type: "",
  rentware_code: { krefeld: "", bonn: "", muelheim: "" },
  stocked_locations: ["krefeld", "bonn", "muelheim"],
  on_request: false,
  pdf_url: "",
  external_manual_url: "",
  video_url: "",
  sort_order: "",
  seo_meta_description: "",
  seo_faqs: [],
  seo_local_content: { krefeld: "", bonn: "", muelheim: "" },
  seo_use_case_bau: "",
  seo_use_case_event: "",
  seo_use_case_privat: "",
  related_slugs: [],
  suggested_accessory_slugs: [],
  seo_draft_meta_description: "",
  seo_draft_faqs: [],
  seo_draft_generated_at: null,
  quantities: { krefeld: "", bonn: "", muelheim: "" },
  quantity_notes: { krefeld: "", bonn: "", muelheim: "" },
  addon_options: [],
  insurance_meta: {},
  main_category: "",
  pricing_scheme: "bau",
  prices: emptyPriceSet(),
  prices_same_all_locations: true,
  location_prices: { krefeld: emptyPriceSet(), bonn: emptyPriceSet(), muelheim: emptyPriceSet() },
  tier_prices_manual: [],
  location_tiers_manual: { krefeld: [], bonn: [], muelheim: [] },
  offer_unit: "",
  offer_unit_price: "",
  offer_vat_rate: 19,
  is_published: false,
  tracks_operating_hours: false,
  has_fuel_tank: false,
  tracks_battery_level: false,
});

function insuranceMetaFromRaw(raw: unknown): Record<string, InsuranceMeta> {
  const out: Record<string, InsuranceMeta> = {};
  if (!Array.isArray(raw)) return out;
  for (const o of raw as Array<{ key?: unknown; surcharge_percent?: unknown }>) {
    if (o?.key && o.surcharge_percent != null && o.surcharge_percent !== "") {
      out[String(o.key)] = { surcharge_percent: String(o.surcharge_percent).replace(".", ",") };
    }
  }
  return out;
}

function fromRow(row: AdminManagedProductRow): FormState {
  const specs = orderSpecs(row.specifications ?? {}, (row as { spec_order?: string[] | null }).spec_order);
  return {
    slug: row.slug,
    name: row.name,
    model_name: row.model_name ?? "",
    description: row.description ?? "",
    detailed_description: row.detailed_description ?? "",
    category: row.category,
    subcategory: resolveSubcategory(row),
    available_locations: (row.available_locations ?? []) as LocId[],
    images: row.images ?? [],
    specifications: Object.entries(specs).map(([key, value]) => ({ key, value: String(value) })),
    features: row.features ?? [],
    price_per_day: row.price_per_day ?? "",
    price_weekend: row.price_weekend ?? "",
    price_per_month: row.price_per_month ?? "",
    min_rental_months: row.min_rental_months ? String(row.min_rental_months) : "",
    deposit_amount: row.deposit_amount != null ? String(row.deposit_amount) : "",
    weight_kg: row.weight_kg ? String(row.weight_kg) : "",
    drive_type: row.drive_type ?? "",
    rentware_code: {
      krefeld: row.rentware_code?.krefeld ?? "",
      bonn: row.rentware_code?.bonn ?? "",
      muelheim: row.rentware_code?.muelheim ?? "",
    },
    stocked_locations: (Array.isArray(row.stocked_locations)
      ? row.stocked_locations
      : (row.available_locations ?? []).filter((l: string) => isStockedAt({ rentwareCode: row.rentware_code }, l))) as LocId[],
    on_request: row.on_request ?? false,
    pdf_url: row.pdf_url ?? "",
    external_manual_url: row.external_manual_url ?? "",
    video_url: row.video_url ?? "",
    sort_order: row.sort_order != null ? String(row.sort_order) : "",
    seo_meta_description: row.seo_meta_description ?? "",
    seo_faqs: row.seo_faqs ?? [],
    seo_local_content: {
      krefeld: row.seo_local_content?.krefeld ?? "",
      bonn: row.seo_local_content?.bonn ?? "",
      muelheim: row.seo_local_content?.muelheim ?? "",
    },
    seo_use_case_bau: (row as unknown as { seo_use_case_bau?: string | null }).seo_use_case_bau ?? "",
    seo_use_case_event: (row as unknown as { seo_use_case_event?: string | null }).seo_use_case_event ?? "",
    seo_use_case_privat: (row as unknown as { seo_use_case_privat?: string | null }).seo_use_case_privat ?? "",
    related_slugs: (row as unknown as { related_slugs?: string[] | null }).related_slugs ?? [],
    suggested_accessory_slugs: (row as unknown as { suggested_accessory_slugs?: string[] | null }).suggested_accessory_slugs ?? [],
    seo_draft_meta_description: row.seo_draft_meta_description ?? "",
    seo_draft_faqs: row.seo_draft_faqs ?? [],
    seo_draft_generated_at: row.seo_draft_generated_at ?? null,
    quantities: {
      krefeld: row.quantities?.krefeld != null ? String(row.quantities.krefeld) : "",
      bonn: row.quantities?.bonn != null ? String(row.quantities.bonn) : "",
      muelheim: row.quantities?.muelheim != null ? String(row.quantities.muelheim) : "",
    },
    quantity_notes: {
      krefeld: row.quantity_notes?.krefeld ?? "",
      bonn: row.quantity_notes?.bonn ?? "",
      muelheim: row.quantity_notes?.muelheim ?? "",
    },
    addon_options: parseAddonOptions((row as unknown as { addon_options?: unknown }).addon_options),
    insurance_meta: insuranceMetaFromRaw((row as unknown as { addon_options?: unknown }).addon_options),
    main_category: ((row as unknown as { main_category?: string }).main_category as PricingScheme) ?? "bau",
    pricing_scheme: ((row as unknown as { pricing_scheme?: string }).pricing_scheme as PricingScheme) ?? "bau",
    prices: rowToPriceSet(row as never),
    prices_same_all_locations: (row as unknown as { prices_same_all_locations?: boolean }).prices_same_all_locations ?? true,
    location_prices: { krefeld: emptyPriceSet(), bonn: emptyPriceSet(), muelheim: emptyPriceSet() },
    tier_prices_manual: (row as unknown as { tier_prices_manual?: string[] }).tier_prices_manual ?? [],
    location_tiers_manual: { krefeld: [], bonn: [], muelheim: [] },
    offer_unit: row.offer_unit ?? "",
    offer_unit_price: row.offer_unit_price != null ? String(row.offer_unit_price) : "",
    offer_vat_rate: row.offer_vat_rate ?? 19,
    is_published: row.is_published,
    tracks_operating_hours: !!(row as { tracks_operating_hours?: boolean }).tracks_operating_hours,
    has_fuel_tank: !!(row as { has_fuel_tank?: boolean }).has_fuel_tank,
    tracks_battery_level: !!(row as { tracks_battery_level?: boolean }).tracks_battery_level,
  };
}

export function InventoryEditorDialog({ open, onOpenChange, initial, onSaved }: Props) {
  const [form, setForm] = useState<FormState>(emptyForm());
  const [saving, setSaving] = useState(false);
  const [aiLoading, setAiLoading] = useState<string | null>(null);
  const [tab, setTab] = useState("basis");
  const [uploading, setUploading] = useState(false);
  const [dirty, setDirty] = useState(false);
  const loadedIdRef = useRef<string | null>(null);
  const pendingFormRef = useRef<FormState | null>(null);
  const [restoredAt, setRestoredAt] = useState<number | null>(null);
  const [locationPricesLoaded, setLocationPricesLoaded] = useState(false);
  const [locationPricesFailed, setLocationPricesFailed] = useState(false);
  const [locationPricesAttempt, setLocationPricesAttempt] = useState(0);
  // Einzelgeräte je Bestandsstandort (Mülheim an der Ruhr zählt zu Krefeld).
  const [instanceCounts, setInstanceCounts] = useState<Record<string, number> | null>(null);
  useEffect(() => {
    const id = initial?.id;
    if (!open || !id) { setInstanceCounts(null); return; }
    let cancelled = false;
    supabase.from("b2b_product_instances").select("location,status").eq("managed_product_id", id).then(({ data }) => {
      if (cancelled) return;
      const counts: Record<string, number> = { krefeld: 0, bonn: 0 };
      for (const r of (data ?? []) as { location: string; status: string }[]) {
        if (r.status === "retired" || r.status === "lost") continue;
        const k = /bonn/i.test(r.location) ? "bonn" : "krefeld";
        counts[k] += 1;
      }
      setInstanceCounts(counts);
    });
    return () => { cancelled = true; };
  }, [open, initial?.id]);
  const hasInstances = !!instanceCounts && instanceCounts.krefeld + instanceCounts.bonn > 0;


  // Nur beim Öffnen oder beim Wechsel auf einen ANDEREN Artikel neu befüllen.
  // Kein Reset bei Realtime-Refetch (identity-change von `initial`), sonst
  // gehen ungespeicherte Eingaben verloren, wenn der Tab kurz den Fokus verliert.
  useEffect(() => {
    if (!open) {
      loadedIdRef.current = null;
      saveIdentityRef.current = null;
      pendingFormRef.current = null;
      dirtyBaselineRef.current = "";
      setDirty(false);
      setRestoredAt(null);
      return;
    }
    const nextId = initial?.id ?? "__new__";
    if (loadedIdRef.current !== nextId) {
      const baseForm = initial ? fromRow(initial) : emptyForm();
      // Gesicherten Entwurf (Tab verworfen, Browser neu geladen, Tablet gesperrt) wiederherstellen
      const draft = readCmsDraft<FormState>(cmsDraftKey("inventory", nextId));
      const nextForm: FormState = draft ? { ...baseForm, ...draft.form } : baseForm;
      pendingFormRef.current = nextForm;
      setForm(nextForm);
      setRestoredAt(draft?.savedAt ?? null);
      setTab("basis");
      setDirty(false);
      loadedIdRef.current = nextId;
      dirtyBaselineRef.current = JSON.stringify(baseForm);
    }
  }, [open, initial]);

  // Standortpreise nachladen (eigene Tabelle) und in Formular + Baseline übernehmen
  useEffect(() => {
    setLocationPricesLoaded(false);
    setLocationPricesFailed(false);
    if (!open) return;
    if (!initial?.id) { setLocationPricesLoaded(true); return; }
    let cancelled = false;
    (async () => {
      const { data, error } = await (supabase.from("b2b_managed_product_location_prices" as never) as any)
        .select("*")
        .eq("managed_product_id", initial.id);
      if (cancelled) return;
      if (error) { setLocationPricesFailed(true); toast.error("Standortpreise konnten nicht geladen werden. Eingaben bleiben gesichert; bitte „Erneut laden“ wählen."); return; }
      if (!data?.length) { setLocationPricesLoaded(true); return; }
      const patch = { krefeld: emptyPriceSet(), bonn: emptyPriceSet(), muelheim: emptyPriceSet() } as Record<LocId, PriceSet>;
      const manualPatch = { krefeld: [], bonn: [], muelheim: [] } as Record<LocId, string[]>;
      for (const r of data as Array<{ location: LocId; tier_prices_manual?: string[] }>) {
        patch[r.location] = rowToPriceSet(r as never);
        manualPatch[r.location] = r.tier_prices_manual ?? [];
      }
      setForm((f) => {
        const untouched = Object.values(f.location_prices).every((s) => Object.values(s).every((v) => !v));
        return untouched ? { ...f, location_prices: patch, location_tiers_manual: manualPatch } : f;
      });
      if (dirtyBaselineRef.current) {
        try {
          const base = JSON.parse(dirtyBaselineRef.current) as FormState;
          dirtyBaselineRef.current = JSON.stringify({ ...base, location_prices: patch, location_tiers_manual: manualPatch });
        } catch { /* ignore */ }
      }
      setLocationPricesLoaded(true);
    })();
    return () => { cancelled = true; };
  }, [open, initial?.id, locationPricesAttempt]);

  // Dirty-Tracking: vergleicht laufend gegen die beim Laden gesetzte Baseline
  const dirtyBaselineRef = useRef<string>("");
  const saveIdentityRef = useRef<string | null>(null);
  useEffect(() => {
    if (!open || !dirtyBaselineRef.current) return;
    const snap = JSON.stringify(form);
    setDirty(snap !== dirtyBaselineRef.current);
  }, [form, open]);

  // Entwurf laufend sichern (entprellt); bei unverändertem Stand Entwurf entfernen
  useEffect(() => {
    if (!open || !loadedIdRef.current || !dirtyBaselineRef.current) return;
    if (pendingFormRef.current) {
      // Effects run after commit: the loaded form is applied (possibly already
      // patched by location prices), so the guard must always be released here.
      // A strict identity check could stay stuck and silently disable saving.
      pendingFormRef.current = null;
      return;
    }
    const key = cmsDraftKey("inventory", loadedIdRef.current);
    if (JSON.stringify(form) === dirtyBaselineRef.current) {
      clearCmsDraft(key);
      return;
    }
    writeCmsDraft(key, form);
  }, [form, open]);

  // Beim Ausblenden des Tabs sofort sichern (Mobilgeräte verwerfen Hintergrund-Tabs ohne Vorwarnung)
  const formRef = useRef(form);
  formRef.current = form;
  useEffect(() => {
    if (!open) return;
    const flush = () => {
      if (!loadedIdRef.current || pendingFormRef.current) return;
      if (JSON.stringify(formRef.current) === dirtyBaselineRef.current) return;
      writeCmsDraft(cmsDraftKey("inventory", loadedIdRef.current), formRef.current);
    };
    const onVis = () => { if (document.visibilityState === "hidden") flush(); };
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("pagehide", flush);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("pagehide", flush);
    };
  }, [open]);

  const discardDraft = () => {
    const id = loadedIdRef.current ?? "__new__";
    clearCmsDraft(cmsDraftKey("inventory", id));
    const baseForm = initial ? fromRow(initial) : emptyForm();
    pendingFormRef.current = baseForm;
    setForm(baseForm);
    setRestoredAt(null);
  };

  const requestClose = async () => {
    if (!validateForm(form, true)) {
      const key = cmsDraftKey("inventory", loadedIdRef.current ?? "__new__");
      writeCmsDraft(key, form);
      if (JSON.stringify(readCmsDraft<FormState>(key)?.form) !== JSON.stringify(form)) {
        toast.error("Entwurf konnte nicht gesichert werden. Bitte das Fenster geöffnet lassen.");
        return;
      }
      toast.info("Unvollständiger Artikel als Entwurf auf diesem Gerät gesichert.");
      onOpenChange(false);
      return;
    }
    const blocked = dirty ? saveBlockReason() : null;
    if (blocked) { toast.error(blocked); return; }
    if (dirty && !autosaveReady) { setSaveQueued(true); return; }
    if (!await autosave.flush()) return;
    onOpenChange(false);
  };

  const autosaveReady = open && locationPricesLoaded && !!loadedIdRef.current && !pendingFormRef.current && !uploading && !aiLoading;
  /** Why saving is not possible right now; never let the save button fail silently. */
  const saveBlockReason = (): string | null => {
    if (uploading) return "Bilder werden noch hochgeladen. Bitte kurz warten und dann erneut speichern.";
    if (aiLoading) return "Der KI-Vorschlag läuft noch. Bitte kurz warten und dann erneut speichern.";
    if (locationPricesFailed) return "Standortpreise konnten nicht geladen werden. Bitte „Erneut laden“ wählen; deine Eingaben bleiben gesichert.";
    return null;
  };

  // A click while the form is still loading is remembered and completed once
  // loading has finished, instead of being dropped silently.
  const [saveQueued, setSaveQueued] = useState(false);
  const requestSave = async () => {
    if (!validateForm(form)) return;
    const blocked = saveBlockReason();
    if (blocked) { toast.error(blocked); return; }
    if (!autosaveReady) { setSaveQueued(true); return; }
    if (await autosave.flush()) onOpenChange(false);
  };



  // Auto-slug: solange nicht manuell überschrieben und noch keine ID existiert
  useEffect(() => {
    if (!initial && form.name && !form.slug) {
      setForm((f) => ({ ...f, slug: slugify(f.name) }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form.name]);

  // Bekannte Untertypen der aktuellen Hauptkategorie als Vorschlagsliste
  const { data: allProducts = [] } = useAdminManagedProducts();
  const subcategoryOptions = useMemo(() => {
    const set = new Set<string>();
    for (const p of allProducts) {
      if (form.category && p.category !== form.category) continue;
      const sub = resolveSubcategory(p);
      if (sub && sub !== p.category) set.add(sub);
    }
    return Array.from(set).sort();
  }, [allProducts, form.category]);

  const hasAnyRentware = Object.values(form.rentware_code).some((c) => c.trim());

  // Konsistenz-Check: wenn Rentware-Code irgendwo gesetzt, onRequest zwingend false + Text-Hinweis
  useEffect(() => {
    if (hasAnyRentware && form.on_request) {
      setForm((f) => ({ ...f, on_request: false }));
    }
  }, [hasAnyRentware, form.on_request]);

  const patch = (p: Partial<FormState>) => setForm((f) => ({ ...f, [Object.keys(p)[0]!]: Object.values(p)[0] as never, ...p }));

  async function runAI(field: "meta_description" | "detailed_description" | "faqs" | "local_content", location?: LocId) {
    setAiLoading(field + (location ?? ""));
    try {
      const { data, error } = await supabase.functions.invoke("admin-generate-product-content", {
        body: {
          field,
          location,
          product: {
            name: form.name,
            model_name: form.model_name || undefined,
            category: form.category,
            description: form.description || undefined,
            specifications: Object.fromEntries(form.specifications.filter((s) => s.key).map((s) => [s.key, s.value])),
            features: form.features,
            price_per_day: form.price_per_day || undefined,
            weight_kg: form.weight_kg ? Number(form.weight_kg) : undefined,
            drive_type: form.drive_type || undefined,
            rentware_code: form.rentware_code,
          },
        },
      });
      if (error) throw error;
      const val = (data as any)?.value;
      if (field === "meta_description") setForm((f) => ({ ...f, seo_meta_description: String(val) }));
      if (field === "detailed_description") setForm((f) => ({ ...f, detailed_description: String(val) }));
      if (field === "faqs" && Array.isArray(val)) setForm((f) => ({ ...f, seo_faqs: val as Faq[] }));
      if (field === "local_content" && location) {
        setForm((f) => ({ ...f, seo_local_content: { ...f.seo_local_content, [location]: String(val) } }));
      }
      toast.success("KI-Vorschlag übernommen");
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Fehler bei KI-Aufruf";
      toast.error(msg);
    } finally {
      setAiLoading(null);
    }
  }

  async function handleUpload(files: FileList | null) {
    if (!files?.length) return;
    setUploading(true);
    try {
      const uploaded: string[] = [];
      for (const file of Array.from(files)) {
        const rawExt = file.name.includes(".") ? file.name.split(".").pop()! : "";
        const ext = (rawExt || (file.type.split("/")[1] ?? "bin")).toLowerCase().replace(/[^a-z0-9]/g, "");
        const folder = form.slug || slugify(form.name) || "neu";
        // Hochladen in den öffentlichen Bucket `brand-assets` unter product-images/,
        // damit die URLs ohne Signierung im Frontend geladen werden können.
        const path = `product-images/${folder}/${crypto.randomUUID()}.${ext}`;
        const { error } = await supabase.storage.from("brand-assets").upload(path, file, {
          cacheControl: "3600",
          upsert: false,
          contentType: file.type || undefined,
        });
        if (error) throw error;
        const { data: pub } = supabase.storage.from("brand-assets").getPublicUrl(path);
        uploaded.push(pub.publicUrl);
      }
      setForm((f) => ({ ...f, images: [...f.images, ...uploaded] }));
      toast.success(`${uploaded.length} Bild(er) hochgeladen`);
    } catch (e) {
      const msg =
        e instanceof Error
          ? e.message
          : typeof e === "object" && e && "message" in e
          ? String((e as { message: unknown }).message)
          : "Upload fehlgeschlagen";
      toast.error(msg);
      console.error("[InventoryEditorDialog] upload error", e);
    } finally {
      setUploading(false);
    }
  }

  function validateForm(form: FormState, automatic = false): boolean {
    const deposit = form.deposit_amount?.trim() ? Number(form.deposit_amount.replace(",", ".")) : null;
    if (deposit != null && (!Number.isFinite(deposit) || deposit < 0)) { if (!automatic) { toast.error("Bitte eine gültige Kaution ab 0 € eingeben"); setTab("preise"); } return false; }
    if (!form.name.trim() || !form.slug.trim() || !form.category) {
      if (!automatic) { toast.error("Bitte Name, Slug und Kategorie ausfüllen"); setTab("basis"); }
      return false;
    }
    if (!form.available_locations.length) {
      if (!automatic) { toast.error("Bitte mindestens einen Standort auswählen"); setTab("basis"); }
      return false;
    }
    if (!form.main_category) {
      if (!automatic) { toast.error("Bitte Hauptkategorie (Event oder Bau) wählen"); setTab("basis"); }
      return false;
    }
    return true;
  }

  async function handleSave(form: FormState, automatic = false): Promise<boolean> {
    if (!validateForm(form, automatic)) return false;
    setSaving(true);
    try {
      const priceBaseline: FormState | undefined = (initial || saveIdentityRef.current) && dirtyBaselineRef.current
        ? JSON.parse(dirtyBaselineRef.current) as FormState : undefined;
      // Konsistenz-Check: bei gesetztem Rentware-Code "auf Anfrage"-Sätze aus Content strippen
      let detailedDesc = form.detailed_description;
      let metaDesc = form.seo_meta_description;
      if (hasAnyRentware) {
        const stripPatterns = [
          /Dieses Gerät disponieren wir ausschließlich auf Anfrage\.?/gi,
          /auf Anfrage\.?/gi,
        ];
        for (const p of stripPatterns) {
          detailedDesc = detailedDesc.replace(p, "").replace(/\s+/g, " ").trim();
          metaDesc = metaDesc.replace(p, "").replace(/\s+/g, " ").trim();
        }
      }

      const specsObj: Record<string, string> = {};
      for (const { key, value } of form.specifications) {
        if (key.trim()) specsObj[key.trim()] = value;
      }
      if (hasAnyRentware) delete specsObj["Verfügbarkeit"];

      const rentwareCode: Record<string, string> = {};
      for (const [k, v] of Object.entries(form.rentware_code)) if (v.trim()) rentwareCode[k] = v.trim();

      const quantities: Record<string, number> = {};
      for (const [k, v] of Object.entries(form.quantities)) if (v.trim()) quantities[k] = Number(v);
      const quantityNotes: Record<string, string> = {};
      for (const [k, v] of Object.entries(form.quantity_notes)) if (v.trim()) quantityNotes[k] = v.trim();

      const localContent: Record<string, string> = {};
      for (const [k, v] of Object.entries(form.seo_local_content)) if (v.trim()) localContent[k] = v.trim();

      const { data: { user } } = await supabase.auth.getUser();

      const payload = {
        slug: form.slug.trim(),
        name: form.name.trim(),
        model_name: form.model_name.trim() || null,
        description: form.description.trim() || null,
        detailed_description: detailedDesc || null,
        category: form.category,
        subcategory: form.subcategory.trim() || null,
        available_locations: form.available_locations,
        images: form.images,
        specifications: specsObj,
        spec_order: Object.keys(specsObj),
        features: form.features.filter((f) => f.trim()),
        tags: [],
        rental_notes: [],
        ...managedPricePatch(form, priceBaseline),
        min_rental_months: form.min_rental_months ? Number(form.min_rental_months) : null,
        deposit_amount: form.deposit_amount?.trim() ? Number(form.deposit_amount.replace(",", ".")) : null,
        weight_kg: form.weight_kg ? Number(form.weight_kg) : null,
        drive_type: form.drive_type.trim() || null,
        rentware_code: rentwareCode,
        stocked_locations: form.stocked_locations.filter((l) => form.available_locations.includes(l)),
        on_request: !hasAnyRentware && form.on_request,
        pdf_url: form.pdf_url.trim() || null,
        external_manual_url: form.external_manual_url.trim() || null,
        video_url: form.video_url.trim() || null,
        video_urls: [],
        sort_order: form.sort_order ? Number(form.sort_order) : null,
        seo_meta_description: metaDesc || null,
        seo_faqs: form.seo_faqs,
        seo_local_content: localContent,
        seo_use_case_bau: form.seo_use_case_bau.trim() || null,
        seo_use_case_event: form.seo_use_case_event.trim() || null,
        seo_use_case_privat: form.seo_use_case_privat.trim() || null,
        related_slugs: form.related_slugs,
        suggested_accessory_slugs: form.suggested_accessory_slugs,
        seo_draft_meta_description: form.seo_draft_meta_description || null,
        seo_draft_faqs: form.seo_draft_faqs,
        seo_draft_generated_at: form.seo_draft_generated_at,
        quantities,
        quantity_notes: quantityNotes,
        addon_options: serializeAddonOptions(form.addon_options, form.insurance_meta),
        main_category: form.main_category,
        offer_unit: form.offer_unit || null,
        offer_unit_price: form.offer_unit_price?.trim() ? Number(form.offer_unit_price.replace(",", ".")) : null,
        offer_vat_rate: form.offer_vat_rate,
        is_published: form.category === "gebuehren-personal" ? false : form.is_published,
        tracks_operating_hours: form.tracks_operating_hours,
        has_fuel_tank: form.has_fuel_tank,
        tracks_battery_level: form.tracks_battery_level,
        updated_by: user?.id ?? null,
      };

      // One stable identity and one transaction: retries cannot create duplicates
      // or leave article content committed while a location price failed.
      const productId = initial?.id ?? saveIdentityRef.current ?? crypto.randomUUID();
      saveIdentityRef.current = productId;
      const locationPrices: Record<string, unknown>[] = [];
      if (!form.prices_same_all_locations && form.available_locations.length) {
        for (const loc of form.available_locations) {
          const patch: Record<string, unknown> = changedPriceColumns(form.location_prices[loc], priceBaseline?.location_prices[loc]);
          if (!priceBaseline || JSON.stringify(form.location_tiers_manual[loc]) !== JSON.stringify(priceBaseline.location_tiers_manual[loc])) {
            patch.tier_prices_manual = form.location_tiers_manual[loc];
          }
          if (!Object.keys(patch).length) continue;
          locationPrices.push({ location: loc, ...patch });
        }
      }
      const { updated_by: _updatedBy, ...article } = payload;
      const { error } = await supabase.rpc("save_managed_article", {
        _id: productId,
        _article: JSON.parse(JSON.stringify(article)),
        _location_prices: JSON.parse(JSON.stringify(locationPrices)),
      });
      if (error) throw error;
      dirtyBaselineRef.current = JSON.stringify(form);
      if (loadedIdRef.current && JSON.stringify(formRef.current) === JSON.stringify(form)) clearCmsDraft(cmsDraftKey("inventory", loadedIdRef.current));
      setDirty(JSON.stringify(formRef.current) !== JSON.stringify(form));
      await onSaved();
      if (!automatic) { toast.success(initial ? "Artikel aktualisiert" : "Artikel angelegt"); onOpenChange(false); }
      return true;
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Speichern fehlgeschlagen");
      return false;
    } finally {
      setSaving(false);
    }
  }

  const autosave = useArticleAutosave({ value: form, baseline: dirtyBaselineRef.current,
    enabled: autosaveReady,
    save: (snapshot) => handleSave(snapshot, true) });
  useEffect(() => {
    if (!open) { setSaveQueued(false); return; }
    if (!saveQueued || !autosaveReady) return;
    setSaveQueued(false);
    void autosave.flush().then((ok) => { if (ok) onOpenChange(false); });
  });

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) requestClose(); else onOpenChange(true); }}>
      <DialogContent
        data-article-autosave
        className="max-w-4xl w-[calc(100vw-1.5rem)] sm:w-full max-h-[92vh] overflow-hidden flex flex-col p-4 sm:p-6"
        onPointerDownOutside={(e) => e.preventDefault()}
        onInteractOutside={(e) => e.preventDefault()}
      >

        <DialogHeader>
          <DialogTitle className="pr-8 text-base sm:text-lg">
            {initial ? `Artikel bearbeiten: ${initial.name}` : "Neuen Mietartikel anlegen"}
          </DialogTitle>
        </DialogHeader>

        {restoredAt && (
          <div className="flex flex-col gap-2 rounded-md border border-accent/40 bg-accent/10 px-3 py-2 text-sm sm:flex-row sm:items-center sm:justify-between">
            <span>
              Ungespeicherter Entwurf vom {new Date(restoredAt).toLocaleString("de-DE", { dateStyle: "short", timeStyle: "short" })} Uhr wiederhergestellt. Bitte prüfen und speichern.
            </span>
            <Button type="button" variant="outline" size="sm" onClick={discardDraft}>Entwurf verwerfen</Button>
          </div>
        )}

        <Tabs value={tab} onValueChange={setTab} className="flex-1 overflow-hidden flex flex-col">
          <TabsList className="grid grid-cols-3 sm:grid-cols-6 gap-1 h-auto w-full p-1">
            <TabsTrigger value="basis" className="text-xs sm:text-sm py-2">Basis</TabsTrigger>
            <TabsTrigger value="bilder" className="text-xs sm:text-sm py-2">Bilder</TabsTrigger>
            <TabsTrigger value="technik" className="text-xs sm:text-sm py-2">Technik</TabsTrigger>
            <TabsTrigger value="preise" className="text-xs sm:text-sm py-2">Preise</TabsTrigger>
            <TabsTrigger value="seo" className="text-xs sm:text-sm py-2">SEO</TabsTrigger>
            <TabsTrigger value="intern" className="text-xs sm:text-sm py-2">Intern</TabsTrigger>
          </TabsList>

          <div className="flex-1 overflow-y-auto pr-2 mt-4">
            <TabsContent value="basis" className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <Label>Name *</Label>
                  <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
                </div>
                <div>
                  <Label>Modell / Hersteller</Label>
                  <Input value={form.model_name} onChange={(e) => setForm({ ...form, model_name: e.target.value })} />
                </div>
                <div>
                  <Label>Slug (URL) *</Label>
                  <Input
                    value={form.slug}
                    onChange={(e) => setForm({ ...form, slug: slugifyTyping(e.target.value) })}
                    onBlur={(e) => setForm((f) => ({ ...f, slug: slugify(e.target.value) }))}
                  />
                </div>
                <div>
                  <Label>Hauptkategorie *</Label>
                  <Select
                    value={form.main_category || undefined}
                    onValueChange={(v) => setForm((f) => ({ ...f, main_category: v as "bau" | "event" }))}
                  >
                    <SelectTrigger aria-label="Hauptkategorie"><SelectValue placeholder="Event oder Bau wählen" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="event">Event</SelectItem>
                      <SelectItem value="bau">Bau</SelectItem>
                    </SelectContent>
                  </Select>
                  <p className="text-[11px] text-muted-foreground mt-1">Das Preisschema wird unter „Preise“ unabhängig gewählt.</p>
                </div>
                <div>
                  <Label>Kategorie *</Label>
                  <Select value={form.category} onValueChange={(v) => setForm({ ...form, category: v, ...(v === "gebuehren-personal" ? { offer_unit: "pauschal", is_published: false, main_category: "bau", available_locations: ["krefeld", "bonn", "muelheim"] } : {}) })}>
                    <SelectTrigger><SelectValue placeholder="Kategorie wählen" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="gebuehren-personal">Gebühren & Personal (intern)</SelectItem>
                      {productCategories.filter((c) => c.id !== "alle").map((c) => (
                        <SelectItem key={c.id} value={c.id}>{c.title}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div>
                <Label>Filter-Zugehörigkeit (Untertyp) *</Label>
                <Input
                  list="subcategory-options"
                  placeholder="z. B. minibagger, tiefloeffel, zelt …"
                  value={form.subcategory}
                  onChange={(e) => setForm({ ...form, subcategory: e.target.value.toLowerCase().trim() })}
                />
                <datalist id="subcategory-options">
                  {subcategoryOptions.map((s) => <option key={s} value={s} />)}
                </datalist>
                <p className="text-xs text-muted-foreground mt-1">
                  Steuert, unter welchem Filter der Artikel in seiner Kategorie erscheint (z. B. „Anbaugeräte“ →
                  <span className="font-mono"> tiefloeffel</span>). Leer lassen = Artikel taucht nur ohne Filter auf.
                </p>
              </div>
              <div>
                <Label>Kurzbeschreibung</Label>
                <Textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
              </div>
              <div>
                <Label>Verfügbare Standorte *</Label>
                <div className="flex flex-wrap gap-x-4 gap-y-2 mt-2">
                  {LOCATIONS.map((loc) => (
                    <label key={loc.id} className="flex items-center gap-2">
                      <Checkbox
                        checked={form.available_locations.includes(loc.id)}
                        onCheckedChange={(v) => {
                          setForm((f) => ({
                            ...f,
                            available_locations: v
                              ? [...f.available_locations, loc.id]
                              : f.available_locations.filter((l) => l !== loc.id),
                          }));
                        }}
                      />
                      {loc.label}
                    </label>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <Label>Sortierung (kleiner = früher; einfacher über „Reihenfolge festlegen“)</Label>
                  <Input type="number" value={form.sort_order} onChange={(e) => setForm({ ...form, sort_order: e.target.value })} />
                </div>
                <div className="flex items-end gap-2">
                  <Checkbox id="pub" disabled={form.category === "gebuehren-personal"} checked={form.is_published} onCheckedChange={(v) => setForm({ ...form, is_published: !!v })} />
                  <Label htmlFor="pub">Auf der Website veröffentlichen</Label>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div><Label>Abrechnung</Label><Select value={form.offer_unit || "rental"} onValueChange={v => setForm({ ...form, offer_unit: v === "rental" ? "" : v })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="rental">Mietzeitraum / Staffel</SelectItem><SelectItem value="stunden">Stunden (ohne Zeitraum)</SelectItem><SelectItem value="stueck">Stück (ohne Zeitraum)</SelectItem><SelectItem value="pauschal">Pauschale (ohne Zeitraum)</SelectItem></SelectContent></Select></div>
                <div><Label>Fester Einzelpreis netto (€)</Label><Input type="number" min={0} step="0.01" value={form.offer_unit_price} onChange={e => setForm({ ...form, offer_unit_price: e.target.value })} disabled={!form.offer_unit} /></div>
                <div><Label>Mehrwertsteuer</Label><Select value={String(form.offer_vat_rate)} onValueChange={v => setForm({ ...form, offer_vat_rate: Number(v) })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="19">19 % – Leistung</SelectItem><SelectItem value="0">0 % – echter Schadensersatz</SelectItem></SelectContent></Select></div>
              </div>
            </TabsContent>

            <TabsContent value="bilder" className="space-y-4">
              <div className="flex items-center gap-3">
                <Button asChild variant="outline" disabled={uploading}>
                  <label>
                    {uploading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Upload className="h-4 w-4 mr-2" />}
                    Bilder hochladen
                    <input type="file" multiple accept="image/*" className="hidden" onChange={(e) => handleUpload(e.target.files)} />
                  </label>
                </Button>
                <span className="text-sm text-muted-foreground">{form.images.length} Bild(er)</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {form.images.map((url, i) => (
                  <div key={url} className="relative border rounded overflow-hidden group">
                    <img src={url} className="w-full h-32 object-cover" alt="" />
                    <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 flex flex-col items-center justify-center gap-1 transition">
                      <Button size="sm" variant="destructive" onClick={() => setForm((f) => ({ ...f, images: f.images.filter((_, j) => j !== i) }))}>
                        <Trash2 className="h-3 w-3" />
                      </Button>
                      {i > 0 && (
                        <Button size="sm" variant="secondary" onClick={() => setForm((f) => {
                          const imgs = [...f.images];
                          [imgs[i - 1], imgs[i]] = [imgs[i], imgs[i - 1]];
                          return { ...f, images: imgs };
                        })}>← vor</Button>
                      )}
                    </div>
                    {i === 0 && <Badge className="absolute top-1 left-1">Titelbild</Badge>}
                  </div>
                ))}
              </div>
            </TabsContent>

            <TabsContent value="technik" className="space-y-4">
              <div className="rounded-lg border border-border p-3 space-y-3">
                <Label>Messwerte in Übergabe-/Rückgabeprotokollen</Label>
                <div className="flex items-start gap-2">
                  <Checkbox id="tracks-hours" checked={form.tracks_operating_hours} onCheckedChange={(v) => setForm((f) => ({ ...f, tracks_operating_hours: v === true }))} />
                  <Label htmlFor="tracks-hours" className="font-normal">Betriebsstunden in Übergabe-/Rückgabeprotokollen erfassen <span className="block text-xs text-muted-foreground">Für Maschinen mit Stundenzähler (Bagger, Aggregate, Rüttelplatten …). Bei z. B. Soundanlagen aus lassen.</span></Label>
                </div>
                <div className="flex items-start gap-2">
                  <Checkbox id="fuel-tank" checked={form.has_fuel_tank} onCheckedChange={(v) => setForm((f) => ({ ...f, has_fuel_tank: v === true }))} />
                  <Label htmlFor="fuel-tank" className="font-normal">Hat einen Tank – Tankfüllstand abfragen</Label>
                </div>
                <div className="flex items-start gap-2">
                  <Checkbox id="battery-level" checked={form.tracks_battery_level} onCheckedChange={(v) => setForm((f) => ({ ...f, tracks_battery_level: v === true }))} />
                  <Label htmlFor="battery-level" className="font-normal">Hat einen Akku – Akkufüllstand abfragen</Label>
                </div>
                {initial?.id && form.tracks_operating_hours && <OperatingHoursPanel productId={initial.id} />}
              </div>
              <div>
                <div className="flex items-center justify-between mb-2">
                  <Label>Technische Daten</Label>
                  <Button size="sm" variant="outline" onClick={() => setForm((f) => ({ ...f, specifications: [...f.specifications, { key: "", value: "" }] }))}>
                    <Plus className="h-4 w-4 mr-1" /> Zeile
                  </Button>
                </div>
                <SortableRows
                  items={form.specifications}
                  onReorder={(next) => setForm((f) => ({ ...f, specifications: next }))}
                  renderRow={(s, i) => (
                    <>
                      <Input placeholder="Bezeichnung" value={s.key} onChange={(e) => setForm((f) => {
                        const arr = [...f.specifications]; arr[i] = { ...arr[i], key: e.target.value }; return { ...f, specifications: arr };
                      })} />
                      <Input placeholder="Wert" value={s.value} onChange={(e) => setForm((f) => {
                        const arr = [...f.specifications]; arr[i] = { ...arr[i], value: e.target.value }; return { ...f, specifications: arr };
                      })} />
                      <Button size="icon" variant="ghost" aria-label="Zeile entfernen" onClick={() => setForm((f) => ({ ...f, specifications: f.specifications.filter((_, j) => j !== i) }))}><X className="h-4 w-4" /></Button>
                    </>
                  )}
                />
              </div>
              <div>
                <div className="flex items-center justify-between mb-2">
                  <Label>Features (Aufzählungspunkte)</Label>
                  <Button size="sm" variant="outline" onClick={() => setForm((f) => ({ ...f, features: [...f.features, ""] }))}>
                    <Plus className="h-4 w-4 mr-1" /> Feature
                  </Button>
                </div>
                <div className="space-y-2">
                  {form.features.map((feat, i) => (
                    <div key={i} className="flex gap-2">
                      <Input value={feat} onChange={(e) => setForm((f) => { const arr = [...f.features]; arr[i] = e.target.value; return { ...f, features: arr }; })} />
                      <Button size="icon" variant="ghost" onClick={() => setForm((f) => ({ ...f, features: f.features.filter((_, j) => j !== i) }))}><X className="h-4 w-4" /></Button>
                    </div>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div><Label>Gewicht (kg)</Label><Input type="number" value={form.weight_kg} onChange={(e) => setForm({ ...form, weight_kg: e.target.value })} /></div>
                <div><Label>Antriebsart</Label><Input placeholder="diesel/elektro/…" value={form.drive_type} onChange={(e) => setForm({ ...form, drive_type: e.target.value })} /></div>
                <div><Label>PDF-Handbuch URL</Label><Input value={form.pdf_url} onChange={(e) => setForm({ ...form, pdf_url: e.target.value })} /></div>
              </div>
            </TabsContent>

            <TabsContent value="preise" className="space-y-4">
              <div><Label htmlFor="article-deposit">Kaution je Artikel / Set (€)</Label><Input id="article-deposit" type="number" min="0" step="0.01" value={form.deposit_amount ?? ""} onChange={e => setForm({ ...form, deposit_amount: e.target.value })} /><p className="mt-1 text-xs text-muted-foreground">Ohne Umsatzsteuer. Leer = individuell im Angebot ermitteln; 0 = keine Kaution.</p></div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <Label>Preisschema</Label>
                  <Select value={form.pricing_scheme} onValueChange={(v) => setForm({ ...form, pricing_scheme: v as PricingScheme })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="bau">Preis-Bau (je Miettag, gestaffelt)</SelectItem>
                      <SelectItem value="event">Preis-Event (Kalendertage)</SelectItem>
                      <SelectItem value="woche">Preis-Woche (je angefangener Woche)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <p className="text-xs text-muted-foreground sm:self-end">Alle Preise netto. Nur die Zahl eingeben, z. B. <span className="font-mono">89,00</span>.</p>
              </div>
              <div className="flex items-center gap-2">
                <Checkbox
                  id="same-prices"
                  checked={form.prices_same_all_locations}
                  onCheckedChange={(v) => setForm((f) => {
                    const same = !!v;
                    if (same) return { ...f, prices_same_all_locations: true };
                    const lp = { ...f.location_prices };
                    for (const loc of f.available_locations) {
                      const empty = Object.values(lp[loc]).every((x) => !x);
                      if (empty) lp[loc] = { ...f.prices };
                    }
                    return { ...f, prices_same_all_locations: false, location_prices: lp };
                  })}
                />
                <Label htmlFor="same-prices">Preis an allen Standorten gleich</Label>
              </div>
              {form.prices_same_all_locations ? (
                <ManagedPriceFields
                  scheme={form.pricing_scheme}
                  value={form.prices}
                  idPrefix="all"
                  manualTiers={form.tier_prices_manual}
                  onRecalcTiers={() => setForm((f) => ({ ...f, prices: recalcBauTiers(f.prices), tier_prices_manual: [] }))}
                  onChange={(next) => setForm((f) => {
                    const r = applyBauTierAutofill(f.pricing_scheme, f.prices, next, f.tier_prices_manual);
                    return { ...f, prices: r.set, tier_prices_manual: r.manual };
                  })}
                />
              ) : (
                <div className="space-y-4">
                  <div className="rounded-lg border border-border p-3">
                    <div className="text-sm font-medium mb-2">Grundpreis (Webseite & Angebots-Editor)</div>
                    <ManagedPriceFields
                      scheme={form.pricing_scheme}
                      value={form.prices}
                      idPrefix="all"
                      manualTiers={form.tier_prices_manual}
                      onRecalcTiers={() => setForm((f) => ({ ...f, prices: recalcBauTiers(f.prices), tier_prices_manual: [] }))}
                      onChange={(next) => setForm((f) => {
                        const r = applyBauTierAutofill(f.pricing_scheme, f.prices, next, f.tier_prices_manual);
                        return { ...f, prices: r.set, tier_prices_manual: r.manual };
                      })}
                    />
                  </div>
                  {LOCATIONS.filter((l) => form.available_locations.includes(l.id)).map((loc) => (
                    <div key={loc.id} className="rounded-lg border border-border p-3">
                      <div className="text-sm font-medium mb-2">{loc.label}</div>
                      <ManagedPriceFields
                        scheme={form.pricing_scheme}
                        value={form.location_prices[loc.id]}
                        idPrefix={loc.id}
                        manualTiers={form.location_tiers_manual[loc.id]}
                        onRecalcTiers={() => setForm((f) => ({
                          ...f,
                          location_prices: { ...f.location_prices, [loc.id]: recalcBauTiers(f.location_prices[loc.id]) },
                          location_tiers_manual: { ...f.location_tiers_manual, [loc.id]: [] },
                        }))}
                        onChange={(next) => setForm((f) => {
                          const r = applyBauTierAutofill(f.pricing_scheme, f.location_prices[loc.id], next, f.location_tiers_manual[loc.id]);
                          return {
                            ...f,
                            location_prices: { ...f.location_prices, [loc.id]: r.set },
                            location_tiers_manual: { ...f.location_tiers_manual, [loc.id]: r.manual },
                          };
                        })}
                      />
                    </div>
                  ))}
                  {!form.available_locations.length && <p className="text-sm text-muted-foreground">Bitte zuerst Standorte im Basis-Tab wählen.</p>}
                </div>
              )}
              <div className="rounded-lg border border-border p-3">
                <div className="text-sm font-medium mb-2">Versicherungen</div>
                <InsuranceTiersEditor
                  options={form.addon_options}
                  meta={form.insurance_meta}
                  onChange={(options, meta) => setForm((f) => ({ ...f, addon_options: options, insurance_meta: meta }))}
                />
              </div>
              <div>
                <Label>Rentware-Codes je Standort</Label>
                <p className="text-xs text-muted-foreground mb-2">Sobald ein Code eingetragen ist, wird der Artikel dort direkt buchbar. „Auf Anfrage"-Texte werden beim Speichern automatisch entfernt.</p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {LOCATIONS.map((loc) => (
                    <div key={loc.id}>
                      <Label className="text-xs">{loc.label}</Label>
                      <Input value={form.rentware_code[loc.id]} onChange={(e) => setForm((f) => ({ ...f, rentware_code: { ...f.rentware_code, [loc.id]: e.target.value } }))} />
                    </div>
                  ))}
                </div>
              </div>
              <div>
                <Label>Bestand je Standort</Label>
                <p className="text-xs text-muted-foreground mb-2">Steuert den Verfügbarkeitshinweis auf der Website – unabhängig vom Rentware-Code.</p>
                <div className="space-y-2">
                  {LOCATIONS.filter((loc) => form.available_locations.includes(loc.id)).map((loc) => {
                    const stocked = form.stocked_locations.includes(loc.id);
                    const set = (v: boolean) => setForm((f) => ({
                      ...f,
                      stocked_locations: v ? Array.from(new Set([...f.stocked_locations, loc.id])) : f.stocked_locations.filter((l) => l !== loc.id),
                    }));
                    return (
                      <div key={loc.id} className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-3">
                        <span className="text-sm sm:w-40 shrink-0">{loc.label}</span>
                        <div className="inline-flex flex-wrap rounded-md border border-border p-0.5" role="radiogroup" aria-label={`Bestand ${loc.label}`}>
                          <Button type="button" size="sm" variant={stocked ? "default" : "ghost"} role="radio" aria-checked={stocked} onClick={() => set(true)}>Am Standort vorhanden</Button>
                          <Button type="button" size="sm" variant={!stocked ? "default" : "ghost"} role="radio" aria-checked={!stocked} onClick={() => set(false)}>Auf Anfrage von anderem Standort</Button>
                        </div>
                      </div>
                    );
                  })}
                  {form.available_locations.length === 0 && <p className="text-xs text-muted-foreground">Erst Standorte auswählen.</p>}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Checkbox id="req" checked={form.on_request} disabled={hasAnyRentware} onCheckedChange={(v) => setForm({ ...form, on_request: !!v })} />
                <Label htmlFor="req">Nur auf Anfrage buchbar {hasAnyRentware && <span className="text-xs text-muted-foreground">(deaktiviert, weil Rentware-Code gesetzt)</span>}</Label>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div><Label>Mindestmietdauer (Monate)</Label><Input type="number" value={form.min_rental_months} onChange={(e) => setForm({ ...form, min_rental_months: e.target.value })} /></div>
                <div><Label>Video-URL</Label><Input value={form.video_url} onChange={(e) => setForm({ ...form, video_url: e.target.value })} /></div>
              </div>
              <div id="cms-addon-options" className="scroll-mt-4 rounded-lg border border-border p-3">
                <AddonOptionsEditor
                  value={form.addon_options}
                  onChange={(next) => setForm((f) => ({ ...f, addon_options: next }))}
                />
              </div>
            </TabsContent>

            <TabsContent value="seo" className="space-y-6">
              {(form.seo_draft_meta_description.trim() || form.seo_draft_faqs.length > 0) && (
                <div className="rounded-lg border border-amber-500/50 bg-amber-50 dark:bg-amber-950/20 p-4">
                  <div className="flex items-center justify-between mb-2">
                    <div>
                      <div className="font-semibold text-amber-900 dark:text-amber-200 flex items-center gap-2">
                        <Sparkles className="h-4 w-4" /> KI-Entwurf vorhanden
                      </div>
                      {form.seo_draft_generated_at && (
                        <div className="text-xs text-amber-800 dark:text-amber-300 mt-0.5">
                          Generiert am {new Date(form.seo_draft_generated_at).toLocaleString("de-DE")}
                        </div>
                      )}
                    </div>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="default"
                        onClick={() => {
                          if (!window.confirm("Entwurf übernehmen? Die vorhandenen Live-Felder (Meta-Description und FAQs) werden überschrieben.")) return;
                          setForm((f) => ({
                            ...f,
                            seo_meta_description: f.seo_draft_meta_description || f.seo_meta_description,
                            seo_faqs: f.seo_draft_faqs.length > 0 ? f.seo_draft_faqs : f.seo_faqs,
                            seo_draft_meta_description: "",
                            seo_draft_faqs: [],
                            seo_draft_generated_at: null,
                          }));
                          toast.success("Entwurf übernommen – bitte speichern, um live zu schalten");
                        }}
                      >
                        Entwurf übernehmen
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          if (!window.confirm("Entwurf verwerfen? Die generierten Vorschläge gehen verloren.")) return;
                          setForm((f) => ({
                            ...f,
                            seo_draft_meta_description: "",
                            seo_draft_faqs: [],
                            seo_draft_generated_at: null,
                          }));
                          toast.success("Entwurf verworfen – bitte speichern");
                        }}
                      >
                        Verwerfen
                      </Button>
                    </div>
                  </div>
                  {form.seo_draft_meta_description.trim() && (
                    <div className="mt-3">
                      <div className="text-xs font-medium text-amber-900 dark:text-amber-200 mb-1">Meta-Description (Entwurf)</div>
                      <div className="text-sm bg-background/60 rounded border border-amber-200 p-2 whitespace-pre-wrap">{form.seo_draft_meta_description}</div>
                    </div>
                  )}
                  {form.seo_draft_faqs.length > 0 && (
                    <div className="mt-3">
                      <div className="text-xs font-medium text-amber-900 dark:text-amber-200 mb-1">FAQs (Entwurf, {form.seo_draft_faqs.length})</div>
                      <div className="space-y-1">
                        {form.seo_draft_faqs.map((f, i) => (
                          <details key={i} className="text-sm bg-background/60 rounded border border-amber-200 p-2">
                            <summary className="cursor-pointer font-medium">{f.question}</summary>
                            <div className="mt-1 text-muted-foreground whitespace-pre-wrap">{f.answer}</div>
                          </details>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <Label>Meta-Description</Label>
                  <Button size="sm" variant="outline" disabled={aiLoading === "meta_description"} onClick={() => runAI("meta_description")}>
                    {aiLoading === "meta_description" ? <Loader2 className="h-3 w-3 mr-1 animate-spin" /> : <Sparkles className="h-3 w-3 mr-1" />} KI generieren
                  </Button>
                </div>
                <Textarea rows={2} value={form.seo_meta_description} onChange={(e) => setForm({ ...form, seo_meta_description: e.target.value })} />
                <div className="text-xs text-muted-foreground mt-1">{form.seo_meta_description.length}/155 Zeichen</div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <Label>Ausführliche Beschreibung</Label>
                  <Button size="sm" variant="outline" disabled={aiLoading === "detailed_description"} onClick={() => runAI("detailed_description")}>
                    {aiLoading === "detailed_description" ? <Loader2 className="h-3 w-3 mr-1 animate-spin" /> : <Sparkles className="h-3 w-3 mr-1" />} KI generieren
                  </Button>
                </div>
                <Textarea rows={8} value={form.detailed_description} onChange={(e) => setForm({ ...form, detailed_description: e.target.value })} />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <Label>FAQs</Label>
                  <div className="flex gap-2">
                    <Button size="sm" variant="outline" disabled={aiLoading === "faqs"} onClick={() => runAI("faqs")}>
                      {aiLoading === "faqs" ? <Loader2 className="h-3 w-3 mr-1 animate-spin" /> : <Sparkles className="h-3 w-3 mr-1" />} KI generieren
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => setForm((f) => ({ ...f, seo_faqs: [...f.seo_faqs, { question: "", answer: "" }] }))}>
                      <Plus className="h-3 w-3 mr-1" /> FAQ
                    </Button>
                  </div>
                </div>
                <div className="space-y-3">
                  {form.seo_faqs.map((faq, i) => (
                    <div key={i} className="border rounded p-3 space-y-2">
                      <div className="flex justify-between items-start gap-2">
                        <Input placeholder="Frage" value={faq.question} onChange={(e) => setForm((f) => { const arr = [...f.seo_faqs]; arr[i] = { ...arr[i], question: e.target.value }; return { ...f, seo_faqs: arr }; })} />
                        <Button size="icon" variant="ghost" onClick={() => setForm((f) => ({ ...f, seo_faqs: f.seo_faqs.filter((_, j) => j !== i) }))}><X className="h-4 w-4" /></Button>
                      </div>
                      <Textarea rows={2} placeholder="Antwort" value={faq.answer} onChange={(e) => setForm((f) => { const arr = [...f.seo_faqs]; arr[i] = { ...arr[i], answer: e.target.value }; return { ...f, seo_faqs: arr }; })} />
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-3">
                <div>
                  <Label>Einsatzbereiche (Block „Wofür … mieten?" auf der Artikelseite)</Label>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Leer lassen = es greift der allgemeine Kategorie-Text. Sobald hier etwas steht, wird dieser Text angezeigt.
                  </p>
                </div>
                <div>
                  <Label className="text-xs" htmlFor="uc-bau">Bau &amp; Handwerk</Label>
                  <Textarea id="uc-bau" rows={2} value={form.seo_use_case_bau} onChange={(e) => setForm({ ...form, seo_use_case_bau: e.target.value })} />
                </div>
                <div>
                  <Label className="text-xs" htmlFor="uc-event">Event &amp; Veranstaltung</Label>
                  <Textarea id="uc-event" rows={2} value={form.seo_use_case_event} onChange={(e) => setForm({ ...form, seo_use_case_event: e.target.value })} />
                </div>
                <div>
                  <Label className="text-xs" htmlFor="uc-privat">Privat</Label>
                  <Textarea id="uc-privat" rows={2} value={form.seo_use_case_privat} onChange={(e) => setForm({ ...form, seo_use_case_privat: e.target.value })} />
                </div>
              </div>

              <div>
                <Label>Empfohlenes Zubehör / ähnliche Artikel</Label>
                <p className="text-xs text-muted-foreground mt-0.5 mb-2">
                  Auswahl überschreibt die automatische Vorschlagsliste auf der Artikelseite (max. 8, Reihenfolge = Auswahlreihenfolge).
                </p>
                {form.related_slugs.length > 0 && (
                  <div className="flex flex-wrap gap-2 mb-2">
                    {form.related_slugs.map((slug) => {
                      const p = allProducts.find((x) => x.slug === slug);
                      return (
                        <span key={slug} className="inline-flex items-center gap-1 rounded-full border border-border bg-muted px-2 py-1 text-xs">
                          {p?.name ?? slug}
                          <button
                            type="button"
                            onClick={() => setForm((f) => ({ ...f, related_slugs: f.related_slugs.filter((s) => s !== slug) }))}
                            aria-label={`${p?.name ?? slug} entfernen`}
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </span>
                      );
                    })}
                  </div>
                )}
                <select
                  className="w-full h-10 rounded-md border border-input bg-background px-3 text-sm"
                  value=""
                  disabled={form.related_slugs.length >= 8}
                  onChange={(e) => {
                    const slug = e.target.value;
                    if (!slug) return;
                    setForm((f) => (f.related_slugs.includes(slug) ? f : { ...f, related_slugs: [...f.related_slugs, slug] }));
                  }}
                >
                  <option value="">{form.related_slugs.length >= 8 ? "Maximum erreicht (8)" : "Artikel hinzufügen …"}</option>
                  {allProducts
                    .filter((p) => p.slug !== form.slug && !form.related_slugs.includes(p.slug))
                    .slice()
                    .sort((a, b) => a.name.localeCompare(b.name))
                    .map((p) => (
                      <option key={p.slug} value={p.slug}>{p.name}</option>
                    ))}
                </select>
              </div>

              <div>
                <Label>Passende Zusatzartikel (Vorschläge im Anfrageformular)</Label>
                <p className="text-xs text-muted-foreground mt-0.5 mb-2">
                  Diese Artikel werden Kunden im Anfrageformular als „Passende Zusatzartikel" vorgeschlagen (max. 8). Nur eintragen, wenn die Zuordnung fachlich passt.
                </p>
                {form.suggested_accessory_slugs.length > 0 && (
                  <div className="flex flex-wrap gap-2 mb-2">
                    {form.suggested_accessory_slugs.map((slug) => {
                      const p = allProducts.find((x) => x.slug === slug);
                      return (
                        <span key={slug} className="inline-flex items-center gap-1 rounded-full border border-border bg-muted px-2 py-1 text-xs">
                          {p?.name ?? slug}
                          <button
                            type="button"
                            onClick={() => setForm((f) => ({ ...f, suggested_accessory_slugs: f.suggested_accessory_slugs.filter((s) => s !== slug) }))}
                            aria-label={`${p?.name ?? slug} entfernen`}
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </span>
                      );
                    })}
                  </div>
                )}
                <select
                  className="w-full h-10 rounded-md border border-input bg-background px-3 text-sm"
                  value=""
                  disabled={form.suggested_accessory_slugs.length >= 8}
                  onChange={(e) => {
                    const slug = e.target.value;
                    if (!slug) return;
                    setForm((f) => (f.suggested_accessory_slugs.includes(slug) ? f : { ...f, suggested_accessory_slugs: [...f.suggested_accessory_slugs, slug] }));
                  }}
                >
                  <option value="">{form.suggested_accessory_slugs.length >= 8 ? "Maximum erreicht (8)" : "Zusatzartikel hinzufügen …"}</option>
                  {allProducts
                    .filter((p) => p.slug !== form.slug && !form.suggested_accessory_slugs.includes(p.slug))
                    .slice()
                    .sort((a, b) => a.name.localeCompare(b.name))
                    .map((p) => (
                      <option key={p.slug} value={p.slug}>{p.name}</option>
                    ))}
                </select>
              </div>

              <div>
                <Label>Lokaler SEO-Content je Standort</Label>
                <div className="space-y-3 mt-2">
                  {LOCATIONS.filter((l) => form.available_locations.includes(l.id)).map((loc) => (
                    <div key={loc.id} className="border rounded p-3">
                      <div className="flex items-center justify-between mb-2">
                        <span className="font-medium text-sm">{loc.label}</span>
                        <Button size="sm" variant="outline" disabled={aiLoading === "local_content" + loc.id} onClick={() => runAI("local_content", loc.id)}>
                          {aiLoading === "local_content" + loc.id ? <Loader2 className="h-3 w-3 mr-1 animate-spin" /> : <Sparkles className="h-3 w-3 mr-1" />} KI generieren
                        </Button>
                      </div>
                      <Textarea rows={3} value={form.seo_local_content[loc.id]} onChange={(e) => setForm((f) => ({ ...f, seo_local_content: { ...f.seo_local_content, [loc.id]: e.target.value } }))} />
                    </div>
                  ))}
                  {!form.available_locations.length && <p className="text-sm text-muted-foreground">Bitte zuerst Standorte im Basis-Tab wählen.</p>}
                </div>
              </div>
            </TabsContent>

            <TabsContent value="intern" className="space-y-4">
              <div className="rounded border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
                🔒 Diese Felder sind <strong>nur intern</strong> sichtbar und werden niemals ans Frontend ausgeliefert. Sie dienen ausschließlich der internen Bestandsführung.
              </div>
              <div className="rounded border bg-muted/40 p-3 text-sm">
                {hasInstances ? (
                  <>Verfügbarkeit kommt aus den <strong>Einzelgeräten</strong>: Krefeld (inkl. Mülheim an der Ruhr) {instanceCounts!.krefeld}, Bonn {instanceCounts!.bonn}. Die Mengenfelder werden für diesen Artikel nicht verwendet.</>
                ) : (
                  <>Für diesen Artikel sind keine Einzelgeräte angelegt. Verfügbarkeit kommt aus der <strong>Menge</strong> je Standort; Mülheim an der Ruhr zählt zu Krefeld. Ohne Menge prüft das System keine Verfügbarkeit.</>
                )}
              </div>
              <div className="space-y-3">
                {LOCATIONS.map((loc) => (
                  <div key={loc.id} className="border rounded p-3">
                    <div className="font-medium mb-2">{loc.label}{loc.id === "muelheim" ? " (zählt zu Krefeld)" : ""}</div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <div>
                        <Label className="text-xs">Menge</Label>
                        <Input type="number" disabled={hasInstances} value={form.quantities[loc.id]} onChange={(e) => setForm((f) => ({ ...f, quantities: { ...f.quantities, [loc.id]: e.target.value } }))} />
                      </div>
                      <div className="col-span-3">
                        <Label className="text-xs">Interne Notiz</Label>
                        <Input value={form.quantity_notes[loc.id]} onChange={(e) => setForm((f) => ({ ...f, quantity_notes: { ...f.quantity_notes, [loc.id]: e.target.value } }))} />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              <p className="text-xs text-muted-foreground">Leere Felder werden nicht in der DB gespeichert und lassen bestehende Artikel unberührt.</p>
            </TabsContent>
          </div>
        </Tabs>

        <DialogFooter>
          <span role="status" className="text-xs text-muted-foreground self-center">{saving ? "Wird gespeichert …" : dirty ? "Eingaben gesichert · Speicherung ausstehend" : "Gespeichert"}</span>
          {locationPricesFailed && <Button variant="outline" onClick={() => setLocationPricesAttempt((n) => n + 1)}>Erneut laden</Button>}
          <Button variant="outline" onClick={requestClose} disabled={saving}>Schließen</Button>
          <Button onClick={requestSave} disabled={saving || saveQueued}>
            {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
            {initial ? "Speichern" : "Anlegen"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
