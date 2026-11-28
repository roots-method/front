import { describe, expect, it } from "vitest";
import { approcoolSeed } from "./approcool";
import { defaultPolicy, estimateInquiry, recommendPrice } from "./estimate";

describe("Approcool pricing and scheduling", () => {
  it("matches the screenshot floor while keeping its market message consistent", () => {
    const result = recommendPrice(100, 0.5, 140, defaultPolicy);
    expect(result.floor).toBeCloseTo(117.647);
    expect(result.raw).toBeCloseTo(88.2);
    expect(result.recommended).toBeCloseTo(result.floor);
    expect(result.message).not.toContain("market price is below");
  });
  it("protects the floor even when it exceeds the ceiling", () => {
    const result = recommendPrice(150, 0.5, 140, defaultPolicy);
    expect(result.recommended).toBe(result.floor);
    expect(result.message).toContain("exceeds");
  });
  it("uses all five routing steps and does not exceed free hours", () => {
    const inquiry = approcoolSeed.inquiries.find((r) => r.id === "RFQ-1028")!;
    const estimate = estimateInquiry(inquiry, 6, defaultPolicy, []);
    expect(estimate.operations.map((r) => Number(r.hours.toFixed(2)))).toEqual([6.26,10.53,7.16,12.52,3.37]);
    expect(estimate.totalCost).toBeGreaterThan(0);
    expect(estimate.operations.every((r) => r.allocations.every((a) => a.hours > 0))).toBe(true);
    expect(estimate.dispatchWeek).toBeNull();
  });
  it("rejects invalid quantities and honors missing market comparisons", () => {
    const inquiry = approcoolSeed.inquiries.find((r) => r.id === "RFQ-1029")!;
    expect(() => estimateInquiry(inquiry,0,defaultPolicy,[])).toThrow();
    expect(estimateInquiry(inquiry,8,defaultPolicy,[]).market).toBeNull();
  });
  it("completes a small in-stock batch and reserves accepted work", () => {
    const inquiry = approcoolSeed.inquiries.find((r) => r.partId === "DEMO-PT-03")!;
    const first = estimateInquiry(inquiry,1,defaultPolicy,[]);
    expect(first.dispatchWeek).toBe("2026-12-14");
    const quote = { ...approcoolSeed.quotes[0], id:"test-reservation", status:"Accepted" as const, estimate:first };
    const next = estimateInquiry(inquiry,1,defaultPolicy,[quote]);
    expect(next.materials[0].available).toBe(first.materials[0].available-first.materials[0].required);
  });
});
