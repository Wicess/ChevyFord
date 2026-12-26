/**
 * Client-side cart store (localStorage-backed). The full cart page, server
 * revalidation of prices, and checkout land in step 9 — this is the shared
 * store the product page's Add-to-Cart and the header badge both read.
 *
 * Prices are snapshotted into the cart for display only; the server re-prices
 * from the DB at checkout (never trust client money).
 */
export type CartItem = {
  slug: string;
  name: string;
  priceCents: number;
  image: string | null;
  qty: number;
  maxStock: number;
};

const KEY = "amp_cart";
const EVENT = "amp-cart-change";

export function readCart(): CartItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as CartItem[]) : [];
  } catch {
    return [];
  }
}

function writeCart(items: CartItem[]) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(KEY, JSON.stringify(items));
  window.dispatchEvent(new CustomEvent(EVENT));
}

export function addToCart(item: Omit<CartItem, "qty">, qty = 1): CartItem[] {
  const items = readCart();
  const existing = items.find((i) => i.slug === item.slug);
  if (existing) {
    existing.qty = Math.min(existing.maxStock || Infinity, existing.qty + qty);
  } else {
    items.push({ ...item, qty: Math.min(item.maxStock || Infinity, qty) });
  }
  writeCart(items);
  return items;
}

export function updateQty(slug: string, qty: number): CartItem[] {
  let items = readCart();
  if (qty <= 0) {
    items = items.filter((i) => i.slug !== slug);
  } else {
    const it = items.find((i) => i.slug === slug);
    if (it) it.qty = Math.min(it.maxStock || Infinity, qty);
  }
  writeCart(items);
  return items;
}

export function removeFromCart(slug: string): CartItem[] {
  const items = readCart().filter((i) => i.slug !== slug);
  writeCart(items);
  return items;
}

export function clearCart() {
  writeCart([]);
}

export function cartCount(items: CartItem[] = readCart()): number {
  return items.reduce((n, i) => n + i.qty, 0);
}

export function cartSubtotalCents(items: CartItem[] = readCart()): number {
  return items.reduce((n, i) => n + i.priceCents * i.qty, 0);
}

/** Subscribe to cart changes (same-tab custom event + cross-tab storage). */
export function subscribeCart(cb: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const onChange = () => cb();
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) cb();
  };
  window.addEventListener(EVENT, onChange);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener("storage", onStorage);
  };
}
