import Link from "next/link";
import { ScanLine } from "lucide-react";
import { orderAction } from "@/app/vendor/actions";
import { SubmitButton } from "@/components/submit-button";
import { buttonClass, cn, textareaClass } from "@/components/ui";
import { KITCHEN, MANAGERS, PICKUP, type VendorRole } from "@/lib/auth";
import type { OrderDto } from "@/modules/orders";

/** Card style (orders overview): dark pill for the next step, outline pills for the rest. */
const pill =
  "inline-flex h-10 items-center justify-center gap-1.5 rounded-full px-5 text-sm font-semibold transition-[background-color,border-color,color,transform] duration-[140ms] active:scale-[0.98] disabled:opacity-60";
const darkPill = cn(pill, "bg-ink text-white hover:bg-cocoa");
const outlinePill = cn(
  pill,
  "border border-border bg-surface text-ink hover:border-ink/30 hover:bg-surface-2",
);

/**
 * Role-aware action buttons for one order (server-rendered forms; the module re-checks the role).
 * `variant="card"` is the orders-overview layout: a dark pill for the next step, "Cannot fulfil" as an outline
 * pill that opens the exception form, and, once an order is ready, a link to scan the student's pickup code
 * (collection only ever happens through that scan).
 */
export function VendorOrderActions({
  order,
  vendorId,
  role,
  back,
  compact = false,
  variant = "default",
}: {
  order: OrderDto;
  vendorId: string;
  role: VendorRole;
  back: string;
  compact?: boolean;
  variant?: "default" | "card";
}) {
  const card = variant === "card";
  const paidAllocated =
    order.paymentState === "VERIFIED" && order.allocationState === "ALLOCATED";
  const canKitchen = KITCHEN.includes(role);
  const canManage = MANAGERS.includes(role);
  const canPickup = PICKUP.includes(role);
  const hidden = (action: string) => (
    <>
      <input type="hidden" name="vendorId" value={vendorId} />
      <input type="hidden" name="orderId" value={order.id} />
      <input type="hidden" name="version" value={order.version} />
      <input type="hidden" name="action" value={action} />
      <input type="hidden" name="back" value={back} />
    </>
  );
  return (
    <div
      className={cn("flex flex-wrap items-center gap-2", card && "justify-end")}
    >
      {canKitchen &&
        paidAllocated &&
        (order.fulfillmentState === "NOT_STARTED" ||
          order.fulfillmentState === "EXCEPTION") && (
          <form action={orderAction}>
            {hidden("prepare")}
            <SubmitButton
              className={card ? darkPill : buttonClass("primary", "sm")}
              pendingLabel="Starting…"
            >
              Start preparing
            </SubmitButton>
          </form>
        )}
      {canKitchen &&
        paidAllocated &&
        order.fulfillmentState === "PREPARING" && (
          <form action={orderAction}>
            {hidden("ready")}
            <SubmitButton
              className={card ? darkPill : buttonClass("accent", "sm")}
              pendingLabel="Marking ready…"
            >
              Mark ready
            </SubmitButton>
          </form>
        )}
      {canPickup && paidAllocated && order.fulfillmentState === "READY" && (
        <form action={orderAction}>
          {hidden("arrived")}
          <SubmitButton
            className={card ? outlinePill : buttonClass("secondary", "sm")}
            pendingLabel="Recording…"
            title="Records that the student is at the counter (measured wait time)"
          >
            Student arrived
          </SubmitButton>
        </form>
      )}
      {card &&
        canPickup &&
        paidAllocated &&
        order.fulfillmentState === "READY" && (
          <Link href="/vendor/pickup" className={darkPill}>
            <ScanLine className="size-4" aria-hidden /> Scan pickup code
          </Link>
        )}
      {canManage &&
        !compact &&
        paidAllocated &&
        ["NOT_STARTED", "PREPARING", "READY"].includes(
          order.fulfillmentState,
        ) && (
          <details
            className={card ? "order-first mr-auto open:w-full" : "w-full"}
          >
            <summary
              className={
                card
                  ? cn(
                      outlinePill,
                      "w-fit cursor-pointer list-none text-danger [&::-webkit-details-marker]:hidden",
                    )
                  : "cursor-pointer text-sm text-danger underline"
              }
            >
              {card ? "Cannot fulfil" : "Cannot fulfil this order"}
            </summary>
            <form
              action={orderAction}
              className="mt-2 flex flex-col gap-2 sm:flex-row"
            >
              {hidden("exception")}
              <textarea
                name="reason"
                required
                minLength={3}
                maxLength={300}
                rows={2}
                placeholder="Reason (shown to support, 3–300 chars)"
                className={textareaClass}
              />
              <SubmitButton
                className={buttonClass("danger", "sm", "shrink-0")}
                pendingLabel="Flagging…"
              >
                Flag exception
              </SubmitButton>
            </form>
          </details>
        )}
    </div>
  );
}
