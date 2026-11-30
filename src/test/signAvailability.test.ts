import { describe, expect, it, vi } from "vitest";
import { readSignAvailability, signAvailabilityRanges, type AvailabilityRange } from "@/components/rental/signAvailability";
import { signLastRentalDate } from "../../supabase/functions/_shared/sign-direct-booking";

const daysFor = ({ from, to }: AvailabilityRange, remaining = 17) => {
  const days = [];
  for (let time = Date.parse(`${from}T12:00:00Z`); time <= Date.parse(`${to}T12:00:00Z`); time += 86400000) days.push({ date: new Date(time).toISOString().slice(0, 10), remaining });
  return { days };
};
describe("Schilderkalender: vollständige 180 Tage mit begrenzten Leseabfragen", () => {
  it("reproduces Dec 4 and splits the 180-day range at the actual SQL boundary", () => {
    expect(signLastRentalDate("2026-12-04")).toBe("2027-06-01");
    expect(signAvailabilityRanges([{ from: "2026-12-04", to: "2027-06-01" }])).toEqual([
      { from: "2026-12-04", to: "2027-04-13" }, { from: "2027-04-14", to: "2027-06-01" },
    ]);
  });
  it.each(["2026-11-01", "2026-12-04", "2027-03-01", "2028-02-01"])("covers 180 days including DST, year and leap boundaries from %s", async from => {
    const to = signLastRentalDate(from);
    if (!to) throw new Error("Missing date");
    const read = vi.fn(async (range: AvailabilityRange) => {
      if (Date.parse(range.to) - Date.parse(range.from) > 130 * 86400000) return { data: null, error: { context: { status: 400 } } };
      return { data: daysFor(range) };
    });
    const result = await readSignAvailability([{ from, to }], read);
    expect(Object.keys(result)).toHaveLength(180);
    expect(result[from]).toBe(17); expect(result[to]).toBe(17);
    expect(read).toHaveBeenCalledTimes(2);
  });
  it("merges the visible month and rental window without overlapping requests", () => {
    expect(signAvailabilityRanges([{ from: "2026-12-01", to: "2027-01-31" }, { from: "2026-12-04", to: "2027-06-01" }])).toEqual([
      { from: "2026-12-01", to: "2027-04-10" }, { from: "2027-04-11", to: "2027-06-01" },
    ]);
  });
  it("does not query unused gaps when navigating to a distant month", () => {
    expect(signAvailabilityRanges([{ from: "2026-12-01", to: "2026-12-02" }, { from: "2027-12-01", to: "2027-12-02" }])).toHaveLength(2);
  });
  it("accepts 131 inclusive days but splits day 132", () => {
    expect(signAvailabilityRanges([{ from: "2026-12-04", to: "2027-04-13" }])).toHaveLength(1);
    expect(signAvailabilityRanges([{ from: "2026-12-04", to: "2027-04-14" }])).toHaveLength(2);
  });
  it.each(["missing", "duplicate", "negative", "fraction", "outside", "malformed"])("rejects %s availability without partial publication", async problem => {
    const range = { from: "2026-12-04", to: "2026-12-05" };
    const data = daysFor(range);
    if (problem === "missing") data.days.pop();
    if (problem === "duplicate") data.days.push(data.days[0]);
    if (problem === "negative") data.days[0].remaining = -1;
    if (problem === "fraction") data.days[0].remaining = 0.5;
    if (problem === "outside") data.days[0].date = "2026-12-03";
    const read = vi.fn(async () => ({ data: problem === "malformed" ? { days: null } : data }));
    await expect(readSignAvailability([range], read)).rejects.toThrow();
    expect(read).toHaveBeenCalledTimes(1);
  });
  it("does not publish the first chunk when the second fails", async () => {
    await expect(readSignAvailability([{ from: "2026-12-04", to: "2027-06-01" }], async range => range.from === "2026-12-04" ? { data: daysFor(range) } : { data: null, error: { context: { status: 400 } } })).rejects.toBeDefined();
  });
  it.each([400, 403, 429])("does not retry HTTP %i", async status => {
    const read = vi.fn(async () => ({ data: null, error: { context: { status } } }));
    await expect(readSignAvailability([{ from: "2026-12-04", to: "2026-12-04" }], read)).rejects.toBeDefined();
    expect(read).toHaveBeenCalledTimes(1);
  });
  it.each(["network", "server", "throw"])("recovers once from a %s failure", async failure => {
    const range = { from: "2026-12-04", to: "2026-12-04" };
    const read = vi.fn().mockImplementationOnce(async () => {
      if (failure === "throw") throw new Error("Offline");
      return { data: null, error: failure === "server" ? { context: { status: 503 } } : new Error("Offline") };
    }).mockResolvedValue({ data: daysFor(range, 0) });
    expect(await readSignAvailability([range], read)).toEqual({ "2026-12-04": 0 });
    expect(read).toHaveBeenCalledTimes(2);
  });
  it("stops after two transient failures", async () => {
    const read = vi.fn(async () => ({ data: null, error: new Error("Offline") }));
    await expect(readSignAvailability([{ from: "2026-12-04", to: "2026-12-04" }], read)).rejects.toThrow("Offline");
    expect(read).toHaveBeenCalledTimes(2);
  });
  it("rejects invalid calendar ranges before any request", async () => {
    const read = vi.fn();
    await expect(readSignAvailability([{ from: "2026-02-30", to: "2026-03-01" }], read)).rejects.toThrow();
    expect(read).not.toHaveBeenCalled();
  });
});