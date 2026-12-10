import { describe, expect, it } from "vitest";
import { formatNaira, sumKobo, toKobo } from "@/lib/money";
import { formatTimeWAT, formatWindowWAT, localDateWAT, watToUtc } from "@/lib/time";

describe("money in integer kobo", () => {
  it("formats naira without floating point", () => {
    expect(formatNaira(150000n)).toBe("₦1,500");
    expect(formatNaira("150050")).toBe("₦1,500.50");
    expect(formatNaira(5)).toBe("₦0.05");
    expect(formatNaira(123456789n)).toBe("₦1,234,567.89");
  });
  it("rejects non-integer or malformed amounts", () => {
    expect(() => toKobo("12.5")).toThrow(RangeError);
    expect(() => toKobo("-5")).toThrow(RangeError);
    expect(() => toKobo(1.5)).toThrow(RangeError);
  });
  it("sums safely", () => {
    expect(sumKobo([1n, 2n, 3n])).toBe(6n);
  });
});

describe("Africa/Lagos time handling", () => {
  it("converts WAT wall clock to the right instant and back", () => {
    const d = watToUtc("2026-12-11", "12:15");
    expect(d.toISOString()).toBe("2026-12-11T11:15:00.000Z");
    expect(formatTimeWAT(d)).toBe("12:15");
    expect(localDateWAT(d)).toBe("2026-12-11");
  });
  it("keeps the service date in WAT across the UTC midnight boundary", () => {
    expect(localDateWAT(new Date("2026-12-11T23:30:00Z"))).toBe("2026-12-12");
  });
  it("formats windows", () => {
    expect(formatWindowWAT(watToUtc("2026-12-11", "12:15"), watToUtc("2026-12-11", "12:30"))).toBe("12:15–12:30 WAT");
  });
});
