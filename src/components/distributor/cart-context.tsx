"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import type { CartItem } from "@/lib/types";

type CartContextValue = {
  items: CartItem[];
  addItem: (item: Omit<CartItem, "quantity">, quantity?: number) => {
    ok: boolean;
    error?: string;
  };
  updateQuantity: (productId: string, quantity: number) => {
    ok: boolean;
    error?: string;
  };
  removeItem: (productId: string) => void;
  clear: () => void;
  totalItems: number;
  totalAmount: number;
};

const CartContext = createContext<CartContextValue | null>(null);
const STORAGE_KEY = "riyaz_distributor_cart";

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) setItems(JSON.parse(raw) as CartItem[]);
    } catch {
      /* ignore */
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  }, [items, hydrated]);

  const addItem = useCallback(
    (item: Omit<CartItem, "quantity">, quantity = 1) => {
      if (!Number.isInteger(quantity) || quantity <= 0) {
        return { ok: false, error: "Quantity must be a positive whole number." };
      }
      if (quantity > item.stockQty) {
        return {
          ok: false,
          error: `Only ${item.stockQty} units available. Use Request Stock for more.`,
        };
      }

      let error: string | undefined;
      setItems((prev) => {
        const existing = prev.find((p) => p.productId === item.productId);
        const nextQty = (existing?.quantity || 0) + quantity;
        if (nextQty > item.stockQty) {
          error = `Only ${item.stockQty} units available.`;
          return prev;
        }
        if (existing) {
          return prev.map((p) =>
            p.productId === item.productId
              ? { ...p, quantity: nextQty, stockQty: item.stockQty, price: item.price }
              : p
          );
        }
        return [...prev, { ...item, quantity }];
      });
      return error ? { ok: false, error } : { ok: true };
    },
    []
  );

  const updateQuantity = useCallback((productId: string, quantity: number) => {
    if (!Number.isFinite(quantity) || !Number.isInteger(quantity)) {
      return { ok: false, error: "Quantity must be a whole number." };
    }
    if (quantity <= 0) {
      setItems((prev) => prev.filter((p) => p.productId !== productId));
      return { ok: true };
    }
    let error: string | undefined;
    setItems((prev) =>
      prev.map((p) => {
        if (p.productId !== productId) return p;
        if (quantity > p.stockQty) {
          error = `Only ${p.stockQty} units available.`;
          return p;
        }
        return { ...p, quantity };
      })
    );
    return error ? { ok: false, error } : { ok: true };
  }, []);

  const removeItem = useCallback((productId: string) => {
    setItems((prev) => prev.filter((p) => p.productId !== productId));
  }, []);

  const clear = useCallback(() => setItems([]), []);

  const value = useMemo(
    () => ({
      items,
      addItem,
      updateQuantity,
      removeItem,
      clear,
      totalItems: items.reduce((sum, i) => sum + i.quantity, 0),
      totalAmount: items.reduce((sum, i) => sum + i.quantity * i.price, 0),
    }),
    [items, addItem, updateQuantity, removeItem, clear]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used within CartProvider");
  return ctx;
}

export function useCartOptional() {
  return useContext(CartContext);
}
