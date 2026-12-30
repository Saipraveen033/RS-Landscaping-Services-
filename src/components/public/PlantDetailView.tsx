import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  Droplets,
  Image as ImageIcon,
  MessageCircle,
  Minus,
  Move3d,
  Plus,
  Ruler,
  Share2,
  ShieldCheck,
  ShoppingCart,
  Sun,
  Truck,
  Zap,
} from 'lucide-react';
import { Plant } from '../../types/crm';
import { useCart } from '../../context/CartContext';
import { buildWhatsAppUrl, cn, formatCurrency } from '../../lib/utils';
import { shareContent } from '../../lib/shareUtils';
import { MediaImage } from '../MediaImage';
import { useToast } from '../Toast';
import { PlantViewer3D } from '../plants3d/PlantViewer3D';

interface PlantDetailViewProps {
  plant: Plant;
  currencySymbol: string;
  whatsappNumber: string;
  onClose: () => void;
  onEnquire: (plantName: string) => void;
}

export function PlantDetailView({
  plant,
  currencySymbol,
  whatsappNumber,
  onClose,
  onEnquire,
}: PlantDetailViewProps) {
  const { addPlant, openCart, openCheckout } = useCart();
  const { notify } = useToast();
  const images = plant.images?.length ? plant.images : [''];
  const [activeImg, setActiveImg] = useState(0);
  const [viewMode, setViewMode] = useState<'photo' | '3d'>('photo');
  const [fullscreen3D, setFullscreen3D] = useState(false);
  const [qty, setQty] = useState(1);

  const hasPrice = (plant.regularPrice || 0) > 0;
  const hasDiscount = hasPrice && plant.discountPrice > 0 && plant.discountPrice < plant.regularPrice;
  const effectivePrice = hasPrice
    ? hasDiscount
      ? plant.discountPrice
      : plant.regularPrice
    : 0;
  const savingsPct = hasDiscount
    ? Math.round(((plant.regularPrice - plant.discountPrice) / plant.regularPrice) * 100)
    : 0;
  const inStock = plant.availability === 'Available' && plant.stockQuantity > 0;
  const maxQty = plant.stockQuantity > 0 ? Math.min(plant.stockQuantity, 99) : 99;

  const handleAddToCart = () => {
    addPlant(plant, qty);
    notify(`Added ${qty} × ${plant.name} to cart.`, 'success');
    onClose();
    openCart();
  };

  const handleBuyNow = () => {
    addPlant(plant, qty);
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
      {/* Top Bar */}
      <div className="sticky top-0 z-10 bg-white/95 backdrop-blur border-b border-[#D8E2DB] safe-top">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-2 text-sm font-medium text-[#143A28] hover:text-[#0C2218] transition-colors cursor-pointer whitespace-nowrap min-h-[40px]"
          >
            <ArrowLeft className="w-4 h-4" />
            Back
          </button>
          <span className="text-xs text-[#5A6B60] truncate hidden sm:inline">
            {plant.category} · {plant.scientificName || plant.name}
          </span>
          <button
            type="button"
            onClick={async () => {
              const res = await shareContent({
                title: `${plant.name} — RS Landscaping Services`,
                text: `Check out ${plant.name}${hasPrice ? ` (${formatCurrency(effectivePrice, currencySymbol)})` : ''} at RS Landscaping Services.`,
              });
              if (res === 'copied') notify('Link copied to clipboard.', 'success');
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#D8E2DB] bg-white text-xs font-semibold text-[#143A28] hover:bg-[#F2F7F3] cursor-pointer whitespace-nowrap shrink-0"
            aria-label={`Share ${plant.name}`}
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>Share</span>
          </button>
        </div>
      </div>

      {/* Product Body */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 md:py-14 safe-bottom">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
          {/* Gallery & Interactive 3D View */}
          <div className="lg:col-span-6 space-y-3">
            <div className="inline-flex items-center p-1 rounded-lg bg-[#EAF1EC] border border-[#D4DFD7]">
              <button
                type="button"
                onClick={() => setViewMode('photo')}
                className={cn(
                  'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer',
                  viewMode === 'photo'
                    ? 'bg-white text-[#143A28] shadow-sm'
                    : 'text-[#52665A] hover:text-[#142019]'
                )}
              >
                <ImageIcon className="w-3.5 h-3.5" />
                Photos
              </button>
              <button
                type="button"
                onClick={() => setViewMode('3d')}
                className={cn(
                  'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer',
                  viewMode === '3d'
                    ? 'bg-[#143A28] text-white shadow-sm'
                    : 'text-[#143A28] hover:bg-white/60'
                )}
              >
                <Move3d className="w-3.5 h-3.5" />
                3D View
              </button>
            </div>

            {viewMode === '3d' && !fullscreen3D ? (
              <div className="aspect-[4/3] min-h-[340px] w-full">
                <PlantViewer3D
                  plantName={plant.name}
                  scientificName={plant.scientificName}
                  category={plant.category}
                  heightLabel={plant.size}
                  onToggleFullscreen={() => setFullscreen3D(true)}
                  compact
                />
              </div>
            ) : (
              <div className="relative aspect-[4/3] rounded-xl overflow-hidden bg-white border border-[#D8E2DB]">
                <MediaImage
                  src={images[activeImg]}
                  alt={plant.name}
                  fallbackLabel={plant.name}
                  className="w-full h-full"
                />
                <button
                  type="button"
                  onClick={() => setViewMode('3d')}
                  className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#143A28] text-white text-xs font-semibold shadow-sm hover:bg-[#1B4D36] cursor-pointer"
                >
                  <Move3d className="w-3.5 h-3.5" />
                  View in 3D
                </button>
              </div>
            )}

            {viewMode === 'photo' && images.length > 1 && (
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
                    <MediaImage src={url} alt={`${plant.name} view ${idx + 1}`} className="w-full h-full" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Info */}
          <div className="lg:col-span-6 space-y-6">
            <div>
              <p className="text-xs text-[#5A6B60] mb-2">
                {plant.category}
                <span aria-hidden="true" className="mx-2">·</span>
                <span className={inStock ? 'text-[#1B4D36] font-medium' : 'text-red-700 font-medium'}>
                  {inStock ? `In Stock (${plant.stockQuantity})` : 'Out of Stock'}
                </span>
                {plant.featured && (
                  <>
                    <span aria-hidden="true" className="mx-2">·</span>
                    <span>Featured Specimen</span>
                  </>
                )}
              </p>
              <h1 className="font-display text-3xl sm:text-4xl text-[#142019] tracking-tight leading-tight">
                {plant.name}
              </h1>
              {plant.scientificName && (
                <p className="text-base italic text-[#5A6B60] mt-1">{plant.scientificName}</p>
              )}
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
                        {formatCurrency(plant.regularPrice, currencySymbol)}
                      </span>
                      <span className="text-xs font-semibold text-[#1B4D36]">{savingsPct}% off</span>
                    </>
                  )}
                </>
              ) : (
                <span className="text-lg font-medium text-[#5A6B60]">Price on Request</span>
              )}
            </div>

            <p className="text-[15px] leading-relaxed text-[#2D3D33] max-w-[60ch]">
              {plant.description || 'Nursery-grown botanical specimen prepared for residential and commercial landscaping projects.'}
            </p>

            {/* Quick Care Specs */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 py-5 border-y border-[#D8E2DB]">
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 text-xs text-[#5A6B60]">
                  <Ruler className="w-3.5 h-3.5 text-[#143A28]" />
                  <span>Plant Size</span>
                </div>
                <p className="text-sm font-medium text-[#142019]">{plant.size || 'Standard pot'}</p>
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 text-xs text-[#5A6B60]">
                  <Sun className="w-3.5 h-3.5 text-[#143A28]" />
                  <span>Sunlight</span>
                </div>
                <p className="text-sm font-medium text-[#142019]">{plant.sunlight || 'Bright indirect'}</p>
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 text-xs text-[#5A6B60]">
                  <Droplets className="w-3.5 h-3.5 text-[#143A28]" />
                  <span>Watering</span>
                </div>
                <p className="text-sm font-medium text-[#142019]">{plant.watering || 'Moderate weekly'}</p>
              </div>
            </div>

            {plant.careInstructions && (
              <div className="space-y-1.5">
                <h2 className="text-sm font-semibold text-[#142019] font-sans">Care Instructions</h2>
                <p className="text-sm leading-relaxed text-[#45564C]">{plant.careInstructions}</p>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-[#45564C]">
              <div className="flex items-center gap-2">
                <Truck className="w-4 h-4 text-[#143A28] shrink-0" />
                <span>Free delivery on orders above ₹1,500</span>
              </div>
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#143A28] shrink-0" />
                <span>Safe nursery packaging · Pay on delivery</span>
              </div>
            </div>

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
                  `Hello RS Landscaping, I would like to order ${qty} x ${plant.name}${hasPrice ? ` (${formatCurrency(effectivePrice, currencySymbol)} each)` : ''}.`
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-lg border border-[#D8E2DB] bg-white text-[#142019] text-sm font-medium hover:bg-[#F2F7F3] transition-colors whitespace-nowrap"
              >
                <MessageCircle className="w-4 h-4 text-[#1B4D36]" />
                WhatsApp
              </a>
              <button
                type="button"
                onClick={() => onEnquire(plant.name)}
                className="px-4 py-3 rounded-lg text-sm font-medium text-[#5A6B60] hover:text-[#143A28] cursor-pointer whitespace-nowrap"
              >
                Bulk Enquiry
              </button>
            </div>
          </div>
        </div>
      </div>

      {fullscreen3D && (
        <PlantViewer3D
          plantName={plant.name}
          scientificName={plant.scientificName}
          category={plant.category}
          heightLabel={plant.size}
          isFullscreen
          onCloseFullscreen={() => setFullscreen3D(false)}
        />
      )}
    </motion.div>
  );
}
