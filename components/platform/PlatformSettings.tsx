"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { defaultPolicy, type PricingPolicy } from "@/lib/platform/estimate";

export const settingsKey = "arka-cpq-settings-v1";
export const initialSettings = {
  company: "Approcool demo",
  plant: "Demo plant",
  currency: "INR",
  calendar: "Weekly calendar from workbook",
  name: "Shreya Rao",
  email: "",
  role: "Sales coordinator",
  policy: defaultPolicy,
};
export type DemoSettings = typeof initialSettings;
const sections = ["integrations","company","profile","pricing"] as const;
const labels = ["Integrations","Company & Plant","Users & Profile","Pricing Policy"];

export default function PlatformSettings({settings,onSave}:{
  settings:DemoSettings; onSave:(value:DemoSettings)=>boolean;
}) {
  const params = useSearchParams();
  const router = useRouter();
  const selected = params.get("section");
  const active = sections.findIndex((item)=>item===selected);
  const section = active < 0 ? 0 : active;
  const [draft,setDraft] = useState(settings);
  const [message,setMessage] = useState("");
  const [simulation,setSimulation] = useState<Record<string,string>>({});
  useEffect(()=>setDraft(settings),[settings]);
  function save(event:React.FormEvent) {
    event.preventDefault();
    if (draft.policy.targetMargin < draft.policy.minimumMargin) {
      setMessage("Target margin must be at least the minimum margin.");
      return;
    }
    setMessage(onSave(draft) ? "Saved on this browser. Pricing defaults apply to new quotes." : "Browser storage is unavailable. Please try again.");
  }
  function field(key:"company"|"plant"|"calendar"|"name"|"email",label:string,type="text") {
    return <label>{label}<input type={type} required={key!=="email"} value={draft[key]} onChange={e=>{setDraft({...draft,[key]:e.target.value});setMessage("");}}/></label>;
  }
  const policyLabels:Record<keyof PricingPolicy,string> = {
    minimumMargin:"Minimum gross margin %",targetMargin:"Target gross margin %",
    competitorFactor:"Market factor %",ceilingFactor:"Market ceiling %",
  };
  return <section className="platform-settings">
    <div className="platform-settings__intro"><div><h2>Workspace settings</h2><p>Configure the demo workspace and explore the proposed integration setup.</p></div><span>Local demo</span></div>
    <nav className="platform-settings__nav" aria-label="Settings sections">
      {sections.map((item,i)=><button key={item} aria-current={section===i?"page":undefined} onClick={()=>{router.replace(`/cpq/platform?view=settings&section=${item}`);setMessage("");}}>{labels[i]}</button>)}
    </nav>
    {section===0 ? <>
      <div className="platform-settings__notice">ERP and Tally connections are demonstration controls. Status checks below simulate a response. The active CPQ dataset comes from the workbook snapshot.</div>
      <div className="platform-settings__cards">
        {[
          {id:"erp",title:"Manufacturing ERP",owner:"Production and inventory",
            incoming:"BOMs, routings, stock, calendars, open jobs and production progress",
            outgoing:"Confirmed orders and customer dispatch requirements",
            dependency:"ERP vendor, API access and product-code mapping"},
          {id:"tally",title:"Tally / Accounting",owner:"Financial records",
            incoming:"Customer masters, purchase costs, invoices and receipts",
            outgoing:"Approved commercial records agreed with finance",
            dependency:"Tally version, company selection and local connector"},
        ].map(item=><article className="platform-settings__card" key={item.id}>
          <header><div><p>{item.owner}</p><h3>{item.title}</h3></div><span>Demo · Unconnected</span></header>
          <dl><div><dt>Receives from system</dt><dd>{item.incoming}</dd></div>
            <div><dt>Sends to system</dt><dd>{item.outgoing}</dd></div>
            <div><dt>Setup requirements</dt><dd>{item.dependency}</dd></div>
            <div><dt>Last live sync</dt><dd>Never connected</dd></div>
            <div><dt>Sync issues</dt><dd>Awaiting live setup</dd></div></dl>
          <button className="platform-secondary" onClick={()=>setSimulation({...simulation,[item.id]:"Simulated check complete. Live connector setup is required."})}>Simulate connection check</button>
          {simulation[item.id] && <p role="status">{simulation[item.id]}</p>}
        </article>)}
      </div>
      <Link className="platform-link" href="/cpq/platform/architecture">View integration data flow ↗</Link>
    </> : <form onSubmit={save} className="platform-panel platform-settings__form">
      <h3>{labels[section]}</h3>
      <div className="platform-form-row">
        {section===1 && <>{field("company","Company name")}{field("plant","Plant name")}
          {field("calendar","Working calendar description")}<label>Currency<input value="INR" readOnly/></label></>}
        {section===2 && <>{field("name","Display name")}{field("email","Profile email","email")}
          <label>Demo role<select value={draft.role} onChange={e=>setDraft({...draft,role:e.target.value})}>
            {["Sales coordinator","Production planner","Finance","Administrator"].map(role=><option key={role}>{role}</option>)}
          </select></label></>}
        {section===3 && (Object.keys(policyLabels) as (keyof PricingPolicy)[]).map(key=><label key={key}>{policyLabels[key]}
          <input type="number" required min="0" max={key==="minimumMargin"||key==="targetMargin"?99:200} step="1"
            value={Math.round(draft.policy[key]*100)} onChange={e=>{setDraft({...draft,policy:{...draft.policy,[key]:Number(e.target.value)/100}});setMessage("");}}/>
        </label>)}
      </div>
      {section===1 && <p>Company and plant fields describe the demo. Scheduling continues to use the imported workbook calendar.</p>}
      {section===2 && <p>Roles illustrate the proposed team structure. Role selection changes the demo profile. Access controls require authentication in a live implementation.</p>}
      {section===3 && <p>Minimum price = Unit cost ÷ (1 − Minimum gross margin). These defaults initialize new quotes. Capacity multiplier tiers remain the existing demo policy.</p>}
      <button className="platform-primary" type="submit">Save settings</button>
      {message && <p role="status">{message}</p>}
    </form>}
  </section>;
}
