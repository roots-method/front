import type { Metadata } from "next";
import CpqLanding from "@/components/platform/CpqLanding";
import "./landing.css";

export const metadata: Metadata = {
  title: "Manufacturing CPQ | Cost, capacity and competitive quotes",
  description: "Bring material costs, production workload and buyer context together to create manufacturing quotes with transparent pricing and dispatch estimates.",
  alternates: { canonical: "/cpq" },
};

export default function CpqPage() {
  return <CpqLanding/>;
}
