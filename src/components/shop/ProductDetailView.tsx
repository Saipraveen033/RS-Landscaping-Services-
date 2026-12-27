import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  MessageCircle,
  Minus,
  Plus,
  Share2,
  ShieldCheck,
  ShoppingCart,
  Truck,
  Zap,
} from 'lucide-react';
import { Product } from '../../types/crm';
import { useCart } from '../../context/CartContext';
import { buildWhatsAppUrl, cn, formatCurrency } from '../../lib/utils';
import { shareContent } from '../../lib/shareUtils';
import { MediaImage } from '../MediaImage';
import { useToast } from '../Toast';

interface ProductDetailViewProps {
  product: Product;
  currencySymbol: string;
  whatsappNumber: string;
  onClose: () => void;
}

export function ProductDetailView({
  product,
  currencySymbol,
  whatsappNumber,
  onClose,
}: ProductDetailViewProps) {
  const { addProduct, openCart, openCheckout } = useCart();
  const { notify } = useToast();
  const images = product.images?.length ? product.images : [''];
  const [activeImg, setActiveImg] = useState(0);
  const [qty, setQty] = useState(1);

  const hasPrice = (product.regularPrice || 0) > 0;
  const hasDiscount = hasPrice && product.discountPrice > 0 && product.discountPrice < product.regularPrice;
  const effectivePrice = hasPrice
    ? hasDiscount
      ? product.discountPrice
      : product.regularPrice
    : 0;
  const savingsPct = hasDiscount
    ? Math.round(((product.regularPrice - product.discountPrice) / product.regularPrice) * 100)
    : 0;
  const inStock = product.availability === 'Available' && product.stockQuantity > 0;
  const maxQty = product.stockQuantity > 0 ? Math.min(product.stockQuantity, 99) : 99;

  const handleAddToCart = () => {
    addProduct(product, qty);
    notify(`Added ${qty} × ${product.name} to cart.`, 'success');
    onClose();
    openCart();
  };

  const handleBuyNow = () => {
    addProduct(product, qty);
    onClose();
    openCheckout();
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 bg-[#F8FAF8] overflow-y-auto scroll-y-touch"
    >
      <div className="sticky top-0 z-10 bg-white/95 backdrop-blur border-b border-[#D8E2DB] safe-top">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-2 text-sm font-medium text-[#143A28] hover:text-[#0C2218] cursor-pointer whitespace-nowrap min-h-[40px]"
          >
            <ArrowLeft className="w-4 h-4" />
            Back
          </button>
          <span className="text-xs text-[#5A6B60] truncate hidden sm:inline">
            {product.category} {product.sku ? `· ${product.sku}` : ''}
          </span>
          <button
            type="button"
            onClick={async () => {
              const res = await shareContent({
                title: `${product.name} — RS Landscaping Services`,
                text: `Check out ${product.name}${hasPrice ? ` (${formatCurrency(effectivePrice, currencySymbol)})` : ''} at RS Landscaping Services.`,
              });
              if (res === 'copied') notify('Link copied to clipboard.', 'success');
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#D8E2DB] bg-white text-xs font-semibold text-[#143A28] hover:bg-[#F2F7F3] cursor-pointer whitespace-nowrap shrink-0"
            aria-label={`Share ${product.name}`}
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>Share</span>
          </button>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 md:py-14 safe-bottom">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
          {/* Gallery */}
          <div className="lg:col-span-6 space-y-4">
            <div className="aspect-[4/3] rounded-xl overflow-hidden bg-white border border-[#D8E2DB]">
              <MediaImage src={images[activeImg]} alt={product.name} fallbackLabel={product.name} className="w-full h-full" />
            </div>
            {images.length > 1 && (
              <div className="grid grid-cols-4 gap-3">
                {images.map((url, idx) => (
                  <button
                    key={`${url}-${idx}`}
                    type="button"
                    onClick={() => setActiveImg(idx)}
                    className={cn(
                      'aspect-[4/3] rounded-lg overflow-hidden border transition-colors cursor-pointer bg-white',
                      idx === activeImg ? 'border-[#143A28] ring-2 ring-[#143A28]/20' : 'border-[#D8E2DB] hover:border-[#8AA391]'
                    )}
                  >
                    <MediaImage src={url} alt={`${product.name} view ${idx + 1}`} className="w-full h-full" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Info & Buying Controls */}
          <div className="lg:col-span-6 space-y-6">
            <div>
              <p className="text-xs text-[#5A6B60] mb-2">
                {product.category}
                {product.sku && (
                  <>
                    <span aria-hidden="true" className="mx-2">·</span>
                    <span className="font-mono">{product.sku}</span>
                  </>
                )}
                <span aria-hidden="true" className="mx-2">·</span>
                <span className={inStock ? 'text-[#1B4D36] font-medium' : 'text-red-700 font-medium'}>
                  {inStock ? `In Stock (${product.stockQuantity} available)` : 'Out of Stock'}
                </span>
              </p>
              <h1 className="font-display text-3xl sm:text-4xl text-[#142019] tracking-tight leading-tight">
                {product.name}
              </h1>
            </div>

            <div className="flex items-baseline gap-3 pb-6 border-b border-[#D8E2DB]">
              {hasPrice ? (
                <>
                  <span className="font-mono text-2xl sm:text-3xl font-semibold text-[#143A28] tabular-nums">
                    {formatCurrency(effectivePrice, currencySymbol)}
                  </span>
                  {hasDiscount && (
                    <>
                      <span className="font-mono text-base text-[#76877C] line-through tabular-nums">
                        {formatCurrency(product.regularPrice, currencySymbol)}
                      </span>
                      <span className="text-xs font-semibold text-[#1B4D36]">{savingsPct}% off</span>
                    </>
                  )}
                  <span className="text-xs text-[#5A6B60]">/ {product.unit}</span>
                </>
              ) : (
                <span className="text-lg font-medium text-[#5A6B60]">
                  Price on Request · Add to order for quote
                </span>
              )}
            </div>

            <p className="text-[15px] leading-relaxed text-[#2D3D33] max-w-[60ch]">
              {product.description || 'Quality nursery stock and landscaping supply from RS Landscaping Services.'}
            </p>

            {/* Delivery & Trust Row */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 py-4 border-y border-[#D8E2DB] text-xs text-[#45564C]">
              <div className="flex items-center gap-2">
                <Truck className="w-4 h-4 text-[#143A28] shrink-0" />
                <span>Free delivery on orders above ₹1,500</span>
              </div>
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#143A28] shrink-0" />
                <span>Pay on delivery · Cash or UPI accepted</span>
              </div>
            </div>

            {/* Quantity Picker */}
            {inStock && (
              <div className="flex items-center gap-4">
                <span className="text-xs font-medium text-[#45564C]">Quantity</span>
                <div className="inline-flex items-center border border-[#D8E2DB] rounded-lg bg-white">
                  <button
                    type="button"
                    onClick={() => setQty((q) => Math.max(1, q - 1))}
                    aria-label="Decrease quantity"
                    className="p-2 text-[#142019] hover:bg-[#F2F7F3] rounded-l-lg cursor-pointer"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="w-10 text-center text-sm font-mono font-semibold tabular-nums">{qty}</span>
                  <button
                    type="button"
                    onClick={() => setQty((q) => Math.min(maxQty, q + 1))}
                    aria-label="Increase quantity"
                    className="p-2 text-[#142019] hover:bg-[#F2F7F3] rounded-r-lg cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* E-Commerce Buttons */}
            <div className="flex flex-wrap gap-3 pt-1">
              <button
                type="button"
                disabled={!inStock}
                onClick={handleAddToCart}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg border-2 border-[#143A28] bg-white text-[#143A28] text-sm font-semibold hover:bg-[#F2F7F3] disabled:opacity-50 cursor-pointer whitespace-nowrap"
              >
                <ShoppingCart className="w-4 h-4" />
                Add to Cart
              </button>
              <button
                type="button"
                disabled={!inStock}
                onClick={handleBuyNow}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-[#143A28] text-white text-sm font-semibold hover:bg-[#1B4D36] disabled:opacity-50 cursor-pointer whitespace-nowrap"
              >
                <Zap className="w-4 h-4" />
                {hasPrice ? 'Buy Now' : 'Order for Quote'}
              </button>
              <a
                href={buildWhatsAppUrl(
                  whatsappNumber,
                  `Hello RS Landscaping, I want to order ${qty} x ${product.name}${hasPrice ? ` (${formatCurrency(effectivePrice, currencySymbol)} each)` : ''}.`
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg border border-[#D8E2DB] bg-white text-[#142019] text-sm font-medium hover:bg-[#F2F7F3] whitespace-nowrap"
              >
                <MessageCircle className="w-4 h-4 text-[#1B4D36]" />
                WhatsApp
              </a>
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
