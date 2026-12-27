import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Plant, Product } from '../types/crm';

export interface CartItem {
  key: string;
  itemId: string;
  itemType: 'Plant' | 'Product';
  name: string;
  subtitle: string;
  variantLabel?: string;
  imageUrl: string;
  unit: string;
  unitPrice: number;
  regularPrice: number;
  maxStock: number;
  quantity: number;
  priceOnRequest: boolean;
}

interface CartContextValue {
  items: CartItem[];
  itemCount: number;
  mrpTotal: number;
  subtotal: number;
  discountSavings: number;
  deliveryFee: number;
  totalAmount: number;
  hasQuoteItems: boolean;
  freeDeliveryRemaining: number;
  freeDeliveryThreshold: number;
  isCartOpen: boolean;
  isCheckoutOpen: boolean;
  checkoutOrderType: 'Retail' | 'Bulk / Corporate';
  setCheckoutOrderType: (t: 'Retail' | 'Bulk / Corporate') => void;
  openCart: () => void;
  closeCart: () => void;
  openCheckout: (orderType?: 'Retail' | 'Bulk / Corporate') => void;
  closeCheckout: () => void;
  addPlant: (plant: Plant, qty?: number, variantLabel?: string) => void;
  addProduct: (product: Product, qty?: number, variantLabel?: string) => void;
  updateQuantity: (key: string, qty: number) => void;
  removeItem: (key: string) => void;
  clearCart: () => void;
  getItemQuantity: (itemType: 'Plant' | 'Product', itemId: string) => number;
}

const STORAGE_KEY = 'rs_landscaping_cart_v1';
export const FREE_DELIVERY_THRESHOLD = 1500;
export const STANDARD_DELIVERY_FEE = 149;

const CartContext = createContext<CartContextValue | null>(null);

