"use client";

import { useSyncExternalStore } from "react";

/**
 * Browser-side cart (pre-hold shopping list). One vendor per cart. Nothing here is trusted by the server:
 * the hold request only sends item ids, quantities and menu versions; prices are re-read server-side.
 */

export interface CartLine {
  menuItemId: string;
  name: string;
  priceKobo: string;
  version: number;
  quantity: number;
}

export interface Cart {
  vendorId: string;
  vendorSlug: string;
  vendorName: string;
  lines: CartLine[];
}

const KEY = "cadenro.cart.v1";
const EVENT = "cadenro:cart";

function parseCart(raw: string | null): Cart | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Cart;
    if (!parsed || !Array.isArray(parsed.lines)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function readCart(): Cart | null {
  if (typeof window === "undefined") return null;
  try {
    return parseCart(window.localStorage.getItem(KEY));
  } catch {
    return null;
  }
}

export function writeCart(cart: Cart | null): void {
  if (cart && cart.lines.length === 0) cart = null;
  if (cart) window.localStorage.setItem(KEY, JSON.stringify(cart));
  else window.localStorage.removeItem(KEY);
  window.dispatchEvent(new Event(EVENT));
}

export function addToCart(vendor: { id: string; slug: string; name: string }, item: Omit<CartLine, "quantity">, quantity = 1): { replacedVendor: boolean } {
  const current = readCart();
  let replacedVendor = false;
  let cart: Cart;
  if (!current || current.vendorId !== vendor.id) {
    replacedVendor = !!current && current.lines.length > 0;
    cart = { vendorId: vendor.id, vendorSlug: vendor.slug, vendorName: vendor.name, lines: [] };
  } else cart = current;
  const existing = cart.lines.find((l) => l.menuItemId === item.menuItemId);
  if (existing) {
    existing.quantity = Math.min(10, existing.quantity + quantity);
    existing.priceKobo = item.priceKobo;
    existing.version = item.version;
    existing.name = item.name;
  } else if (cart.lines.length < 6) cart.lines.push({ ...item, quantity: Math.min(10, quantity) });
  writeCart(cart);
  return { replacedVendor };
}

export function setQuantity(menuItemId: string, quantity: number): void {
  const cart = readCart();
  if (!cart) return;
  cart.lines = cart.lines.map((l) => (l.menuItemId === menuItemId ? { ...l, quantity } : l)).filter((l) => l.quantity > 0);
  writeCart(cart);
}

export function clearCart(): void {
  writeCart(null);
}

export function cartCount(cart: Cart | null | undefined): number {
  return cart?.lines.reduce((n, l) => n + l.quantity, 0) ?? 0;
}

export function cartSubtotalKobo(cart: Cart | null | undefined): bigint {
  return cart?.lines.reduce((n, l) => n + BigInt(l.priceKobo) * BigInt(l.quantity), 0n) ?? 0n;
}

// Snapshot cache so useSyncExternalStore sees a stable reference while storage is unchanged.
let cachedRaw: string | null | undefined;
let cachedCart: Cart | null = null;
function snapshot(): Cart | null {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(KEY);
  } catch {
    raw = null;
  }
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cachedCart = parseCart(raw);
  }
  return cachedCart;
}
function subscribe(cb: () => void): () => void {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}

/** Subscribes to the cart across tabs and components. `undefined` until hydrated on the client. */
export function useCart(): Cart | null | undefined {
  return useSyncExternalStore(subscribe, snapshot, () => undefined);
}

/**
 * 128 random bits as 32 hex characters. getRandomValues, unlike randomUUID, also exists on plain-http origins such
 * as a phone on the LAN (http://192.168.x.x), where randomUUID is undefined and the page would crash.
 */
export function newIdempotencyKey(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}
