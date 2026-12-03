import { describe, it, expect } from "vitest";
import { lineContext } from "@/components/b2b/inquiries/OfferAddonSection";
import { assertCalendarInsurance } from "../../supabase/functions/_shared/insurance-validation";
import { computeAddonAmount } from "../../supabase/functions/_shared/addon-calc";

describe("Maschinenbruch bei Wochenendtarif", () => {
  const line: any = { unit: "pauschal", price_basis: "weekend", quantity: 1, duration: 1, unit_price: 200, rental_start: "2026-12-04", rental_end: "2026-12-07" };
  it("Kalendertage über den Wochenendzeitraum, vom Server akzeptiert", () => {
    const ctx = lineContext(line);
    expect(ctx.days_per_unit).toBe(4);
    const amount = computeAddonAmount({ price_type: "percent", rate: 12, basis: "full_period", days: 4 }, ctx)!;
    expect(amount).toBe(24);
    expect(() => assertCalendarInsurance([{ ...line, articles: 1, discount_percent: 0, addons: [{ key: "maschinenbruch", label: "Maschinenbruchversicherung", note: "Selbstbehalt 1.000 €", price_type: "percent", rate: 12, basis: "full_period", days: 4, amount }] }] as any)).not.toThrow();
  });
});
