"use client";

import ApprocoolQuoteBuilder, { FormulaGuide } from "./ApprocoolQuoteBuilder";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useFieldArray, useForm } from "react-hook-form";
import { Button, Dialog, Heading, Input, Label, Modal, ModalOverlay, TextArea, TextField } from "react-aria-components";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import PlatformSettings, { initialSettings, settingsKey, type DemoSettings } from "./PlatformSettings";
import { z } from "zod";
import { calculateLine, calculateQuote } from "@/lib/platform/pricing";
import { approcoolData, approcoolSeed, approcoolStorageKey, snapshotWeek } from "@/lib/platform/approcool";
import type { Inquiry, InquirySource, InquiryStatus, OrderStatus, PlatformState, Quote, QuoteLine, WorkCenterName } from "@/lib/platform/types";
import { acceptQuote, addQuote, convertQuoteToOrder, sendQuote, updateInquiryStatus } from "@/lib/platform/workflow";

const STORAGE_KEY = approcoolStorageKey;
const views = ["overview", "inquiries", "quotes", "orders", "revenue", "reports", "settings"] as const;
type View = (typeof views)[number];
const navLabels: Record<View, string> = { overview: "Overview", inquiries: "Inquiries", quotes: "Quotes", orders: "Orders", revenue: "Revenue", reports: "Reports", settings: "Settings" };
const money = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
const compactMoney = (value: number) => value >= 10000000 ? `₹${(value / 10000000).toFixed(1)} Cr` : value >= 100000 ? `₹${(value / 100000).toFixed(1)} L` : money.format(value);
const formatDate = (value: string) => value ? new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(value)) : "—";
function monthlyBookings(entries: PlatformState["revenue"]) {
  const totals = new Map<string, number>();
  for (const entry of entries) totals.set(entry.month, (totals.get(entry.month) ?? 0) + entry.booked);
  return [...totals].map(([month, booked]) => ({ month, booked }));
}

const lineSchema = z.object({
  description: z.string().min(2), drawingRef: z.string().min(1), material: z.string().min(2), quantity: z.coerce.number().positive(),
  materialCost: z.coerce.number().min(0), workCenter: z.string().min(1),
  hours: z.coerce.number().min(0), toolingCost: z.coerce.number().min(0), packagingCost: z.coerce.number().min(0),
  marginPct: z.coerce.number().min(0).max(100), gstPct: z.coerce.number().min(0).max(100), coordinatorOverride: z.coerce.number().min(0).optional(),
});
const quoteSchema = z.object({ validUntil: z.string().min(1), paymentTerms: z.string().min(3), notes: z.string(), lines: z.array(lineSchema).min(1) });
type QuoteInput = z.input<typeof quoteSchema>;
type QuoteForm = z.output<typeof quoteSchema>;
const emailSchema = z.object({ recipient: z.string().email(), subject: z.string().min(3), message: z.string().min(10) });
type EmailForm = z.infer<typeof emailSchema>;

function PlatformIcon({ name, size = 20 }: { name: View | "search" | "bell" | "reset" | "menu"; size?: number }) {
  const paths: Record<string, React.ReactNode> = {
    settings: <><circle cx="12" cy="12" r="3"/><path d="M9 3h6l1 3 3 1 2 5-2 5-3 1-1 3H9l-1-3-3-1-2-5 2-5 3-1z"/></>,
    overview: <><rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/></>,
    inquiries: <><path d="M4 5h16v12H7l-3 3V5Z"/><path d="m5 7 7 5 7-5"/></>,
    quotes: <><path d="M6 3h9l3 3v15H6z"/><path d="M14 3v4h4M9 11h6M9 15h4"/></>,
    orders: <><path d="m4 7 8-4 8 4-8 4-8-4Z"/><path d="m4 7 8 4 8-4M4 7v10l8 4 8-4V7M12 11v10"/></>,
    revenue: <><path d="M4 19V5M4 19h16"/><path d="m7 15 4-4 3 2 5-7"/></>,
    reports: <><path d="M5 20V10h3v10M11 20V4h3v16M17 20v-7h3v7"/></>,
    search: <><circle cx="11" cy="11" r="7"/><path d="m16 16 5 5"/></>,
    bell: <><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/></>,
    reset: <><path d="M4 4v6h6M5 15a8 8 0 1 0 1-8"/></>,
    menu: <><path d="M4 7h16M4 12h16M4 17h16"/></>,
  };
  return <svg className="platform-icon" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}

function Metric({ label, value, note }: { label: string; value: string; note: string }) {
  return <article className="platform-metric"><p>{label}</p><strong>{value}</strong><span>{note}</span></article>;
}

function Status({ value }: { value: string }) { return <span className={`platform-status platform-status--${value.toLowerCase().replaceAll(" ", "-")}`}>{value}</span>; }
function SourceBadge({ value }: { value: InquirySource }) { return <span className="platform-source"><i aria-hidden="true">{value === "Email" ? "@" : value === "Web" ? "◎" : value === "Workbook" ? "▤" : "◉"}</i>{value}</span>; }
function Empty({ children }: { children: React.ReactNode }) { return <div className="platform-empty">{children}</div>; }

