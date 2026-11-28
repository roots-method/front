"use client";

import { useState } from "react";
import { Button, Dialog, Heading, Modal, ModalOverlay } from "react-aria-components";
import { defaultPolicy, estimateInquiry } from "@/lib/platform/estimate";
import type { Inquiry, PlatformState, Quote } from "@/lib/platform/types";

const money = (n: number) => new Intl.NumberFormat("en-IN", {style:"currency",currency:"INR",maximumFractionDigits:2}).format(n);
const hours = (n: number) => n.toFixed(2);

export function FormulaGuide() {
  return <section className="platform-panel" style={{padding:"1.5rem",marginBottom:"1.5rem"}}>
    <h2 style={{fontSize:"1.5rem",fontWeight:700}}>How the quote is calculated</h2>
    <p style={{fontSize:"1.15rem",fontWeight:700}}>RFQ → BOM and routing → Cost and stock → Weekly capacity → Price and dispatch estimate</p>
    <p style={{fontSize:"1.1rem",fontWeight:700}}>Operation hours = Setup per batch + Quantity × Run per unit</p>
    <p style={{fontSize:"1.1rem",fontWeight:700}}>Unit cost = (BOM cost + Σ Operation hours × Shop rate) ÷ Quantity</p>
    <p style={{fontSize:"1.1rem",fontWeight:700}}>Price floor = Unit cost ÷ (1 − Minimum margin)</p>
    <p style={{fontSize:"1.1rem",fontWeight:700}}>Offer = max(Floor, min(Capacity-adjusted price, Market ceiling))</p>
    <p>Demo assumptions use one batch, full-batch transfers in the following week, and the workbook snapshot date. A missing completion within the capacity horizon is shown explicitly. Shop rates represent assumed production costs.</p>
  </section>;
}