function loadInitialCart(): CartItem[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (it): it is CartItem =>
        typeof it?.key === 'string' &&
        typeof it?.itemId === 'string' &&
        (it?.itemType === 'Plant' || it?.itemType === 'Product') &&
        typeof it?.name === 'string' &&
        typeof it?.quantity === 'number' &&
        it.quantity >= 1
    );
  } catch {
    return [];
  }
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>(loadInitialCart);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [checkoutOrderType, setCheckoutOrderType] = useState<'Retail' | 'Bulk / Corporate'>('Retail');

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Ignore storage quota issues gracefully
    }
  }, [items]);

  const upsertItem = useCallback((incoming: Omit<CartItem, 'quantity'>, qty = 1) => {
    const safeQty = Math.max(1, Math.round(qty));
    setItems((prev) => {
      const idx = prev.findIndex((i) => i.key === incoming.key);
      if (idx >= 0) {
        const existing = prev[idx];
        const nextQty = Math.min(existing.maxStock > 0 ? Math.max(existing.maxStock, 999) : 999, existing.quantity + safeQty);
        const copy = [...prev];
        copy[idx] = { ...existing, ...incoming, quantity: nextQty };
        return copy;
      }
      const initialQty = Math.min(999, safeQty);
      return [...prev, { ...incoming, quantity: initialQty }];
    });
  }, []);

  const addPlant = useCallback(
    (plant: Plant, qty = 1, variantLabel?: string) => {
      const hasPrice = (plant.regularPrice || 0) > 0;
      const hasDiscount = hasPrice && plant.discountPrice > 0 && plant.discountPrice < plant.regularPrice;
      const unitPrice = hasPrice ? (hasDiscount ? plant.discountPrice : plant.regularPrice) : 0;
      const cleanVariant = (variantLabel || '').trim();
      const key = cleanVariant ? `Plant:${plant.id}:${cleanVariant}` : `Plant:${plant.id}`;
      upsertItem(
        {
          key,
          itemId: plant.id,
          itemType: 'Plant',
          name: plant.name,
          subtitle: plant.scientificName || plant.category,
          variantLabel: cleanVariant,
          imageUrl: plant.images?.[0] || '',
          unit: plant.size || 'Plant',
          unitPrice,
          regularPrice: hasPrice ? plant.regularPrice : 0,
          maxStock: Math.max(0, plant.stockQuantity || 0),
          priceOnRequest: !hasPrice,
        },
        qty
      );
    },
    [upsertItem]
  );

  const addProduct = useCallback(
    (product: Product, qty = 1, variantLabel?: string) => {
      const hasPrice = (product.regularPrice || 0) > 0;
      const hasDiscount = hasPrice && product.discountPrice > 0 && product.discountPrice < product.regularPrice;
      const unitPrice = hasPrice ? (hasDiscount ? product.discountPrice : product.regularPrice) : 0;
      const cleanVariant = (variantLabel || '').trim();
      const key = cleanVariant ? `Product:${product.id}:${cleanVariant}` : `Product:${product.id}`;
      upsertItem(
        {
          key,
          itemId: product.id,
          itemType: 'Product',
          name: product.name,
          subtitle: product.sku || product.category,
          variantLabel: cleanVariant,
          imageUrl: product.images?.[0] || '',
          unit: product.unit || 'Unit',
          unitPrice,
          regularPrice: hasPrice ? product.regularPrice : 0,
          maxStock: Math.max(0, product.stockQuantity || 0),
          priceOnRequest: !hasPrice,
        },
        qty
      );
    },
    [upsertItem]
  );

  const updateQuantity = useCallback((key: string, qty: number) => {
    setItems((prev) => {
      if (qty <= 0) return prev.filter((it) => it.key !== key);
      return prev.map((it) => {
        if (it.key !== key) return it;
        return { ...it, quantity: Math.min(999, Math.max(1, Math.round(qty))) };
      });
    });
  }, []);

  const removeItem = useCallback((key: string) => {
    setItems((prev) => prev.filter((it) => it.key !== key));
  }, []);

  const clearCart = useCallback(() => {
    setItems([]);
  }, []);

  const getItemQuantity = useCallback(
    (itemType: 'Plant' | 'Product', itemId: string) =>
      items
        .filter((i) => i.itemType === itemType && i.itemId === itemId)
        .reduce((sum, i) => sum + i.quantity, 0),
    [items]
  );

  const totals = useMemo(() => {
    const itemCount = items.reduce((sum, i) => sum + i.quantity, 0);
    const subtotal = Math.round(items.reduce((sum, i) => sum + (i.priceOnRequest ? 0 : i.unitPrice * i.quantity), 0) * 100) / 100;
    const mrpTotal = Math.round(items.reduce((sum, i) => sum + (i.priceOnRequest ? 0 : i.regularPrice * i.quantity), 0) * 100) / 100;
    const discountSavings = Math.max(0, Math.round((mrpTotal - subtotal) * 100) / 100);
    const hasQuoteItems = items.some((i) => i.priceOnRequest);
    const deliveryFee = subtotal === 0 || subtotal >= FREE_DELIVERY_THRESHOLD ? 0 : STANDARD_DELIVERY_FEE;
    const totalAmount = Math.round((subtotal + deliveryFee) * 100) / 100;
    const freeDeliveryRemaining = subtotal > 0 && subtotal < FREE_DELIVERY_THRESHOLD ? FREE_DELIVERY_THRESHOLD - subtotal : 0;
    return { itemCount, mrpTotal, subtotal, discountSavings, deliveryFee, totalAmount, hasQuoteItems, freeDeliveryRemaining };
  }, [items]);

  const value: CartContextValue = {
    items,
    ...totals,
    freeDeliveryThreshold: FREE_DELIVERY_THRESHOLD,
    isCartOpen,
    isCheckoutOpen,
    checkoutOrderType,
    setCheckoutOrderType,
    openCart: () => setIsCartOpen(true),
    closeCart: () => setIsCartOpen(false),
    openCheckout: (orderType) => {
      if (orderType) setCheckoutOrderType(orderType);
      setIsCartOpen(false);
      setIsCheckoutOpen(true);
    },
    closeCheckout: () => setIsCheckoutOpen(false),
    addPlant,
    addProduct,
    updateQuantity,
    removeItem,
    clearCart,
    getItemQuantity,
  };

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used inside CartProvider');
  return ctx;
}