export default function PlatformApp() {
  const router = useRouter();
  const params = useSearchParams();
  const requestedView = params.get("view") as View | null;
  const activeView: View = requestedView && views.includes(requestedView) ? requestedView : "overview";
  const [state, setState] = useState<PlatformState>(approcoolSeed);
  const [settings, setSettings] = useState<DemoSettings>(initialSettings);
  const saveSettings = (value: DemoSettings) => {
    try { localStorage.setItem(settingsKey,JSON.stringify(value)); setSettings(value); return true; }
    catch { return false; }
  };
  const [hydrated, setHydrated] = useState(false);
  const [mobileNav, setMobileNav] = useState(false);
  const [selectedInquiry, setSelectedInquiry] = useState<Inquiry | null>(null);
  const [builderInquiry, setBuilderInquiry] = useState<Inquiry | null>(null);
  const [previewQuote, setPreviewQuote] = useState<Quote | null>(null);
  const [sendQuoteTarget, setSendQuoteTarget] = useState<Quote | null>(null);

  useEffect(() => {
    try { const saved = localStorage.getItem(STORAGE_KEY); if (saved) setState(JSON.parse(saved)); } catch { /* use seed data */ }
    try {
      const stored = JSON.parse(localStorage.getItem(settingsKey) || "null");
      if (stored && typeof stored.company === "string" && typeof stored.plant === "string" &&
          typeof stored.name === "string" && typeof stored.email === "string" && typeof stored.role === "string" &&
          typeof stored.calendar === "string" && stored.policy &&
          Object.keys(initialSettings.policy).every(key => typeof stored.policy[key] === "number" && Number.isFinite(stored.policy[key]))) {
        setSettings({...initialSettings,...stored});
      }
    } catch { /* use initial settings */ }
    setHydrated(true);
  }, []);
  useEffect(() => { if (hydrated) { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch { /* storage unavailable */ } } }, [state, hydrated]);

  const navigate = (view: View) => { router.replace(view === "overview" ? "/cpq/platform" : `/cpq/platform?view=${view}`); setMobileNav(false); };
  const reset = () => {
    try { localStorage.removeItem(STORAGE_KEY); } catch { /* storage unavailable */ }
    setState(approcoolSeed);
    setSelectedInquiry(null);
    setBuilderInquiry(null);
    setPreviewQuote(null);
    setSendQuoteTarget(null);
    navigate("overview");
  };
  const revenueTotal = state.revenue.reduce((sum, item) => sum + item.booked, 0) + state.orders.filter((order) => !state.revenue.some((entry) => entry.orderId === order.id)).reduce((sum, order) => sum + order.amount, 0);
  const quotePipeline = state.quotes.filter((quote) => ["Draft", "Sent"].includes(quote.status)).reduce((sum, quote) => sum + quote.total, 0);

  return (
    <div className="platform-app">
      <aside className={`platform-sidebar${mobileNav ? " is-open" : ""}`} aria-label="Platform navigation">
        <div className="platform-brand" aria-label="Manufacturing CPQ and Sales Operations Platform"><img src="/assets/arka-logo-mark.png" alt="Arka"/><span><b>Manufacturing CPQ</b><small>and Sales Operations Platform</small></span></div>
        <nav>{views.filter(view => view !== "settings").map((view) => <button key={view} className={activeView === view ? "is-active" : ""} onClick={() => navigate(view)}><span><PlatformIcon name={view}/></span>{navLabels[view]}{view === "inquiries" && <em>{state.inquiries.filter((item) => item.status === "New").length}</em>}</button>)}</nav>
        <div className="platform-sidebar__foot"><button className={activeView==="settings"?"is-active":""} aria-label="Settings" title="Settings" onClick={()=>navigate("settings")}><PlatformIcon name="settings"/><span>Settings</span></button><button onClick={reset} aria-label="Reset Approcool demo" title="Reset Approcool demo"><PlatformIcon name="reset" size={18}/> <span>Reset Approcool demo</span></button><div className="platform-profile"><span>{settings.name.split(" ").map(word=>word[0]).join("").slice(0,2)}</span><p><b>{settings.name}</b><small>{settings.role}</small></p></div></div>
      </aside>
      <div className="platform-main">
        <header className="platform-header">
          <button className="platform-menu" aria-label="Toggle navigation" aria-expanded={mobileNav} onClick={() => setMobileNav((open) => !open)}><PlatformIcon name="menu"/></button>
          <div><p>Sales and operations</p><h1>{navLabels[activeView]}</h1></div>
          <div className="platform-header__actions"><button aria-label="Search"><PlatformIcon name="search"/></button><button aria-label="Notifications" className="has-alert"><PlatformIcon name="bell"/></button><span>Approcool demo · {formatDate(approcoolData.asOf)}</span></div>
        </header>
        <main className="platform-content">
          <a href="/cpq/platform/architecture" className="platform-link" style={{display:"inline-block",marginBottom:"1rem"}}>Explore platform architecture ↗</a>
          {activeView === "overview" && <FormulaGuide/>}
          {activeView === "overview" && <Overview state={state} revenueTotal={revenueTotal} quotePipeline={quotePipeline} onNavigate={navigate} />}
          {activeView === "inquiries" && <Inquiries state={state} setState={setState} onOpen={setSelectedInquiry} onCreateQuote={setBuilderInquiry} />}
          {activeView === "quotes" && <Quotes state={state} setState={setState} onPreview={setPreviewQuote} onSend={setSendQuoteTarget} />}
          {activeView === "orders" && <Orders state={state} setState={setState} />}
          {activeView === "revenue" && <Revenue state={state} revenueTotal={revenueTotal} />}
          {activeView === "reports" && <Reports state={state} />}
          {activeView === "settings" && <PlatformSettings settings={settings} onSave={saveSettings}/>}
        </main>
      </div>
      {selectedInquiry && <InquiryModal inquiry={selectedInquiry} onClose={() => setSelectedInquiry(null)} onCreate={selectedInquiry.status === "Won" || selectedInquiry.status === "Lost" ? undefined : () => { setBuilderInquiry(selectedInquiry); setSelectedInquiry(null); }} />}
      {builderInquiry && <ApprocoolQuoteBuilder inquiry={builderInquiry} state={state} initialPolicy={settings.policy} onClose={() => setBuilderInquiry(null)} onSave={(quote) => { setState((current) => addQuote(current, quote)); setBuilderInquiry(null); navigate("quotes"); }} />}
      {previewQuote && <QuotePreview quote={previewQuote} capacities={state.capacities} onClose={() => setPreviewQuote(null)} onSend={() => { setSendQuoteTarget(previewQuote); setPreviewQuote(null); }} />}
      {sendQuoteTarget && <SendQuoteModal quote={sendQuoteTarget} onClose={() => setSendQuoteTarget(null)} onSend={(form) => { setState((current) => sendQuote(current, sendQuoteTarget.id, form.recipient, form.subject, form.message)); setSendQuoteTarget(null); }} />}
    </div>
  );
}

