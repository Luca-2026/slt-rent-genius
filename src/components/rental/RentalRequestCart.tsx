import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Link, useLocation } from "react-router-dom";
import { de } from "date-fns/locale";
import { format } from "date-fns";
import { ShoppingCart, Trash2, Pencil, ArrowLeft, Clock, Loader2 } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { CartAccessories } from "./CartAccessories";
import { DeliveryAddressFields } from "./DeliveryAddressFields";
import { useManagedProducts } from "@/hooks/useManagedProducts";
import { RentalPeriodStep } from "./RentalPeriodStep";
import { getLocationById, type Product, type LocationData } from "@/data/rentalData";
import { useCustomerType, setCustomerType } from "@/hooks/useCustomerType";
import { displayPrice } from "@/lib/priceDisplay";
import { resolveProductPrices, weekendTariff, type LocationPriceRow, unitLabel } from "@/lib/pricing/rentalPricing";
import { usePublicCoupon } from "@/hooks/usePublicCoupon";
import { supabase } from "@/integrations/supabase/client";
import { useSigningOverlaysSuppressed } from "@/lib/signingOverlays";
import { commitBundle, CART_STORAGE_KEY, cartQuoteItems, cartQuoteTotal, addCartItem, withCartPeriod, cartCategoryPath, pickupConfirmationRequired, parseCart, cartExpired, cartRemainingSeconds, type RentalCart, type RentalCartItem } from "@/lib/rentalCart";
import { parseSetSize, quantityLabel } from "@/lib/setSize";
import { isTrailerRoute } from "@/lib/rentalBookingMode";
import { pickupWindowForDate, getLocationInfoById } from "@/data/locationData";
import { validPublicRentalPeriod, validCalendarDate } from "../../../supabase/functions/_shared/public-rental-period";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { FREE_CANCELLATION_OPTION } from "../../../supabase/functions/_shared/cancellation-option";
import { cartDeliveryQuote, type CartDeliveryQuote } from "../../../supabase/functions/_shared/delivery-tariffs";
import { eligibleSignCart, SIGN_PRODUCT_SLUG, validSignRentalRange } from "../../../supabase/functions/_shared/sign-direct-booking";
import { SignBookingCheckout } from "./SignBookingCheckout";
import { SignPackageSelection, useSignBookingConfig } from "./SignPackageSelection";
import { signCartPackage, signCartRentalNet, signSetupQuotePatch } from "@/lib/signCartPackage";
import { useSignSetupQuote } from "./useSignSetupQuote";
import { SignPermitChoice } from "./SignPermitChoice";
import { signLeadError } from "../../../supabase/functions/_shared/sign-booking-lead";
import { rentalCartDeposit } from "@/lib/rentalCartDeposit";

import { useCartDraft } from "./useCartDraft";
import { bookingContactErrors } from "../../../supabase/functions/_shared/booking-contact";
import { hasBankDiscountPolicy } from "@/lib/bankTransferDiscount";
import { findInCache, getManagedProductsCacheStatus, useManagedProductsVersion } from "@/data/managedProductsCache";

let state: { cart: RentalCart | null; open: boolean; edit: RentalCartItem | null; expired: boolean; notice?: string; noticeError?: boolean } = { cart: null, open: false, edit: null, expired: false };
const listeners = new Set<() => void>();
// Stable fallback: a fresh [] per render would re-run the tariff effect endlessly while products load.
const EMPTY_MANAGED: NonNullable<ReturnType<typeof useManagedProducts>["data"]> = [];
const weekendPrices = new Map<string, number>();
function update(next: Partial<typeof state>) { state = { ...state, ...next }; listeners.forEach(fn => fn()); }
function save(cart: RentalCart | null) { update({ cart }); try { if (cart) localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart)); else localStorage.removeItem(CART_STORAGE_KEY); } catch { /* session state still works */ } }
export function openRentalRequest(product: Product, location: LocationData) {
  const current = findInCache(product.id);
  if (!current?.locationIds.includes(location.id)) { update({ open: true, notice: "Artikeldaten gerade nicht prüfbar. Dein Warenkorb bleibt erhalten; bitte versuche es erneut oder kontaktiere das Standortteam.", noticeError: true }); return; }
  if (typeof product.priceWeekendNum === "number" && product.priceWeekendNum > 0) weekendPrices.set(product.id, product.priceWeekendNum);
  const item = withCartPeriod(state.cart, { id: crypto.randomUUID(), product_slug: product.id, product_name: product.name, image: product.image, location: location.id, quantity: 1, start_date: "", start_time: "", end_date: "", end_time: "", selected_addons: [], use_saturday: false, use_sunday: false });
  if (item.product_slug !== SIGN_PRODUCT_SLUG && validPublicRentalPeriod(item) && (state.cart?.items.length ?? 0) < 30) {
    save(addCartItem(state.cart, item));
    update({ open: true, expired: false, edit: null, notice: "" });
  } else {
    update({ open: true, expired: false, edit: item, notice: "" });
  }
}
/** Rechner-Pakete: ein gemeinsamer, bestätigter Zeitraum für alle Positionen; Übernahme atomar per commitBundle, nie still verworfen. */
let pendingBundle: RentalCartItem[] = [];
const periodOf = (row: RentalCartItem) => ({ start_date: row.start_date, start_time: row.start_time, end_date: row.end_date, end_time: row.end_time, use_saturday: row.use_saturday, use_sunday: row.use_sunday });
function bundleNotice(added: RentalCartItem[], skipped: RentalCartItem[]) {
  return [added.length ? `${added.length === 1 ? "1 Gerät" : `${added.length} Geräte`} übernommen: ${added.map(r => `${r.quantity} × ${r.product_name}`).join(", ")}.` : "", skipped.length ? `Bereits im Warenkorb (nicht doppelt übernommen): ${skipped.map(r => r.product_name).join(", ")}.` : ""].filter(Boolean).join(" ");
}
/** Übernimmt das Paket mit dem Zeitraum aus `period`; false = nichts übernommen, Meldung steht im Dialog. */
function finishBundle(rows: RentalCartItem[], period: RentalCartItem): boolean {
  const result = commitBundle(state.cart, rows, periodOf(period));
  if (result.error) { update({ notice: result.error, noticeError: true }); return false; }
  pendingBundle = [];
  if (result.added.length) save(result.cart);
  update({ notice: bundleNotice(result.added, result.skipped), noticeError: false });
  return true;
}
export function openRentalBundle(lines: { slug: string; name: string; image?: string; quantity: number }[], location: LocationData) {
  if (lines.some(l => !findInCache(l.slug)?.locationIds.includes(location.id))) { update({ open: true, notice: "Das Paket konnte nicht erneut geprüft werden. Dein Warenkorb bleibt unverändert. Bitte versuche es in Kürze erneut.", noticeError: true }); return; }
  const rows = lines.filter(l => l.slug !== SIGN_PRODUCT_SLUG && l.quantity >= 1).map(l => ({ id: crypto.randomUUID(), product_slug: l.slug, product_name: l.name, image: l.image, location: location.id, quantity: Math.min(9999, Math.round(l.quantity)), start_date: "", start_time: "", end_date: "", end_time: "", selected_addons: [], use_saturday: false, use_sunday: false } as RentalCartItem));
  if (!rows.length) return;
  const first = withCartPeriod(state.cart, rows[0]);
  if (validPublicRentalPeriod(first) && finishBundle(rows, first)) { update({ open: true, expired: false, edit: null }); return; }
  // Kein gültiger gemeinsamer Zeitraum: Kunde bestätigt ihn einmal für das ganze Paket.
  pendingBundle = rows.slice(1);
  update({ open: true, expired: false, edit: first, ...(validPublicRentalPeriod(first) ? {} : { notice: "", noticeError: false }) });
}
type Quote = { pricing_scheme?: string; deposit: number | null; id: string; product_name: string; category: string; unit: string; duration: number; unit_price: number | null; rental_net: number | null; addons: { key: string; label: string; amount: number | null; deductible: number | null }[]; options: { key: string; label: string; amount: number | null; is_default: boolean; surcharge_percent?: number; deductible?: number }[] };
const emptyContact = { companyName: "", name: "", email: "", phone: "", street: "", postalCode: "", city: "", couponCode: "", message: "", deliveryRequested: false, pickupConfirmed: false, deliveryStreet: "", deliveryPostalCode: "", deliveryCity: "" };

