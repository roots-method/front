import data from "./approcool-data.json";
import type { Inquiry, PlatformState, Quote } from "./types";

export const approcoolData = data;
export const approcoolStorageKey = `arka-cpq-approcool-v1-${data.version}`;
const partKey = (id: string, revision: string) => JSON.stringify([id, revision]);
const parts = new Map(data.products.map((row) => [partKey(row["Part ID"], row.Revision), row]));
const rates = new Map(data.rates.filter((row) => row["Effective date"] <= data.asOf)
  .sort((a, b) => a["Effective date"].localeCompare(b["Effective date"]))
  .map((row) => [row["Cost item ID"], row]));
export const snapshotWeek = data.capacity.filter((row) => row["Week starting"] <= data.asOf)
  .map((row) => row["Week starting"]).sort().at(-1) ?? data.capacity[0]["Week starting"];

const workbookQuotes = [...data.quotes].sort((a, b) => b["Quote date"].localeCompare(a["Quote date"]));
const inquiries: Inquiry[] = workbookQuotes.map((row) => {
  const id = row["RFQ ID"];
  const partId = row["Part ID"];
  const revision = row.Revision;
  const part = parts.get(partKey(partId, revision))!;
  const signal = data.signals.find((item) => item["RFQ ID"] === id && item["Signal type"] === "Buyer target");
  const processes = data.routing.filter((item) => item["Part ID"] === partId && item.Revision === revision)
    .sort((a, b) => a.Sequence - b.Sequence)
    .map((item) => ({
      workCenter: rates.get(item["Work center ID"])!.Description,
      hours: Math.round((item["Setup h / batch"] + row.Quantity * item["Run h / unit"]) * 100) / 100,
    }));
  return {
    id, partId, revision, source: "Workbook",
    status: row.Outcome === "Open" ? "New" : row.Outcome === "Won" ? "Won" : row.Outcome === "Lost" ? "Lost" : "Quoted",
    company: row["Demo customer"], contactName: "", email: "", receivedAt: row["Quote date"],
    requestedDate: signal?.["Dispatch by"] ?? "",
    drawingRef: `${partId} · Rev ${revision}`,
    material: `${part["Product family"]} · ${part["Nominal size"]} ${part["Size unit"]}`,
    quantity: row.Quantity, tolerance: "", processes, attachments: [],
    notes: `${part["Compressor type"]} compressor · ${part["Cooling method"]} cooled · ${part.Application}`,
  };
});

const quotes: Quote[] = workbookQuotes.filter((row) => row.Outcome !== "Open").map((row) => {
  const inquiry = inquiries.find((item) => item.id === row["RFQ ID"])!;
  const subtotal = row.Quantity * row["Quote / unit (INR)"];
  return {
    id: row["Quote ID"], inquiryId: inquiry.id, customer: inquiry.company, contactName: "", recipient: "",
    status: row.Outcome === "Won" ? "Accepted" : row.Outcome === "Lost" ? "Rejected" : "No decision",
    createdAt: row["Quote date"], validUntil: "", paymentTerms: "", notes: "",
    lines: [{ id: row["Quote ID"], description: inquiry.material, drawingRef: inquiry.drawingRef,
      material: inquiry.material, quantity: row.Quantity, materialCost: 0, processes: [],
      toolingCost: 0, packagingCost: 0, marginPct: 0, gstPct: 0, coordinatorOverride: subtotal }],
    subtotal, gst: 0, total: subtotal, capacitySnapshot: [],
    imported: { outcome: row.Outcome, reason: row["Outcome reason"], quotedDispatch: row["Quoted dispatch"],
      actualDispatch: row["Actual dispatch"], unitPrice: row["Quote / unit (INR)"],
      estimatedUnitCost: row["Est. cost / unit (INR)"], actualUnitCost: row["Actual cost / unit (INR)"] },
  };
});

const won = workbookQuotes.filter((row) => row.Outcome === "Won");
const monthFormat = new Intl.DateTimeFormat("en-IN", { month: "short", year: "numeric", timeZone: "UTC" });
export const approcoolSeed: PlatformState = {
  inquiries, quotes,
  capacities: data.capacity.filter((row) => row["Week starting"] === snapshotWeek).map((row) => {
    const rate = rates.get(row["Work center ID"])!;
    return {
      workCenter: rate.Description, hourlyRate: rate["Rate (INR)"],
      availableHours: row["Shift hours"] - row["Downtime h"],
      bookedHours: data.jobs.filter((job) => job["Work center ID"] === row["Work center ID"] && job["Week starting"] === snapshotWeek)
        .reduce((total, job) => total + job["Remaining h"], 0),
    };
  }),
  orders: won.map((row) => ({
    id: row["Order ID"]!, quoteId: row["Quote ID"], customer: row["Demo customer"],
    status: row["Actual dispatch"] ? "Dispatched" : "Confirmed",
    createdAt: row["Quote date"], promisedDate: row["Quoted dispatch"],
    amount: row.Quantity * row["Quote / unit (INR)"], capacitySnapshot: [],
  })),
  revenue: [...won].reverse().map((row) => ({
    id: `REV-${row["Order ID"]}`, orderId: row["Order ID"]!,
    month: monthFormat.format(new Date(row["Quote date"])),
    booked: row.Quantity * row["Quote / unit (INR)"], collected: null,
    margin: row["Actual cost / unit (INR)"] === null ? null :
      (row["Quote / unit (INR)"] - row["Actual cost / unit (INR)"]) / row["Quote / unit (INR)"],
  })),
  emailEvents: [],
  activity: [{ id: "approcool-import", type: "import", title: "Approcool workbook loaded",
    detail: `${data.products.length} products · ${data.quotes.length} quote register records`, createdAt: data.asOf }],
};
