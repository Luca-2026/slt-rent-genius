import { describe, expect, it, vi } from "vitest";
import { checkoutAmounts, reconcileRentalCheckout } from "../../supabase/functions/_shared/rental-checkout-recovery";
describe("terminal provider reconciliation", () => {
  it("does not release an unknown provider outcome", async () => {
    const rpc = vi.fn();
    const stripe = { checkout: { sessions: { retrieve: vi.fn().mockRejectedValue(new Error("timeout")) } } };
    await expect(reconcileRentalCheckout({ rpc }, stripe, { id: "link", stripe_session_id: "cs_test", checkout_claim: "claim" })).rejects.toThrow("timeout");
    expect(rpc).not.toHaveBeenCalled();
  });
  it("requires confirmed provider expiry before releasing an unpaid attempt", async () => {
    const rpc = vi.fn().mockResolvedValue({ data: true });
    const expire = vi.fn().mockResolvedValue({ status: "expired" });
    await reconcileRentalCheckout({ rpc }, { checkout: { sessions: { retrieve: vi.fn().mockResolvedValue({ status: "open" }), expire } } }, { id: "link", stripe_session_id: "cs_test", checkout_claim: "claim" });
    expect(expire).toHaveBeenCalledWith("cs_test");
    expect(rpc).toHaveBeenCalledWith("release_terminal_rental_checkout", { _link: "link", _session: "cs_test", _claim: "claim", _terminal: "expired" });
  });
  it("does not expire a completed payment and requires its recorded receipt", async () => {
    const rpc = vi.fn().mockResolvedValue({ error: { message: "Zahlung noch nicht gebucht" } });
    const expire = vi.fn();
    await expect(reconcileRentalCheckout({ rpc }, { checkout: { sessions: { retrieve: vi.fn().mockResolvedValue({ status: "complete" }), expire } } }, { id: "link", stripe_session_id: "cs_test" })).rejects.toThrow("noch nicht gebucht");
    expect(expire).not.toHaveBeenCalled();
  });
  it("stores a 30 % Anzahlung with matching rent and deposit so amount = rent + deposit holds", () => {
    expect(checkoutAmounts({ metadata: { amount_cents: "1250", rent_cents: "1250", deposit_cents: "0" } })).toEqual({ amount_cents: 1250, rent_cents: 1250, deposit_cents: 0 });
    expect(() => checkoutAmounts({ metadata: { amount_cents: "1250", rent_cents: "4040", deposit_cents: "5000" } })).toThrow();
  });
  it("recovers an attempt older than 23 h from the exact Stripe session instead of replaying", async () => {
    const claimedAt = new Date(Date.now() - 5 * 86400000).toISOString();
    const link = { id: "link", checkout_claim: "claim", checkout_claimed_at: claimedAt, checkout_request: { metadata: { amount_cents: "1250", rent_cents: "1250", deposit_cents: "0" } } };
    const create = vi.fn();
    const list = vi.fn().mockResolvedValue({ has_more: false, data: [{ id: "cs_other", client_reference_id: "link", metadata: { checkout_claim: "x" } }, { id: "cs_hit", client_reference_id: "link", metadata: { checkout_claim: "claim" } }] });
    const select = vi.fn().mockResolvedValue({ data: [{ id: "link" }] });
    const eq2 = vi.fn(() => ({ select })); const eq1 = vi.fn(() => ({ eq: eq2 })); const update = vi.fn(() => ({ eq: eq1 }));
    const rpc = vi.fn().mockResolvedValue({ data: true });
    await reconcileRentalCheckout({ rpc, from: () => ({ update }) }, { checkout: { sessions: { create, list, retrieve: vi.fn().mockResolvedValue({ status: "expired" }) } } }, link);
    expect(create).not.toHaveBeenCalled();
    expect(update).toHaveBeenCalledWith({ stripe_session_id: "cs_hit", amount_cents: 1250, rent_cents: 1250, deposit_cents: 0 });
    expect(rpc).toHaveBeenCalledWith("release_terminal_rental_checkout", { _link: "link", _session: "cs_hit", _claim: "claim", _terminal: "expired" });
  });
  it("keeps an old attempt manual when Stripe shows no exact session", async () => {
    const link = { id: "link", checkout_claim: "claim", checkout_claimed_at: new Date(Date.now() - 5 * 86400000).toISOString(), checkout_request: { metadata: {} } };
    const list = vi.fn().mockResolvedValue({ has_more: false, data: [] });
    await expect(reconcileRentalCheckout({ rpc: vi.fn() }, { checkout: { sessions: { list } } }, link)).rejects.toThrow("manuelle Prüfung");
  });
});
