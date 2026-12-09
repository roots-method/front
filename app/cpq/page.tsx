import type { Metadata } from "next";
import { approcoolSeed } from "@/lib/platform/approcool";
import CpqLanding from "@/components/platform/CpqLanding";
import "./landing.css";

export const metadata: Metadata = {
  title: "Manufacturing CPQ | Cost, capacity and competitive quotes",
  description: "Turn inquiries into capacity-aware manufacturing quotes using product costs, production workload, and market benchmarks, with transparent pricing and realistic delivery estimates.",
  alternates: { canonical: "/cpq" },
  openGraph: {
    type: "website",
    siteName: "Arka Manufacturing CPQ",
    url: "/cpq",
    title: "Manufacturing CPQ | Turn every inquiry into a capacity-aware quote",
    description: "Dynamic pricing informed by costs, factory capacity, and market benchmarks.",
    images: [{ url: "/assets/arka-cpq-social-card-v4.png", width: 1200, height: 630, type: "image/png", alt: "Arka Manufacturing CPQ: Turn every inquiry into a capacity-aware quote" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Manufacturing CPQ | Capacity-aware quotes",
    description: "Dynamic pricing informed by costs, factory capacity, and market benchmarks.",
    images: ["/assets/arka-cpq-social-card-v4.png"],
  },
};

export default function CpqPage() {
  const booked = approcoolSeed.revenue.reduce((sum, entry) => sum + entry.booked, 0);
  const monthly = Object.entries(approcoolSeed.revenue.reduce<Record<string, number>>((totals, entry) => {
    totals[entry.month] = (totals[entry.month] ?? 0) + entry.booked;
    return totals;
  }, {})).map(([month, amount]) => ({ month, amount }));
  return <CpqLanding workbook={{ booked, won: approcoolSeed.orders.length, monthly,
    orders: approcoolSeed.orders.slice(0, 3).map(({ id, customer, status, amount }) => ({ id, customer, status, amount }))
  }}/>;
}
