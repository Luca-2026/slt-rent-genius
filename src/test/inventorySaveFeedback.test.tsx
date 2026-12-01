import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { InventoryEditorDialog } from "@/components/b2b/admin/InventoryEditorDialog";
import type { AdminManagedProductRow } from "@/hooks/useManagedProducts";

const mocks = vi.hoisted(() => ({ error: vi.fn(), rpc: vi.fn(), failPrices: true }));
vi.mock("sonner", () => ({ toast: { error: mocks.error, success: vi.fn(), info: vi.fn() } }));
vi.mock("@/hooks/useManagedProducts", () => ({ resolveSubcategory: () => "", useAdminManagedProducts: () => ({ data: [] }) }));
vi.mock("@/lib/cmsDraftStorage", () => ({ cmsDraftKey: () => "test", readCmsDraft: () => null, clearCmsDraft: vi.fn(), writeCmsDraft: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {
  auth: { getUser: async () => ({ data: { user: { id: "staff" } } }) },
  rpc: mocks.rpc,
  from: (table: string) => {
    const result = () => table === "b2b_managed_product_location_prices" && mocks.failPrices ? { data: null, error: { message: "offline" } } : { data: [], error: null };
    const query: Record<string, unknown> = { then: (resolve: (r: unknown) => unknown) => Promise.resolve(result()).then(resolve) };
    query.select = () => query; query.eq = () => query; query.order = () => query; query.limit = () => query;
    return query;
  },
} }));
const product = { id: "a1", name: "TEST Artikel", slug: "test-artikel", category: "erdbewegung", main_category: "bau", pricing_scheme: "bau", available_locations: ["bonn"], stocked_locations: ["bonn"], is_published: true, on_request: false } as unknown as AdminManagedProductRow;
afterEach(cleanup);

describe("article save never fails silently", () => {
  it("explains a failed price load and saves after reloading", async () => {
    mocks.rpc.mockResolvedValue({ data: "a1", error: null });
    render(<InventoryEditorDialog open onOpenChange={vi.fn()} onSaved={vi.fn()} initial={product} />);
    const retry = await screen.findByRole("button", { name: "Erneut laden" });
    fireEvent.change(screen.getByDisplayValue("TEST Artikel"), { target: { value: "TEST Artikel neu" } });
    fireEvent.click(screen.getByRole("button", { name: /^Speichern$/ }));
    await waitFor(() => expect(mocks.error).toHaveBeenCalledWith(expect.stringContaining("Standortpreise konnten nicht geladen werden. Bitte")));
    expect(mocks.rpc).not.toHaveBeenCalled();
    mocks.failPrices = false;
    fireEvent.click(retry);
    await waitFor(() => expect(screen.queryByRole("button", { name: "Erneut laden" })).toBeNull());
    fireEvent.click(screen.getByRole("button", { name: /^Speichern$/ }));
    await waitFor(() => expect(mocks.rpc).toHaveBeenCalled());
    expect(mocks.rpc.mock.calls[0][1]._article.name).toBe("TEST Artikel neu");
  });
});
