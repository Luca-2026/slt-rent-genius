import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { SIGN_PRODUCT_SLUG, signLastRentalDate, validSignRentalRange } from "../../../supabase/functions/_shared/sign-direct-booking";
import { signEarliestDay, signLeadError, SIGN_EXISTING_PERMIT_LEAD_HOURS } from "../../../supabase/functions/_shared/sign-booking-lead";
import { de } from "date-fns/locale";
import { format, startOfDay, startOfMonth, endOfMonth } from "date-fns";
import { Minus, Plus, CalendarDays, BadgePercent } from "lucide-react";
import { addDays } from "date-fns";
import { Calendar } from "@/components/ui/calendar";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { pickupWindowForDate, getLocationInfoById } from "@/data/locationData";
import { validCalendarDate, isSignSelfPickup } from "../../../supabase/functions/_shared/public-rental-period";
import type { RentalCartItem } from "@/lib/rentalCart";
import { readSignAvailability } from "./signAvailability";

const toIso = (d: Date) => format(d, "yyyy-MM-dd");
const fromIso = (iso: string) => new Date(`${iso}T12:00:00`);

/** 30-Minuten-Raster innerhalb des Standortfensters (Mülheim: nach Vereinbarung). */
export function timeSlots(open: string, close: string): string[] {
  const toMin = (v: string) => Number(v.slice(0, 2)) * 60 + Number(v.slice(3, 5));
  const slots: string[] = [];
  for (let m = Math.ceil(toMin(open) / 30) * 30; m <= toMin(close); m += 30) slots.push(`${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`);
  if (!slots.includes(close) && toMin(close) % 30 !== 0) slots.push(close);
  return slots;
}

/** Nächster Freitag (heute zählt, wenn noch vor 16 Uhr) für den Wochenendtarif Fr 16:00 – Mo 09:30. */
export function nextWeekendStart(now: Date): Date {
  const d = startOfDay(now);
  const diff = (5 - d.getDay() + 7) % 7;
  const friday = addDays(d, diff);
  return diff === 0 && now.getHours() >= 16 ? addDays(friday, 7) : friday;
}

