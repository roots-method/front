"use client";

import Link from "next/link";
import { useState } from "react";
import CpqMarketIntelligence from "./CpqMarketIntelligence";

type WorkbookGlance = {
  booked: number;
  won: number;
  monthly: { month: string; amount: number }[];
  orders: { id: string; customer: string; status: string; amount: number }[];
};
const rupees = (amount: number) => new Intl.NumberFormat("en-IN", { style:"currency", currency:"INR", maximumFractionDigits:0 }).format(amount);

export default function CpqLanding({ workbook }: { workbook: WorkbookGlance }) {
  const [margin,setMargin] = useState(15);
  const recommended = Math.max(192166.75,205892.94/(1-margin/100));
  const offer = new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:0}).format(recommended);
  return <div id="cpq-landing">
    <nav className="cpq-nav" aria-label="CPQ navigation">
      <Link className="cpql-logo" href="/cpq"><img src="/assets/arka-sunrise.svg" alt="" width="30" height="24" /><span>Arka<span> / </span>CPQ</span></Link>
      <div className="cpql-navlinks">
        <a href="#capabilities">Capabilities</a>
        <a href="#workflow">How it works</a>
        <a href="#integrations">Integrations</a>
        <button className="cpql-action" type="button" disabled title="CPQ sign-in is not available yet">Login</button>
      </div>
    </nav>
    <section className="cpql-hero">
      <div className="cpql-eyebrow">CPQ for manufacturing teams</div>
      <h1>Turn every inquiry into a capacity-aware quote.</h1>
      <p>Bring costs, production workload, and market price changes together to recommend a competitive price and realistic delivery estimate.</p>
      <div className="cpql-actions"><Link className="cpql-action cpql-warm" href="/contact">Request a demo ↗</Link><a href="#workflow">See how it works ↓</a></div>
      <p className="cpql-pricing-pillars">Cost-based floor · Capacity-aware pricing · Market benchmark comparison</p>
      <div className="cpql-mock" aria-label="Interactive illustrative quotation">
        <aside className="cpql-side" aria-label="Demo dashboard preview"><b>Manufacturing CPQ</b>{["Overview","Inquiries","Quotes","Orders","Revenue","Reports"].map(item=><span className={item==="Quotes"?"cpql-sel":""} key={item}>{item}</span>)}</aside>
        <div className="cpql-workspace">
          <div className="cpql-topline"><div><small className="cpql-muted">DEMO-SH-25 · REV A · 7 UNITS</small><h2>Process cooling quotation</h2></div><span className="cpql-tag">Illustrative quote</span></div>
          <div className="cpql-quotegrid">
            <div className="cpql-pane"><div className="cpql-muted">COST PER UNIT</div><div className="cpql-price">₹2,05,893</div>
              <div className="cpql-costrow"><span>Material cost / unit</span><span>₹1,99,480</span></div>
              <div className="cpql-costrow"><span>Processing / unit</span><span>₹6,413</span></div>
              <div className="cpql-costrow"><span>Scheduled-operation load</span><span>40.6%</span></div>
              <meter min="0" max="1" value={.406} aria-label="Scheduled-operation load"/>
              <small className="cpql-muted">Later operation capacity needs confirmation.</small>
            </div>
            <div className="cpql-pane cpql-dark"><div className="cpql-muted">RECOMMENDED PER UNIT</div>
              <div className="cpql-price" aria-live="polite" aria-atomic="true">{offer}</div>
              <div className="cpql-costrow"><label htmlFor="landing-margin">Minimum gross margin</label><output htmlFor="landing-margin">{margin}%</output></div>
              <input id="landing-margin" type="range" min="0" max="35" value={margin} onChange={e=>setMargin(Number(e.target.value))} aria-valuetext={`${margin}% minimum gross margin`}/>
              <div className="cpql-costrow"><span>Floor = Cost ÷ (1 − Margin)</span></div><small className="cpql-muted">Live example · Prices before GST</small>
            </div>
          </div>
        </div>
      </div>
      <p className="cpql-notice">Quote values and capacity are illustrative.</p>
    </section>
    <div className="cpql-strip"><span>Built for manufacturing MSMEs</span><span>Transparent pricing rules</span><span>Capacity in every decision</span><span>Human approval</span></div>
    <section className="cpql-section" id="capabilities">
      <div className="cpql-sectionhead"><h2>From a buyer’s request<br/>to a considered offer.</h2><p>Give sales and production a shared view of what the order needs and what the factory can commit.</p></div>
      <div className="cpql-features">
        {[
          ["Know the cost","Connect components, quantities, setup time and shop rates. See the calculation behind every quote."],
          ["See the capacity","Compare required work with material readiness and existing bookings before estimating dispatch."],
          ["Choose your offer","Review buyer targets, margin floors and capacity assumptions. Keep commercial judgment visible."],
        ].map(([title,body])=><article className="cpql-feature" key={title}><h3>{title}</h3><p>{body}</p></article>)}
      </div>
    </section>
    <CpqMarketIntelligence/>
    <section className="cpql-journey" id="workflow">
      <div><div className="cpql-eyebrow">How it works</div><h2>The context behind<br/>every commitment.</h2><p>Capture the operating knowledge your team relies on, then carry it through to the quote.</p></div>
      <ol className="cpql-workflow-track" aria-label="Quote workflow">{[
        ["Receive and qualify","Product, quantity, specifications and requested date."],
        ["Calculate and review","Cost, available hours, margin floor and market evidence."],
        ["Approve and quote","A versioned offer with clear assumptions and terms."],
        ["Confirm and update","Recheck availability and reserve the accepted work."],
      ].map(([title,body],index)=><li className="cpql-flowitem" key={title} style={{animationDelay:`${index * 2}s`}}><span className="cpql-workflow-dot" aria-hidden="true" style={{animationDelay:`${index * 2}s`}}/><div>{title}<small>{body}</small></div></li>)}
      </ol>
    </section>
    <section className="cpql-section cpql-orders" id="orders">
      <div className="cpql-sectionhead"><div><div className="cpql-eyebrow">After the win</div><h2>Turn the accepted quote<br/>into an order.</h2></div><p>Carry the agreed price and delivery commitment forward. Keep sales and production working from the same order record.</p></div>
      <ol className="cpql-order-stages" aria-label="Order lifecycle">
        {[["Confirmed", "Recheck capacity and reserve the accepted work."], ["In production", "Track the order as work moves through the factory."], ["Ready", "Confirm completion before dispatch."], ["Dispatched", "Record shipment and keep the delivery history."]].map(([title, detail], index) => <li key={title}><span className="cpql-stage-number">0{index + 1}</span><h3>{title}</h3><p>{detail}</p></li>)}
      </ol>
      <div className="cpql-order-register"><div className="cpql-register-head"><h3>A shared order register</h3><span className="cpql-tag">Workbook examples</span></div>
        <div className="cpql-table-scroll"><table><caption className="cpql-muted">Sample won quotes carried into orders. Values before GST.</caption><thead><tr><th scope="col">Order</th><th scope="col">Customer</th><th scope="col">Status</th><th scope="col">Order value</th></tr></thead><tbody>{workbook.orders.map(order => <tr key={order.id}><td>{order.id}</td><td>{order.customer}</td><td><span className="cpql-tag">{order.status}</span></td><td>{rupees(order.amount)}</td></tr>)}</tbody></table></div>
      </div>
    </section>
    <section className="cpql-section cpql-revenue" id="revenue">
      <div className="cpql-sectionhead"><div><div className="cpql-eyebrow">Revenue at a glance</div><h2>See what your<br/>workbook is winning.</h2></div><p>Bring won quotes into a clear view of booked value, order size, and monthly momentum. Start with the records you already maintain.</p></div>
      <div className="cpql-revenue-grid"><div className="cpql-revenue-metrics">
        <div><span>Booked order value</span><strong>{rupees(workbook.booked)}</strong><small>Won quotes, before GST</small></div>
        <div><span>Won orders</span><strong>{workbook.won}</strong><small>From the demo quote register</small></div>
        <div><span>Average order value</span><strong>{rupees(workbook.won ? workbook.booked / workbook.won : 0)}</strong><small>Booked value ÷ won orders</small></div>
      </div><div className="cpql-revenue-trend"><h3>Monthly booked value</h3><ul aria-label="Booked revenue by quote month">{workbook.monthly.map(row => <li key={row.month}><div><span>{row.month}</span><b>{rupees(row.amount)}</b></div><div className="cpql-revenue-track" aria-hidden="true"><span style={{width:`${row.amount / Math.max(1, ...workbook.monthly.map(item => item.amount)) * 100}%`}}/></div></li>)}</ul></div></div>
      <p className="cpql-data-note">Assumed Approcool workbook data · Snapshot 18 Nov 2026 · Booked value is not cash collected or recognized accounting revenue. Collections require accounting data.</p>
    </section>
    <section className="cpql-section" id="integrations">
      <div className="cpql-sectionhead"><h2>Bring your operating<br/>data together.</h2><p>Start with your spreadsheets. Plan the connections around the systems your business already uses.</p></div>
      <div className="cpql-integrations"><article className="cpql-integration"><h3>Manufacturing ERP</h3><p>Products, routings, stock, calendars and production progress.</p><small className="cpql-muted">Proposed integration</small></article>
        <article className="cpql-integration"><h3>Tally &amp; accounting</h3><p>Customer records, purchase costs, invoices and receipts.</p><small className="cpql-muted">Proposed integration</small></article></div>
    </section>
    <section className="cpql-closing"><div><h2>Bring one real quotation.</h2><p>Walk through its cost, capacity and commercial decisions with Arka.</p></div><Link className="cpql-action" href="/contact">Request a demo ↗</Link></section>
    <footer className="cpql-footer">
      <Link className="cpql-logo" href="/" aria-label="Arka home">
        <img src="/assets/arka-sunrise-light.svg" alt="" width="30" height="24" />
        <span>Arka<span> / </span>CPQ</span>
      </Link>
      <button className="cpql-action" type="button" disabled title="CPQ sign-in is not available yet">Login</button>
    </footer>
  </div>;
}
