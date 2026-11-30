import type { Metadata } from "next";
import Architecture from "@/components/platform/Architecture";
import "./architecture.css";

export const metadata: Metadata = {
  title: "CPQ platform architecture",
  description: "Integration and workflow for capacity-aware manufacturing quotes.",
  robots: { index: false, follow: false },
};

export default function ArchitecturePage() {
  return <Architecture/>;
}
