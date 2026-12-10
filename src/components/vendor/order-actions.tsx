import { orderAction } from "@/app/vendor/actions";
import { SubmitButton } from "@/components/submit-button";
import { buttonClass, textareaClass } from "@/components/ui";
import { KITCHEN, MANAGERS, PICKUP, type VendorRole } from "@/lib/auth";
import type { OrderDto } from "@/modules/orders";

/** Role-aware action buttons for one order (server-rendered forms; the module re-checks the role). */
export function VendorOrderActions({
  order,
  vendorId,
  role,
  back,
  compact = false,
}: {
  order: OrderDto;
  vendorId: string;
  role: VendorRole;
  back: string;
  compact?: boolean;
}) {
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
    <div className="flex flex-wrap items-center gap-2">
      {canKitchen &&
        paidAllocated &&
        (order.fulfillmentState === "NOT_STARTED" ||
          order.fulfillmentState === "EXCEPTION") && (
          <form action={orderAction}>
            {hidden("prepare")}
            <SubmitButton
              className={buttonClass("primary", "sm")}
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
              className={buttonClass("accent", "sm")}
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
            className={buttonClass("secondary", "sm")}
            pendingLabel="Recording…"
            title="Records that the student is at the counter (measured wait time)"
          >
            Student arrived
          </SubmitButton>
        </form>
      )}
      {canManage &&
        !compact &&
        paidAllocated &&
        ["NOT_STARTED", "PREPARING", "READY"].includes(
          order.fulfillmentState,
        ) && (
          <details className="w-full">
            <summary className="cursor-pointer text-sm text-danger underline">
              Cannot fulfil this order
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