function Overview({ state, revenueTotal, quotePipeline, onNavigate }: { state: PlatformState; revenueTotal: number; quotePipeline: number; onNavigate: (view: View) => void }) {
  const newCount = state.inquiries.filter((item) => item.status === "New").length;
  const capacityData = state.capacities.map((item) => ({ name: item.workCenter, utilization: Math.round((item.availableHours ? item.bookedHours / item.availableHours * 100 : 0)) }));
  return <>
    <section className="platform-intro"><div><p className="platform-eyebrow">Workbook snapshot · {formatDate(approcoolData.asOf)}</p><h2>Approcool condensing units</h2><p>{approcoolData.products.length} configurations from the Approcool demo workbook.</p></div><button className="platform-primary" onClick={() => onNavigate("inquiries")}>Review new inquiries <span>→</span></button></section>
    <section className="platform-metrics"><Metric label="Open inquiries" value={String(state.inquiries.filter((item) => ["New", "Qualified"].includes(item.status)).length)} note={`${newCount} need qualification`} /><Metric label="Quote pipeline" value={compactMoney(quotePipeline)} note={`${state.quotes.filter((item) => item.status === "Sent").length} sent to customers`} /><Metric label="Active orders" value={String(state.orders.filter((item) => item.status !== "Dispatched").length)} note="Confirmed or in production" /><Metric label="Booked revenue" value={compactMoney(revenueTotal)} note="Before GST" /></section>
    <div className="platform-grid platform-grid--wide">
      <section className="platform-panel"><div className="platform-panel__head"><div><p className="platform-eyebrow">Commercial flow</p><h3>Revenue momentum</h3></div><button onClick={() => onNavigate("revenue")}>View revenue →</button></div><div className="platform-chart" role="img" aria-label="Monthly booked revenue from workbook quotes"><ResponsiveContainer width="100%" height="100%"><AreaChart data={monthlyBookings(state.revenue)}><defs><linearGradient id="revenueFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#000" stopOpacity=".24"/><stop offset="100%" stopColor="#000" stopOpacity="0"/></linearGradient></defs><CartesianGrid stroke="#d5d5d0" vertical={false}/><XAxis dataKey="month" axisLine={false} tickLine={false}/><YAxis hide/><Tooltip formatter={(value) => money.format(Number(value))}/><Area type="monotone" dataKey="booked" stroke="#000" strokeWidth={2} fill="url(#revenueFill)"/></AreaChart></ResponsiveContainer></div></section>
      <section className="platform-panel platform-panel--blue"><div className="platform-panel__head"><div><p className="platform-eyebrow">Week of {formatDate(snapshotWeek)}</p><h3>Capacity pressure</h3></div><span className="platform-live">Workbook snapshot</span></div><div className="platform-capacity-list">{capacityData.map((item) => <div key={item.name}><p><b>{item.name}</b><span>{item.utilization}%</span></p><div><i style={{ width: `${Math.min(item.utilization, 100)}%` }} className={item.utilization >= 85 ? "is-hot" : ""}/></div></div>)}</div><p className="platform-panel__note">Booked hours are calculated from open work. Available hours exclude downtime.</p></section>
    </div>
    <div className="platform-grid platform-grid--wide">
      <section className="platform-panel"><div className="platform-panel__head"><div><p className="platform-eyebrow">Latest</p><h3>Recent activity</h3></div></div><ol className="platform-activity">{state.activity.slice(0, 4).map((item) => <li key={item.id}><i aria-hidden="true"/><div><b>{item.title}</b><span>{item.detail}</span></div><time>{formatDate(item.createdAt)}</time></li>)}</ol></section>
      <section className="platform-panel">
        <div className="platform-panel__head"><div><p className="platform-eyebrow">Next actions</p><h3>Follow-up queue</h3></div></div>
        <ul className="platform-tasks">
          {state.inquiries.filter((item) => item.status === "New" || item.status === "Qualified").map((item) => (
            <li key={item.id}><span>RFQ</span><p><b>{item.id} · {item.company}</b><small>{item.drawingRef}</small></p><button onClick={() => onNavigate("inquiries")}>Open</button></li>
          ))}
        </ul>
      </section>
    </div>
  </>;
}

function Inquiries({ state, setState, onOpen, onCreateQuote }: { state: PlatformState; setState: React.Dispatch<React.SetStateAction<PlatformState>>; onOpen: (item: Inquiry) => void; onCreateQuote: (item: Inquiry) => void }) {
  const [search, setSearch] = useState(""); const [source, setSource] = useState("All"); const [status, setStatus] = useState("All");
  const filtered = state.inquiries.filter((item) => `${item.id} ${item.company} ${item.drawingRef}`.toLowerCase().includes(search.toLowerCase()) && (source === "All" || item.source === source) && (status === "All" || item.status === status));
  return <section className="platform-panel platform-panel--table"><div className="platform-toolbar"><div><p className="platform-eyebrow">Unified intake</p><h2>Every request, one queue.</h2><p>Open RFQs and historical inquiries from the Approcool workbook.</p></div><span>{filtered.length} inquiries</span></div><div className="platform-filters"><label><span>Search</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Customer, drawing, inquiry" /></label><label><span>Source</span><select value={source} onChange={(event) => setSource(event.target.value)}><option>All</option><option>Workbook</option><option>Email</option><option>Web</option><option>WhatsApp</option></select></label><label><span>Status</span><select value={status} onChange={(event) => setStatus(event.target.value)}><option>All</option>{["New", "Qualified", "Quoted", "Won", "Lost"].map((value) => <option key={value}>{value}</option>)}</select></label></div>
    <div className="platform-table-wrap"><table><thead><tr><th>Inquiry</th><th>Customer</th><th>Part and quantity</th><th>Needed by</th><th>Status</th><th><span className="sr-only">Actions</span></th></tr></thead><tbody>{filtered.map((item) => <tr key={item.id}><td><button className="platform-link" onClick={() => onOpen(item)}>{item.id}</button><SourceBadge value={item.source}/></td><td><b>{item.company}</b><span>{item.contactName}</span></td><td><b>{item.drawingRef}</b><span>{item.material} · {item.quantity.toLocaleString("en-IN")} pcs</span></td><td>{formatDate(item.requestedDate)}</td><td><select aria-label={`Status for ${item.id}`} value={item.status} onChange={(event) => setState((current) => ({ ...current, inquiries: updateInquiryStatus(current.inquiries, item.id, event.target.value as InquiryStatus) }))}>{["New", "Qualified", "Quoted", "Won", "Lost"].map((value) => <option key={value}>{value}</option>)}</select></td><td><button className="platform-secondary" onClick={() => onCreateQuote(item)} disabled={item.status === "Lost" || item.status === "Won"}>Create quote</button></td></tr>)}</tbody></table>{filtered.length === 0 && <Empty>No inquiries match these filters.</Empty>}</div>
  </section>;
}

