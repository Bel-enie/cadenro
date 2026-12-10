import { config } from "@/lib/config";
import { Badge } from "@/components/ui";

/** Always-visible operating-mode badges so nobody mistakes seeded data or mock payments for the real thing. */
export function ModeBadges({ className = "" }: { className?: string }) {
  const c = config();
  return (
    <div className={`flex flex-wrap items-center gap-1.5 ${className}`} aria-label="Operating mode">
      <Badge tone={c.DATA_MODE === "demo" ? "warning" : "success"} title={c.DATA_MODE === "demo" ? "All vendors, meals and orders are fictional seed data" : "Real pilot data"}>
        {c.DATA_MODE === "demo" ? "Demo data" : "Pilot"}
      </Badge>
      <Badge tone={c.PAYMENT_MODE === "mock" ? "warning" : c.PAYMENT_MODE === "novac_sandbox" ? "info" : "success"} title={c.PAYMENT_MODE === "mock" ? "Payments are simulated locally; no money moves" : undefined}>
        {c.PAYMENT_MODE === "mock" ? "Mock payments" : c.PAYMENT_MODE === "novac_sandbox" ? "Novac sandbox" : "Novac live"}
      </Badge>
    </div>
  );
}
