import { approcoolData as data } from "./approcool";
import type { Inquiry, Quote } from "./types";

export interface PricingPolicy {
  minimumMargin: number;
  targetMargin: number;
  competitorFactor: number;
  ceilingFactor: number;
}

export const defaultPolicy: PricingPolicy = {
  minimumMargin: 0.15, targetMargin: 0.25, competitorFactor: 0.9, ceilingFactor: 1.05,
};

export function recommendPrice(cost: number, utilization: number, market: number | null, policy: PricingPolicy) {
  const floor = cost / (1 - policy.minimumMargin);
  const multiplier = utilization < 0.7 ? 0.7 : utilization < 0.85 ? 1 : utilization < 0.95 ? 1.1 : 1.2;
  const reference = market ?? cost / (1 - policy.targetMargin);
  const raw = reference * (market === null ? 1 : policy.competitorFactor) * multiplier;
  const ceiling = market === null ? null : market * policy.ceilingFactor;
  const recommended = Math.max(floor, ceiling === null ? raw : Math.min(raw, ceiling));
  return { floor, multiplier, raw, ceiling, recommended,
    margin: (recommended - cost) / recommended,
    message: ceiling !== null && floor > ceiling ? "Cost floor exceeds the market ceiling. Review cost or terms."
      : market !== null && market < floor ? "Buyer or market price is below the cost floor."
      : raw < floor ? "Capacity-adjusted price reaches the minimum margin floor."
      : "Recommended price is within the approved pricing policy." };
}

const addDays = (date: string, days: number) => new Date(Date.parse(date) + days * 86400000).toISOString().slice(0, 10);

export function estimateInquiry(inquiry: Inquiry, quantity: number, policy: PricingPolicy, quotes: Quote[], excludeQuoteId?: string) {
  if (!Number.isInteger(quantity) || quantity < 1) throw new Error("Quantity must be a positive whole number.");
  if (policy.minimumMargin < 0 || policy.targetMargin < policy.minimumMargin || policy.targetMargin >= 1)
    throw new Error("Margins must be below 100%, with target at least minimum.");
  if (Object.values(policy).some((value) => !Number.isFinite(value)) || policy.competitorFactor < 0 || policy.ceilingFactor < 0)
    throw new Error("Pricing factors must be finite and nonnegative.");
  const rates = new Map(data.rates.filter((r) => r["Effective date"] <= data.asOf)
    .sort((a,b) => a["Effective date"].localeCompare(b["Effective date"])).map((r) => [r["Cost item ID"], r]));
  const stock = new Map(data.stock.filter((r) => r["Snapshot date"] <= data.asOf)
    .sort((a,b) => a["Snapshot date"].localeCompare(b["Snapshot date"])).map((r) => [r["Cost item ID"], r]));
  const bom = data.bom.filter((r) => r["Part ID"] === inquiry.partId && r.Revision === inquiry.revision);
  const routing = data.routing.filter((r) => r["Part ID"] === inquiry.partId && r.Revision === inquiry.revision)
    .sort((a,b) => a.Sequence - b.Sequence);
  if (!bom.length || !routing.length) throw new Error("Missing bill of materials or routing.");
  const reservations = quotes.filter((q) => q.id !== excludeQuoteId && q.status === "Accepted" && q.estimate)
    .map((q) => q.estimate!);
  const materials = bom.map((row) => {
    const rate = rates.get(row["Cost item ID"]);
    const available = stock.get(row["Cost item ID"]);
    if (!rate || !available) throw new Error("Missing current cost or stock.");
    const reserved = reservations.flatMap((r) => r.materials).filter((r) => r.id === row["Cost item ID"])
      .reduce((sum,r) => sum + r.required, 0);
    const required = row["Qty / unit"] * quantity;
    const free = Math.max(0, available["Unallocated stock"] - reserved);
    return { id: row["Cost item ID"], required, available: free, unit: row["Usage unit"],
      cost: required * rate["Rate (INR)"],
      ready: addDays(data.asOf, required > free ? available["Replenishment days"] : 0) };
  });
  const materialReady = materials.map((r) => r.ready).sort().at(-1)!;
  const weeks = [...new Set(data.capacity.map((r) => r["Week starting"]))].sort();
  const weekEnd = (week: string) => addDays(week, 6);
  let cursor = materialReady;
  const operations = routing.map((row) => {
    const id = row["Work center ID"];
    const rate = rates.get(id);
    if (!rate) throw new Error("Missing work-center rate.");
    const hours = row["Setup h / batch"] + quantity * row["Run h / unit"];
    let remaining = hours;
    const allocations: {week: string; hours: number}[] = [];
    let utilization = 0;
    for (const week of weeks) {
      // Whole batches move to their next operation in the following week.
      // A partial material-ready week is skipped because daily capacity is unknown.
      if (week < cursor && !(cursor === data.asOf && materialReady === data.asOf && week <= cursor && weekEnd(week) >= cursor)) continue;
      const capacity = data.capacity.find((r) => r["Week starting"] === week && r["Work center ID"] === id);
      if (!capacity) continue;
      const available = capacity["Shift hours"] - capacity["Downtime h"];
      const booked = data.jobs.filter((r) => r["Week starting"] === week && r["Work center ID"] === id)
        .reduce((sum,r) => sum + r["Remaining h"], 0)
        + reservations.flatMap((r) => r.operations).filter((r) => r.id === id)
          .flatMap((r) => r.allocations).filter((r) => r.week === week).reduce((sum,r) => sum + r.hours, 0);
      const allocated = Math.min(remaining, Math.max(0, available - booked));
      if (allocated > 0) {
        allocations.push({week, hours: allocated});
        if (allocations.length === 1) utilization = available > 0 ? (booked + hours) / available : 1;
        remaining -= allocated;
      }
      if (remaining < 0.000001) break;
    }
    const finish = remaining < 0.000001 ? allocations.at(-1)?.week ?? null : null;
    cursor = finish ? addDays(finish, 7) : "9999-12-31";
    return { id, name: rate.Description, setup: row["Setup h / batch"], run: row["Run h / unit"],
      hours, cost: hours * rate["Rate (INR)"], allocations, finish, utilization, unscheduled: Math.max(0, remaining) };
  });
  const totalCost = materials.reduce((s,r) => s+r.cost,0) + operations.reduce((s,r) => s+r.cost,0);
  const bottleneck = [...operations].sort((a,b) => b.utilization - a.utilization)[0];
  const signal = data.signals.filter((r) => r["RFQ ID"] === inquiry.id && r["Quantity"] === quantity && r["Price / unit (INR)"] !== null && r.Comparability === "Comparable")
    .sort((a,b) => b["Observed on"].localeCompare(a["Observed on"]))[0];
  const dispatchWeek = operations.at(-1)?.finish ?? null;
  return {
    quantity, policy, asOf: data.asOf, materials, operations, materialReady, totalCost,
    unitCost: totalCost / quantity, utilization: bottleneck.utilization, bottleneck: bottleneck.name,
    market: signal?.["Price / unit (INR)"] ?? null, marketType: signal?.["Signal type"] ?? null,
    marketDate: signal?.["Observed on"] ?? null,
    pricing: recommendPrice(totalCost / quantity, bottleneck.utilization, signal?.["Price / unit (INR)"] ?? null, policy),
    dispatchWeek, dispatchBy: dispatchWeek ? weekEnd(dispatchWeek) : null,
  };
}

export type QuoteEstimate = ReturnType<typeof estimateInquiry>;