function Quotes({ state, setState, onPreview, onSend }: { state: PlatformState; setState: React.Dispatch<React.SetStateAction<PlatformState>>; onPreview: (quote: Quote) => void; onSend: (quote: Quote) => void }) {
  return <section className="platform-panel platform-panel--table"><div className="platform-toolbar"><div><p className="platform-eyebrow">Capacity-aware pricing</p><h2>Quotes with factory context.</h2><p>Review the customer, commercial value, validity, and next action without scanning a dense table.</p></div><span>{state.quotes.length} quotes</span></div><div className="platform-quote-list">{state.quotes.map((quote) => { const bottleneck = quote.capacitySnapshot.filter((item) => item.requiredHours > 0).sort((a, b) => b.utilization - a.utilization)[0]; return <article className="platform-quote-card" key={quote.id}><div className="platform-quote-card__identity"><button className="platform-link" onClick={() => onPreview(quote)}>{quote.id}</button><span>From {quote.inquiryId}</span><Status value={quote.status}/></div><div className="platform-quote-card__customer"><b>{quote.customer}</b><span>{quote.contactName}</span><small>{quote.recipient}</small></div><dl className="platform-quote-card__facts"><div><dt>Quote value</dt><dd>{money.format(quote.total)}</dd></div><div><dt>Valid until</dt><dd>{formatDate(quote.validUntil)}</dd></div><div><dt>Factory signal</dt><dd>{bottleneck ? `${bottleneck.workCenter} · ${Math.round(bottleneck.utilization * 100)}%` : "—"}</dd></div><div><dt>Line items</dt><dd>{quote.lines.length}</dd></div></dl><div className="platform-actions"><button onClick={() => onPreview(quote)}>Preview</button>{quote.status === "Draft" && <button onClick={() => onSend(quote)}>Send</button>}{["Draft", "Sent"].includes(quote.status) && <button onClick={() => setState((current) => acceptQuote(current, quote.id))}>Mark accepted</button>}{quote.status === "Accepted" && <button onClick={() => setState((current) => convertQuoteToOrder(current, quote.id))}>{state.orders.some((item) => item.quoteId === quote.id) ? "Order created" : "Create order"}</button>}</div></article>})}</div></section>;
}

function Orders({ state, setState }: { state: PlatformState; setState: React.Dispatch<React.SetStateAction<PlatformState>> }) {
  return <section className="platform-panel platform-panel--table"><div className="platform-toolbar"><div><p className="platform-eyebrow">Production handoff</p><h2>Accepted work, without re-keying.</h2><p>Orders retain the approved price and the capacity assumptions used at quote time.</p></div><span>{state.orders.length} orders</span></div><div className="platform-table-wrap"><table><thead><tr><th>Order</th><th>Customer</th><th>Quoted value</th><th>Promised date</th><th>Production status</th></tr></thead><tbody>{state.orders.map((order) => <tr key={order.id}><td><b>{order.id}</b><span>{order.quoteId}</span></td><td><b>{order.customer}</b></td><td><b>{money.format(order.amount)}</b></td><td>{formatDate(order.promisedDate)}</td><td><select value={order.status} onChange={(event) => setState((current) => ({ ...current, orders: current.orders.map((item) => item.id === order.id ? { ...item, status: event.target.value as OrderStatus } : item) }))}>{["Confirmed", "In Production", "Ready", "Dispatched"].map((value) => <option key={value}>{value}</option>)}</select></td></tr>)}</tbody></table></div></section>;
}

function Revenue({ state, revenueTotal }: { state: PlatformState; revenueTotal: number }) {
  const marginEntries = state.revenue.filter((item) => item.margin !== null);
  const marginRevenue = marginEntries.reduce((sum, item) => sum + item.booked, 0);
  const blendedMargin = marginRevenue ? marginEntries.reduce((sum, item) => sum + item.booked * (item.margin ?? 0), 0) / marginRevenue : null;
   const aov = state.orders.length ? state.orders.reduce((sum, item) => sum + item.amount, 0) / state.orders.length : 0;
  const customerData = state.orders.map((item) => ({ name: item.customer.split(" ")[0], value: item.amount }));
  return <><section className="platform-metrics"><Metric label="Booked revenue" value={compactMoney(revenueTotal)} note="Including active orders"/><Metric label="Collected" value="—" note="Collections unavailable in workbook"/><Metric label="Average order value" value={compactMoney(aov)} note="Current order book"/><Metric label="Blended margin" value={blendedMargin === null ? "—" : `${(blendedMargin * 100).toFixed(1)}%`} note="Won quotes with actual cost"/></section><div className="platform-grid platform-grid--wide"><section className="platform-panel"><div className="platform-panel__head"><div><p className="platform-eyebrow">Workbook history</p><h3>Booked revenue</h3></div></div><div className="platform-chart" role="img" aria-label="Monthly booked revenue"><ResponsiveContainer width="100%" height="100%"><LineChart data={monthlyBookings(state.revenue)}><CartesianGrid stroke="#d5d5d0" vertical={false}/><XAxis dataKey="month" axisLine={false} tickLine={false}/><YAxis hide/><Tooltip formatter={(value) => money.format(Number(value))}/><Line type="monotone" dataKey="booked" stroke="#000" strokeWidth={3}/></LineChart></ResponsiveContainer></div><div className="platform-legend"><span><i className="black"/>Booked</span></div></section><section className="platform-panel"><div className="platform-panel__head"><div><p className="platform-eyebrow">Customer mix</p><h3>Order contribution</h3></div></div><div className="platform-chart" role="img" aria-label="Revenue contribution by current order customer"><ResponsiveContainer width="100%" height="100%"><BarChart data={customerData} layout="vertical"><XAxis type="number" hide/><YAxis dataKey="name" type="category" axisLine={false} tickLine={false} width={75}/><Tooltip formatter={(value) => money.format(Number(value))}/><Bar dataKey="value" fill="#a7bbc0" stroke="#000"/></BarChart></ResponsiveContainer></div></section></div><AccessibleRevenueTable data={state.revenue}/></>;
}

