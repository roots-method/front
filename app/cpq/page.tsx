import type { Metadata } from "next";
import CpqLanding from "@/components/platform/CpqLanding";
import "./landing.css";

export const metadata: Metadata = {
  title: "Manufacturing CPQ | Cost, capacity and competitive quotes",
  description: "Turn inquiries into capacity-aware manufacturing quotes using product costs, production workload, and market benchmarks, with transparent pricing and realistic delivery estimates.",
  alternates: { canonical: "/cpq" },
};

export default function CpqPage() {
  return <CpqLanding/>;
}
