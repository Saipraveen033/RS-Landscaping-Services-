import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Minus, Plus, ShieldCheck, ShoppingBag, Trash2, Truck, X } from 'lucide-react';
import { useCart } from '../../context/CartContext';
import { formatCurrency } from '../../lib/utils';
import { MediaImage } from '../MediaImage';
import { AnimatedPrice } from '../ui/LiquidGlass';

interface CartDrawerProps {
  currencySymbol: string;
}

export function CartDrawer({ currencySymbol }: CartDrawerProps) {
  const {
    items,
    itemCount,
    mrpTotal,
    subtotal,
    discountSavings,
    deliveryFee,
    totalAmount,
    hasQuoteItems,
    freeDeliveryRemaining,
    freeDeliveryThreshold,
    isCartOpen,
    closeCart,
    openCheckout,
    updateQuantity,
    removeItem,
    clearCart,
  } = useCart();

  const progressPct =
    subtotal >= freeDeliveryThreshold
      ? 100
      : Math.min(100, Math.round((subtotal / freeDeliveryThreshold) * 100));

  return (
    <AnimatePresence>
      {isCartOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={closeCart}
            className="fixed inset-0 bg-[#0F3323]/35 backdrop-blur-[3px]"
          />

          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 360, damping: 36 }}
            className="relative z-10 w-full max-w-md bg-white/84 backdrop-blur-2xl border-l border-white/85 h-[100dvh] flex flex-col shadow-2xl safe-top safe-bottom"
            aria-label="Shopping cart"
          >
            {/* Header */}
            <div className="px-5 h-16 border-b border-[#D8E2DB] flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2.5">
                <ShoppingBag className="w-5 h-5 text-[#143A28]" />
                <h2 className="font-display text-xl text-[#142019]">
                  Your Cart
                  <span className="font-sans text-sm font-normal text-[#5A6B60] ml-2 tabular-nums">
                    ({itemCount} {itemCount === 1 ? 'item' : 'items'})
                  </span>
                </h2>
              </div>
              <div className="flex items-center gap-2">
                {items.length > 0 && (
                  <button
                    type="button"
                    onClick={clearCart}
                    className="text-xs font-medium text-[#5A6B60] hover:text-red-700 cursor-pointer"
                  >
                    Clear
                  </button>
                )}
                <button
                  type="button"
                  onClick={closeCart}
                  aria-label="Close cart"
                  className="p-2 rounded-lg hover:bg-[#F2F7F3] text-[#142019] cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Free Delivery Progress Strip */}
            {items.length > 0 && subtotal > 0 && (
              <div className="px-5 py-3 bg-[#F2F7F3] border-b border-[#D8E2DB] shrink-0">
                <div className="flex items-center gap-2 text-xs text-[#143A28] font-medium mb-1.5">
                  <Truck className="w-4 h-4 shrink-0" />
                  {freeDeliveryRemaining > 0 ? (
                    <span>
                      Add <strong className="font-mono tabular-nums">{formatCurrency(freeDeliveryRemaining, currencySymbol)}</strong> more for FREE delivery
                    </span>
                  ) : (
                    <span>You unlocked FREE local delivery on this order</span>
                  )}
                </div>
                <div className="h-1.5 w-full bg-[#D8E2DB] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#143A28] transition-all duration-300"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              </div>
            )}

            {/* Cart Items */}
            <div className="flex-1 min-h-0 overflow-y-auto scroll-y-touch divide-y divide-[#E7F0EA]">
              {items.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center px-8 text-center space-y-4">
                  <div className="w-16 h-16 rounded-full bg-[#F2F7F3] flex items-center justify-center text-[#143A28]">
                    <ShoppingBag className="w-7 h-7" />
                  </div>
                  <div className="space-y-1">
                    <p className="font-display text-xl text-[#142019]">Your cart is empty</p>
                    <p className="text-sm text-[#5A6B60]">
                      Add plants, pots, soil mixes, or irrigation kits to place your order directly.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={closeCart}
                    className="px-5 py-2.5 rounded-lg bg-[#143A28] text-white text-sm font-medium hover:bg-[#1B4D36] cursor-pointer"
                  >
                    Browse Plants & Products
                  </button>
                </div>
              ) : (
                items.map((item) => {
                  const hasDiscount = !item.priceOnRequest && item.regularPrice > item.unitPrice;
                  const pctOff = hasDiscount
                    ? Math.round(((item.regularPrice - item.unitPrice) / item.regularPrice) * 100)
                    : 0;
                  return (
                    <div key={item.key} className="p-4 flex gap-3.5">
                      <div className="w-20 h-20 rounded-lg overflow-hidden border border-[#D8E2DB] bg-[#F8FAF8] shrink-0">
                        <MediaImage src={item.imageUrl} alt={item.name} fallbackLabel={item.name} className="w-full h-full" />
                      </div>
                      <div className="flex-1 min-w-0 flex flex-col justify-between gap-2">
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-sm font-semibold text-[#142019] leading-snug line-clamp-2">
                              {item.name}
                            </p>
                            <button
                              type="button"
                              onClick={() => removeItem(item.key)}
                              aria-label={`Remove ${item.name}`}
                              className="p-1 text-[#76877C] hover:text-red-700 cursor-pointer shrink-0"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                          <p className="text-xs text-[#5A6B60] mt-0.5 truncate">
                            {item.itemType} · {item.variantLabel || item.unit}
                          </p>
                        </div>

                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          {item.priceOnRequest ? (
                            <span className="text-xs font-medium text-amber-800">Price on Request</span>
                          ) : (
                            <div className="flex items-baseline gap-1.5">
                              <span className="font-mono text-sm font-semibold text-[#143A28] tabular-nums">
                                {formatCurrency(item.unitPrice * item.quantity, currencySymbol)}
                              </span>
                              {hasDiscount && (
                                <>
                                  <span className="font-mono text-[11px] text-[#76877C] line-through tabular-nums">
                                    {formatCurrency(item.regularPrice * item.quantity, currencySymbol)}
                                  </span>
                                  <span className="text-[11px] font-semibold text-[#1B4D36]">
                                    {pctOff}% off
                                  </span>
                                </>
                              )}
                            </div>
                          )}

                          {/* Quantity Stepper */}
                          <div className="inline-flex items-center border border-[#D8E2DB] rounded-lg bg-[#F8FAF8]">
                            <button
                              type="button"
                              onClick={() => updateQuantity(item.key, item.quantity - 1)}
                              aria-label={`Decrease quantity for ${item.name}`}
                              className="p-1.5 text-[#142019] hover:bg-[#E7F0EA] rounded-l-lg cursor-pointer"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="w-8 text-center text-xs font-mono font-semibold tabular-nums">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => updateQuantity(item.key, item.quantity + 1)}
                              aria-label={`Increase quantity for ${item.name}`}
                              className="p-1.5 text-[#142019] hover:bg-[#E7F0EA] rounded-r-lg cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Footer Price Summary */}
            {items.length > 0 && (
              <div className="border-t border-white/80 bg-[#F5F8F4]/78 backdrop-blur-md p-5 space-y-4 shrink-0">
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between text-[#52665A]">
                    <span>Price ({itemCount} {itemCount === 1 ? 'item' : 'items'})</span>
                    <span className="font-mono tabular-nums">
                      <AnimatedPrice value={mrpTotal} currencySymbol={currencySymbol} />
                    </span>
                  </div>
                  {discountSavings > 0 && (
                    <div className="flex justify-between text-[#258653] font-medium">
                      <span>Discount</span>
                      <span className="font-mono tabular-nums">
                        − <AnimatedPrice value={discountSavings} currencySymbol={currencySymbol} />
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between text-[#52665A]">
                    <span>Delivery Charges</span>
                    <span className={deliveryFee === 0 ? 'text-[#258653] font-medium' : 'font-mono tabular-nums'}>
                      {deliveryFee === 0 ? 'FREE' : formatCurrency(deliveryFee, currencySymbol)}
                    </span>
                  </div>
                  <div className="flex justify-between text-base font-semibold text-[#14221A] pt-2.5 border-t border-[#CFE0D4]">
                    <span>Total Amount</span>
                    <span className="font-mono tabular-nums text-[#174D35]">
                      {subtotal > 0 ? (
                        <AnimatedPrice value={totalAmount} currencySymbol={currencySymbol} />
                      ) : (
                        'Quote on call'
                      )}
                    </span>
                  </div>
                  {discountSavings > 0 && (
                    <p className="text-xs font-medium text-[#258653]">
                      You save {formatCurrency(discountSavings, currencySymbol)} on this order.
                    </p>
                  )}
                  {hasQuoteItems && (
                    <p className="text-xs text-amber-800">
                      Includes items priced on request. Final price will be confirmed before dispatch.
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => openCheckout()}
                  className="liquid-btn w-full py-3 rounded-xl bg-[#174D35] text-white text-sm font-semibold hover:bg-[#1E6344] shadow-[0_10px_24px_-8px_rgba(23,77,53,0.5)] transition-colors cursor-pointer"
                >
                  Proceed to Checkout
                </button>

                <p className="flex items-center justify-center gap-1.5 text-[11px] text-[#5A6B60]">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#1B4D36]" />
                  Safe nursery packaging · Pay on delivery or confirm quote
                </p>
              </div>
            )}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