function AccessibleRevenueTable({ data }: { data: PlatformState["revenue"] }) { return <details className="platform-data-table"><summary>View revenue data table</summary><table><thead><tr><th>Month</th><th>Booked</th><th>Collected</th><th>Margin</th></tr></thead><tbody>{data.map((item) => <tr key={item.id}><td>{item.month}</td><td>{money.format(item.booked)}</td><td>{item.collected === null ? "—" : money.format(item.collected)}</td><td>{item.margin === null ? "—" : `${Math.round(item.margin * 100)}%`}</td></tr>)}</tbody></table></details>; }

function Reports({ state }: { state: PlatformState }) {
  const sourceData = [...new Set(state.inquiries.map((item) => item.source))].map((name) => ({ name, inquiries: state.inquiries.filter((item) => item.source === name).length, won: state.inquiries.filter((item) => item.source === name && item.status === "Won").length }));
  const capacityData = state.capacities.map((item) => ({ name: item.workCenter, utilization: Math.round((item.availableHours ? item.bookedHours / item.availableHours * 100 : 0)), available: item.availableHours }));
  const quoted = new Set(state.quotes.map((item) => item.inquiryId)).size; const won = state.inquiries.filter((item) => item.status === "Won").length;
  return <><section className="platform-metrics"><Metric label="Inquiry to quote" value={`${Math.round(quoted / state.inquiries.length * 100)}%`} note={`${quoted} of ${state.inquiries.length} qualified to quote`}/><Metric label="Quote acceptance" value={`${state.quotes.length ? Math.round(state.quotes.filter((item) => item.status === "Accepted").length / state.quotes.length * 100) : 0}%`} note="Current prototype activity"/><Metric label="Median turnaround" value="—" note="Intake times unavailable in workbook"/><Metric label="Capacity premium" value="—" note="Historical premiums unavailable"/></section><div className="platform-grid platform-grid--wide"><section className="platform-panel"><div className="platform-panel__head"><div><p className="platform-eyebrow">Channel performance</p><h3>Inquiry source mix</h3></div></div><div className="platform-chart" role="img" aria-label="Inquiries and wins by source"><ResponsiveContainer width="100%" height="100%"><BarChart data={sourceData}><CartesianGrid stroke="#d5d5d0" vertical={false}/><XAxis dataKey="name" axisLine={false} tickLine={false}/><YAxis allowDecimals={false} axisLine={false} tickLine={false}/><Tooltip/><Bar dataKey="inquiries" fill="#a7bbc0" stroke="#000"/><Bar dataKey="won" fill="#000"/></BarChart></ResponsiveContainer></div></section><section className="platform-panel platform-panel--dark"><div className="platform-panel__head"><div><p className="platform-eyebrow">Production signal</p><h3>Work-center load</h3></div></div><div className="platform-chart" role="img" aria-label="Booked capacity utilization by work center"><ResponsiveContainer width="100%" height="100%"><BarChart data={capacityData}><XAxis dataKey="name" axisLine={false} tickLine={false} stroke="#f1f1f1"/><YAxis hide/><Tooltip/><Bar dataKey="utilization">{capacityData.map((entry) => <Cell key={entry.name} fill={entry.utilization >= 85 ? "#f1f1f1" : "#a7bbc0"}/>)}</Bar></BarChart></ResponsiveContainer></div></section></div><section className="platform-panel"><div className="platform-panel__head"><div><p className="platform-eyebrow">Decision trail</p><h3>Commercial funnel</h3></div></div><div className="platform-funnel"><div><b>{state.inquiries.length}</b><span>Inquiries</span></div><i>→</i><div><b>{quoted}</b><span>Quoted</span></div><i>→</i><div><b>{won}</b><span>Won</span></div><i>→</i><div><b>{state.orders.length}</b><span>Orders</span></div></div></section><WorkbookCapacity/></>;
}

function WorkbookCapacity() {
  const centerNames = new Map<string, string>();
  for (const rate of approcoolData.rates) {
    if (rate["Rate basis"] === "hour") centerNames.set(rate["Cost item ID"], rate.Description);
  }
  return <details className="platform-data-table">
    <summary>View workbook capacity by week</summary>
    <div className="platform-table-wrap">
      <table>
        <thead><tr><th>Week of</th><th>Work center</th><th>Shift hours</th><th>Downtime</th><th>Booked</th><th>Free</th></tr></thead>
        <tbody>{approcoolData.capacity.map((row) => {
          const week = row["Week starting"];
          const center = row["Work center ID"];
          const booked = approcoolData.jobs.filter((job) => job["Week starting"] === week && job["Work center ID"] === center)
            .reduce((sum, job) => sum + job["Remaining h"], 0);
          return <tr key={`${week}-${center}`}>
            <td>{formatDate(week)}</td><td>{centerNames.get(center) ?? center}</td>
            <td>{row["Shift hours"]}</td><td>{row["Downtime h"]}</td>
            <td>{booked}</td><td>{row["Shift hours"] - row["Downtime h"] - booked}</td>
          </tr>;
        })}</tbody>
      </table>
    </div>
  </details>;
}

