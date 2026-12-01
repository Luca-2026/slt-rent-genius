/**
 * Editor für Verkaufsartikel (Neu- und Gebrauchtartikel) im Verkaufs-CMS.
 * Pflegt Stammdaten, Preise, Bilder, technische Daten sowie SEO-Inhalte
 * (mit optionaler KI-Unterstützung über das Lovable AI Gateway).
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { SortableRows } from "./SortableRows";
import { orderSpecs } from "@/lib/specOrder";
import { Sparkles, Loader2, Trash2, Plus, Upload, ImageOff } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { cmsDraftKey, clearCmsDraft, readCmsDraft, writeCmsDraft } from "@/lib/cmsDraftStorage";
import { useStaffAccess } from "@/hooks/useStaffAccess";
import { supabase } from "@/integrations/supabase/client";
import type { NewMachineRow, SalesArticleKind, UsedMachineRow } from "@/hooks/useSalesCatalog";
import { grossToNet, invalidateSalesCatalog } from "@/hooks/useSalesCatalog";
import { DEFAULT_OVERHEAD_PERCENT, minimumPrice } from "@/lib/salesPricing";
import { useArticleAutosave } from "@/hooks/useArticleAutosave";
import { salesArticleValidation } from "@/lib/salesArticleEditing";

interface Props {
  open: boolean;
  kind: SalesArticleKind;
  row: NewMachineRow | UsedMachineRow | null;
  copyFrom?: NewMachineRow | UsedMachineRow | null;
  copySourceId?: string;
  readOnly?: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved: () => void;
}

const USED_STATUS = [
  { value: "available", label: "Verfügbar" },
  { value: "reserved", label: "Reserviert" },
  { value: "sold", label: "Verkauft" },
  { value: "hidden", label: "Ausgeblendet" },
];

const LOCATIONS = [
  { id: "krefeld", label: "Krefeld" },
  { id: "bonn", label: "Bonn" },
  { id: "muelheim", label: "Mülheim an der Ruhr" },
];

const slugify = (v: string) =>
  v
    .toLowerCase()
    .replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 90);

type Faq = { q: string; a: string };

interface FormState {
  slug: string;
  brand: string;
  model: string;
  name: string;
  category: string;
  article_number: string;
  short_description: string;
  description: string;
  price: string;
  compare_at_price: string;
  price_on_request: boolean;
  vat_rate: string;
  is_active: boolean;
  is_featured: boolean;
  sort_order: string;
  status: string;
  year: string;
  hours: string;
  location: string;
  showroom_locations: string[];
  images: string[];
  specifications: { key: string; value: string }[];
  highlights: string[];
  faqs: Faq[];
  seo_title: string;
  seo_description: string;
}

const emptyForm: FormState = {
  slug: "", brand: "", model: "", name: "", category: "", article_number: "",
  short_description: "", description: "", price: "", compare_at_price: "",
  price_on_request: false, vat_rate: "19", is_active: true, is_featured: false,
  sort_order: "0", status: "available", year: "", hours: "", location: "krefeld",
  showroom_locations: [], images: [], specifications: [], highlights: [], faqs: [],
  seo_title: "", seo_description: "",
};

function toSpecList(raw: unknown): { key: string; value: string }[] {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return [];
  return Object.entries(raw as Record<string, unknown>).map(([key, value]) => ({ key, value: String(value ?? "") }));
}

function fromSpecList(list: { key: string; value: string }[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const { key, value } of list) if (key.trim()) out[key.trim()] = value;
  return out;
}

function toFaqList(raw: unknown): Faq[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((f) => {
      const o = (f ?? {}) as Record<string, unknown>;
      const q = String(o.q ?? o.question ?? "").trim();
      const a = String(o.a ?? o.answer ?? "").trim();
      return q && a ? { q, a } : null;
    })
    .filter((f): f is Faq => f !== null);
}

type SalesContentField = "short_description" | "description" | "seo_title" | "seo_description" | "faqs" | "highlights";

// Stable component identity: recreating this component inside the editor
// removes buttons on every keystroke and interrupts Radix's field focus.
function SalesAiButton({ field, readOnly, aiField, generate }: {
  field: SalesContentField;
  readOnly?: boolean;
  aiField: string | null;
  generate: (field: SalesContentField) => Promise<void>;
}) {
  return <Button type="button" variant="outline" size="sm" disabled={readOnly || aiField !== null} onClick={() => generate(field)}>
    {aiField === field ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
    <span className="ml-1">KI</span>
  </Button>;
}

export function SalesArticleEditorDialog({ open, kind, row, copyFrom, copySourceId, readOnly, onOpenChange, onSaved }: Props) {
  const { canEditCosts } = useStaffAccess();
  const costsLocked = readOnly || !canEditCosts;
  const [form, setForm] = useState<FormState>({ ...emptyForm });
  const [saving, setSaving] = useState(false);
  const [aiField, setAiField] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  const isNew = kind === "new";

  const buildForm = (): FormState => {
    const source = row ?? copyFrom;
    if (!source) {
      return { ...emptyForm };
    }
    if (isNew) {
      const r = source as NewMachineRow;
      const content = (r.content ?? {}) as Record<string, unknown>;
      return {
        ...emptyForm,
        slug: r.slug ?? "",
        brand: r.brand ?? "",
        model: r.model ?? "",
        name: r.name ?? "",
        category: r.category ?? "",
        article_number: r.article_number ?? "",
        short_description: r.short_description ?? "",
        description: r.description ?? "",
        price: r.price_gross != null ? String(r.price_gross) : "",
        compare_at_price: r.compare_at_price != null ? String(r.compare_at_price) : "",
        price_on_request: Boolean(r.price_on_request),
        vat_rate: String(r.vat_rate ?? 19),
        is_active: Boolean(r.is_active),
        is_featured: Boolean(r.is_featured),
        sort_order: String(r.sort_order ?? 0),
        showroom_locations: r.showroom_locations ?? [],
        images: (r.images ?? []).filter(Boolean),
        specifications: toSpecList(orderSpecs((r.specifications ?? {}) as Record<string, unknown>, (r as { spec_order?: string[] | null }).spec_order)),
        highlights: Array.isArray(content.highlights) ? (content.highlights as string[]) : [],
        faqs: toFaqList(content.faq),
        seo_title: String(content.seoTitle ?? ""),
        seo_description: String(content.seoDescription ?? ""),
      };
    } else {
      const r = source as UsedMachineRow;
      const content = (r.content ?? {}) as Record<string, unknown>;
      return {
        ...emptyForm,
        slug: r.slug ?? "",
        brand: r.manufacturer ?? "",
        model: r.model ?? "",
        category: r.category ?? "",
        article_number: r.reference_number ?? "",
        description: r.description ?? "",
        price: r.price_net != null ? String(r.price_net) : "",
        price_on_request: Boolean(r.price_on_request),
        is_featured: Boolean(r.is_featured),
        status: r.status ?? "available",
        year: r.year != null ? String(r.year) : "",
        hours: r.hours != null ? String(r.hours) : "",
        location: r.location ?? "krefeld",
        images: (r.images ?? []).filter(Boolean),
        specifications: toSpecList(orderSpecs((r.specifications ?? {}) as Record<string, unknown>, (r as { spec_order?: string[] | null }).spec_order)),
        highlights: Array.isArray(content.highlights) ? (content.highlights as string[]) : [],
        faqs: toFaqList(content.faq),
        seo_title: String(content.seoTitle ?? ""),
        seo_description: String(content.seoDescription ?? ""),
      };
    }
  };

  const draftId = `${row?.id ?? (copyFrom ? `copy-${copyFrom.id}` : "new")}`;
  const draftEditor = isNew ? "sales-new" : "sales-used";
  const draftKey = cmsDraftKey(draftEditor, draftId);
  const baselineRef = useRef("");
  const pendingFormRef = useRef<FormState | null>(null);
  const loadedKeyRef = useRef<string | null>(null);
  const [restoredAt, setRestoredAt] = useState<number | null>(null);
  const [dirty, setDirty] = useState(false);

  // Nur beim Öffnen oder Wechsel auf einen anderen Artikel befüllen – nicht bei jedem Refetch.
  useEffect(() => {
    if (!open) {
      loadedKeyRef.current = null;
      pendingFormRef.current = null;
      baselineRef.current = "";
      setDirty(false);
      setRestoredAt(null);
      return;
    }
    if (loadedKeyRef.current === draftKey) return;
    const base = buildForm();
    const draft = readCmsDraft<FormState>(draftKey);
    const next: FormState = draft ? { ...base, ...draft.form } : base;
    pendingFormRef.current = next;
    // A prefilled copy has not been persisted yet. Keep it dirty until the
    // first successful upsert; afterwards normal snapshot acknowledgements apply.
    baselineRef.current = JSON.stringify(copyFrom && !row ? emptyForm : base);
    loadedKeyRef.current = draftKey;
    setForm(next);
    setRestoredAt(draft?.savedAt ?? null);
    setDirty(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, draftKey]);

  useEffect(() => {
    if (!open || readOnly || !baselineRef.current) return;
    // Effects run after commit, so the loaded form is applied; releasing the
    // guard unconditionally prevents a stuck guard from silently disabling saves.
    if (pendingFormRef.current) pendingFormRef.current = null;
    const changed = JSON.stringify(form) !== baselineRef.current;
    setDirty(changed);
    if (!changed) {
      clearCmsDraft(draftKey);
      return;
    }
    writeCmsDraft(draftKey, form);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form, open]);

  // Mobile Browser verwerfen Hintergrund-Tabs ohne Vorwarnung: beim Ausblenden sofort sichern
  const formRef = useRef(form);
  formRef.current = form;
  useEffect(() => {
    if (!open || readOnly) return;
    const flush = () => {
      if (pendingFormRef.current || !baselineRef.current) return;
      if (JSON.stringify(formRef.current) === baselineRef.current) return;
      writeCmsDraft(draftKey, formRef.current);
    };
    const onVis = () => { if (document.visibilityState === "hidden") flush(); };
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("pagehide", flush);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("pagehide", flush);
    };
  }, [open, readOnly, draftKey]);

  const discardDraft = () => {
    clearCmsDraft(draftKey);
    const base = buildForm();
    pendingFormRef.current = base;
    setForm(base);
    setRestoredAt(null);
  };

  const requestClose = async () => {
    if (!readOnly && !validateForm(form, true)) {
      writeCmsDraft(draftKey, form);
      if (JSON.stringify(readCmsDraft<FormState>(draftKey)?.form) !== JSON.stringify(form)) {
        toast.error("Entwurf konnte nicht gesichert werden. Bitte das Fenster geöffnet lassen.");
        return;
      }
      toast.info("Unvollständiger Artikel als Entwurf auf diesem Gerät gesichert.");
      onOpenChange(false);
      return;
    }
    const blocked = readOnly ? null : saveBlockReason();
    if (blocked && dirty) { toast.error(blocked); return; }
    if (!readOnly && dirty && !autosaveReady) { setSaveQueued(true); return; }
    if (!readOnly && !await autosave.flush()) return;
    onOpenChange(false);
  };

  const requestSave = async () => {
    if (!validateForm(form)) return;
    // focusout may start an autosave before this click; an already acknowledged
    // snapshot still counts as a successful explicit save.
    if (JSON.stringify(form) === baselineRef.current && JSON.stringify({ purchase, overhead }) === costsBaseline.current) {
      onOpenChange(false);
      return;
    }
    const blocked = saveBlockReason();
    if (blocked) { toast.error(blocked); return; }
    if (!autosaveReady) { setSaveQueued(true); return; }
    if (await autosave.flush()) onOpenChange(false);
  };

  // Interne Kalkulation (Einkaufspreis, Gemeinkosten) – separat und nicht öffentlich gespeichert.
  const [purchase, setPurchase] = useState("");
  const [overhead, setOverhead] = useState(String(DEFAULT_OVERHEAD_PERCENT));
  const costsBaseline = useRef("");
  const articleIdentity = useRef<string | null>(null);
  const [costsLoaded, setCostsLoaded] = useState(false);
  const [costsFailed, setCostsFailed] = useState(false);
  const [costsAttempt, setCostsAttempt] = useState(0);
  useEffect(() => {
    if (!open) return;
    articleIdentity.current = row?.id ?? copyFrom?.id ?? null;
    setCostsLoaded(false);
    setCostsFailed(false);
    costsBaseline.current = "";
    setPurchase("");
    setOverhead(String(DEFAULT_OVERHEAD_PERCENT));
    const costSourceId = row?.id ?? copySourceId;
    if (!costSourceId) { costsBaseline.current = JSON.stringify({ purchase: "", overhead: String(DEFAULT_OVERHEAD_PERCENT) }); setCostsLoaded(true); return; }
    let cancelled = false;
    supabase
      .from("sales_article_costs")
      .select("purchase_price_net, overhead_percent")
      .eq("article_kind", kind)
      .eq("article_id", costSourceId)
      .maybeSingle()
      .then(({ data, error }) => {
        if (cancelled) return;
        if (error && canEditCosts) { setCostsFailed(true); toast.error("Einkaufsdaten konnten nicht geladen werden. Bitte „Erneut laden“ wählen; Eingaben bleiben gesichert."); return; }
        const purchase = data?.purchase_price_net != null ? String(data.purchase_price_net) : "";
        const overhead = String(data?.overhead_percent ?? DEFAULT_OVERHEAD_PERCENT);
        setPurchase(purchase);
        setOverhead(overhead);
        costsBaseline.current = JSON.stringify(copyFrom && canEditCosts ? { purchase: "", overhead: String(DEFAULT_OVERHEAD_PERCENT) } : { purchase, overhead });
        setCostsLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, [open, row?.id, copyFrom?.id, copySourceId, kind, canEditCosts, costsAttempt]);

  const targetNet = form.price && !form.price_on_request
    ? (isNew ? grossToNet(Number(form.price), Number(form.vat_rate) || 19) : Number(form.price))
    : null;
  const minNet = purchase.trim() ? minimumPrice(Number(purchase), overhead.trim() ? Number(overhead) : DEFAULT_OVERHEAD_PERCENT) : null;
  const eur = (n: number) => new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR" }).format(n);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const displayName = useMemo(
    () => [form.brand, form.model].filter(Boolean).join(" ").trim(),
    [form.brand, form.model],
  );

  const generate = async (field: "short_description" | "description" | "seo_title" | "seo_description" | "faqs" | "highlights") => {
    if (!displayName) {
      toast.error("Bitte zuerst Hersteller und Modell eintragen.");
      return;
    }
    setAiField(field);
    try {
      const { data, error } = await supabase.functions.invoke("admin-generate-sales-content", {
        body: {
          field,
          kind,
          product: {
            name: displayName,
            brand: form.brand,
            model: form.model,
            category: form.category,
            description: form.description || form.short_description,
            specifications: fromSpecList(form.specifications),
            price: form.price_on_request ? "auf Anfrage" : form.price,
            year: form.year ? Number(form.year) : undefined,
            hours: form.hours ? Number(form.hours) : undefined,
            locations: isNew ? form.showroom_locations : [form.location],
          },
        },
      });
      if (error || (data as { error?: string })?.error) {
        throw new Error((data as { error?: string })?.error ?? error?.message ?? "KI-Aufruf fehlgeschlagen");
      }
      const value = (data as { value: unknown }).value;
      if (field === "faqs") set("faqs", toFaqList(value));
      else if (field === "highlights") set("highlights", Array.isArray(value) ? value.map(String) : []);
      else set(field, String(value ?? ""));
      toast.success("KI-Vorschlag übernommen – bitte prüfen.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "KI-Generierung fehlgeschlagen.");
    } finally {
      setAiField(null);
    }
  };

  async function handleUpload(files: FileList | null) {
    if (!files?.length) return;
    setUploading(true);
    try {
      const uploaded: string[] = [];
      for (const file of Array.from(files)) {
        const rawExt = file.name.includes(".") ? file.name.split(".").pop() ?? "" : "";
        const ext = (rawExt || (file.type.split("/")[1] ?? "bin")).toLowerCase().replace(/[^a-z0-9]/g, "");
        const folder = form.slug.trim() || slugify(displayName) || "verkauf";
        const path = `sales-images/${kind}/${folder}/${crypto.randomUUID()}.${ext}`;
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
      toast.error(e instanceof Error ? e.message : "Upload fehlgeschlagen");
      console.error("[SalesArticleEditorDialog] upload error", e);
    } finally {
      setUploading(false);
    }
  }

  function validateForm(form: FormState, automatic = false): boolean {
    const error = salesArticleValidation(form);
    if (error) {
      if (!automatic) toast.error(error);
      return false;
    }
    return true;
  }

  const save = async (snapshot: { form: FormState; purchase: string; overhead: string }, automatic = false): Promise<boolean> => {
    const { form, purchase, overhead } = snapshot;
    if (!validateForm(form, automatic)) return false;
    const snapshotName = [form.brand, form.model].filter(Boolean).join(" ").trim();
    const slug = form.slug.trim() || slugify(snapshotName);
    const images = form.images.map((i) => i.trim()).filter(Boolean);
    const content = {
      ...(((row ?? copyFrom)?.content as Record<string, unknown>) ?? {}),
      highlights: form.highlights.filter(Boolean),
      faq: form.faqs.filter((f) => f.q && f.a),
      seoTitle: form.seo_title.trim() || undefined,
      seoDescription: form.seo_description.trim() || undefined,
    };

    setSaving(true);
    let savedId: string | null = null;
    try {
      if (isNew) {
        const payload = {
          slug,
          brand: form.brand.trim(),
          model: form.model.trim(),
          name: form.name.trim() || snapshotName,
          category: form.category.trim(),
          article_number: form.article_number.trim() || null,
          short_description: form.short_description.trim() || null,
          description: form.description.trim() || null,
          price_gross: form.price_on_request || !form.price ? null : Number(form.price),
          compare_at_price: form.compare_at_price ? Number(form.compare_at_price) : null,
          price_on_request: form.price_on_request,
          vat_rate: Number(form.vat_rate) || 19,
          is_active: form.is_active,
          is_featured: form.is_featured,
          sort_order: Number(form.sort_order) || 0,
          showroom_locations: form.showroom_locations,
          images,
          specifications: fromSpecList(form.specifications),
          spec_order: form.specifications.map((x) => x.key.trim()).filter(Boolean),
          content,
        };
        const q = supabase.from("new_machines");
        const existingId = articleIdentity.current;
        const id = existingId ?? crypto.randomUUID();
        articleIdentity.current = id;
        const { data: saved, error } = row
          ? await (q.update(payload as never).eq("id", id).select("id").single())
          : await (q.upsert({ ...payload, id } as never).select("id").single());
        articleIdentity.current = id;
        if (error) throw error;
        savedId = (saved as { id: string } | null)?.id ?? row?.id ?? null;
      } else {
        const payload = {
          slug,
          manufacturer: form.brand.trim(),
          model: form.model.trim(),
          category: form.category.trim(),
          reference_number: form.article_number.trim() || null,
          description: form.description.trim() || null,
          price_net: form.price_on_request || !form.price ? null : Number(form.price),
          price_on_request: form.price_on_request,
          is_featured: form.is_featured,
          status: form.status,
          year: form.year ? Number(form.year) : null,
          hours: form.hours ? Number(form.hours) : null,
          location: form.location,
          images,
          specifications: fromSpecList(form.specifications),
          spec_order: form.specifications.map((x) => x.key.trim()).filter(Boolean),
          content,
        };
        const q = supabase.from("used_machines");
        const existingId = articleIdentity.current;
        const id = existingId ?? crypto.randomUUID();
        articleIdentity.current = id;
        const { data: saved, error } = row
          ? await (q.update(payload as never).eq("id", id).select("id").single())
          : await (q.upsert({ ...payload, id } as never).select("id").single());
        articleIdentity.current = id;
        if (error) throw error;
        savedId = (saved as { id: string } | null)?.id ?? row?.id ?? null;
      }
      if (savedId && canEditCosts && JSON.stringify({ purchase, overhead }) !== costsBaseline.current) {
        const { error: costError } = await supabase.from("sales_article_costs").upsert(
          {
            article_kind: kind,
            article_id: savedId,
            purchase_price_net: purchase.trim() ? Number(purchase) : null,
            overhead_percent: overhead.trim() ? Number(overhead) : DEFAULT_OVERHEAD_PERCENT,
          },
          { onConflict: "article_kind,article_id" },
        );
        if (costError) throw costError;
      }
      invalidateSalesCatalog();
      baselineRef.current = JSON.stringify(form);
      costsBaseline.current = JSON.stringify({ purchase, overhead });
      if (JSON.stringify(formRef.current) === baselineRef.current) clearCmsDraft(draftKey);
      setDirty(JSON.stringify(formRef.current) !== baselineRef.current);
      if (!automatic) { toast.success(row ? "Artikel gespeichert" : "Artikel angelegt"); onOpenChange(false); }
      await onSaved();
      return true;
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Speichern fehlgeschlagen.");
      return false;
    } finally {
      setSaving(false);
    }
  };

  const autosaveReady = open && !readOnly && costsLoaded && !pendingFormRef.current && !uploading && !aiField;
  const [saveQueued, setSaveQueued] = useState(false);
  /** Why saving is not possible right now; the save button must never fail silently. */
  function saveBlockReason(): string | null {
    if (uploading) return "Bilder werden noch hochgeladen. Bitte kurz warten und dann erneut speichern.";
    if (aiField) return "Der KI-Vorschlag läuft noch. Bitte kurz warten und dann erneut speichern.";
    if (costsFailed) return "Einkaufsdaten konnten nicht geladen werden. Bitte „Erneut laden“ wählen; deine Eingaben bleiben gesichert.";
    return null;
  }
  const autosave = useArticleAutosave({ value: { form, purchase, overhead },
    baseline: baselineRef.current && costsBaseline.current ? JSON.stringify({ form: JSON.parse(baselineRef.current), ...JSON.parse(costsBaseline.current) }) : "",
    enabled: autosaveReady,
    save: (snapshot) => save(snapshot, true) });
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
        onPointerDownOutside={(e) => e.preventDefault()}
        onInteractOutside={(e) => e.preventDefault()}
        className="flex h-[100dvh] max-h-[100dvh] w-full max-w-none flex-col gap-0 overflow-hidden rounded-none p-0 sm:h-auto sm:max-h-[90vh] sm:w-[calc(100%-2rem)] sm:max-w-3xl sm:rounded-lg">
        <DialogHeader className="shrink-0 border-b px-4 py-4 sm:px-6">
          <DialogTitle>
            {row ? "Verkaufsartikel bearbeiten" : copyFrom ? "Verkaufsartikel kopieren" : "Verkaufsartikel anlegen"} ·{" "}
            {isNew ? "Neuartikel" : "Gebrauchtartikel"}
          </DialogTitle>
        </DialogHeader>

        {restoredAt && (
          <div className="mx-4 mt-3 flex shrink-0 flex-col gap-2 rounded-md border border-accent/40 bg-accent/10 px-3 py-2 text-sm sm:mx-6 sm:flex-row sm:items-center sm:justify-between">
            <span>
              Ungespeicherter Entwurf vom {new Date(restoredAt).toLocaleString("de-DE", { dateStyle: "short", timeStyle: "short" })} Uhr wiederhergestellt. Bitte prüfen und speichern.
            </span>
            <Button type="button" variant="outline" size="sm" onClick={discardDraft}>Entwurf verwerfen</Button>
          </div>
        )}

        <form autoComplete="off" onSubmit={(event) => event.preventDefault()} className="flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6">
          <Tabs defaultValue="basis">
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="basis">Basis</TabsTrigger>
              <TabsTrigger value="technik">Technik &amp; Bilder</TabsTrigger>
              <TabsTrigger value="seo">SEO</TabsTrigger>
            </TabsList>

            <TabsContent value="basis" className="space-y-3 pt-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <Label htmlFor="sa-brand">Hersteller / Marke</Label>
                  <Input id="sa-brand" name="sales-article-brand" autoComplete="off" value={form.brand} disabled={readOnly} onChange={(e) => set("brand", e.target.value)} maxLength={120} list="sa-brand-suggestions" />
                  <datalist id="sa-brand-suggestions">{["LiuGong", "BAUMAX", "Temared", "Hercu"].map((b) => <option key={b} value={b} />)}</datalist>
                </div>
                <div>
                  <Label htmlFor="sa-model">Modell (optional)</Label>
                  <Input id="sa-model" name="sales-article-model" autoComplete="off" value={form.model} disabled={readOnly} onChange={(e) => set("model", e.target.value)} maxLength={160} />
                </div>
                <div>
                  <Label htmlFor="sa-category">Kategorie</Label>
                  <Input id="sa-category" name="sales-article-category" autoComplete="off" value={form.category} disabled={readOnly} onChange={(e) => set("category", e.target.value)} maxLength={80} list="sa-category-suggestions" />
                  <datalist id="sa-category-suggestions">{["Bagger", "Minibagger", "Radlader"].map((c) => <option key={c} value={c} />)}</datalist>
                </div>
                <div>
                  <Label htmlFor="sa-article">Artikel-/Referenznummer</Label>
                  <Input id="sa-article" name="sales-article-reference" autoComplete="off" value={form.article_number} disabled={readOnly} onChange={(e) => set("article_number", e.target.value)} maxLength={80} />
                </div>
                <div className="sm:col-span-2">
                  <Label htmlFor="sa-slug">Slug (URL)</Label>
                  <Input
                    id="sa-slug"
                    value={form.slug}
                    disabled={readOnly}
                    placeholder={slugify(displayName)}
                    onChange={(e) => set("slug", e.target.value)}
                    maxLength={90}
                  />
                </div>
                {isNew && (
                  <div className="sm:col-span-2">
                    <Label htmlFor="sa-name">Anzeigename (optional)</Label>
                  <Input id="sa-name" name="sales-article-display-name" autoComplete="off" value={form.name} disabled={readOnly} onChange={(e) => set("name", e.target.value)} maxLength={200} />
                  </div>
                )}
                <div>
                  <Label htmlFor="sa-price">
                    {isNew ? "Preis brutto (€)" : "Preis netto (€)"}
                  </Label>
                  <Input
                    id="sa-price"
                    type="number"
                    step="0.01"
                    min={0}
                    value={form.price}
                    disabled={readOnly || form.price_on_request}
                    onChange={(e) => set("price", e.target.value)}
                  />
                </div>
                {isNew ? (
                  <div>
                    <Label htmlFor="sa-compare">Streichpreis brutto (€)</Label>
                    <Input id="sa-compare" type="number" step="0.01" min={0} value={form.compare_at_price} disabled={readOnly} onChange={(e) => set("compare_at_price", e.target.value)} />
                  </div>
                ) : (
                  <div>
                    <Label htmlFor="sa-status">Status</Label>
                    <Select value={form.status} onValueChange={(v) => set("status", v)} disabled={readOnly}>
                      <SelectTrigger id="sa-status"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {USED_STATUS.map((s) => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                )}
                {!isNew && (
                  <>
                    <div>
                      <Label htmlFor="sa-year">Baujahr</Label>
                      <Input id="sa-year" type="number" value={form.year} disabled={readOnly} onChange={(e) => set("year", e.target.value)} />
                    </div>
                    <div>
                      <Label htmlFor="sa-hours">Betriebsstunden</Label>
                      <Input id="sa-hours" type="number" value={form.hours} disabled={readOnly} onChange={(e) => set("hours", e.target.value)} />
                    </div>
                    <div>
                      <Label htmlFor="sa-location">Standort</Label>
                      <Select value={form.location} onValueChange={(v) => set("location", v)} disabled={readOnly}>
                        <SelectTrigger id="sa-location"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {LOCATIONS.map((l) => <SelectItem key={l.id} value={l.id}>{l.label}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                  </>
                )}
              </div>

              <div className="rounded-lg border border-border bg-muted/40 p-3 space-y-2">
                <p className="text-sm font-semibold">Interne Kalkulation (nicht auf der Website)</p>
                {!canEditCosts && !readOnly && (
                  <p className="text-xs text-muted-foreground">Einkaufspreis und Gemeinkosten kann nur ein Admin ändern.</p>
                )}
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <Label htmlFor="sa-purchase">Einkaufspreis netto (€)</Label>
                    <Input id="sa-purchase" type="number" step="0.01" min={0} value={purchase} disabled={costsLocked} onChange={(e) => setPurchase(e.target.value)} />
                  </div>
                  <div>
                    <Label htmlFor="sa-overhead">Gemeinkosten (%)</Label>
                    <Input id="sa-overhead" type="number" step="0.5" min={0} value={overhead} disabled={costsLocked} onChange={(e) => setOverhead(e.target.value)} />
                  </div>
                </div>
                <div className="grid gap-1 text-sm sm:grid-cols-3">
                  <span>Soll-VK netto: <strong>{targetNet != null ? eur(targetNet) : "–"}</strong></span>
                  <span>Mindestpreis netto: <strong>{minNet != null ? eur(minNet) : "–"}</strong></span>
                  <span className={targetNet != null && minNet != null && targetNet < minNet ? "text-destructive font-semibold" : ""}>
                    Spielraum: {targetNet != null && minNet != null ? eur(targetNet - minNet) : "–"}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground">
                  Mindestpreis = Einkaufspreis + Gemeinkosten. Die Differenz zwischen Verkaufspreis und Mindestpreis ist die Bonusbasis für Vertriebsmitarbeiter.
                </p>
              </div>

              <label className="flex items-center gap-2 text-sm">
                <Checkbox checked={form.price_on_request} disabled={readOnly} onCheckedChange={(v) => set("price_on_request", Boolean(v))} />
                Preis auf Anfrage
              </label>
              <label className="flex items-center gap-2 text-sm">
                <Checkbox checked={form.is_featured} disabled={readOnly} onCheckedChange={(v) => set("is_featured", Boolean(v))} />
                Als Top-Angebot hervorheben
              </label>
              {isNew && (
                <>
                  <label className="flex items-center gap-2 text-sm">
                    <Checkbox checked={form.is_active} disabled={readOnly} onCheckedChange={(v) => set("is_active", Boolean(v))} />
                    Auf der Website veröffentlicht
                  </label>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <Label htmlFor="sa-sort">Sortierung</Label>
                      <Input id="sa-sort" type="number" value={form.sort_order} disabled={readOnly} onChange={(e) => set("sort_order", e.target.value)} />
                    </div>
                    <div>
                      <Label>Ausstellungsstandorte</Label>
                      <div className="flex flex-wrap gap-3 pt-2">
                        {LOCATIONS.map((l) => (
                          <label key={l.id} className="flex items-center gap-1.5 text-sm">
                            <Checkbox
                              checked={form.showroom_locations.includes(l.id)}
                              disabled={readOnly}
                              onCheckedChange={(v) =>
                                set(
                                  "showroom_locations",
                                  v
                                    ? [...form.showroom_locations, l.id]
                                    : form.showroom_locations.filter((x) => x !== l.id),
                                )
                              }
                            />
                            {l.label}
                          </label>
                        ))}
                      </div>
                    </div>
                  </div>
                  <div>
                    <div className="flex items-center justify-between">
                      <Label htmlFor="sa-short">Kurzbeschreibung</Label>
                      <SalesAiButton field="short_description" readOnly={readOnly} aiField={aiField} generate={generate} />
                    </div>
                    <Textarea id="sa-short" rows={2} value={form.short_description} disabled={readOnly} onChange={(e) => set("short_description", e.target.value)} maxLength={400} />
                  </div>
                </>
              )}

              <div>
                <div className="flex items-center justify-between">
                  <Label htmlFor="sa-desc">Beschreibung</Label>
                  <SalesAiButton field="description" readOnly={readOnly} aiField={aiField} generate={generate} />
                </div>
                <Textarea id="sa-desc" rows={7} value={form.description} disabled={readOnly} onChange={(e) => set("description", e.target.value)} maxLength={6000} />
              </div>
            </TabsContent>

            <TabsContent value="technik" className="space-y-4 pt-4">
              <div>
                <div className="flex flex-wrap items-center gap-3">
                  <Label>Bilder</Label>
                  {!readOnly && (
                    <Button asChild variant="outline" size="sm" disabled={uploading}>
                      <label className="cursor-pointer">
                        {uploading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Upload className="h-4 w-4 mr-2" />}
                        Bilder hochladen
                        <input
                          type="file"
                          multiple
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            void handleUpload(e.target.files);
                            e.currentTarget.value = "";
                          }}
                        />
                      </label>
                    </Button>
                  )}
                  <span className="text-sm text-muted-foreground">{form.images.length} Bild(er)</span>
                </div>
                {form.images.length === 0 ? (
                  <div className="flex items-center gap-2 rounded-lg border border-dashed border-border p-6 text-sm text-muted-foreground">
                    <ImageOff className="h-4 w-4" /> Noch keine Bilder hinterlegt.
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {form.images.map((url, i) => (
                      <div key={`${url}-${i}`} className="group relative overflow-hidden rounded-lg border border-border">
                        <img src={url} alt={`Produktbild ${i + 1}`} loading="lazy" className="h-32 w-full bg-muted object-cover" />
                        {i === 0 && <Badge className="absolute left-1 top-1">Titelbild</Badge>}
                        {!readOnly && (
                          <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-black/50 opacity-0 transition group-hover:opacity-100">
                            <Button
                              type="button"
                              size="sm"
                              variant="destructive"
                              aria-label="Bild entfernen"
                              onClick={() => setForm((f) => ({ ...f, images: f.images.filter((_, j) => j !== i) }))}
                            >
                              <Trash2 className="h-3 w-3" />
                            </Button>
                            {i > 0 && (
                              <Button
                                type="button"
                                size="sm"
                                variant="secondary"
                                onClick={() =>
                                  setForm((f) => {
                                    const imgs = [...f.images];
                                    [imgs[i - 1], imgs[i]] = [imgs[i], imgs[i - 1]];
                                    return { ...f, images: imgs };
                                  })
                                }
                              >
                                ← nach vorn
                              </Button>
                            )}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <Label>Technische Daten</Label>
                <SortableRows
                  items={form.specifications}
                  disabled={readOnly}
                  onReorder={(next) => set("specifications", next)}
                  renderRow={(spec, i) => (
                    <>
                    <Input
                      value={spec.key}
                      placeholder="Bezeichnung"
                      disabled={readOnly}
                      onChange={(e) =>
                        set("specifications", form.specifications.map((s, j) => (j === i ? { ...s, key: e.target.value } : s)))
                      }
                    />
                    <Input
                      value={spec.value}
                      placeholder="Wert"
                      disabled={readOnly}
                      onChange={(e) =>
                        set("specifications", form.specifications.map((s, j) => (j === i ? { ...s, value: e.target.value } : s)))
                      }
                    />
                    <Button type="button" variant="ghost" size="icon" aria-label="Zeile entfernen" disabled={readOnly}
                      onClick={() => set("specifications", form.specifications.filter((_, j) => j !== i))}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </>
                  )}
                />
                <Button type="button" variant="outline" size="sm" disabled={readOnly}
                  onClick={() => set("specifications", [...form.specifications, { key: "", value: "" }])}>
                  <Plus className="h-4 w-4 mr-1" /> Zeile hinzufügen
                </Button>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label>Highlights</Label>
                  <SalesAiButton field="highlights" readOnly={readOnly} aiField={aiField} generate={generate} />
                </div>
                {form.highlights.map((h, i) => (
                  <div key={i} className="flex gap-2">
                    <Input value={h} disabled={readOnly}
                      onChange={(e) => set("highlights", form.highlights.map((x, j) => (j === i ? e.target.value : x)))} />
                    <Button type="button" variant="ghost" size="icon" aria-label="Highlight entfernen" disabled={readOnly}
                      onClick={() => set("highlights", form.highlights.filter((_, j) => j !== i))}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                ))}
                <Button type="button" variant="outline" size="sm" disabled={readOnly}
                  onClick={() => set("highlights", [...form.highlights, ""])}>
                  <Plus className="h-4 w-4 mr-1" /> Highlight hinzufügen
                </Button>
              </div>
            </TabsContent>

            <TabsContent value="seo" className="space-y-4 pt-4">
              <div>
                <div className="flex items-center justify-between">
                  <Label htmlFor="sa-seotitle">SEO-Title</Label>
                  <SalesAiButton field="seo_title" readOnly={readOnly} aiField={aiField} generate={generate} />
                </div>
                <Input id="sa-seotitle" value={form.seo_title} disabled={readOnly} onChange={(e) => set("seo_title", e.target.value)} maxLength={120} />
              </div>
              <div>
                <div className="flex items-center justify-between">
                  <Label htmlFor="sa-seodesc">Meta-Description</Label>
                  <SalesAiButton field="seo_description" readOnly={readOnly} aiField={aiField} generate={generate} />
                </div>
                <Textarea id="sa-seodesc" rows={3} value={form.seo_description} disabled={readOnly} onChange={(e) => set("seo_description", e.target.value)} maxLength={300} />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label>FAQ</Label>
                  <SalesAiButton field="faqs" readOnly={readOnly} aiField={aiField} generate={generate} />
                </div>
                {form.faqs.map((faq, i) => (
                  <div key={i} className="space-y-2 rounded-md border border-border p-2">
                    <div className="flex gap-2">
                      <Input value={faq.q} placeholder="Frage" disabled={readOnly}
                        onChange={(e) => set("faqs", form.faqs.map((f, j) => (j === i ? { ...f, q: e.target.value } : f)))} />
                      <Button type="button" variant="ghost" size="icon" aria-label="FAQ entfernen" disabled={readOnly}
                        onClick={() => set("faqs", form.faqs.filter((_, j) => j !== i))}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                    <Textarea value={faq.a} rows={3} placeholder="Antwort" disabled={readOnly}
                      onChange={(e) => set("faqs", form.faqs.map((f, j) => (j === i ? { ...f, a: e.target.value } : f)))} />
                  </div>
                ))}
                <Button type="button" variant="outline" size="sm" disabled={readOnly}
                  onClick={() => set("faqs", [...form.faqs, { q: "", a: "" }])}>
                  <Plus className="h-4 w-4 mr-1" /> FAQ hinzufügen
                </Button>
              </div>
            </TabsContent>
          </Tabs>
        </form>

        <DialogFooter className="shrink-0 gap-3 border-t bg-background px-4 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:gap-2 sm:px-6">
          <span role="status" className="text-xs text-muted-foreground self-center">{autosave.state === "saved" ? "Gespeichert" : autosave.state === "error" ? "Speicherung ausstehend" : "Wird gespeichert …"}</span>
          <Button variant="outline" className="w-full sm:w-auto" onClick={requestClose} disabled={saving}>
            Schließen
          </Button>
          {!readOnly && costsFailed && <Button type="button" variant="outline" className="w-full sm:w-auto" onClick={() => setCostsAttempt((n) => n + 1)}>Erneut laden</Button>}
          {!readOnly && (
            <Button className="w-full sm:w-auto" onPointerDown={(event) => event.preventDefault()} onClick={requestSave} disabled={saving || saveQueued || (!costsLoaded && !costsFailed)}>
              {saving ? "Wird gespeichert …" : "Speichern"}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
