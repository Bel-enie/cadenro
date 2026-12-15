import { describe, expect, it } from "vitest";
import { deviceFrom, normaliseFeedback } from "@/modules/feedback";
import { wouldUseQuestion } from "@/modules/feedback/options";

const base = { role: "STUDENT", tried: "ORDERED", overall: 5, wouldUse: "YES" };

describe("feedback form checks", () => {
  it("accepts the four required answers and stores blanks as nothing", () => {
    expect(normaliseFeedback({ ...base, ease: "", trust: 0, liked: "   ", firstName: "", contact: null })).toEqual({
      role: "STUDENT",
      tried: "ORDERED",
      overall: 5,
      ease: null,
      trust: null,
      wouldUse: "YES",
      foodFrequency: null,
      usualWait: null,
      soldOut: null,
      kitchenPlanning: null,
      kitchenLeftovers: null,
      preordersHelp: null,
      liked: null,
      improve: null,
      firstName: null,
      contact: null,
      quoteConsent: false,
    });
  });

  it("requires who you are, whether you tried it, an overall rating and would-you-use-it", () => {
    for (const missing of ["role", "tried", "overall", "wouldUse"]) {
      const input: Record<string, unknown> = { ...base };
      delete input[missing];
      expect(() => normaliseFeedback(input), missing).toThrow(expect.objectContaining({ code: "VALIDATION_ERROR" }));
    }
    expect(() => normaliseFeedback(null)).toThrow(expect.objectContaining({ code: "VALIDATION_ERROR" }));
  });

  it("refuses answers that are not on the form", () => {
    expect(() => normaliseFeedback({ ...base, role: "ADMIN" })).toThrow(/who you are/);
    expect(() => normaliseFeedback({ ...base, role: "toString" })).toThrow(/who you are/);
    expect(() => normaliseFeedback({ ...base, overall: 6 })).toThrow(/1 to 5/);
    expect(() => normaliseFeedback({ ...base, overall: 4.5 })).toThrow(/1 to 5/);
    expect(() => normaliseFeedback({ ...base, ease: -1 })).toThrow(/1 to 5/);
    expect(() => normaliseFeedback({ ...base, usualWait: "FOREVER" })).toThrow(/how long/);
    expect(() => normaliseFeedback({ ...base, liked: 42 })).toThrow(/must be text/);
  });

  it("limits text lengths and trims what people type", () => {
    expect(normaliseFeedback({ ...base, improve: "  Faster checkout  ", firstName: " Ada " })).toMatchObject({ improve: "Faster checkout", firstName: "Ada" });
    expect(() => normaliseFeedback({ ...base, improve: "x".repeat(1001) })).toThrow(/under 1000/);
    expect(() => normaliseFeedback({ ...base, firstName: "x".repeat(41) })).toThrow(/under 40/);
    expect(() => normaliseFeedback({ ...base, contact: "ab" })).toThrow(/too short/);
  });

  it("keeps only the questions that apply to the role", () => {
    const extras = { foodFrequency: "DAILY", usualWait: "15_30", soldOut: "OFTEN", kitchenPlanning: "Yesterday's sales", kitchenLeftovers: "MOST_DAYS", preordersHelp: "YES" };
    expect(normaliseFeedback({ ...base, ...extras })).toMatchObject({ foodFrequency: "DAILY", usualWait: "15_30", soldOut: "OFTEN", kitchenPlanning: null, kitchenLeftovers: null, preordersHelp: null });
    expect(normaliseFeedback({ ...base, ...extras, role: "KITCHEN" })).toMatchObject({ foodFrequency: null, usualWait: null, soldOut: null, kitchenPlanning: "Yesterday's sales", kitchenLeftovers: "MOST_DAYS", preordersHelp: "YES" });
    expect(normaliseFeedback({ ...base, ...extras, role: "ORGANISER" })).toMatchObject({ foodFrequency: null, kitchenPlanning: null });
  });

  it("counts consent to be quoted only when the box was ticked", () => {
    expect(normaliseFeedback({ ...base, quoteConsent: true }).quoteConsent).toBe(true);
    expect(normaliseFeedback({ ...base, quoteConsent: "true" }).quoteConsent).toBe(false);
  });

  it("refuses a submission that filled the hidden field only scripts see", () => {
    expect(() => normaliseFeedback({ ...base, website: "http://spam.example" })).toThrow(/could not be accepted/);
  });

  it("stores only the kind of device, not the browser string", () => {
    expect(deviceFrom("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Mobile/15E148")).toBe("PHONE");
    expect(deviceFrom("Mozilla/5.0 (Linux; Android 14; Pixel 8) Mobile Safari/537.36")).toBe("PHONE");
    expect(deviceFrom("Mozilla/5.0 (Linux; Android 14; SM-X710) Safari/537.36")).toBe("TABLET");
    expect(deviceFrom("Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X)")).toBe("TABLET");
    expect(deviceFrom("Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0")).toBe("COMPUTER");
    expect(deviceFrom(null)).toBe("UNKNOWN");
  });

  it("words the would-you-use-it question for each kind of respondent", () => {
    expect(wouldUseQuestion("STUDENT")).toMatch(/between lectures/);
    expect(wouldUseQuestion("KITCHEN")).toMatch(/your kitchen/);
    expect(wouldUseQuestion("ORGANISER")).toMatch(/event/);
    expect(wouldUseQuestion(null)).toBe("Would you use Cadenro?");
  });
});