function MarketSignals({ inquiryId }: { inquiryId: string }) {
  const signals = approcoolData.signals.filter((item) => item["RFQ ID"] === inquiryId);
  return <section className="platform-spec">
    <p className="platform-eyebrow">Buyer and market signals</p>
    {signals.length === 0 && <p>No market benchmark recorded.</p>}
    {signals.map((signal) => <p key={signal["Signal ID"]}>
      <b>{signal["Signal type"]}</b>
      {signal["Price / unit (INR)"] !== null && ` · ${money.format(signal["Price / unit (INR)"])} per unit before GST · ${signal.Quantity} units`}
      {` · ${signal["Comparison note"]}`}
    </p>)}
  </section>;
}

function InquiryModal({ inquiry, onClose, onCreate }: { inquiry: Inquiry; onClose: () => void; onCreate?: () => void }) {
  return <ModalOverlay isOpen onOpenChange={(open) => !open && onClose()} className="platform-overlay"><Modal className="platform-modal"><Dialog aria-label={`Inquiry ${inquiry.id}`}><div className="platform-modal__head"><div><p className="platform-eyebrow">{inquiry.id}</p><Heading slot="title">{inquiry.company}</Heading></div><Button onPress={onClose} aria-label="Close">×</Button></div><div className="platform-detail-grid"><div><span>Source</span><SourceBadge value={inquiry.source}/></div><div><span>Status</span><Status value={inquiry.status}/></div><div><span>Contact</span><b>{inquiry.contactName || "—"}</b><small>{inquiry.email}</small></div><div><span>Needed by</span><b>{formatDate(inquiry.requestedDate)}</b></div></div><div className="platform-provenance"><PlatformIcon name="inquiries"/><p><b>How this record was assembled</b><span>{inquiry.source === "Workbook" ? "The quote register supplies this inquiry. Required hours come from its product routing." : inquiry.source === "WhatsApp" ? "Contact details and the request were captured from the WhatsApp conversation and attachments." : inquiry.source === "Email" ? "Contact details and requirements were captured from the email body and attached files." : "Structured fields were submitted through the website inquiry form."}</span></p></div><section className="platform-spec"><p className="platform-eyebrow">Part specification</p><dl><div><dt>Part and revision</dt><dd>{inquiry.drawingRef}</dd></div><div><dt>Configuration</dt><dd>{inquiry.material}</dd></div><div><dt>Quantity</dt><dd>{inquiry.quantity.toLocaleString("en-IN")} pcs</dd></div><div><dt>Tolerance</dt><dd>{inquiry.tolerance || "—"}</dd></div></dl></section><section className="platform-spec"><p className="platform-eyebrow">Required work</p><div className="platform-processes">{inquiry.processes.map((process) => <span key={process.workCenter}>{process.workCenter}<b>{process.hours} hr</b></span>)}</div></section><MarketSignals inquiryId={inquiry.id}/><section className="platform-spec"><p className="platform-eyebrow">Configuration notes</p><p>{inquiry.notes}</p><div className="platform-files">{inquiry.attachments.map((file) => <span key={file}>⌑ {file}</span>)}</div></section><div className="platform-modal__actions"><Button onPress={onClose}>Close</Button>{onCreate && <Button className="platform-primary" onPress={onCreate}>Create manual quote</Button>}</div></Dialog></Modal></ModalOverlay>;
}

