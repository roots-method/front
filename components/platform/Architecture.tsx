"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

const stages = [
  { title: "Receive an inquiry", detail: "Capture product configuration, quantity, requested date and buyer target. Sales confirms missing specifications.", node: "intake" },
  { title: "Refresh operating inputs", detail: "The connector retrieves current material rates, stock, routings, open jobs and remaining hours. Each source retains its timestamp.", node: "inputs" },
  { title: "Calculate cost and feasible capacity", detail: "BOM quantities and routing hours determine cost. Materials, calendars and existing bookings determine the dispatch estimate.", node: "calculate" },
  { title: "Review the competitive offer", detail: "Apply the margin floor and capacity policy to a comparable market reference, or a cost-based target. Sales reviews price and delivery exceptions.", node: "offer" },
  { title: "Save and send the quote", detail: "Keep the quote version, source snapshot, pricing assumptions and delivery estimate. Send the approved offer to the buyer.", node: "quote" },
  { title: "Confirm and refresh", detail: "On acceptance, recheck and reserve capacity once. Production updates remaining work. Dispatch, invoices and receipts flow back to the platform.", node: "feedback" },
];

function System({ title, owner, children, active }: {title:string;owner:string;children:React.ReactNode;active:boolean}) {
  return <article className={`cpq-system ${active ? "cpq-system--active" : ""}`}>
    <p className="cpq-architecture__label">{owner}</p><h2>{title}</h2><p>{children}</p>
  </article>;
}

export default function Architecture() {
  const [step,setStep] = useState(0);
  const [playing,setPlaying] = useState(false);
  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    setPlaying(!motion.matches);
    const change = () => setPlaying(!motion.matches);
    motion.addEventListener("change",change);
    return () => motion.removeEventListener("change",change);
  },[]);
  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => setStep(current => (current+1)%stages.length),4200);
    return () => window.clearInterval(timer);
  },[playing]);
  const select = (index:number) => { setStep(index); setPlaying(false); };
  return <div className="platform-app cpq-architecture">
    <header className="cpq-architecture__header">
      <Link href="/cpq/platform" className="cpq-architecture__brand"><img src="/assets/arka-logo-mark.png" alt="Arka"/><span>Manufacturing CPQ</span></Link>
      <Link href="/cpq/platform">Back to dashboard ↗</Link>
    </header>
    <main>
      <div className="cpq-architecture__intro"><p className="cpq-architecture__label">Platform architecture</p>
        <h1>From factory data<br/>to a quote you can explain.</h1>
        <p>A proposed integration model for manufacturing ERP, Tally and sales operations.</p>
      </div>
      <section className="cpq-architecture__diagram" aria-label="Animated integration architecture">
        <div className="cpq-architecture__controls"><span>Workflow · {step+1} of {stages.length}</span><button onClick={()=>setPlaying(!playing)} aria-pressed={playing}>{playing?"Pause animation":"Play animation"}</button></div>
        <div className="cpq-architecture__sources">
          <System title="Buyer inquiry" owner="Email · Web · WhatsApp" active={step===0}>Product, quantity, specifications, requested date and buyer target.</System>
          <System title="Manufacturing ERP" owner="Production and inventory owner" active={step===1||step===5}>BOM, routing, stock, work calendars, open jobs and operation progress.</System>
          <System title="Tally / Accounting" owner="Financial record owner" active={step===1||step===5}>Customer masters, purchase costs, invoices and receipts.</System>
        </div>
        <div className={`cpq-architecture__connection ${playing?"is-playing":""}`} aria-hidden="true"><i/><i/><i/></div>
        <div className={`cpq-architecture__bridge ${step===1||step===5?"is-active":""}`}>
          <strong>Integration service</strong><span>ERP APIs / exports · Tally local connector · Field mapping · Duplicate prevention · Sync status</span>
        </div>
        <p className="cpq-architecture__direction">↓ Current inputs to CPQ <span>Confirmed orders and execution updates ↕</span></p>
        <div className="cpq-architecture__engine">
          <div><p className="cpq-architecture__label">CPQ owns inquiries, quote versions, policy and approval history</p><h2>Cost + Capacity + Commercial context</h2></div>
          <div className="cpq-architecture__steps">
            {stages.map((stage,index)=><button key={stage.node} onClick={()=>select(index)} aria-current={index===step?"step":undefined}>
              <span>{stage.title}</span><small>{["Capture requirements","Validate source snapshot","BOM and scheduling","Floor and market policy","Version and approval","Reserve and reconcile"][index]}</small>
            </button>)}
          </div>
        </div>
        <div className="cpq-architecture__caption" aria-live={playing?"off":"polite"}><h3>{stages[step].title}</h3><p>{stages[step].detail}</p></div>
      </section>
      <section className="cpq-architecture__details">
        <article><h2>What determines the quote?</h2><p><strong>Operation hours = Setup + Quantity × Run hours per unit</strong></p><p><strong>Free capacity = Working hours − Downtime − Remaining booked work</strong></p><p><strong>Price floor = Unit cost ÷ (1 − Minimum gross margin)</strong></p><p>Apply the reviewed market and capacity policy above the floor. Show an exception when material or capacity coverage is incomplete.</p></article>
        <article><h2>What keeps it current?</h2><p>Order confirmation reserves hours. Operation progress changes remaining work. Completion closes the operation. Cancellation releases unused reservations. Dispatch closes the shipment.</p><p>One system owns each inventory and production record. CPQ receives updates and shows when the last sync succeeded.</p><p><strong>POC today</strong> · Workbook snapshot and browser storage. ERP, Tally and channel connectors shown here are the proposed live integration.</p></article>
      </section>
    </main>
  </div>;
}
