import { config } from "@/lib/config";

/**
 * One vocabulary for the operating mode, used by the badges, checkout and help. Four distinct situations:
 * sample listings, simulated payments, Novac test-environment payments and real activity.
 */
export function modeCopy() {
  const c = config();
  const sample = c.DATA_MODE === "demo";
  const inventory = sample
    ? {
        label: "Seed data",
        detail:
          "Kitchens, meals and orders are seeded so Cadenro can be tried end to end.",
      }
    : {
        label: "Campus kitchens",
        detail:
          "Kitchens and menus are real and published by the kitchens themselves.",
      };
  const payments =
    c.PAYMENT_MODE === "mock"
      ? {
          label: "Simulated payments",
          detail:
            "Checkout uses Cadenro's built-in payment simulator. No money moves.",
          tone: "warning" as const,
        }
      : c.PAYMENT_MODE === "novac_sandbox"
        ? {
            label: "Test payments",
            detail:
              "Checkout runs on Novac's test environment with test cards. No real money is charged. Live payments are not available to Cadenro yet; we will switch them on as soon as they are.",
            tone: "info" as const,
          }
        : {
            label: "Live payments",
            detail: "Payments are real and processed by Novac.",
            tone: "success" as const,
          };
  /**
   * One quiet line for the very bottom of a page: the only place the demo data and test payments are named,
   * at the owner's request (no per-card labels). Nothing when the data is real and payments are live.
   */
  const paymentsNote =
    c.PAYMENT_MODE === "mock"
      ? "Payments are simulated; no money moves."
      : c.PAYMENT_MODE === "novac_sandbox"
        ? "Payments run in Novac test mode until live payments are available to us; no real money is charged."
        : null;
  const footnote =
    [sample ? "Menus, prices and reviews are illustrative." : null, paymentsNote]
      .filter(Boolean)
      .join(" ") || null;
  return { sample, inventory, payments, footnote, paymentMode: c.PAYMENT_MODE };
}
