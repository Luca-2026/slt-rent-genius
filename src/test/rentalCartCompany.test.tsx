import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import { RentalCartButton, RentalRequestCart } from "@/components/rental/RentalRequestCart";
import { setManagedProductsCache } from "@/data/managedProductsCache";

const { invoke, data } = vi.hoisted(() => ({ invoke: vi.fn(), data: [] }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { functions: { invoke } } }));
vi.mock("@/hooks/useManagedProducts", () => ({ useManagedProducts: () => ({ data }) }));
vi.mock("@/hooks/usePublicCoupon", () => ({ usePublicCoupon: () => ({ valid: true, eligibleSlugs: [] }) }));
vi.mock("@/components/rental/SignPackageSelection", () => ({ useSignBookingConfig: () => ({ data: null }), SignPackageSelection: () => null }));
vi.mock("@/components/rental/useSignSetupQuote", () => ({ useSignSetupQuote: () => ({ key: "", cents: null, loading: false }) }));
vi.mock("@/components/rental/CartAccessories", () => ({ CartAccessories: () => null }));

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem("slt-customer-type", "business");
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
  setManagedProductsCache([{ slug: "test-machine", category: "baumaschinen", availableLocations: ["bonn"], product: { id: "test-machine", name: "Testmaschine" } }]);
  localStorage.setItem("slt.rental-cart.v1", JSON.stringify({ version: 1, expiresAt: Date.now() + 890000, requestId: "11111111-1111-4111-8111-111111111111", items: [{ id: "machine", product_slug: "test-machine", product_name: "Testmaschine", location: "bonn", quantity: 1, start_date: "2026-12-09", end_date: "2026-12-10", start_time: "08:00", end_time: "16:00", selected_addons: [], use_saturday: false, use_sunday: false }] }));
  invoke.mockImplementation((name) => Promise.resolve({ data: name === "send-inquiry-email" ? { order_code: "TEST01" } : { lines: [{ id: "machine", rental_net: 35, deposit: 100, addons: [], options: [] }] } }));
});
afterEach(() => { const close = screen.queryByRole("button", { name: "Close" }); if (close) fireEvent.click(close); cleanup(); invoke.mockClear(); });

async function checkout() {
  render(<MemoryRouter><RentalCartButton /><RentalRequestCart /></MemoryRouter>);
  fireEvent.click(screen.getByRole("button", { name: /Mietanfrage-Warenkorb/ }));
  await waitFor(() => expect(screen.getByRole("button", { name: "Mietanfrage abschließen" })).not.toBeDisabled());
  fireEvent.click(screen.getByRole("button", { name: "Mietanfrage abschließen" }));
  fireEvent.click(await screen.findByRole("button", { name: "Weiter zu Versicherungen" }));
  fireEvent.click(screen.getByRole("button", { name: "Weiter zu Kontaktdaten" }));
  await screen.findByLabelText("Firmenname");
  for (const [label, value] of [["Vor- und Nachname", "Max Muster"], ["E-Mail", "test@example.test"], ["Telefon", "0123456789"], ["Straße und Hausnummer", "Teststraße 1"], ["Postleitzahl", "53111"], ["Ort", "Bonn"]]) {
    fireEvent.change(screen.getByLabelText(`${label} *`), { target: { value } });
  }
  fireEvent.click(screen.getByRole("checkbox", { name: /Ja, ich hole/ }));
}

it("übernimmt den Firmennamen nach Rücknavigation in die Geschäftskundenanfrage", async () => {
  await checkout();
  fireEvent.change(screen.getByLabelText("Firmenname"), { target: { value: "  Muster GmbH & Co. KG  " } });
  fireEvent.click(screen.getByRole("button", { name: "Zurück zum Warenkorb" }));
  fireEvent.click(screen.getByRole("button", { name: "Mietanfrage abschließen" }));
  fireEvent.click(await screen.findByRole("button", { name: "Weiter zu Versicherungen" }));
  fireEvent.click(screen.getByRole("button", { name: "Weiter zu Kontaktdaten" }));
  fireEvent.click(screen.getByRole("button", { name: "Mietanfrage senden" }));
  await waitFor(() => expect(invoke).toHaveBeenCalledWith("send-inquiry-email", expect.objectContaining({ body: expect.objectContaining({ companyName: "Muster GmbH & Co. KG", customerKind: "business", name: "Max Muster" }) })));
});

it("sendet beim Wechsel zu Privatkunde keinen zuvor eingegebenen Firmennamen", async () => {
  await checkout();
  fireEvent.change(screen.getByLabelText("Firmenname"), { target: { value: "Muster GmbH" } });
  fireEvent.click(screen.getByRole("radio", { name: "Privatkunde" }));
  fireEvent.click(screen.getByRole("button", { name: "Mietanfrage senden" }));
  await waitFor(() => expect(invoke).toHaveBeenCalledWith("send-inquiry-email", expect.objectContaining({ body: expect.objectContaining({ companyName: "", customerKind: "private" }) })));
});