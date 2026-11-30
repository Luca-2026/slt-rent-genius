import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { RentalPeriodStep } from "@/components/rental/RentalPeriodStep";
import type { RentalCartItem } from "@/lib/rentalCart";
const { invoke } = vi.hoisted(() => ({ invoke: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { functions: { invoke } } }));
vi.mock("@/components/ui/calendar", () => ({ Calendar: ({ disabled }: { disabled: (date: Date) => boolean }) => <button disabled={disabled(new Date("2026-12-04T12:00:00"))}>Choose Dec 4</button> }));
const edit: RentalCartItem = { id: "synthetic-sign", product_slug: "halteverbotsschilder-set", product_name: "Synthetic", location: "bonn", sign_package: "standard", quantity: 1, start_date: "2026-12-04", end_date: "", start_time: "", end_time: "", selected_addons: [], use_saturday: false, use_sunday: false };
function complete(_name: string, { body }: { body: { from: string; to: string; location: string } }) {
  const days = [];
  for (let t = Date.parse(body.from); t <= Date.parse(body.to); t += 86400000) days.push({ date: new Date(t).toISOString().slice(0, 10), remaining: body.location === "bonn" ? 17 : 0 });
  return Promise.resolve({ data: { days }, error: null });
}
beforeEach(() => { invoke.mockReset(); invoke.mockImplementation(complete); });
afterEach(() => cleanup());
const props = { edit, patch: vi.fn(), weekendPrice: null, weekendActive: false };
it("reads every day to June 1 without any overlong call", async () => {
  render(<RentalPeriodStep {...props} />);
  await waitFor(() => expect(screen.queryByText("Belegung wird geprüft …")).not.toBeInTheDocument());
  expect(invoke.mock.calls.length).toBeGreaterThanOrEqual(2);
  for (const [, { body }] of invoke.mock.calls) expect((Date.parse(body.to) - Date.parse(body.from)) / 86400000).toBeLessThanOrEqual(130);
  expect(invoke.mock.calls.some(([, { body }]) => body.to === "2027-06-01")).toBe(true);
});
it("manual retry reloads the complete calendar after failure without changing chosen dates", async () => {
  invoke.mockResolvedValue({ data: null, error: { context: { status: 400 } } });
  const patch = vi.fn();
  render(<RentalPeriodStep {...props} patch={patch} />);
  await screen.findByRole("alert");
  invoke.mockImplementation(complete);
  fireEvent.click(screen.getByRole("button", { name: "Erneut versuchen" }));
  await waitFor(() => expect(screen.queryByRole("alert")).not.toBeInTheDocument());
  expect(patch).not.toHaveBeenCalled();
});
it("ignores late old-location results after switching location", async () => {
  const pending: (() => void)[] = [];
  invoke.mockImplementation((name, options) => options.body.location === "bonn" ? new Promise(resolve => pending.push(() => resolve(complete(name, options)))) : complete(name, options));
  const { rerender } = render(<RentalPeriodStep {...props} />);
  rerender(<RentalPeriodStep {...props} edit={{ ...edit, location: "krefeld" }} />);
  await waitFor(() => expect(screen.queryByText("Belegung wird geprüft …")).not.toBeInTheDocument());
  await act(async () => { for (const resolve of pending) resolve(); });
  await waitFor(() => expect(screen.queryByRole("alert")).not.toBeInTheDocument());
  // All days with verified zero stock remain disabled; old Bonn stock cannot enable them.
  expect(screen.getByRole("button", { name: "Choose Dec 4" })).toBeDisabled();
});