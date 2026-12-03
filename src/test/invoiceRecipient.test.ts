import { describe, expect, it, vi } from "vitest";
import { resolveInvoiceRecipient } from "../../docs/prepared/invoice-email-routing/_shared/invoice-recipient";

function database(rows: Record<string, Record<string, unknown>>, failure?: string) {
  const from = vi.fn((table: string) => ({
    select: () => ({ eq: (_column: string, id: string) => ({
      maybeSingle: async () => ({ data: rows[`${table}/${id}`] ?? null, error: table === failure ? new Error("offline") : null }),
    }) }),
  }));
  return { from };
}
const customer = { customer_email: "contact@example.test", crm_customer_id: "crm" };
const rows = {
  "crm_customers/crm": { b2b_profile_id: "profile" },
  "b2b_profiles/profile": { billing_email: " billing@example.test ", contact_email: "contact@example.test" },
};

describe("B2B invoice email routing", () => {
  it("routes rental invoices through the directly linked profile to billing", async () => {
    expect(await resolveInvoiceRecipient(database(rows), { customer_email: customer.customer_email, b2b_profile_id: "profile" })).toBe("billing@example.test");
  });
  it("routes sales invoices through the CRM-linked profile to billing", async () => {
    expect(await resolveInvoiceRecipient(database(rows), customer)).toBe("billing@example.test");
  });
  it.each(["rental", "sales"])("resends old %s invoices to the current billing address", async (kind) => {
    const db = database({ ...rows, [`${kind}_inquiries/order`]: { crm_customer_id: "crm" } });
    expect(await resolveInvoiceRecipient(db, { customer_email: "old-contact@example.test", [`${kind}_inquiry_id`]: "order" })).toBe("billing@example.test");
  });
  it("uses the new billing address after a profile update without editing the invoice", async () => {
    const source = { ...customer };
    expect(await resolveInvoiceRecipient(database({ ...rows, "b2b_profiles/profile": { billing_email: "new-billing@example.test" } }), source)).toBe("new-billing@example.test");
    expect(source).toEqual(customer);
  });
  it("keeps the inquiry contact when no billing address is configured", async () => {
    expect(await resolveInvoiceRecipient(database({ ...rows, "b2b_profiles/profile": { billing_email: "  ", contact_email: "portal@example.test" } }), customer)).toBe("contact@example.test");
  });
  it("uses the portal contact if billing and inquiry email are absent", async () => {
    expect(await resolveInvoiceRecipient(database({ ...rows, "b2b_profiles/profile": { billing_email: null, contact_email: "portal@example.test" } }), { b2b_profile_id: "profile" })).toBe("portal@example.test");
  });
  it("preserves nonportal invoice recipients without searching by email", async () => {
    const db = database({});
    expect(await resolveInvoiceRecipient(db, { customer_email: "private@example.test" })).toBe("private@example.test");
    expect(db.from).not.toHaveBeenCalled();
  });
  it.each(["crm_customers", "b2b_profiles"])("blocks sending instead of using the wrong contact on %s failure", async (table) => {
    await expect(resolveInvoiceRecipient(database(rows, table), customer)).rejects.toThrow("Rechnungsadresse konnte nicht geprüft werden");
  });
  it("blocks a missing linked profile", async () => {
    await expect(resolveInvoiceRecipient(database({ "crm_customers/crm": rows["crm_customers/crm"] }), customer)).rejects.toThrow("Rechnungsadresse konnte nicht geprüft werden");
  });
  it("blocks contradictory profile assignments", async () => {
    await expect(resolveInvoiceRecipient(database(rows), { ...customer, b2b_profile_id: "other" })).rejects.toThrow("Widersprüchliche Kundenzuordnung");
  });
  it("blocks a failed order lookup on resend", async () => {
    await expect(resolveInvoiceRecipient(database({}), { customer_email: customer.customer_email, sales_inquiry_id: "missing" })).rejects.toThrow("Rechnungsadresse konnte nicht geprüft werden");
  });
  it("blocks missing recipients", async () => {
    await expect(resolveInvoiceRecipient(database({}), {})).rejects.toThrow("Keine E-Mail-Adresse");
  });
});