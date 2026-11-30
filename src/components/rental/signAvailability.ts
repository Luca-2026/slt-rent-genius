import { validCalendarDate } from "../../../supabase/functions/_shared/public-rental-period";

export interface AvailabilityRange { from: string; to: string }
// The live SQL function permits _to - _from <= 130 (131 inclusive days).
export const SIGN_CALENDAR_CHUNK_DAYS = 131;
const nextDay = (date: string, offset = 1) => new Date(Date.parse(`${date}T12:00:00Z`) + offset * 86400000).toISOString().slice(0, 10);

/** Deduplicate overlapping windows, then stay within the existing read-only RPC contract. */
export function signAvailabilityRanges(ranges: AvailabilityRange[]): AvailabilityRange[] {
  const days = new Set<string>();
  for (const { from, to } of ranges) {
    if (!validCalendarDate(from) || !validCalendarDate(to) || to < from || Date.parse(to) - Date.parse(from) > 366 * 86400000) throw new Error("Invalid calendar range");
    for (let day = from; day <= to; day = nextDay(day)) days.add(day);
  }
  const sorted = [...days].sort();
  const chunks: AvailabilityRange[] = [];
  let length = 0;
  for (const day of sorted) {
    const last = chunks[chunks.length - 1];
    if (!last || length === SIGN_CALENDAR_CHUNK_DAYS || nextDay(last.to) !== day) {
      chunks.push({ from: day, to: day }); length = 1;
    } else { last.to = day; length += 1; }
  }
  return chunks;
}

interface CalendarResult { data: unknown; error?: unknown }
type CalendarRead = (range: AvailabilityRange) => Promise<CalendarResult>;
function httpStatus(error: unknown): number | undefined {
  if (typeof error !== "object" || error === null || !("context" in error)) return;
  const context = error.context;
  if (typeof context === "object" && context !== null && "status" in context && typeof context.status === "number") return context.status;
}
function validateDays(data: unknown, range: AvailabilityRange): Record<string, number> {
  if (typeof data !== "object" || data === null || !("days" in data) || !Array.isArray(data.days)) throw new Error("Incomplete calendar response");
  const result: Record<string, number> = {};
  for (const row of data.days) {
    if (typeof row !== "object" || row === null || typeof row.date !== "string" || !validCalendarDate(row.date) || row.date < range.from || row.date > range.to || !Number.isSafeInteger(row.remaining) || row.remaining < 0 || row.date in result) throw new Error("Invalid calendar response");
    result[row.date] = row.remaining;
  }
  for (let day = range.from; day <= range.to; day = nextDay(day)) if (!(day in result)) throw new Error("Incomplete calendar response");
  return result;
}

/** Publish no partial result. Retry transport/server failures once, never 4xx or malformed data. */
export async function readSignAvailability(ranges: AvailabilityRange[], read: CalendarRead): Promise<Record<string, number>> {
  const results = await Promise.all(signAvailabilityRanges(ranges).map(async range => {
    for (let attempt = 0; attempt < 2; attempt += 1) {
      let response: CalendarResult;
      try { response = await read(range); } catch (error) { response = { data: null, error }; }
      if (!response.error) return validateDays(response.data, range);
      const status = httpStatus(response.error);
      if (attempt === 1 || (status !== undefined && status < 500)) throw response.error;
      await new Promise(resolve => setTimeout(resolve, 350));
    }
    throw new Error("Calendar unavailable");
  }));
  return Object.assign({}, ...results);
}