import type { Metadata } from "next";
import { CartPage } from "@/components/cart/cart-page";
import { PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "Cart" };

export default function Cart() {
  return (
    <div>
      <PageHeader title="Your cart" lead="One vendor per order. Choose a pickup window, reserve, then pay." />
      <CartPage />
    </div>
  );
}
