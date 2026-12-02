import { describe, it, expect } from "vitest";
import { computeSettlement } from "@/lib/depositSettlement";
describe("Kautionsabrechnung rundet wie der Server", () => {
  it("#2835TQ: 10 × 3,51 € Tanken + 2,38 € Zubehör ergibt 362,51 € Erstattung", () => {
    const r = computeSettlement({ paid: 884.33, rent: 484.33, deposit: 400, deductions: [
      { key: "a", label: "Tank", gross: 35.1, source: "protocol", kind: "service" },
      { key: "b", label: "Kappe", gross: 2.38, source: "protocol", kind: "service" },
    ] });
    expect(r.deductionsGross).toBe(37.49);
    expect(r.balance).toBe(362.51);
  });
});