export default function ApprocoolQuoteBuilder({inquiry,state,onClose,onSave}:{
  inquiry: Inquiry; state: PlatformState; onClose:()=>void; onSave:(q:Quote)=>void;
}) {
  const [quantity,setQuantity] = useState(inquiry.quantity);
  const [policy,setPolicy] = useState(defaultPolicy);
  const [override,setOverride] = useState("");
  const [recipient,setRecipient] = useState(inquiry.email);
  const [error,setError] = useState("");
  let estimate: ReturnType<typeof estimateInquiry> | undefined;
  try { estimate = estimateInquiry(inquiry,quantity,policy,state.quotes); }
  catch { estimate = undefined; }
  const price = override === "" ? estimate?.pricing.recommended ?? 0 : Number(override);
  const valid = estimate && Number.isFinite(price) && price >= estimate.pricing.floor;
  function save() {
    if (!estimate || !valid) { setError("Enter valid inputs and an offer at or above the price floor."); return; }
    const subtotal = Math.round(price * quantity * 100)/100;
    onSave({
      id: `QT-${crypto.randomUUID().slice(0,8)}`, inquiryId:inquiry.id, customer:inquiry.company,
      contactName:inquiry.contactName, recipient, status:"Draft", createdAt:new Date().toISOString(),
      validUntil:new Date(Date.now()+15*86400000).toISOString().slice(0,10),
      paymentTerms:"50% advance, balance before dispatch", notes:"GST assumed at 18%. Freight to be agreed.",
      lines:[{id:crypto.randomUUID(),description:inquiry.material,drawingRef:inquiry.drawingRef,material:inquiry.material,
        quantity,materialCost:estimate.materials.reduce((s,r)=>s+r.cost,0),
        processes:estimate.operations.map((r)=>({workCenter:r.name,hours:r.hours})),
        toolingCost:0,packagingCost:0,marginPct:0,gstPct:18,coordinatorOverride:subtotal}],
      subtotal,gst:subtotal*0.18,total:subtotal*1.18,estimate,
      capacitySnapshot:estimate.operations.map((r)=>({workCenter:r.name,requiredHours:r.hours,utilization:r.utilization})),
    });
  }
  return <ModalOverlay isOpen onOpenChange={(open)=>!open&&onClose()} className="platform-overlay">
    <Modal className="platform-modal platform-modal--wide"><Dialog aria-label="Approcool quote calculator">
      <div className="platform-modal__head"><div><p>{inquiry.id} · {inquiry.drawingRef}</p><Heading slot="title">Cost, capacity and competitive offer</Heading></div><Button onPress={onClose} aria-label="Close">×</Button></div>
      <FormulaGuide/>
      <section className="platform-floor-control" aria-labelledby="floor-control-title">
        <div className="platform-floor-control__heading">
          <div><h2 id="floor-control-title">Adjust the price floor</h2><p>Choose the minimum gross margin with factory capacity in view.</p></div>
          <output htmlFor="minimum-margin-slider">{Math.round(policy.minimumMargin * 100)}% minimum margin</output>
        </div>
        <label htmlFor="minimum-margin-slider">Minimum gross margin</label>
        <input id="minimum-margin-slider" className="platform-floor-control__slider" type="range"
          min="0" max="50" step="1" value={Math.round(policy.minimumMargin * 100)}
          aria-describedby="floor-control-formula"
          aria-valuetext={`${Math.round(policy.minimumMargin * 100)} percent minimum gross margin`}
          onChange={(event) => {
            const minimumMargin = Number(event.target.value) / 100;
            setPolicy({...policy, minimumMargin, targetMargin: Math.max(policy.targetMargin, minimumMargin)});
          }}/>
        <div className="platform-floor-control__scale"><span>0% · Cost recovery</span><span>50% · Higher margin protection</span></div>
        <p id="floor-control-formula"><strong>Price floor = Unit cost ÷ (1 − Minimum gross margin)</strong></p>
        {estimate && <>
          <div className="platform-floor-control__results" aria-live="polite" aria-atomic="true">
            <div><span>Floor per unit</span><strong>{money(estimate.pricing.floor)}</strong></div>
            <div><span>Recommended per unit</span><strong>{money(estimate.pricing.recommended)}</strong></div>
            <div><span>Projected load in scheduled operations</span><strong>{(estimate.utilization * 100).toFixed(1)}%</strong></div>
          </div>
          <meter min="0" max="1" value={Math.min(1,estimate.utilization)} aria-label="Projected utilization in scheduled operations"/>
          <p>{estimate.dispatchWeek
            ? `All operations have capacity coverage. Current pricing multiplier is ${estimate.pricing.multiplier.toFixed(2)}.`
            : "Capacity coverage is incomplete. Review later operation weeks before using spare capacity to lower the floor."}</p>
        </>}
        <p>Changes update this quote immediately. Raising the floor above the target margin also raises the target margin. An existing offer override must still meet the new floor.</p>
      </section>
      <div className="platform-form-row">
        <label>Quantity<input type="number" min="1" step="1" value={quantity} onChange={e=>setQuantity(Number(e.target.value))}/></label>
        <label>Recipient email<input type="email" value={recipient} onChange={e=>setRecipient(e.target.value)}/></label>
        {(["targetMargin","competitorFactor","ceilingFactor"] as const).map((key,i)=><label key={key}>
          {["Target gross margin %","Market factor θ %","Market ceiling %"][i]}
          <input type="number" min={i===0?policy.minimumMargin*100:0} max={i===0?99:200} value={Math.round(policy[key]*100)} onChange={e=>setPolicy({...policy,[key]:Number(e.target.value)/100})}/>
        </label>)}
      </div>
      {!estimate && <p role="alert">Check quantity and margin inputs. Target margin must be at least the minimum and below 100%.</p>}
      {estimate && <>
        <section className="platform-spec">
          <h2 style={{fontSize:"1.5rem",fontWeight:700}}>Recommended price {money(estimate.pricing.recommended)} per unit</h2>
          <p>{estimate.pricing.message}</p>
          <dl>
            <div><dt>Unit production cost</dt><dd>{money(estimate.unitCost)}</dd></div>
            <div><dt>Minimum price floor</dt><dd>{money(estimate.pricing.floor)}</dd></div>
            <div><dt>{estimate.marketType ?? "Market evidence"}</dt><dd>{estimate.market===null?"Unavailable for this quantity":money(estimate.market)}</dd></div>
            <div><dt>Market observation date</dt><dd>{estimate.marketDate ?? "—"}</dd></div>
            <div><dt>Capacity multiplier M(u)</dt><dd>{estimate.pricing.multiplier.toFixed(2)}</dd></div>
            <div><dt>Raw price before floor and ceiling</dt><dd>{money(estimate.pricing.raw)}</dd></div>
            <div><dt>Market ceiling</dt><dd>{estimate.pricing.ceiling===null?"—":money(estimate.pricing.ceiling)}</dd></div>
            <div><dt>Recommended gross margin</dt><dd>{(estimate.pricing.margin*100).toFixed(1)}%</dd></div>
          </dl>
          <p>With a market reference, raw price = θ × Market reference × M(u). Without a comparable signal, reference price = Unit cost ÷ (1 − Target margin).</p>
          <p>Projected load at the first allocated week drives M(u). Below 70% uses 0.70, 70–84% uses 1.00, 85–94% uses 1.10, and 95% or above uses 1.20. These are editable-policy demo assumptions.</p>
          <label>Offer override per unit before GST<input type="number" min="0" value={override} placeholder={estimate.pricing.recommended.toFixed(2)} onChange={e=>setOverride(e.target.value)}/></label>
          <p>Offer subtotal {money(price*quantity)} · GST assumed 18% · Total {money(price*quantity*1.18)}</p>
        </section>
        <section className="platform-spec">
          <h2 style={{fontSize:"1.5rem",fontWeight:700}}>Estimated dispatch {estimate.dispatchWeek ? `week of ${estimate.dispatchWeek}` : "beyond the recorded capacity horizon"}</h2>
          <p>Material ready {estimate.materialReady}. Requested date {inquiry.requestedDate || "unavailable"}.</p>
          {inquiry.requestedDate && estimate.dispatchBy && <p>{estimate.dispatchBy <= inquiry.requestedDate ? "Estimated dispatch meets the requested date." : "Estimated dispatch falls after the requested date."}</p>}
          <div className="platform-table-wrap"><table><thead><tr><th>Operation</th><th>Setup h</th><th>Run h/unit</th><th>Required h</th><th>Operation cost</th><th>Completion week</th></tr></thead>
            <tbody>{estimate.operations.map(r=><tr key={r.id}><td>{r.name}</td><td>{hours(r.setup)}</td><td>{hours(r.run)}</td><td>{hours(r.hours)}</td><td>{money(r.cost)}</td><td>{r.finish ?? `${hours(r.unscheduled)} h unscheduled`}</td></tr>)}</tbody></table></div>
          <details><summary>Material requirements and cost</summary><div className="platform-table-wrap"><table><thead><tr><th>Item</th><th>Required</th><th>Available</th><th>Cost</th><th>Ready</th></tr></thead><tbody>{estimate.materials.map(r=><tr key={r.id}><td>{r.id}</td><td>{r.required} {r.unit}</td><td>{r.available}</td><td>{money(r.cost)}</td><td>{r.ready}</td></tr>)}</tbody></table></div></details>
          <p>The schedule uses available hours after downtime and open jobs. Accepted POC quotes reserve materials and weekly hours. Each later operation begins in the week after the previous batch finishes.</p>
        </section>
      </>}
      {error && <p role="alert">{error}</p>}
      <div className="platform-modal__actions"><Button onPress={onClose}>Cancel</Button><Button className="platform-primary" isDisabled={!valid} onPress={save}>Save quote draft</Button></div>
    </Dialog></Modal>
  </ModalOverlay>;
}