function QuoteBuilder({ inquiry, state, onClose, onSave }: { inquiry: Inquiry; state: PlatformState; onClose: () => void; onSave: (quote: Quote) => void }) {
  const defaults: QuoteForm = { validUntil: new Date(Date.now() + 15 * 86400000).toISOString().slice(0, 10), paymentTerms: "50% advance, balance before dispatch", notes: "", lines: [{ description: inquiry.material, drawingRef: inquiry.drawingRef, material: inquiry.material, quantity: inquiry.quantity, materialCost: 0, workCenter: inquiry.processes[0]?.workCenter || state.capacities[0].workCenter, hours: inquiry.processes[0]?.hours ?? 0, toolingCost: 0, packagingCost: 0, marginPct: 20, gstPct: 18, coordinatorOverride: 0 }] };
  const { register, control, handleSubmit, watch, formState: { errors } } = useForm<QuoteInput, unknown, QuoteForm>({ resolver: zodResolver(quoteSchema), defaultValues: defaults });
  const { fields, append, remove } = useFieldArray({ control, name: "lines" }); const watched = watch();
  const lines: QuoteLine[] = (watched.lines || []).map((line, index) => ({ id: fields[index]?.id || `line-${index}`, description: line.description || "", drawingRef: line.drawingRef || "", material: line.material || "", quantity: Number(line.quantity || 0), materialCost: Number(line.materialCost || 0), processes: [{ workCenter: (line.workCenter || state.capacities[0].workCenter) as WorkCenterName, hours: Number(line.hours || 0) }], toolingCost: Number(line.toolingCost || 0), packagingCost: Number(line.packagingCost || 0), marginPct: Number(line.marginPct || 0), gstPct: Number(line.gstPct || 0), coordinatorOverride: Number(line.coordinatorOverride || 0) || undefined }));
  const pricing = calculateQuote(lines, state.capacities);
  const save = (form: QuoteForm) => { const finalLines = form.lines.map((line, index) => ({ id: `QL-${Date.now()}-${index}`, description: line.description, drawingRef: line.drawingRef, material: line.material, quantity: Number(line.quantity), materialCost: Number(line.materialCost), processes: [{ workCenter: line.workCenter, hours: Number(line.hours) }], toolingCost: Number(line.toolingCost), packagingCost: Number(line.packagingCost), marginPct: Number(line.marginPct), gstPct: Number(line.gstPct), coordinatorOverride: Number(line.coordinatorOverride || 0) || undefined })); const total = calculateQuote(finalLines, state.capacities); onSave({ id: `QT-${1100 + state.quotes.length}`, inquiryId: inquiry.id, customer: inquiry.company, contactName: inquiry.contactName, recipient: inquiry.email, status: "Draft", createdAt: new Date().toISOString(), validUntil: form.validUntil, paymentTerms: form.paymentTerms, notes: form.notes, lines: finalLines, capacitySnapshot: total.projection, subtotal: total.subtotal, gst: total.gst, total: total.total }); };
  return <ModalOverlay isOpen onOpenChange={(open) => !open && onClose()} className="platform-overlay"><Modal className="platform-modal platform-modal--wide"><Dialog aria-label="Create quote"><form onSubmit={handleSubmit(save)}><div className="platform-modal__head"><div><p className="platform-eyebrow">New quote · {inquiry.id}</p><Heading slot="title">Manual quote draft</Heading><p>Enter the costs and verify the full routing before saving.</p></div><Button onPress={onClose} aria-label="Close">×</Button></div><div className="platform-builder"><div className="platform-builder__form"><div className="platform-form-row"><label>Valid until<input type="date" {...register("validUntil")}/></label><label>Payment terms<input {...register("paymentTerms")}/></label></div>{fields.map((field, index) => { const result = calculateLine(lines[index], state.capacities); return <fieldset key={field.id} className="platform-line"><legend>Line {String(index + 1).padStart(2, "0")}</legend><div className="platform-line__grid"><label className="span-2">Description<input {...register(`lines.${index}.description`)}/></label><label>Drawing<input {...register(`lines.${index}.drawingRef`)}/></label><label>Material<input {...register(`lines.${index}.material`)}/></label><label>Quantity<input type="number" {...register(`lines.${index}.quantity`)}/></label><label>Material cost, batch<input type="number" {...register(`lines.${index}.materialCost`)}/></label><label>Primary work center<select {...register(`lines.${index}.workCenter`)}>{state.capacities.map((item) => <option key={item.workCenter}>{item.workCenter}</option>)}</select></label><label>Required hours<input type="number" step=".5" {...register(`lines.${index}.hours`)}/></label><label>Tooling<input type="number" {...register(`lines.${index}.toolingCost`)}/></label><label>Packaging<input type="number" {...register(`lines.${index}.packagingCost`)}/></label><label>Margin %<input type="number" {...register(`lines.${index}.marginPct`)}/></label><label>GST %<input type="number" {...register(`lines.${index}.gstPct`)}/></label><label className="span-2">Coordinator override, before GST<input type="number" {...register(`lines.${index}.coordinatorOverride`)}/><small>Leave at zero to use the recommended price.</small></label></div><div className="platform-price-strip"><span>Direct cost <b>{money.format(result.directCost)}</b></span><span>Margin <b>{lines[index]?.marginPct || 0}%</b></span><span>Capacity premium <b>{Math.round(result.premiumPct * 100)}%</b></span><span>Recommended <b>{money.format(result.recommendedPrice)}</b></span><span>GST <b>{money.format(result.gst)}</b></span></div>{fields.length > 1 && <button type="button" className="platform-remove" onClick={() => remove(index)}>Remove line</button>}</fieldset>})}<button type="button" className="platform-add" onClick={() => append({ description: "", drawingRef: "", material: "", quantity: 1, materialCost: 0, workCenter: state.capacities[0].workCenter, hours: 1, toolingCost: 0, packagingCost: 0, marginPct: 20, gstPct: 18, coordinatorOverride: 0 })}>+ Add line item</button><label>Commercial notes<textarea rows={3} {...register("notes")}/></label>{Object.keys(errors).length > 0 && <p className="platform-error">Check the required quote fields.</p>}</div><aside className="platform-builder__summary"><p className="platform-eyebrow">Live quote</p><h3>{inquiry.company}</h3><div className="platform-total"><span>Subtotal</span><b>{money.format(pricing.subtotal)}</b><span>GST</span><b>{money.format(pricing.gst)}</b><strong>Total</strong><strong>{money.format(pricing.total)}</strong></div><div className="platform-projection"><p>Projected weekly load</p>{pricing.projection.filter((item) => item.requiredHours > 0).map((item) => <div key={item.workCenter}><span>{item.workCenter}<small>+{item.requiredHours} hr</small></span><b>{Math.round(item.utilization * 100)}%</b></div>)}</div><p className="platform-delivery">Illustrative dispatch range: <b>{pricing.projection.some((item) => item.utilization >= .95) ? "4 to 5 weeks" : pricing.projection.some((item) => item.utilization >= .85) ? "3 to 4 weeks" : "2 to 3 weeks"}</b></p><button type="submit" className="platform-primary">Save draft quote</button></aside></div></form></Dialog></Modal></ModalOverlay>;
}

