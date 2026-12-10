import Link from "next/link";
import { MapPin } from "lucide-react";
import type { OrderDto } from "@/modules/orders";
import {
  Badge,
  Card,
  DateWAT,
  DemoLabel,
  Money,
  StateBadge,
  TimeWAT,
  WindowWAT,
} from "@/components/ui";
import { OrderProgress } from "./order-progress";

const DOMAIN_LABEL: Record<string, string> = {
  PAYMENT: "Payment",
  ALLOCATION: "Capacity",
  FULFILLMENT: "Kitchen",
  REFUND: "Refund",
};
const ATTEMPT_TONE: Record<
  string,
  "neutral" | "info" | "success" | "warning" | "danger"
> = {
  VERIFIED: "success",
  CHECKOUT_PENDING: "info",
  CREATED: "info",
  UNKNOWN: "warning",
  QUARANTINED: "warning",
  FAILED: "neutral",
  EXPIRED: "neutral",
};

/** Presentational order view shared by the student and vendor workspaces. Actions are injected by the caller. */
export function OrderDetail({
  order,
  viewer,
  actions,
  aside,
}: {
  order: OrderDto;
  viewer: "student" | "vendor";
  actions?: React.ReactNode;
  aside?: React.ReactNode;
}) {
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
      <div className="space-y-4">
        <Card className="p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="font-mono text-xs text-muted">
                {order.publicReference}
              </p>
              <h1 className="mt-1 text-2xl font-semibold tracking-tight">
                {viewer === "student"
                  ? order.vendor.name
                  : `${order.customerLabel}'s order`}
              </h1>
            </div>
            <div className="flex items-center gap-2">
              {order.dataMode === "demo" && <DemoLabel />}
              <StateBadge display={order.display} />
            </div>
          </div>
          <p className="mt-2 text-sm text-muted">{order.display.description}</p>
          {actions && (
            <div className="mt-4 flex flex-wrap gap-2">{actions}</div>
          )}
        </Card>

        <Card className="p-5">
          <h2 className="mb-4 font-semibold">Progress</h2>
          <OrderProgress order={order} />
        </Card>

        <Card className="p-5">
          <h2 className="font-semibold">Pickup</h2>
          <dl className="mt-2 grid gap-2 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-muted">Window</dt>
              <dd className="font-medium">
                <DateWAT iso={order.promisedStart} />,{" "}
                <WindowWAT
                  start={order.promisedStart}
                  end={order.promisedEnd}
                />
              </dd>
            </div>
            <div>
              <dt className="text-muted">Where</dt>
              <dd className="flex items-start gap-1 font-medium">
                <MapPin
                  className="mt-0.5 size-4 shrink-0 text-muted"
                  aria-hidden
                />
                {viewer === "student" ? (
                  <Link
                    href={`/app/vendors/${order.vendor.slug}`}
                    className="hover:underline"
                  >
                    {order.vendor.locationText}
                  </Link>
                ) : (
                  order.vendor.locationText
                )}
              </dd>
            </div>
          </dl>
          {viewer === "student" && order.vendor.pickupInstructions && (
            <p className="mt-3 text-sm text-muted">
              {order.vendor.pickupInstructions}
            </p>
          )}
        </Card>

        <Card className="p-5">
          <h2 className="font-semibold">Items</h2>
          <table className="mt-2 w-full text-sm">
            <tbody>
              {order.items.map((i) => (
                <tr key={i.id} className="border-b border-border/70">
                  <td className="py-2">
                    {i.quantity} × {i.name}
                  </td>
                  <td className="py-2 text-right tabular">
                    <Money kobo={i.lineTotalKobo} />
                  </td>
                </tr>
              ))}
              <tr>
                <td className="pt-2 text-muted">Subtotal</td>
                <td className="pt-2 text-right tabular">
                  <Money kobo={order.subtotalKobo} />
                </td>
              </tr>
              <tr>
                <td className="text-muted">Platform fee</td>
                <td className="text-right tabular">
                  <Money kobo={order.feeKobo} />
                </td>
              </tr>
              <tr className="font-semibold">
                <td className="pt-1">Total</td>
                <td className="pt-1 text-right tabular">
                  <Money kobo={order.totalKobo} />
                </td>
              </tr>
            </tbody>
          </table>
        </Card>

        {order.openCases.length > 0 && (
          <Card className="border-warning/30 bg-warning-bg p-5">
            <h2 className="font-semibold text-warning">Open cases</h2>
            <ul className="mt-2 space-y-1 text-sm">
              {order.openCases.map((c) => (
                <li key={c.id}>
                  <Badge tone="warning">
                    {c.type.replace(/_/g, " ").toLowerCase()}
                  </Badge>{" "}
                  <span className="text-muted">{c.summary}</span>
                </li>
              ))}
            </ul>
          </Card>
        )}

        <Card className="p-5">
          <h2 className="font-semibold">Payments</h2>
          {order.payments.length === 0 ? (
            <p className="mt-1 text-sm text-muted">No payment attempt yet.</p>
          ) : (
            <ul className="mt-2 divide-y divide-border text-sm">
              {order.payments.map((p) => (
                <li
                  key={p.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-2"
                >
                  <div>
                    <p className="font-mono text-xs">{p.merchantReference}</p>
                    <p className="text-muted">
                      {p.mode === "mock"
                        ? "Simulated payment (no money moved)"
                        : p.mode === "novac_sandbox"
                          ? "Novac test payment (no real money)"
                          : "Novac"}{" "}
                      · started <TimeWAT iso={p.createdAt} withDate />
                    </p>
                  </div>
                  <div className="text-right">
                    <Badge tone={ATTEMPT_TONE[p.status] ?? "neutral"}>
                      {p.status.replace(/_/g, " ").toLowerCase()}
                    </Badge>
                    <p className="mt-1 tabular text-muted">
                      {p.verifiedAmountKobo ? (
                        <>
                          verified <Money kobo={p.verifiedAmountKobo} />
                        </>
                      ) : (
                        <>
                          expected <Money kobo={p.expectedAmountKobo} />
                        </>
                      )}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        {viewer === "vendor" && (
          <Card className="p-5">
            <details>
              <summary className="cursor-pointer font-semibold">
                Event log
              </summary>
              <p className="mt-1 text-xs text-muted">
                Every state change on this order, as recorded for audit.
              </p>
              <ol className="mt-3 space-y-2 text-sm">
                {order.timeline.map((t, i) => (
                  <li key={i} className="flex gap-3">
                    <span className="w-32 shrink-0 text-muted">
                      <TimeWAT iso={t.at} withDate />
                    </span>
                    <span>
                      <span className="font-medium">
                        {DOMAIN_LABEL[t.domain] ?? t.domain}
                      </span>
                      : {t.from ? `${t.from.toLowerCase()} → ` : ""}
                      {t.to.toLowerCase()}
                      <span className="text-muted">
                        {" "}
                        ({t.actorType.toLowerCase()})
                      </span>
                      {t.reason && (
                        <span className="block text-xs text-muted">
                          {t.reason}
                        </span>
                      )}
                    </span>
                  </li>
                ))}
              </ol>
            </details>
          </Card>
        )}
      </div>
      <aside className="space-y-4 lg:sticky lg:top-20 lg:self-start">
        {aside}
      </aside>
    </div>
  );
}
