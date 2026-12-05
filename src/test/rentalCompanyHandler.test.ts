import { readFileSync } from "node:fs";
import { expect, it, vi } from "vitest";
import { z } from "zod";
import ts from "typescript";
import { validPublicRentalPeriod } from "../../supabase/functions/_shared/public-rental-period";

// Execute the active handler with all network, storage and mail dependencies intercepted.
it("speichert Geschäftsfirma getrennt vom Kontakt und verwirft sie bei Privatkunden", async () => {
  const source = readFileSync("supabase/functions/send-inquiry-email/index.ts", "utf8").replace(/^import .*;\n/gm, "");
  const js = ts.transpile(source, { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.None });
  const saves: Record<string, unknown>[] = [];
  const mails: { html: string }[] = [];
  const db = { from: () => {
    const query = { select: () => query, contains: () => query, eq: () => query, in: () => query, update: () => query, maybeSingle: async () => ({ data: null }), then: (resolve: (v: unknown) => unknown) => resolve({ data: [] }) };
    return query;
  } };
  let handler: ((r: Request) => Promise<Response>) | undefined;
  const deps = {
    serve: (fn: typeof handler) => { handler = fn; }, z, validPublicRentalPeriod,
    allowPublicRequest: async () => true, publicRequestAllowed: async () => true,
    serviceClient: () => db, bankDiscountLive: async () => false, publicInquiryBankDiscount: () => null,
    publicLocationContacts: { bonn: { name: "Bonn", email: "bonn@example.test" } },
    publicRentalQuote: async () => [{ id: "machine", product_name: "Testmaschine" }],
    FREE_CANCELLATION_OPTION: { key: "cancel", label: "Cancel" },
    saveRentalInquiry: async (row: Record<string, unknown>) => { saves.push(row); return "synthetic"; },
    rentalInquiryLink: () => "https://example.test/order", operationalEmailRecipient: () => "staff@example.test",
    Deno: { env: { get: () => "isolated-not-a-secret" } },
    fetch: vi.fn(async (_url: string, init: RequestInit) => { mails.push(JSON.parse(String(init.body))); return new Response("{}"); }),
  };
  new Function(...Object.keys(deps), js)(...Object.values(deps));
  if (!handler) throw new Error("Handler not registered");
  const body = { cartRequestId: "11111111-1111-4111-8111-111111111111", cartExpiresAt: Date.now() + 800000, companyName: "  Muster GmbH & Co. KG  ", name: "Max Muster", email: "test@example.test", phone: "0123456789", street: "Teststraße 1", postalCode: "53111", city: "Bonn", deliveryRequested: false, items: [{ id: "machine", product_slug: "test-machine", product_name: "Testmaschine", location: "bonn", quantity: 1, start_date: "2026-12-09", end_date: "2026-12-10", start_time: "08:00", end_time: "16:00", selected_addons: [], use_saturday: false, use_sunday: false }] };
  for (const customerKind of ["business", "private"]) {
    const response = await handler(new Request("https://example.test", { method: "POST", body: JSON.stringify({ ...body, customerKind }) }));
    expect(response.status).toBe(200);
  }
  expect(saves[0]).toMatchObject({ company_name: "Muster GmbH & Co. KG", customer_name: "Max Muster" });
  expect(saves[1].company_name).toBeNull();
  expect(mails[0].html).toContain("Muster GmbH &amp; Co. KG");
  expect(mails[1].html).not.toContain("Muster GmbH");
});

it("übernimmt den Firmennamen bis zum Datenbank-Insert ohne andere Aufrufer zu ändern", async () => {
  const source = readFileSync("supabase/functions/_shared/inquiry-store.ts", "utf8").replace(/^import .*;\n/gm, "");
  const js = ts.transpile(source, { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS });
  const rows: Record<string, unknown>[] = [];
  const createClient = () => ({ from: (table: string) => ({ insert: (row: Record<string, unknown>) => {
    expect(table).toBe("rental_inquiries");
    rows.push(row);
    return { select: () => ({ single: async () => ({ data: { id: "synthetic" }, error: null }) }) };
  } }) });
  const exports: { saveRentalInquiry?: (input: Record<string, unknown>) => Promise<string | null> } = {};
  new Function("exports", "createClient", "Deno", js)(exports, createClient, { env: { get: () => "isolated-not-a-secret" } });
  const save = exports.saveRentalInquiry;
  if (!save) throw new Error("Store not registered");
  await save({ company_name: "Muster GmbH & Co. KG", customer_name: "Max Muster", customer_kind: "business" });
  await save({ company_name: null, customer_name: "Max Muster" });
  await save({ customer_name: "Legacy Kontakt" });
  expect(rows[0]).toMatchObject({ company_name: "Muster GmbH & Co. KG", customer_name: "Max Muster" });
  expect(rows[1].company_name).toBeNull();
  expect(rows[2]).not.toHaveProperty("company_name");
});