function QuotePreview({ quote, capacities, onClose, onSend }: { quote: Quote; capacities: PlatformState["capacities"]; onClose: () => void; onSend: () => void }) {
  if (quote.estimate) {
    return <ModalOverlay isOpen onOpenChange={(open)=>!open&&onClose()} className="platform-overlay">
      <Modal className="platform-modal"><Dialog aria-label={`Quote ${quote.id}`}>
        <Heading slot="title">{quote.id} · {quote.customer}</Heading>
        <p>Saved quantity {quote.estimate.quantity} · Subtotal {money.format(quote.subtotal)} · GST {money.format(quote.gst)} · Total {money.format(quote.total)}</p>
        <p>Dispatch {quote.estimate.dispatchWeek ? `week of ${quote.estimate.dispatchWeek}` : "beyond recorded capacity horizon"}</p>
        <p>Cost per unit {money.format(quote.estimate.unitCost)} · Floor {money.format(quote.estimate.pricing.floor)}</p>
        <p>{quote.estimate.pricing.message}</p>
        <p>Snapshot {quote.estimate.asOf} · Minimum gross margin {quote.estimate.policy.minimumMargin*100}%</p>
        <div className="platform-modal__actions"><Button onPress={onClose}>Close</Button>{quote.status==="Draft" && <Button onPress={onSend}>Send quote</Button>}</div>
      </Dialog></Modal>
    </ModalOverlay>;
  }
  if (quote.imported) {
    const record = quote.imported;
    const line = quote.lines[0];
    return <ModalOverlay isOpen onOpenChange={(open) => !open && onClose()} className="platform-overlay">
      <Modal className="platform-modal">
        <Dialog aria-label={`Quote ${quote.id}`}>
          <div className="platform-modal__head">
            <div><p className="platform-eyebrow">Workbook quote · {quote.id}</p><Heading slot="title">{quote.customer}</Heading></div>
            <Button onPress={onClose} aria-label="Close">×</Button>
          </div>
          <section className="platform-spec">
            <p>{line.drawingRef} · {line.quantity} units · {record.outcome}</p>
            <dl>
              <div><dt>Price per unit</dt><dd>{money.format(record.unitPrice)}</dd></div>
              <div><dt>Subtotal before GST</dt><dd>{money.format(quote.subtotal)}</dd></div>
              <div><dt>Estimated cost per unit</dt><dd>{money.format(record.estimatedUnitCost)}</dd></div>
              <div><dt>Quoted dispatch</dt><dd>{formatDate(record.quotedDispatch)}</dd></div>
              <div><dt>Actual dispatch</dt><dd>{formatDate(record.actualDispatch ?? "")}</dd></div>
              <div><dt>Actual cost per unit</dt><dd>{record.actualUnitCost === null ? "—" : money.format(record.actualUnitCost)}</dd></div>
            </dl>
            {record.reason && <p>{record.reason}</p>}
          </section>
          <div className="platform-modal__actions"><Button onPress={onClose}>Close</Button></div>
        </Dialog>
      </Modal>
    </ModalOverlay>;
  }
  return <ModalOverlay isOpen onOpenChange={(open) => !open && onClose()} className="platform-overlay"><Modal className="platform-modal platform-modal--wide"><Dialog aria-label={`Quote ${quote.id}`}><div className="platform-modal__head"><div><p className="platform-eyebrow">Quote preview · {quote.id}</p><Heading slot="title">{quote.customer}</Heading></div><Button onPress={onClose} aria-label="Close">×</Button></div><div className="platform-quote-meta"><div><span>Prepared for</span><b>{quote.contactName}</b><small>{quote.recipient}</small></div><div><span>Valid until</span><b>{formatDate(quote.validUntil)}</b></div><div><span>Status</span><Status value={quote.status}/></div></div><section className="platform-preview-section"><div className="platform-preview-section__heading"><p className="platform-eyebrow">Quoted work</p><span>{quote.lines.length} line item{quote.lines.length === 1 ? "" : "s"}</span></div><div className="platform-preview-lines">{quote.lines.map((line) => { const total = calculateLine(line, capacities); return <article className="platform-preview-line" key={line.id}><div className="platform-preview-line__title"><b>{line.description}</b><span>{line.drawingRef} · {line.quantity.toLocaleString("en-IN")} pcs · {line.material}</span></div><div className="platform-preview-line__facts"><div><span>Direct cost</span><b>{money.format(total.directCost)}</b></div><div><span>Margin</span><b>{line.marginPct}%</b></div><div><span>Capacity</span><b>{total.bottleneck?.workCenter || "None"}</b><small>{total.bottleneck ? `${Math.round(total.bottleneck.utilization * 100)}% projected` : "No constraint"}</small></div><div><span>Premium</span><b>{Math.round(total.premiumPct * 100)}%</b></div><div><span>Before GST</span><b>{money.format(total.sellingPrice)}</b></div><div><span>Line total</span><b>{money.format(total.total)}</b><small>{line.gstPct}% GST</small></div></div></article>})}</div></section><div className="platform-quote-foot"><p><span>Commercial terms</span><b>{quote.paymentTerms}</b><small>{quote.notes}</small></p><div><span>Subtotal <b>{money.format(quote.subtotal)}</b></span><span>GST <b>{money.format(quote.gst)}</b></span><strong>Total <b>{money.format(quote.total)}</b></strong></div></div><div className="platform-modal__actions"><Button onPress={onClose}>Close</Button>{quote.status === "Draft" && <Button className="platform-primary" onPress={onSend}>Send quote</Button>}</div></Dialog></Modal></ModalOverlay>;
}

function SendQuoteModal({ quote, onClose, onSend }: { quote: Quote; onClose: () => void; onSend: (form: EmailForm) => void }) {
  const { register, handleSubmit, formState: { errors } } = useForm<EmailForm>({ resolver: zodResolver(emailSchema), defaultValues: { recipient: quote.recipient, subject: `${quote.id}: quotation for ${quote.customer}`, message: `Hello ${quote.contactName},\n\nPlease find our quotation for your manufacturing requirement. The quote is valid until ${formatDate(quote.validUntil)}.\n\nRegards,\nShreya Rao` } });
  return <ModalOverlay isOpen onOpenChange={(open) => !open && onClose()} className="platform-overlay"><Modal className="platform-modal platform-modal--send"><Dialog aria-label="Send quote"><form onSubmit={handleSubmit(onSend)}><div className="platform-modal__head"><div><p className="platform-eyebrow">Simulated email</p><Heading slot="title">Send {quote.id}</Heading></div><Button onPress={onClose} aria-label="Close">×</Button></div><div className="platform-send-notice">This prototype records the send event locally. No email leaves your browser.</div><TextField isInvalid={!!errors.recipient}><Label>Recipient</Label><Input {...register("recipient")}/><small>{errors.recipient?.message}</small></TextField><TextField isInvalid={!!errors.subject}><Label>Subject</Label><Input {...register("subject")}/></TextField><TextField isInvalid={!!errors.message}><Label>Message</Label><TextArea rows={8} {...register("message")}/></TextField><div className="platform-attachment"><span>PDF</span><p><b>{quote.id}.pdf</b><small>Attachment placeholder · {money.format(quote.total)}</small></p></div><div className="platform-modal__actions"><Button onPress={onClose}>Cancel</Button><button type="submit" className="platform-primary">Simulate send</button></div></form></Dialog></Modal></ModalOverlay>;
}
