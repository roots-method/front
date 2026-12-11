"use client";

import { useState } from "react";

const scenarios = [
  { label: "Market softens", change: -6, points: "8,26 65,32 122,29 179,51 236,58 293,72 350,82", note: "A softer benchmark suggests a lower offer. The cost floor still protects your minimum margin." },
  { label: "Market steady", change: 0, points: "8,54 65,47 122,58 179,49 236,53 293,48 350,50", note: "A stable benchmark keeps the market input unchanged. Cost and factory load remain part of the pricing decision." },
  { label: "Market rises", change: 6, points: "8,84 65,73 122,79 179,57 236,46 293,35 350,20", note: "A stronger benchmark supports reviewing a higher offer, with the source evidence available for approval." },
];

function SignalIcon({ kind }: { kind: "sources" | "ai" | "shield" }) {
  const icons = {
    sources: "data--unstructured.svg",
    ai: "ai-recommend.svg",
    shield: "ibm-security.svg",
  };
  const mask = `url("/assets/icons-ai-ibm/${icons[kind]}")`;
  return <span className="cpql-market-ibm-icon" style={{ maskImage: mask, WebkitMaskImage: mask }} aria-hidden="true"/>;
}

export default function CpqMarketIntelligence() {
  const [selected, setSelected] = useState(1);
  const scenario = scenarios[selected];
  const floor = 242227;
  const benchmark = 250000 * (1 + scenario.change / 100);
  const indication = Math.max(floor, benchmark);
  const money = (value: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(value);
  return <section className="cpql-section cpql-market" id="market-intelligence" aria-labelledby="market-heading">
    <div className="cpql-sectionhead"><div><div className="cpql-eyebrow">AI-assisted market intelligence</div><h2 id="market-heading">Markets move.<br/>Your next quote can respond.</h2></div><p>Turn changing supplier prices and market evidence into pricing context. Let AI interpret the signals, while pricing rules and your team control the offer.</p></div>
    <div className="cpql-market-layout">
      <div className="cpql-market-process">
        {[
          { kind: "sources" as const, title: "Connect the evidence", body: "Approved price feeds, supplier quotes, and your own won and lost bids. Keep the source and timestamp." },
          { kind: "ai" as const, title: "Make the signals comparable", body: "AI can extract prices from documents, match product specifications, and flag changes or uncertain comparisons." },
          { kind: "shield" as const, title: "Review an explainable offer", body: "Combine a reviewed benchmark with cost and capacity. Enforce your margin floor, then ask your team to approve." },
        ].map((step, index) => <div className="cpql-market-step" key={step.kind}><div className="cpql-market-icon"><SignalIcon kind={step.kind}/></div><div><small>0{index + 1}</small><h3>{step.title}</h3><p>{step.body}</p></div></div>)}
        <p className="cpql-market-principle">AI interprets the evidence. Rules calculate the price. You approve the quote.</p>
      </div>
      <div className="cpql-market-demo">
        <div className="cpql-market-demohead"><h3>When the benchmark changes</h3><span>Illustrative model</span></div>
        <fieldset className="cpql-market-options"><legend>Explore a market scenario</legend>{scenarios.map((item, index) => <label key={item.label}><input type="radio" name="market-scenario" checked={selected === index} onChange={() => setSelected(index)}/><span>{item.label}</span></label>)}</fieldset>
        <div className="cpql-market-chart" role="img" aria-label={`Illustrative market benchmark movement: ${scenario.change > 0 ? "+" : ""}${scenario.change} percent. Selected benchmark ${money(benchmark)} per unit.`}>
          <svg viewBox="0 0 360 108" aria-hidden="true"><path d="M8 22H350M8 54H350M8 86H350" stroke="#2c4168" strokeWidth="1"/><polyline points={scenario.points} fill="none" stroke="#7aa5e8" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/></svg>
          <div><span>Sample market movement</span><strong>{scenario.change > 0 ? "+" : ""}{scenario.change}%</strong></div>
        </div>
        <div className="cpql-market-result" aria-live="polite" aria-atomic="true">
          <dl><div><dt>Reviewed benchmark / unit</dt><dd>{money(benchmark)}</dd></div><div><dt>Protected cost floor / unit</dt><dd>{money(floor)}</dd></div><div><dt>Price indication / unit</dt><dd>{money(indication)}</dd></div></dl>
          <p>{scenario.note}</p>
        </div>
        <small className="cpql-market-assumption">Demo formula: higher of benchmark or cost floor. Capacity is held constant; tax and other commercial adjustments are excluded.</small>
      </div>
    </div>
    <div className="cpql-market-disclosure"><span>Planned capability</span><p>Real-time updates require connected, licensed data sources and agreed refresh intervals. This preview uses illustrative scenarios, not a live market feed. Missing or low-confidence evidence should be flagged for review.</p></div>
  </section>;
}
