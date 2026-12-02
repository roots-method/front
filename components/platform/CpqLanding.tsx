"use client";

import Link from "next/link";
import { useState } from "react";

export default function CpqLanding() {
  const [margin,setMargin] = useState(15);
  const recommended = Math.max(192166.75,205892.94/(1-margin/100));
  const offer = new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:0}).format(recommended);
  return <div id="cpq-landing">
    <nav className="cpq-nav" aria-label="CPQ navigation">
      <Link className="cpql-logo" href="/cpq"><img src="/assets/arka-relay-outline-black.svg" alt="" width="30" height="24" /><span>Arka<span> / </span>CPQ</span></Link>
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
    <section className="cpql-journey" id="workflow">
      <div><div className="cpql-eyebrow">How it works</div><h2>The context behind<br/>every commitment.</h2><p>Capture the operating knowledge your team relies on, then carry it through to the quote.</p></div>
      <div>{[
        ["Receive and qualify","Product, quantity, specifications and requested date."],
        ["Calculate and review","Cost, available hours, margin floor and market evidence."],
        ["Approve and quote","A versioned offer with clear assumptions and terms."],
        ["Confirm and update","Recheck availability and reserve the accepted work."],
      ].map(([title,body])=><div className="cpql-flowitem" key={title}><span aria-hidden="true">↳</span><div>{title}<small>{body}</small></div></div>)}
      <Link className="cpql-architecture-link" href="/cpq/platform/architecture">Explore platform architecture ↗</Link></div>
    </section>
    <section className="cpql-section" id="integrations">
      <div className="cpql-sectionhead"><h2>Bring your operating<br/>data together.</h2><p>Start with your spreadsheets. Plan the connections around the systems your business already uses.</p></div>
      <div className="cpql-integrations"><article className="cpql-integration"><h3>Manufacturing ERP</h3><p>Products, routings, stock, calendars and production progress.</p><small className="cpql-muted">Proposed integration</small></article>
        <article className="cpql-integration"><h3>Tally &amp; accounting</h3><p>Customer records, purchase costs, invoices and receipts.</p><small className="cpql-muted">Proposed integration</small></article></div>
    </section>
    <section className="cpql-closing"><div><h2>Bring one real quotation.</h2><p>Walk through its cost, capacity and commercial decisions with Arka.</p></div><Link className="cpql-action" href="/contact">Request a demo ↗</Link></section>
    <footer className="cpql-footer">
      <Link className="cpql-logo" href="/" aria-label="Arka home">
        <img src="/assets/arka-relay-outline-white.svg" alt="" width="30" height="24" />
        <span>Arka<span> / </span>CPQ</span>
      </Link>
      <button className="cpql-action" type="button" disabled title="CPQ sign-in is not available yet">Login</button>
    </footer>
  </div>;
}