export function RentalPeriodStep({ edit, patch, weekendPrice, weekendActive, weekly = false }: { edit: RentalCartItem; patch: (next: Partial<RentalCartItem>) => void; weekendPrice: string | null; weekendActive: boolean; weekly?: boolean }) {
  const isSign = edit.product_slug === SIGN_PRODUCT_SLUG;
  const selfPickup = isSignSelfPickup(edit);
  const [month, setMonth] = useState(new Date());
  const [availability, setAvailability] = useState<Record<string, number>>({});
  const [availabilityError, setAvailabilityError] = useState("");
  const [availabilityLoading, setAvailabilityLoading] = useState(false);
  const [retryVersion, setRetryVersion] = useState(0);
  useEffect(() => {
    if (!isSign) return;
    let active = true;
    let reading = false;
    setAvailability({});
    setAvailabilityError("");
    const read = async () => {
      if (reading || !active) return;
      reading = true;
      setAvailabilityLoading(true);
      const ranges = [{ from: toIso(startOfMonth(month)), to: toIso(endOfMonth(addDays(endOfMonth(month), 1))) }];
      const end = signLastRentalDate(edit.start_date);
      if (end) ranges.push({ from: edit.start_date, to: end });
      try {
        const days = await readSignAvailability(ranges, range => supabase.functions.invoke("sign-booking", { timeout: 15000, body: { action: "availability", location: edit.location, ...range } }));
        if (!active) return;
        setAvailability(days);
        setAvailabilityError("");
      } catch {
        if (!active) return;
        setAvailability({});
        setAvailabilityError("Belegung derzeit nicht verfügbar. Bitte erneut versuchen.");
      } finally {
        reading = false;
        if (active) setAvailabilityLoading(false);
      }
    };
    void read(); const timer = window.setInterval(read, 60000);
    return () => { active = false; clearInterval(timer); };
  }, [isSign, edit.location, edit.start_date, month, retryVersion]);
  const lastDate = isSign ? signLastRentalDate(edit.start_date) : null;
  const baseLastDate = isSign ? signLastRentalDate(edit.start_date, 10) : null;
  const blocked = (day: Date) => isSign && (availability[toIso(day)] == null || availability[toIso(day)] < edit.quantity);
  const info = getLocationInfoById(edit.location);
  const flexible = edit.location === "muelheim";
  const windowFor = (iso: string) => selfPickup && validCalendarDate(iso) ? { open: "00:00", close: "23:59" } : flexible && validCalendarDate(iso) && fromIso(iso).getDay() !== 0 ? { open: "07:00", close: "18:00" } : pickupWindowForDate(info, iso);
  const minSetupDay = edit.sign_package === "sorglos" && edit.sign_permit_mode ? signEarliestDay(edit.sign_permit_mode) : "";
  const leadError = signLeadError(edit.sign_package ?? "", edit.sign_permit_mode, edit.start_date, edit.start_time);
  const today = startOfDay(new Date());
  const from = validCalendarDate(edit.start_date) ? fromIso(edit.start_date) : undefined;
  const to = validCalendarDate(edit.end_date) ? fromIso(edit.end_date) : undefined;

  const field = (prefix: "start" | "end", label: string) => {
    const date = prefix === "start" ? edit.start_date : edit.end_date;
    const time = prefix === "start" ? edit.start_time : edit.end_time;
    const win = validCalendarDate(date) ? windowFor(date) : null;
    const slots = win ? timeSlots(win.open, win.close) : [];
    return <div className="rounded-md border border-border bg-muted/40 p-3">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="mt-1 font-semibold">{validCalendarDate(date) ? format(fromIso(date), "EEE, dd.MM.yyyy", { locale: de }) : "Im Kalender wählen"}</p>
      {validCalendarDate(date) && (win ? <Select value={slots.includes(time) ? time : undefined} onValueChange={value => patch(prefix === "start" ? { start_time: value } : { end_time: value })}>
        <SelectTrigger className="mt-2 h-10 bg-background" aria-label={`${label} Uhrzeit`}><SelectValue placeholder="Uhrzeit wählen" /></SelectTrigger>
        <SelectContent className="max-h-64">{slots.map(slot => { const tariff = !isSign && !weekly && ((prefix === "start" && fromIso(date).getDay() === 5 && slot === "16:00") || (prefix === "end" && fromIso(date).getDay() === 1 && slot === "09:30")); return <SelectItem key={slot} value={slot} className={tariff ? "bg-accent/15 font-semibold" : undefined}>{slot} Uhr{tariff ? (prefix === "start" ? " · Wochenendtarif ab hier" : " · Wochenendtarif bis hier") : ""}</SelectItem>; })}</SelectContent>
      </Select> : <p className="mt-2 text-sm text-destructive">An diesem Tag geschlossen</p>)}
      {!isSign && !weekly && win && ((prefix === "start" && fromIso(date).getDay() === 5) || (prefix === "end" && fromIso(date).getDay() === 1)) && <p className="mt-1 text-xs font-semibold text-accent-foreground"><span className="rounded bg-accent/20 px-1.5 py-0.5">Wochenendtarif: {prefix === "start" ? "Abholung ab 16:00 Uhr" : "Rückgabe bis 09:30 Uhr"}</span></p>}
      {win && <p className="mt-1 text-xs text-muted-foreground">{selfPickup ? "Selbstabholung und Rückgabe rund um die Uhr · videoüberwachter Standort" : flexible ? "Nach Vereinbarung" : `Geöffnet ${win.open}–${win.close} Uhr`}</p>}
    </div>;
  };

  return <div className="space-y-4">
    {weekly && <p className="text-sm text-muted-foreground">1 Miettag = 24 Stunden. Ab dem 4. Miettag Abrechnung je angefangener Woche.</p>}
    {!isSign && !weekly && <div className={`grid grid-cols-[auto_1fr] items-start gap-x-3 gap-y-2 rounded-md border p-3 ${weekendActive ? "border-accent bg-accent/15" : "border-accent/60 bg-accent/5"}`}>
      <BadgePercent className="mt-0.5 h-5 w-5 shrink-0 text-accent" />
      <div className="min-w-0 text-sm"><p className="font-semibold">{weekendActive ? "Wochenendtarif aktiv" : (weekendPrice ? `Wochenendtarif ${weekendPrice}` : "Wochenendtarif · Preis im Angebot")}</p><p className="text-muted-foreground">Abholung Fr ab 16:00, Rückgabe Mo bis 09:30 – Abholtag Freitag, Rückgabetag Montag.</p></div>
      {!weekendActive && <Button type="button" size="sm" variant="outline" className="col-span-2 w-full border-accent sm:col-span-1 sm:col-start-2 sm:w-fit" onClick={() => { const fri = nextWeekendStart(new Date()); patch({ start_date: toIso(fri), start_time: "16:00", end_date: toIso(addDays(fri, 3)), end_time: "09:30" }); }}>Nächstes Wochenende wählen</Button>}
    </div>}
    {isSign && <p role="status" className="text-sm font-semibold">1–10 Tage zum Grundpreis.{baseLastDate && <> Enthalten bis {format(fromIso(baseLastDate), "dd.MM.yyyy")}.</>}</p>}
    {edit.sign_package === "sorglos" && <p role="status" className="text-sm font-semibold text-primary">Früheste Aufstellung: {minSetupDay.split("-").reverse().join(".")} · {edit.sign_permit_mode === "slt" ? "14 Werktage (Mo–Sa, ohne NRW-Feiertage)" : `mindestens ${SIGN_EXISTING_PERMIT_LEAD_HOURS} Stunden Vorlauf`}</p>}
    {edit.start_date && leadError && <p role="alert" className="text-sm text-destructive">{leadError}</p>}
    {isSign && availabilityLoading && <p className="text-sm text-muted-foreground">Belegung wird geprüft …</p>}
    {availabilityError && <div className="flex flex-wrap items-center gap-2"><p role="alert" className="text-sm text-destructive">{availabilityError}</p><Button type="button" variant="outline" size="sm" disabled={availabilityLoading} onClick={() => setRetryVersion(version => version + 1)}>Erneut versuchen</Button></div>}
    <div className="rounded-md border border-border">
      <p className="flex items-center gap-2 border-b border-border px-3 py-2 text-sm font-semibold"><CalendarDays className="h-4 w-4 text-primary" />{!from ? "Abholtag wählen" : !to ? "Rückgabetag wählen" : "Mietzeitraum"}</p>
      <Calendar mode="range" locale={de} month={month} onMonthChange={setMonth} modifiers={{ available: day => day >= today && (!!windowFor(toIso(day))) && !blocked(day), full: day => isSign && availability[toIso(day)] != null && availability[toIso(day)] < edit.quantity, limit: day => isSign && toIso(day) === baseLastDate, packageDay: day => isSign && !!baseLastDate && toIso(day) >= edit.start_date && toIso(day) <= baseLastDate, pickupDay: day => toIso(day) === edit.start_date, returnDay: day => toIso(day) === edit.end_date }} modifiersClassNames={{ available: "rental-day-available", full: "rental-day-full", limit: "rental-day-limit", packageDay: "rental-day-package", pickupDay: "rental-day-pickup", returnDay: "rental-day-return" }} weekStartsOn={1} numberOfMonths={1} selected={from ? { from, to } : undefined}
        disabled={day => day < today || (!!minSetupDay && toIso(day) < minSetupDay) || (!flexible && !windowFor(toIso(day))) || blocked(day) || (isSign && !!from && !to && !!lastDate && toIso(day) > lastDate)}
        onSelect={range => {
          const start = range?.from ? toIso(range.from) : "";
          const end = range?.to ? toIso(range.to) : "";
          if (isSign && start && end) {
            if (!validSignRentalRange(start, end)) return;
            for (let day = fromIso(start); toIso(day) <= end; day = addDays(day, 1)) if (blocked(day)) return;
          }
          patch({ start_date: start, end_date: end, ...(start !== edit.start_date ? { start_time: "" } : {}), ...(end !== edit.end_date ? { end_time: "" } : {}) });
        }}
        className="mx-auto w-fit max-w-full p-1 sm:p-3"
        classNames={{ cell: "h-9 w-9 min-[400px]:h-10 min-[400px]:w-10 sm:h-11 sm:w-11 text-center text-sm p-0 relative [&:has([aria-selected])]:bg-primary/10 first:[&:has([aria-selected])]:rounded-l-md last:[&:has([aria-selected])]:rounded-r-md [&:has(.day-range-start)]:rounded-l-md [&:has(.day-range-end)]:rounded-r-md", day: "h-9 w-9 min-[400px]:h-10 min-[400px]:w-10 sm:h-11 sm:w-11 p-0 font-normal rounded-md hover:bg-muted aria-selected:opacity-100", day_today: "font-bold underline underline-offset-4", day_range_start: "day-range-start", day_range_middle: "aria-selected:bg-transparent aria-selected:text-foreground", head_cell: "text-muted-foreground rounded-md w-9 min-[400px]:w-10 sm:w-11 font-normal text-[0.8rem]" }} />
    </div>
    <div className="flex flex-wrap gap-2 text-xs"><span className="rental-available-legend rounded px-2 py-1">Verfügbar · vorbehaltlich Bestätigung</span><span className="rounded border border-border px-2 py-1"><b>Ab</b> = Abholtag · <b>Rück</b> = Rückgabetag</span>{!isSign && !weekly && <span className="rounded bg-accent/15 px-2 py-1">Wochenendtarif: Abholung Fr ab 16:00 · Rückgabe Mo bis 09:30</span>}</div>
    {isSign && <div className="flex flex-wrap gap-2 text-xs"><span className="rounded bg-destructive/10 text-destructive px-2 py-1">Nicht verfügbar / zu wenige Sets</span><span className="rounded border border-accent px-2 py-1">Markiert: 1–10 Tage ab Abholung</span></div>}
    <div className="grid grid-cols-1 min-[400px]:grid-cols-2 gap-3">{field("start", edit.sign_package === "sorglos" ? "Aufstellung" : "Abholung")}{field("end", edit.sign_package === "sorglos" ? "Abbau" : "Rückgabe")}</div>
    <div className="flex items-center justify-between rounded-md border border-border p-3">
      <span className="text-sm font-semibold">Anzahl</span>
      <div className="flex items-center gap-2">
        <Button type="button" size="icon" variant="outline" className="h-9 w-9" aria-label="Anzahl verringern" disabled={edit.quantity <= 1} onClick={() => patch({ quantity: Math.max(1, edit.quantity - 1) })}><Minus className="h-4 w-4" /></Button>
        <span className="w-8 text-center font-semibold" aria-live="polite">{edit.quantity}</span>
        <Button type="button" size="icon" variant="outline" className="h-9 w-9" aria-label="Anzahl erhöhen" disabled={edit.quantity >= (isSign ? 10 : 9999)} onClick={() => patch({ quantity: Math.min(isSign ? 10 : 9999, edit.quantity + 1) })}><Plus className="h-4 w-4" /></Button>
      </div>
    </div>
    {!isSign && !weekly && <div className="flex flex-wrap gap-x-5 gap-y-2">{([['use_saturday', 'Samstag wird genutzt'], ['use_sunday', 'Sonntag wird genutzt']] as const).map(([key, label]) => <label key={key} className="flex items-center gap-2 text-sm"><Checkbox checked={edit[key]} onCheckedChange={value => patch({ [key]: value === true })} />{label}</label>)}</div>}
    {!isSign && !weekly && weekendActive && <p className="text-sm text-muted-foreground">Der Wochenendtarif ist ein Festpreis inklusive Samstag und Sonntag. Deine Nutzungsauswahl wird übermittelt; sie ändert diesen Pauschalpreis nicht.</p>}
    {!isSign && !weekly && !weekendActive && <p className="text-xs text-muted-foreground">Bei Mieten unter fünf angefangenen 24-Stunden-Zeiträumen ist Samstag bereits berechnet. Bei längeren Mieten zählen Samstag und Sonntag zusätzlich, wenn du sie nutzt; Sonntag zählt bei kurzen Mieten ebenfalls nur bei Nutzung.</p>}
  </div>;
}
