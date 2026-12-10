import { config } from "@/lib/config";
import { Badge } from "@/components/ui";

/**
 * One always-visible operating-mode badge. In sample mode (seeded kitchens, simulated payments) it is a
 * single quiet marker; the explicit "no money moves" notice lives on the checkout page where it matters.
 * Pilot and live modes show the data and payment modes separately because they differ in consequence.
 */
export function ModeBadges({ className = "" }: { className?: string }) {
  const c = config();
  if (c.DATA_MODE === "demo") {
    if (c.PAYMENT_MODE === "mock") {
      return (
        <div className={`flex items-center ${className}`} aria-label="Operating mode">
          <Badge tone="warning" title="Sample kitchens and simulated payments. Nothing here is a real order and no money moves.">
            Sample mode
          </Badge>
        </div>
      );
    }
    return (
      <div className={`flex flex-wrap items-center gap-1.5 ${className}`} aria-label="Operating mode">
        <Badge tone="warning" title="Sample kitchens: fictional listings used until campus vendors go live.">
          Sample kitchens
        </Badge>
        <Badge tone="info" title="Checkout runs on Novac's test environment: test cards only, no real money is charged.">
          Test payments
        </Badge>
      </div>
    );
  }
  return (
    <div className={`flex flex-wrap items-center gap-1.5 ${className}`} aria-label="Operating mode">
      <Badge tone="success" title="Real pilot data">
        Pilot
      </Badge>
      <Badge tone={c.PAYMENT_MODE === "novac_sandbox" ? "info" : "success"}>{c.PAYMENT_MODE === "novac_sandbox" ? "Novac sandbox" : "Novac live"}</Badge>
    </div>
  );
}