export function RentalCartButton() {
  const snapshot = useSyncExternalStore(fn => { listeners.add(fn); return () => { listeners.delete(fn); }; }, () => state);
  const { pathname } = useLocation();
  const signing = useSigningOverlaysSuppressed(pathname);
  if (signing || pathname.startsWith("/b2b") || isTrailerRoute(pathname)) return null;
  return <Button variant="outline" size="icon" aria-label={`Mietanfrage-Warenkorb (${snapshot.cart?.items.length ?? 0} Artikel)`} title="Mietanfrage-Warenkorb" className="relative h-11 w-11 shrink-0" onClick={() => update({ open: true, edit: null })}><ShoppingCart className="h-5 w-5" /><span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-accent text-accent-foreground text-xs">{snapshot.cart?.items.length ?? 0}</span></Button>;
}

export function RentalRequestCart() {
  const snapshot = useSyncExternalStore(fn => { listeners.add(fn); return () => { listeners.delete(fn); }; }, () => state);
  const route = useLocation();
  const signing = useSigningOverlaysSuppressed(route.pathname);
  const { type } = useCustomerType();
  const [now, setNow] = useState(Date.now());
  const checkoutQueue = useRef<string[] | null>(null);
  const toContact = useRef(false);
  const [step, setStep] = useState<"package" | "period" | "accessories" | "options" | "cart" | "contact">("cart");
  const cmsVersion = useManagedProductsVersion();
  const managedQuery = useManagedProducts();
  const catalogueReady = getManagedProductsCacheStatus() === "loaded" && !managedQuery.isError;
  const managed = catalogueReady ? managedQuery.data ?? EMPTY_MANAGED : EMPTY_MANAGED;
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [quoteError, setQuoteError] = useState("");
  const [quoteNotice, setQuoteNotice] = useState("");
  const [bankDiscountAvailable, setBankDiscountAvailable] = useState(false);
  const [loading, setLoading] = useState(false);
  const [contact, setContact] = useCartDraft("rental-contact", snapshot.cart?.requestId ?? "", snapshot.cart?.expiresAt ?? 0, emptyContact);
  const contactErrors = bookingContactErrors(contact);
  const contactInvalid = Object.keys(contactErrors).length > 0;
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState("");
  const [done, setDone] = useState("");
  const [signReceipt, setSignReceipt] = useState(() => { try { return !!localStorage.getItem("slt-sign-booking-receipt"); } catch { return false; } });
  const items = snapshot.cart?.items ?? [];
  const signCart = eligibleSignCart(items);
  const edit = snapshot.edit;
  const showingSignReceipt = signReceipt && !edit && !items.length && step === "contact";
  const { data: signConfig = null } = useSignBookingConfig(edit?.product_slug === SIGN_PRODUCT_SLUG || signCart);
  const zoneAddress = { zoneStreet: edit?.sign_zone_street ?? "", zonePostalCode: edit?.sign_zone_postal_code ?? "", zoneCity: edit?.sign_zone_city ?? "" };
  const setupQuote = useSignSetupQuote(edit?.location ?? "", edit?.sign_package === "sorglos", zoneAddress);
  const packageReady = !!edit?.sign_package && (edit.sign_package === "standard" || setupQuote.cents != null && !setupQuote.loading && !!edit.sign_permit_mode);
  useEffect(() => {
    const next = signSetupQuotePatch(state.edit, setupQuote);
    if (next && state.edit) update({ edit: { ...state.edit, ...next } });
  }, [setupQuote.key, setupQuote.cents, edit?.id, edit?.sign_package, edit?.sign_setup_quote_key, edit?.sign_setup_gross_cents]);
  const validPeriod = !!edit && validPublicRentalPeriod(edit) && (edit.product_slug !== SIGN_PRODUCT_SLUG || validSignRentalRange(edit.start_date, edit.end_date) && !signLeadError(edit.sign_package ?? "", edit.sign_permit_mode, edit.start_date, edit.start_time, now));
  const quoteItems = cartQuoteItems(items, edit);
  const editQuote = quotes.find(line => line.id === edit?.id);
  const [tariffRows, setTariffRows] = useState<LocationPriceRow[]>([]);
  useEffect(() => {
    let active = true;
    setTariffRows([]);
    const product = managed.find(p => p.slug === edit?.product_slug);
    if (product) supabase.from("public_product_prices" as never).select("*").eq("managed_product_id", product.id as never).then(({ data }) => { if (active) setTariffRows((data as unknown as LocationPriceRow[]) ?? []); });
    return () => { active = false; };
  }, [edit?.product_slug, managed]);
  const tariffProduct = managed.find(p => p.slug === edit?.product_slug);
  const tariffs = tariffProduct ? resolveProductPrices({ ...tariffProduct, prices_same_all_locations: tariffRows.length === 0 }, edit?.location, tariffRows) : null;
  const isWeek = tariffProduct?.pricing_scheme === "woche";
  const weekendNet = !catalogueReady || isWeek ? null : tariffs?.price_weekend_num ?? (tariffProduct?.pricing_scheme === "event" ? tariffs?.price_base_1_3_cd : null) ?? (edit ? weekendPrices.get(edit.product_slug) : null) ?? null;
  const quoteKey = JSON.stringify(quoteItems);
  const coupon = usePublicCoupon(contact.couponCode, contact.email, items.map(item => item.product_slug), JSON.stringify(items));
  useEffect(() => {
    try { const raw = localStorage.getItem(CART_STORAGE_KEY); update({ cart: parseCart(raw), expired: !!raw && !parseCart(raw) }); } catch { /* session fallback */ }
    const tick = () => { const time = Date.now(); setNow(time); if (cartExpired(state.cart, time)) { save(null); update({ expired: true, edit: null }); setContact(emptyContact); setStep("cart"); } };
    const timer = window.setInterval(tick, 1000);
    const sync = (event: StorageEvent) => { if (event.key === CART_STORAGE_KEY) { const cart = parseCart(event.newValue); update({ cart, expired: !!event.newValue && !cart }); tick(); } };
    window.addEventListener("storage", sync); window.addEventListener("focus", tick);
    return () => { clearInterval(timer); window.removeEventListener("storage", sync); window.removeEventListener("focus", tick); };
  }, []);
  useEffect(() => { if (edit) { setStep(checkoutQueue.current ? "accessories" : edit.product_slug === SIGN_PRODUCT_SLUG ? "package" : "period"); setDone(""); } else if (snapshot.open) { setStep(toContact.current ? "contact" : !snapshot.cart && signReceipt ? "contact" : "cart"); toContact.current = false; if (snapshot.cart) setDone(""); } }, [edit?.id, snapshot.open]);
  useEffect(() => {
    window.dispatchEvent(new CustomEvent("public-rental-dialog", { detail: snapshot.open }));
    return () => { window.dispatchEvent(new CustomEvent("public-rental-dialog", { detail: false })); };
  }, [snapshot.open]);
  useEffect(() => {
    if (!snapshot.open || !quoteItems.length ) { setQuotes([]); setLoading(false); setQuoteError(""); setBankDiscountAvailable(false); return; }
    if (!catalogueReady) { setQuotes([]); setLoading(false); setBankDiscountAvailable(false); setQuoteError("Artikeldaten gerade nicht prüfbar. Dein Warenkorb bleibt erhalten. Bitte versuche es in Kürze erneut."); return; }
    let cancelled = false;
    setLoading(true); setQuoteError(""); setQuoteNotice(""); setBankDiscountAvailable(false);
    const timer = setTimeout(async () => {
      const call = () => supabase.functions.invoke("public-rental-quote", { body: { items: quoteItems } });
      let { data, error } = await call();
      if (error && !cancelled) { await new Promise(r => setTimeout(r, 1500)); if (!cancelled) ({ data, error } = await call()); }
      if (cancelled) return;
      setBankDiscountAvailable(!error && hasBankDiscountPolicy(data?.bank_transfer_discount));
      // Nur echte Eingabefehler (400) blockieren; Netz-/Lastfehler blockieren die reine Anfrage nicht – Preise kommen dann im Angebot.
      const status = (error as { context?: Response } | null)?.context?.status;
      let message = "";
      if (error && status === 400) { try { message = (await (error as { context: Response }).context.clone().json())?.error ?? ""; } catch { /* ignore */ } }
      setLoading(false); setQuotes(error ? [] : (data?.lines ?? []).map((line: Quote) => { const item = quoteItems.find(item => item.id === line.id); return item?.product_slug === SIGN_PRODUCT_SLUG ? { ...line, rental_net: signCartRentalNet(signConfig, item) } : line; }));
      const blocking = error && (status === 400 || quoteItems.some(item => item.product_slug === SIGN_PRODUCT_SLUG));
      setQuoteError(blocking ? (message || "Preisprüfung nicht möglich. Bitte erneut versuchen.") : data?.error ?? "");
      setQuoteNotice(error && !blocking ? "Die Preise konnten gerade nicht berechnet werden. Du kannst trotzdem anfragen – die Preise erhältst du mit unserem Angebot." : "");
    }, 400);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [quoteKey, snapshot.open, signConfig, catalogueReady, cmsVersion]);
  const inCheckout = !!checkoutQueue.current && !!edit;
  // Zusatzartikel und Versicherungen erst im Checkout: Artikel nacheinander durchlaufen, danach Kontaktdaten.
  const startCheckout = () => {
    const queue = items.filter(item => item.product_slug !== SIGN_PRODUCT_SLUG).map(item => item.id);
    if (!queue.length) { checkoutQueue.current = null; setStep("contact"); return; }
    checkoutQueue.current = queue.slice(1);
    update({ edit: items.find(item => item.id === queue[0]) ?? null });
  };
  const nextCheckoutItem = () => {
    if (!edit || !state.cart) return;
    const cart = addCartItem(state.cart, edit); save(cart);
    const queue = checkoutQueue.current ?? [];
    const nextId = queue.find(id => cart.items.some(item => item.id === id));
    if (nextId) { checkoutQueue.current = queue.slice(queue.indexOf(nextId) + 1); update({ edit: cart.items.find(item => item.id === nextId) ?? null }); }
    else { checkoutQueue.current = null; toContact.current = true; update({ edit: null, expired: false }); setStep("contact"); }
  };
  const leaveCheckout = () => { checkoutQueue.current = null; update({ edit: null }); setStep("cart"); };
  const patch = (next: Partial<RentalCartItem>) => { if (edit) update({ edit: { ...edit, ...next } }); };
  const remaining = cartRemainingSeconds(snapshot.cart, now);
  const cancellationNote = "Einmalig 5 % des Mietpreises, ohne Versicherung und Kaution";
  const addonPrice = (key: string, amount: number | null) => key === FREE_CANCELLATION_OPTION.key && amount === null ? "5 % des Mietpreises · Betrag im Angebot" : price(amount);
  const price = (amount: number | null) => amount === null ? "" : displayPrice(amount, type);
  const depositNote = "Die Kaution wird im Angebot bekannt gegeben.";
  const rentTotal = quotes.reduce((sum, line) => sum + (line.rental_net ?? 0), 0);
  const itemDeposit = (item: RentalCartItem) => rentalCartDeposit(item.quantity, quotes.find(line => line.id === item.id)?.deposit, managed.find(product => product.slug === item.product_slug));
  const editDeposit = edit ? itemDeposit(edit) : null;
  const depositTotal = items.reduce((sum, item) => sum + (itemDeposit(item) ?? 0), 0);
  const depositUnknown = items.some(item => itemDeposit(item) === null);
  const depositPrice = (amount: number) => displayPrice(amount, "business");
  const addonTotal = quotes.reduce((sum, line) => sum + line.addons.reduce((a, addon) => a + (addon.amount ?? 0), 0), 0);
  const discount = coupon.valid && contact.couponCode ? quotes.reduce((sum, line) => sum + (coupon.eligibleSlugs.includes(items.find(item => item.id === line.id)?.product_slug ?? "") ? Math.round((line.rental_net ?? 0) * (coupon.discountPercent ?? 0)) / 100 : 0), 0) : 0;
  const [deliveryKm, setDeliveryKm] = useState<{ key: string; km: number | null; loading: boolean }>({ key: "", km: null, loading: false });
  const deliveryAddressKey = contact.deliveryRequested && contact.deliveryStreet.trim().length > 3 && /^\d{5}$/.test(contact.deliveryPostalCode.trim()) && contact.deliveryCity.trim().length > 1 ? `${contact.deliveryStreet.trim()}, ${contact.deliveryPostalCode.trim()} ${contact.deliveryCity.trim()}` : "";
  const deliveryLocation = items[0]?.location ?? "";
  useEffect(() => {
    if (!deliveryAddressKey || !deliveryLocation) { setDeliveryKm({ key: "", km: null, loading: false }); return; }
    let cancelled = false;
    setDeliveryKm({ key: deliveryAddressKey, km: null, loading: true });
    const timer = setTimeout(async () => {
      const { data, error } = await supabase.functions.invoke("geo-address", { body: { action: "distance", locationId: deliveryLocation, address: `${deliveryAddressKey}, Germany` } });
      if (!cancelled) setDeliveryKm({ key: deliveryAddressKey, km: error || !Number.isFinite(data?.roundedKm) ? null : Number(data.roundedKm), loading: false });
    }, 700);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [deliveryAddressKey, deliveryLocation]);
  const delivery: CartDeliveryQuote | null = contact.deliveryRequested && deliveryKm.key === deliveryAddressKey && !deliveryKm.loading && deliveryAddressKey
    ? deliveryKm.km === null ? { status: "on_request", reason: "distance", product_name: null, km: 0 } : cartDeliveryQuote(quotes.map(line => ({ category: line.category, product_name: line.product_name, quantity: items.find(item => item.id === line.id)?.quantity ?? 1 })), deliveryKm.km)
    : null;
  const deliveryNet = delivery?.status === "priced" ? delivery.net : 0;
  const partial = quotes.length !== quoteItems.length || quotes.some(line => line.rental_net === null || line.addons.some(addon => addon.amount === null));
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!catalogueReady || getManagedProductsCacheStatus() !== "loaded") { setSendError("Artikel bitte nach Wiederherstellung erneut prüfen. Dein Warenkorb bleibt erhalten."); return; }
    if (contactInvalid) { setSendError("Bitte Kontaktdaten und Adresse vollständig angeben."); return; }
    if (sending || !state.cart || cartExpired(state.cart) || !coupon.valid || !items.length) return;
    if (pickupConfirmationRequired(contact.deliveryRequested, contact.pickupConfirmed)) { setSendError("Bitte bestätige, dass du die Artikel selbst abholst."); return; }
    setSending(true); setSendError("");
    const first = items[0], location = getLocationById(first.location);
    if (!location) { setSending(false); return; }
    const { data, error } = await supabase.functions.invoke("send-inquiry-email", { body: { ...contact, companyName: type === "business" ? contact.companyName.trim() : "", bankDiscountShown: bankDiscountAvailable, productName: first.product_name, locationName: location.name, locationEmail: location.email, locationPhone: location.phone, locationAddress: location.address, startDate: first.start_date, startTime: first.start_time, endDate: first.end_date, endTime: first.end_time, customerKind: type === "private" ? "private" : "business", items, cartRequestId: state.cart.requestId, cartExpiresAt: state.cart.expiresAt } });
    setSending(false);
    if (error || data?.error) { setSendError(data?.error ?? "Anfrage nicht gespeichert. Bitte erneut versuchen."); return; }
    setDone(data?.order_code ? `Deine Anfrage #${data.order_code} ist eingegangen.` : "Deine Mietanfrage ist eingegangen."); save(null); setContact(emptyContact);
  };
  if (signing || route.pathname.startsWith("/b2b")) return null;
  return <>
    <Dialog open={snapshot.open} onOpenChange={open => { if (!open) { checkoutQueue.current = null; pendingBundle = []; } update({ open, edit: open ? state.edit : null, ...(open ? {} : { notice: "" }) }); }}>
      <DialogContent className="left-2 right-2 w-auto min-w-0 translate-x-0 sm:left-[50%] sm:right-auto sm:w-full sm:translate-x-[-50%] max-w-3xl max-h-[92dvh] overflow-y-auto overflow-x-hidden overscroll-contain [&>*]:min-w-0 p-4 sm:p-6 [&>button]:right-3 [&>button]:top-3">
        <DialogHeader className="pr-6"><DialogTitle>{inCheckout ? "Mietanfrage abschließen" : edit ? "Artikel in den Warenkorb legen" : done ? "Deine Mietanfrage" : showingSignReceipt ? "Deine Schilderbuchung" : step === "contact" ? (signCart ? "Halteverbotsschilder buchen" : "Mietanfrage abschließen") : "Dein Anfrage-Warenkorb"}</DialogTitle><DialogDescription>{inCheckout ? "Ergänze bei Bedarf passende Zusatzartikel und Versicherungen. Danach folgen deine Kontaktdaten." : edit ? "Wähle Zeitraum und Menge. Zusatzartikel und Versicherungen wählst du später beim Abschluss der Mietanfrage." : done ? "Verfügbarkeit wird nach deiner Anfrage bestätigt." : (signCart || showingSignReceipt) ? "Reservierung und Zahlung für deine Halteverbotsschilder-Sets." : step === "contact" ? "Ergänze deine Kontaktdaten und klicke auf „Mietanfrage senden“. Verfügbarkeit und verbindlichen Preis bestätigen wir anschließend." : "Deine Artikel sind vorgemerkt. Lege weitere Artikel ein oder klicke auf „Mietanfrage abschließen“, wähle Zusatzartikel und Versicherungen, ergänze deine Kontaktdaten und sende die Mietanfrage ab."}</DialogDescription></DialogHeader>
        {snapshot.cart && !showingSignReceipt && <p className="flex items-center gap-2 text-sm font-semibold text-primary"><Clock className="h-4 w-4" />Warenkorb läuft ab in {Math.floor(remaining / 60)}:{String(remaining % 60).padStart(2, "0")} · danach werden ungesendete Artikel entfernt.</p>}
        {done ? <p role="status">{done} Unser Team prüft deine Anfrage und meldet sich bei dir.</p> : snapshot.expired && !edit ? <p role="status">Dein Warenkorb ist abgelaufen. Bitte wähle deine Artikel erneut.</p> : null}
        {!done && <RadioGroup className="flex flex-wrap gap-4" value={type} onValueChange={value => { if (value === "private" || value === "business") setCustomerType(value); }} aria-label="Kundenart">{([['private', 'Privatkunde'], ['business', 'Geschäftskunde']] as const).map(([value, label]) => <label key={value} className="flex items-center gap-2 text-sm"><RadioGroupItem value={value} />{label}</label>)}</RadioGroup>}
        {bankDiscountAvailable && !done && !showingSignReceipt && !signCart && edit?.product_slug !== SIGN_PRODUCT_SLUG && <aside aria-label="Überweisungsrabatt" className="border-l-4 border-primary bg-primary/5 px-3 py-2 text-sm">
          <p className="font-semibold text-primary">3 % Überweisungsrabatt</p>
          <p>Wenn du den gesamten Mietbetrag per Überweisung bezahlst, erhältst du 3 % Rabatt auf Miete und vereinbarte Zusatzleistungen – nach sonstigen Rabatten. Mehrere Überweisungen sind möglich; bei gemischten Zahlungsarten entfällt der Rabatt.</p>
          <p className="mt-1 text-muted-foreground">Kaution, Schäden und städtische Gebühren sind ausgenommen. Die angezeigten Preise enthalten diesen Rabatt noch nicht; im Angebot wird er gesondert ausgewiesen. Online zahlst du den regulären Preis ohne Aufschlag.</p>
        </aside>}
        {edit && (step === "package" || step === "period" || step === "accessories" || step === "options") && <div className="flex items-center gap-3 rounded-md border border-border p-3">{edit.image && <img src={edit.image} alt="" className="h-14 w-14 shrink-0 object-contain" />}<div className="min-w-0"><p className="break-words font-semibold">{edit.product_name}</p><p className="text-sm text-muted-foreground">Standort {getLocationById(edit.location)?.name}</p><p className="text-sm font-semibold">{editDeposit === null ? depositNote : `Kaution: ${depositPrice(editDeposit)}`}</p></div></div>}
        {edit && step === "period" && pendingBundle.length > 0 && <div className="rounded-md border border-primary/40 bg-primary/5 p-3 text-sm" data-testid="bundle-summary"><p className="font-semibold">Gemeinsamer Zeitraum für dein Paket</p><p>Abhol- und Rückgabezeit gelten für alle {pendingBundle.length + 1} Geräte:</p><ul className="mt-1 list-disc pl-5">{[edit, ...pendingBundle].map(row => <li key={row.id} className="break-words">{row.quantity} × {row.product_name}</li>)}</ul></div>}
        {snapshot.notice && <p role={snapshot.noticeError ? "alert" : "status"} className={`rounded-md border p-3 text-sm ${snapshot.noticeError ? "border-destructive/50 bg-destructive/5" : "border-primary/40 bg-primary/5"}`}>{snapshot.notice}</p>}
        {edit && (step === "package" || step === "period" || step === "accessories" || step === "options") && <ol className="grid grid-cols-3 gap-2 break-words text-xs font-semibold" aria-label="Fortschritt">{(edit.product_slug === SIGN_PRODUCT_SLUG ? [['package', '1 · Paket'], ['period', '2 · Zeitraum'], ['cart', '3 · Warenkorb']] : (inCheckout ? [['accessories', '1 · Zusatzartikel'], ['options', '2 · Versicherungen'], ['contact', '3 · Kontaktdaten']] : [['period', '1 · Zeitraum'], ['cart', '2 · Warenkorb'], ['contact', '3 · Abschluss']])).map(([key, label]) => <li key={key} aria-current={step === key ? "step" : undefined} className={`border-b-2 pb-1 ${step === key ? "border-primary text-primary" : "border-border text-muted-foreground"}`}>{label}</li>)}</ol>}
        {edit && step === "package" && <SignPackageSelection value={edit.sign_package ?? null} onChange={sign_package => patch({ sign_package })} location={edit.location} address={zoneAddress} quote={setupQuote} onAddressChange={next => patch({ sign_zone_street: next.zoneStreet ?? zoneAddress.zoneStreet, sign_zone_postal_code: next.zonePostalCode ?? zoneAddress.zonePostalCode, sign_zone_city: next.zoneCity ?? zoneAddress.zoneCity, sign_setup_gross_cents: undefined, sign_setup_quote_key: undefined })} />}
        {edit && edit.sign_package === "sorglos" && step === "package" && <SignPermitChoice value={edit.sign_permit_mode} onChange={sign_permit_mode => patch({ sign_permit_mode })} />}
        {edit && step === "period" && tariffs?.price_base_1_3_cd != null && <p className="text-sm font-semibold">Grundtarif 1–3 Kalendertage: {displayPrice(tariffs.price_base_1_3_cd, type)} pro {parseSetSize(edit.product_name) ? "Set" : "Artikel"}</p>}
        {edit && step === "period" && <RentalPeriodStep weekly={isWeek} edit={edit} patch={patch} weekendPrice={weekendNet != null ? displayPrice(weekendNet, type) : null} weekendActive={!isWeek && !loading && !!edit && !!weekendTariff({ date: edit.start_date, time: edit.start_time }, { date: edit.end_date, time: edit.end_time }, { price_weekend_num: weekendNet })} />}
        {edit && step === "accessories" && <CartAccessories item={edit} existing={[...items, edit]} onAdd={item => save(addCartItem(state.cart, item))} />}
        {edit && step === "options" && <div className="space-y-2">{editQuote?.options.map(option => { const locked = option.is_default; const checked = option.is_default || edit.selected_addons.includes(option.key); return <label key={option.key} className={`flex items-start gap-3 rounded-md border p-3 ${checked ? "border-primary bg-primary/5" : "border-border"}`}><Checkbox className="mt-0.5" disabled={locked} checked={checked} onCheckedChange={value => patch({ selected_addons: value === true ? [...edit.selected_addons.filter(key => !(key.startsWith("sb_reduktion") && option.key.startsWith("sb_reduktion")) && (!editQuote?.options.find(o => o.key === key)?.surcharge_percent || !option.surcharge_percent)), option.key] : edit.selected_addons.filter(key => key !== option.key) })} /><span className="min-w-0 flex-1 break-words text-sm"><span className="block font-semibold">{option.label}</span>{option.key === FREE_CANCELLATION_OPTION.key && <span className="block text-muted-foreground">{cancellationNote}</span>}{option.is_default && <span className="mt-1 inline-block rounded bg-muted px-1.5 py-0.5 text-xs">Pflicht</span>}{option.deductible ? <span className="block text-muted-foreground">Selbstbeteiligung {displayPrice(option.deductible, "business")}</span> : null}{option.key.startsWith("sb_reduktion") && !option.surcharge_percent && <span className="block text-muted-foreground">Konditionen werden im Angebot bestätigt</span>}</span>{!(option.key.startsWith("sb_reduktion") && !option.surcharge_percent) && (option.amount !== null || option.key === FREE_CANCELLATION_OPTION.key) && <span className="max-w-[40%] text-right break-words text-sm font-semibold">{addonPrice(option.key, option.amount)}</span>}</label>; })}</div>}
        {edit && (step === "package" || step === "period" || step === "accessories" || step === "options") && <div className="sticky -bottom-4 sm:-bottom-6 -mx-4 sm:-mx-6 border-t border-border bg-background px-4 sm:px-6 py-3 space-y-2">
          <p className="flex flex-wrap justify-between gap-x-3 text-sm font-semibold">{editDeposit === null ? depositNote : <><span>Kaution</span><span>{depositPrice(editDeposit)}</span></>}</p>
          {validPeriod && editQuote?.rental_net != null && <div className="flex items-baseline justify-between gap-3"><span className="text-sm text-muted-foreground">{edit.product_slug === SIGN_PRODUCT_SLUG ? (edit.sign_package === "sorglos" ? "Rundum-Sorglos-Paket" : "Schildermiete") : editQuote.pricing_scheme === "woche" ? "Miete pauschal" : editQuote.unit === "pauschal" ? "Wochenendtarif" : `${editQuote.duration} ${unitLabel(editQuote.duration, editQuote.unit)} Miete`}</span><span className="text-lg font-bold">{loading ? <Loader2 className="h-4 w-4 animate-spin" aria-label="Preis wird berechnet" /> : price(editQuote.rental_net)}</span></div>}
          {validPeriod && edit?.product_slug !== SIGN_PRODUCT_SLUG && !isWeek && editQuote?.rental_net == null && weekendTariff({ date: edit.start_date, time: edit.start_time }, { date: edit.end_date, time: edit.end_time }, { price_weekend_num: 1 }) && <p className="text-sm font-semibold text-primary">Wochenendtarif · Preis im Angebot</p>}
          {quoteItems.length > 1 && <p className="text-xs text-muted-foreground">{quoteItems.length} Artikel inkl. Zusatzartikeln</p>}
          {cartQuoteTotal(quotes) > 0 && <div role="status" aria-live="polite" className="flex items-baseline justify-between gap-3 border-t border-border pt-2"><span className="text-sm font-semibold">{partial ? "Zwischensumme" : "Gesamt inkl. Optionen"}</span><span className="text-lg font-bold">{loading ? <Loader2 className="h-4 w-4 animate-spin" aria-label="Preis wird berechnet" /> : price(cartQuoteTotal(quotes))}</span></div>}
          {step === "package" ? <Button className="w-full" disabled={!packageReady || !signConfig} onClick={() => setStep("period")}>Weiter zum Zeitraum</Button> : step === "period" ? <><Button variant="outline" className="w-full" onClick={() => edit.product_slug === SIGN_PRODUCT_SLUG ? setStep("package") : (pendingBundle = [], update({ edit: null, notice: "" }))}><ArrowLeft className="h-4 w-4" />{edit.product_slug === SIGN_PRODUCT_SLUG ? "Zurück zur Paketwahl" : "Zurück zum Warenkorb"}</Button>{!validPeriod && <p className="text-xs text-muted-foreground">Abhol- und Rückgabetag im Kalender wählen, dann jeweils die Uhrzeit.</p>}<Button className="w-full" disabled={!validPeriod || loading || !!quoteError} onClick={() => { if (edit.product_slug === SIGN_PRODUCT_SLUG) { if (!packageReady) return; save(addCartItem(state.cart, edit)); update({ edit: null, expired: false }); setStep("cart"); } else { if (pendingBundle.length) { if (!finishBundle([edit, ...pendingBundle], edit)) return; } else { if (items.length >= 30 && !items.some(item => item.id === edit.id)) return; save(addCartItem(state.cart, edit)); } update({ edit: null, expired: false }); setStep("cart"); } }}><ShoppingCart className="h-4 w-4 shrink-0" />{items.some(item => item.id === edit.id) ? "Änderungen übernehmen" : "In den Warenkorb legen"}</Button></>
            : step === "accessories" ? <div className="flex flex-wrap gap-2"><Button variant="outline" onClick={leaveCheckout}><ArrowLeft className="h-4 w-4" />Zum Warenkorb</Button><Button className="min-w-0 flex-1 h-auto min-h-10 whitespace-normal" disabled={loading || !!quoteError} onClick={() => setStep("options")}>Weiter zu Versicherungen</Button></div> : <div className="flex flex-wrap gap-2"><Button variant="outline" onClick={() => setStep("accessories")}><ArrowLeft className="h-4 w-4" />Zurück</Button><Button className="min-w-0 flex-1 h-auto min-h-10 whitespace-normal" disabled={loading || !!quoteError || items.length >= 30 && !items.some(item => item.id === edit.id)} onClick={nextCheckoutItem}>{(checkoutQueue.current ?? []).some(id => items.some(item => item.id === id)) ? "Weiter zum nächsten Artikel" : "Weiter zu Kontaktdaten"}</Button></div>}
        </div>}
        {!edit && !done && !showingSignReceipt && step === "cart" && <div className="space-y-4">{items.map(item => { const quote = quotes.find(line => line.id === item.id); return <div key={item.id} className="flex items-start gap-3 border-b border-border pb-4">{item.image && <img src={item.image} alt={item.product_name} className="h-16 w-16 object-contain shrink-0" />}<div className="min-w-0 flex-1"><strong>{item.product_name}</strong>{item.product_slug === SIGN_PRODUCT_SLUG && <p className="text-sm font-semibold text-primary">{item.sign_package === "sorglos" ? "Rundum-Sorglos-Paket" : item.sign_package === "standard" ? "Nur Schildermiete · Selbstabholung" : "Paket noch auswählen"}</p>}<p className="text-sm">{item.product_slug === SIGN_PRODUCT_SLUG ? `${item.quantity} ${item.quantity === 1 ? "Set" : "Sets"}` : quantityLabel(item.quantity, parseSetSize(item.product_name))} · {getLocationById(item.location)?.name}</p><div className="my-2 flex flex-wrap items-center gap-2"><Label htmlFor={`cart-quantity-${item.id}`} className="text-xs">{parseSetSize(item.product_name) ? "Anzahl Sets" : "Anzahl"}</Label><Input id={`cart-quantity-${item.id}`} type="number" min={1} max={9999} step={1} className="h-9 w-20" value={item.quantity} onChange={event => { const quantity = Number(event.target.value); if (Number.isInteger(quantity) && quantity >= 1 && quantity <= 9999 && state.cart) save(addCartItem(state.cart, { ...item, quantity })); }} /></div><p className="text-sm">{item.start_date} {item.start_time} – {item.end_date} {item.end_time}</p>{item.product_slug !== SIGN_PRODUCT_SLUG && quote?.pricing_scheme !== "woche" && (weekendTariff({ date: item.start_date, time: item.start_time }, { date: item.end_date, time: item.end_time }, { price_weekend_num: 1 })) && <p className="text-sm font-semibold text-primary">{quote?.rental_net != null ? "Wochenendtarif" : "Wochenendtarif · Preis im Angebot"}</p>}{quote?.rental_net != null && <p className="font-semibold">{price(quote.rental_net)}</p>}{quote?.addons.filter(addon => addon.amount != null || addon.key === FREE_CANCELLATION_OPTION.key).map(addon => <p key={addon.key} className="text-sm">{addon.label}: {addonPrice(addon.key, addon.amount)}{addon.key === FREE_CANCELLATION_OPTION.key && <span className="block text-xs text-muted-foreground">{cancellationNote}</span>}</p>)}<p className="mt-2 text-sm font-semibold">{itemDeposit(item) === null ? depositNote : `Kaution: ${depositPrice(itemDeposit(item) ?? 0)}`}</p></div><div className="flex flex-col gap-2"><Button size="icon" variant="ghost" aria-label={`${item.product_name} bearbeiten`} onClick={() => update({ edit: item })}><Pencil className="h-4 w-4" /></Button><Button size="icon" variant="ghost" aria-label={`${item.product_name} entfernen`} onClick={() => { const cart = state.cart; if (cart) save(cart.items.length === 1 ? null : { ...cart, items: cart.items.filter(row => row.id !== item.id) }); }}><Trash2 className="h-4 w-4" /></Button></div></div>; })}{!items.length && !snapshot.expired && <div className="space-y-3"><p>Dein Anfrage-Warenkorb ist leer.</p>{signReceipt && <Button variant="outline" className="w-full" onClick={() => setStep("contact")}>Zur reservierten Schilderbuchung</Button>}</div>}<div className="border-t border-border pt-3 space-y-1" role="status" aria-live="polite">{cartQuoteTotal(quotes) > 0 && <p className="flex justify-between gap-3 font-bold"><span>{partial ? "Zwischensumme" : "Gesamt inkl. Optionen"}</span><span>{loading ? <Loader2 className="h-4 w-4 animate-spin" aria-label="Preis wird berechnet" /> : price(cartQuoteTotal(quotes))}</span></p>}{depositTotal > 0 && <><p className="flex justify-between gap-3 font-semibold"><span>Kaution{depositUnknown ? " (teilweise)" : " gesamt"}</span><span>{depositPrice(depositTotal)}</span></p><p className="text-xs text-muted-foreground">Kaution separat zur Miete, ohne Umsatzsteuer.</p></>}{depositUnknown && items.length > 0 && <p className="text-xs text-muted-foreground">{depositNote}</p>}</div><Button asChild variant="outline" className="w-full" onClick={() => update({ open: false })}><Link to={cartCategoryPath(items)}>Weitere Artikel auswählen</Link></Button>{items.length > 0 && <Button className="w-full" onClick={() => { if (signCart && !signCartPackage(items)) { const first = items[0]; if (first) update({ edit: first }); } else if (signCart) setStep("contact"); else startCheckout(); }} disabled={loading || !!quoteError}>{signCart ? "Weiter zur Buchung" : "Mietanfrage abschließen"}</Button>}</div>}
        {!edit && (showingSignReceipt || step === "contact" && signCart) && <SignBookingCheckout key={showingSignReceipt ? "receipt" : snapshot.cart?.requestId ?? "checkout"} showReceipt={showingSignReceipt} items={items} requestId={snapshot.cart?.requestId ?? ""} expiresAt={snapshot.cart?.expiresAt ?? 0} customerKind={type} onReserved={() => { setSignReceipt(true); save(null); setStep("contact"); }} onBack={() => setStep("cart")} onNew={() => { setSignReceipt(false); setStep("cart"); }} />}
        {!edit && !showingSignReceipt && step === "contact" && !signCart && items.length > 0 && <form onSubmit={submit} className="space-y-4"><Button type="button" variant="outline" onClick={() => setStep("cart")}><ArrowLeft className="h-4 w-4" />Zurück zum Warenkorb</Button><div className="space-y-2">{items.map(item => <p key={item.id} className="text-sm"><strong>{item.product_name}</strong>{item.product_slug === SIGN_PRODUCT_SLUG && <p className="text-sm font-semibold text-primary">{item.sign_package === "sorglos" ? "Rundum-Sorglos-Paket" : item.sign_package === "standard" ? "Nur Schildermiete · Selbstabholung" : "Paket noch auswählen"}</p>}<br />{item.start_date} {item.start_time} – {item.end_date} {item.end_time}<span className="block font-semibold">{itemDeposit(item) === null ? depositNote : `Kaution: ${depositPrice(itemDeposit(item) ?? 0)}`}</span>{item.product_slug !== SIGN_PRODUCT_SLUG && managed.find(p => p.slug === item.product_slug)?.pricing_scheme !== "woche" && weekendTariff({ date: item.start_date, time: item.start_time }, { date: item.end_date, time: item.end_time }, { price_weekend_num: 1 }) && <span className="block font-semibold text-primary">{quotes.find(line => line.id === item.id)?.unit === "pauschal" ? "Wochenendtarif" : "Wochenendtarif · Preis im Angebot"}</span>}</p>)}</div><div className="grid grid-cols-1 sm:grid-cols-2 gap-4">{type === "business" && <div className="sm:col-span-2"><Label htmlFor="cart-contact-companyName">Firmenname</Label><Input id="cart-contact-companyName" name="organization" autoComplete="organization" maxLength={200} value={contact.companyName} onChange={e => setContact({ ...contact, companyName: e.target.value })} /></div>}{([['name','Vor- und Nachname'],['email','E-Mail'],['phone','Telefon'],['street','Straße und Hausnummer'],['postalCode','Postleitzahl'],['city','Ort']] as const).map(([key,label]) => <div key={key}><Label htmlFor={`cart-contact-${key}`}>{label} *</Label><Input id={`cart-contact-${key}`} type={key === 'email' ? 'email' : key === 'phone' ? 'tel' : 'text'} aria-invalid={!!contactErrors[key]} className={contactErrors[key] ? "border-destructive bg-destructive/10 focus-visible:ring-destructive" : ""} required value={contact[key]} onChange={e => setContact({ ...contact, [key]: e.target.value })} /></div>)}</div><Label htmlFor="cart-coupon">Gutscheincode (optional)</Label><Input id="cart-coupon" value={contact.couponCode} maxLength={20} onChange={e => setContact({ ...contact, couponCode: e.target.value.toUpperCase() })} />{coupon.message && <p role="status" className="text-sm">{coupon.message}</p>}<label className="flex items-center gap-2 text-sm"><Checkbox checked={contact.deliveryRequested} onCheckedChange={value => setContact({ ...contact, deliveryRequested: value === true, pickupConfirmed: false })} />Lieferung & Abholung gewünscht</label>{contact.deliveryRequested && <div className="space-y-3"><DeliveryAddressFields value={contact} onChange={next => setContact(current => ({ ...current, ...next }))} /><div role="status" className="rounded-md border border-border bg-muted/40 p-3 text-sm">{!deliveryAddressKey ? "Bitte vollständige Lieferadresse eingeben – die Lieferkosten werden dann automatisch berechnet." : deliveryKm.loading ? <span className="flex items-center gap-2"><Loader2 className="h-4 w-4 animate-spin" />Lieferkosten werden berechnet …</span> : delivery?.status === "priced" ? <><span className="flex justify-between gap-3 font-semibold"><span>Lieferung + Abholung</span><span>{price(delivery.net)}</span></span><span className="block text-muted-foreground">{delivery.km} km · berechnet nach „{delivery.product_name}“ (größtes Gerät){delivery.two_machines ? " · Aufschlag für 2 Maschinen" : ""}</span></> : delivery?.status === "on_request" ? (delivery.reason === "tieflader" ? `Lieferung per Tieflader für „${delivery.product_name}“ – Kosten nennen wir dir im Angebot.` : "Für diese Adresse (über 50 km oder nicht gefunden) nennen wir dir die Lieferkosten im Angebot.") : null}</div></div>}<Label htmlFor="cart-message">Kommentar / weitere Wünsche</Label><Input id="cart-message" value={contact.message} onChange={e => setContact({ ...contact, message: e.target.value })} /><div className="space-y-1">{rentTotal > 0 && <p>Miete: {price(rentTotal)}</p>}{addonTotal > 0 && <p>Optionen: {price(addonTotal)}</p>}{deliveryNet > 0 && <p>Lieferung: {price(deliveryNet)}</p>}{discount > 0 && <p>Gutschein: −{price(discount)}</p>}</div>{rentTotal + addonTotal + deliveryNet - discount > 0 && <strong className="block">{partial || (contact.deliveryRequested && delivery?.status !== "priced") ? "Zwischensumme" : "Voraussichtliche Summe"}: {price(rentTotal + addonTotal + deliveryNet - discount)}</strong>}{depositTotal > 0 && <><p className="font-semibold">Kaution{depositUnknown ? " (teilweise)" : " gesamt"}: {depositPrice(depositTotal)}</p><p className="text-xs text-muted-foreground">Kaution zusätzlich zur Mietsumme, ohne Umsatzsteuer.</p></>}{depositUnknown && <p className="text-xs text-muted-foreground">{depositNote}</p>}<p className="text-xs text-muted-foreground">{type === "private" ? "Inklusive 19 % USt." : "Netto zzgl. 19 % USt."} Verbindlicher Preis und gegebenenfalls Kaution im Angebot.</p>{!contact.deliveryRequested && <div className="space-y-2 border-t border-border pt-4"><p className="font-semibold">Sie wollen wirklich selbst abholen?</p><label className="flex items-start gap-3 text-sm"><Checkbox className="mt-0.5" checked={contact.pickupConfirmed} onCheckedChange={value => { setContact({ ...contact, pickupConfirmed: value === true }); setSendError(""); }} /><span>Ja, ich hole die Artikel selbst am jeweiligen Standort ab und bringe sie zurück.</span></label></div>}{sendError && <p role="alert" className="text-destructive">{sendError}</p>}<div className="flex gap-2"><Button type="button" variant="outline" onClick={() => setStep("cart")}>Zurück</Button><Button type="submit" className="flex-1" disabled={contactInvalid || sending || !coupon.valid || loading || !!quoteError || pickupConfirmationRequired(contact.deliveryRequested, contact.pickupConfirmed)}>{sending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Mietanfrage senden"}</Button></div></form>}
        {quoteNotice && !quoteError && <p role="status" className="text-sm text-muted-foreground">{quoteNotice}</p>}{quoteError && <p role="alert" className="text-destructive">{quoteError}</p>}
      </DialogContent>
    </Dialog>
  </>;
}