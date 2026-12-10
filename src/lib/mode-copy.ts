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
        label: "Sample kitchens",
        detail:
          "Kitchens, meals and orders here are sample listings for trying Cadenro end to end.",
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
              "Checkout runs on Novac's test environment with test cards. No real money is charged.",
            tone: "info" as const,
          }
        : {
            label: "Live payments",
            detail: "Payments are real and processed by Novac.",
            tone: "success" as const,
          };
  return { sample, inventory, payments, paymentMode: c.PAYMENT_MODE };
}
