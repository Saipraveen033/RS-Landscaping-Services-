import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  Building2,
  Image as ImageIcon,
  MessageCircle,
  Minus,
  Move3d,
  Plus,
  Share2,
  ShoppingCart,
  Zap,
} from 'lucide-react';
import type { UnifiedStoreItem } from './PlantsStorePage';
import { useCart } from '../../context/CartContext';
import { buildWhatsAppUrl, cn, formatCurrency } from '../../lib/utils';
import { shareContent } from '../../lib/shareUtils';
import { MediaImage } from '../MediaImage';
import { useToast } from '../Toast';
import { PlantViewer3D } from '../plants3d/PlantViewer3D';
import type { PotMaterialType } from '../plants3d/plantModels';

interface StoreItemDetailProps {
  item: UnifiedStoreItem;
  relatedItems: UnifiedStoreItem[];
  currencySymbol: string;
  whatsappNumber: string;
  onSelectRelated: (item: UnifiedStoreItem) => void;
  onClose: () => void;
}

const PLANT_SIZES = ['Small', 'Medium', 'Large'] as const;
const POT_MATERIALS = ['Ceramic', 'Terracotta', 'Grow Bag', 'Fiber'] as const;
const POT_COLORS = [
  { name: 'Ivory White', hex: '#F3F2ED' },
  { name: 'Terracotta', hex: '#9A4D38' },
  { name: 'Forest Green', hex: '#143A28' },
  { name: 'Ocean Teal', hex: '#1F6D78' },
  { name: 'Charcoal', hex: '#1A1C1B' },
] as const;

export function StoreItemDetail({
  item,
  relatedItems,
  currencySymbol,
  whatsappNumber,
  onSelectRelated,
  onClose,
}: StoreItemDetailProps) {
  const { addPlant, addProduct, openCart, openCheckout } = useCart();
  const { notify } = useToast();

  const isPlantLike = item.itemType === 'Plant' || item.category === 'Plants';
  const images = useMemo(() => {
    const base = item.images?.filter(Boolean) || [];
    return base.length > 0 ? base : [''];
  }, [item.images]);

  const [activeImg, setActiveImg] = useState(0);
  const [viewMode, setViewMode] = useState<'photo' | '3d'>('photo');
  const [fullscreen3D, setFullscreen3D] = useState(false);
  const [size, setSize] = useState<(typeof PLANT_SIZES)[number]>('Small');
  const [potMaterial, setPotMaterial] = useState<(typeof POT_MATERIALS)[number]>('Ceramic');
  const [potColor, setPotColor] = useState<(typeof POT_COLORS)[number]>(POT_COLORS[0]);
  const [qty, setQty] = useState(1);
  const [tab, setTab] = useState<'description' | 'info' | 'bulk'>('info');

  const hasPrice = item.regularPrice > 0;
  const hasDiscount = hasPrice && item.discountPrice > 0 && item.discountPrice < item.regularPrice;
  const price = hasDiscount ? item.discountPrice : item.regularPrice;
  const pctOff = hasDiscount
    ? Math.round(((item.regularPrice - item.discountPrice) / item.regularPrice) * 100)
    : 0;
  const inStock = item.availability === 'Available' && item.stockQuantity > 0;

  const variantLabel = isPlantLike ? `${size} · ${potMaterial} · ${potColor.name}` : item.unit;

  const addCurrent = (orderType?: 'Retail' | 'Bulk / Corporate', goCheckout = false) => {
    if (item.plant) addPlant(item.plant, qty, variantLabel);
    else if (item.product) addProduct(item.product, qty, variantLabel);

    if (goCheckout) {
      onClose();
      openCheckout(orderType || 'Retail');
    } else {
      notify(`Added ${qty} × ${item.name} to cart.`, 'success');
      onClose();
      openCart();
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 bg-white overflow-y-auto scroll-y-touch safe-bottom"
    >
      {/* Top Bar + Breadcrumb */}
      <div className="bg-[#F6F8F6] border-b border-[#D8E2DB] safe-top">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 flex flex-col items-center text-center relative">
          <button
            type="button"
            onClick={onClose}
            className="absolute left-4 sm:left-6 top-5 inline-flex items-center gap-1.5 text-xs font-semibold text-[#143A28] hover:underline cursor-pointer min-h-[36px]"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden sm:inline">Back to Store</span>
          </button>
          <p className="font-display text-2xl text-[#142019]">Shop</p>
          <p className="text-xs text-[#5A6B60] mt-1 max-w-[65%] truncate">
            RS Landscaping Plants / {item.category} / <span className="text-[#142019] font-medium">{item.name}</span>
          </p>
          <button
            type="button"
            onClick={async () => {
              const res = await shareContent({
                title: `${item.name} — RS Landscaping Plants`,
                text: `Check out ${item.name}${hasPrice ? ` (${formatCurrency(price, currencySymbol)})` : ''} at RS Landscaping Plants.`,
              });
              if (res === 'copied') notify('Link copied to clipboard.', 'success');
            }}
            className="absolute right-4 sm:right-6 top-5 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#D8E2DB] bg-white text-xs font-semibold text-[#143A28] hover:bg-[#F2F7F3] cursor-pointer"
            aria-label={`Share ${item.name}`}
          >
            <Share2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Share</span>
          </button>
        </div>
      </div>

      {/* Main 2-Column Detail Section */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          {/* Left: Gallery & Interactive 3D Model */}
          <div className="lg:col-span-6 space-y-3">
            {isPlantLike && (
              <div className="inline-flex items-center p-1 rounded-lg bg-[#EEF3EF] border border-[#D8E2DB]">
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
            )}

            {isPlantLike && viewMode === '3d' && !fullscreen3D ? (
              <div className="aspect-square min-h-[360px] w-full">
                <PlantViewer3D
                  plantName={item.name}
                  scientificName={item.plant?.scientificName || item.subtitle}
                  category={item.category}
                  heightLabel={`${size} · ${potMaterial}`}
                  potColorHex={potColor.hex}
                  potMaterial={potMaterial as PotMaterialType}
                  plantSize={size}
                  onSizeChange={(s) => setSize(s)}
                  onPotStyleChange={(hex, mat) => {
                    const matched = POT_COLORS.find((c) => c.hex.toLowerCase() === hex.toLowerCase());
                    if (matched) setPotColor(matched);
                    if (mat === 'Ceramic' || mat === 'Terracotta' || mat === 'Fiber' || mat === 'Grow Bag') {
                      setPotMaterial(mat);
                    }
                  }}
                  onToggleFullscreen={() => setFullscreen3D(true)}
                  compact
                />
              </div>
            ) : (
              <div className="relative aspect-square rounded-2xl overflow-hidden bg-[#F4F6F4] border border-[#E7F0EA]">
                <MediaImage
                  src={images[activeImg] || images[0]}
                  alt={item.name}
                  fallbackLabel={item.name}
                  className="w-full h-full"
                />
                {isPlantLike && (
                  <button
                    type="button"
                    onClick={() => setViewMode('3d')}
                    className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#143A28] text-white text-xs font-semibold shadow-sm hover:bg-[#1B4D36] cursor-pointer"
                  >
                    <Move3d className="w-3.5 h-3.5" />
                    Inspect in 3D
                  </button>
                )}
              </div>
            )}

            {viewMode === 'photo' && images.length > 1 && (
              <div className="grid grid-cols-4 gap-3">
                {images.slice(0, 4).map((url, idx) => (
                  <button
                    key={`${url}-${idx}`}
                    type="button"
                    onClick={() => setActiveImg(idx)}
                    className={cn(
                      'aspect-square rounded-xl overflow-hidden border bg-[#F4F6F4] cursor-pointer',
                      activeImg === idx ? 'border-[#143A28] ring-2 ring-[#143A28]/20' : 'border-[#D8E2DB]'
                    )}
                  >
                    <MediaImage src={url} alt={`${item.name} thumbnail ${idx + 1}`} className="w-full h-full" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Right: Options & Actions */}
          <div className="lg:col-span-6 space-y-5">
            <div className="space-y-1.5">
              <p className="text-xs text-[#5A6B60]">{item.category}</p>
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="font-display text-3xl text-[#142019] leading-tight">{item.name}</h1>
                <span className={cn('text-xs font-semibold', inStock ? 'text-[#1B4D36]' : 'text-red-700')}>
                  {inStock ? 'In Stock' : 'Out of Stock'}
                </span>
              </div>
              {item.subtitle && (
                <p className="text-xs text-[#5A6B60] italic">{item.subtitle}</p>
              )}
            </div>

            <div className="flex items-baseline gap-3">
              {hasPrice ? (
                <>
                  <span className="font-mono text-2xl font-semibold text-[#142019] tabular-nums">
                    {formatCurrency(price, currencySymbol)}
                  </span>
                  {hasDiscount && (
                    <>
                      <span className="font-mono text-base text-[#76877C] line-through tabular-nums">
                        {formatCurrency(item.regularPrice, currencySymbol)}
                      </span>
                      <span className="text-xs font-semibold text-[#1B4D36]">{pctOff}% off</span>
                    </>
                  )}
                </>
              ) : (
                <span className="text-base font-medium text-[#5A6B60]">
                  Price on Request · Add to Order for Quote
                </span>
              )}
            </div>

            <p className="text-sm leading-relaxed text-[#45564C]">
              {item.description || 'Nursery-grown botanical specimen prepared for healthy delivery and long-term growth.'}
            </p>

            {/* Variant Selectors (Plant Shop Reference) */}
            {isPlantLike && (
              <div className="space-y-4 pt-2">
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-[#142019]">Plant Size</p>
                  <div className="flex flex-wrap gap-2">
                    {PLANT_SIZES.map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => setSize(s)}
                        className={cn(
                          'px-4 py-1.5 rounded-full text-xs font-semibold cursor-pointer transition-colors',
                          size === s
                            ? 'bg-[#F5C52C] text-[#142019]'
                            : 'border border-[#D8E2DB] text-[#45564C] hover:border-[#143A28]'
                        )}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-semibold text-[#142019]">Pot Material</p>
                  <div className="flex flex-wrap gap-2">
                    {POT_MATERIALS.map((mat) => (
                      <button
                        key={mat}
                        type="button"
                        onClick={() => setPotMaterial(mat)}
                        className={cn(
                          'px-4 py-1.5 rounded-full text-xs font-semibold cursor-pointer transition-colors',
                          potMaterial === mat
                            ? 'bg-[#F5C52C] text-[#142019]'
                            : 'border border-[#D8E2DB] text-[#45564C] hover:border-[#143A28]'
                        )}
                      >
                        {mat}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-semibold text-[#142019]">
                    Pot Color: <span className="font-normal text-[#5A6B60]">{potColor.name}</span>
                  </p>
                  <div className="flex items-center gap-2.5">
                    {POT_COLORS.map((c) => (
                      <button
                        key={c.name}
                        type="button"
                        onClick={() => setPotColor(c)}
                        aria-label={c.name}
                        className={cn(
                          'w-6 h-6 rounded-full border cursor-pointer transition-transform',
                          potColor.name === c.name
                            ? 'ring-2 ring-offset-2 ring-[#143A28] scale-105'
                            : 'border-[#C8D4CB]'
                        )}
                        style={{ backgroundColor: c.hex }}
                      />
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Quantity + Primary Buttons (Forest Green Add To Cart + Golden Buy Now) */}
            <div className="flex flex-wrap items-center gap-3 pt-3">
              <div className="inline-flex items-center border border-[#D8E2DB] rounded-full bg-white">
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                  aria-label="Decrease quantity"
                  className="p-2.5 text-[#142019] hover:bg-[#F2F7F3] rounded-l-full cursor-pointer"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="w-9 text-center text-sm font-mono font-semibold tabular-nums">{qty}</span>
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.min(999, q + 1))}
                  aria-label="Increase quantity"
                  className="p-2.5 text-[#142019] hover:bg-[#F2F7F3] rounded-r-full cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>

              <button
                type="button"
                disabled={!inStock}
                onClick={() => addCurrent('Retail', false)}
                className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-full bg-[#143A28] text-white text-sm font-semibold hover:bg-[#1B4D36] disabled:opacity-50 cursor-pointer whitespace-nowrap"
              >
                <ShoppingCart className="w-4 h-4" />
                Add To Cart
              </button>

              <button
                type="button"
                disabled={!inStock}
                onClick={() => addCurrent('Retail', true)}
                className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-full bg-[#F5C52C] text-[#142019] text-sm font-semibold hover:bg-[#E7B61E] disabled:opacity-50 cursor-pointer whitespace-nowrap"
              >
                <Zap className="w-4 h-4" />
                Buy Now
              </button>
            </div>

            <div className="text-xs text-[#5A6B60] space-y-1 pt-2 border-t border-[#E7F0EA]">
              <p>
                <span className="font-semibold text-[#142019]">SKU:</span>{' '}
                <span className="font-mono">{item.sku}</span>
              </p>
              <p>
                <span className="font-semibold text-[#142019]">Payments:</span>{' '}
                Cashfree Online (UPI / Cards / NetBanking) · Cash on Delivery (COD) · Bulk Invoice
              </p>
              <div className="pt-2 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => {
                    if (qty < 10) setQty(10);
                    addCurrent('Bulk / Corporate', true);
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#143A28] hover:underline cursor-pointer"
                >
                  <Building2 className="w-3.5 h-3.5" />
                  Order Bulk / Corporate (10+ units)
                </button>
                <a
                  href={buildWhatsAppUrl(
                    whatsappNumber,
                    `Hello RS Landscaping Plants, I want to order ${qty} x ${item.name} (${variantLabel}).`
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1B4D36] hover:underline"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  Ask on WhatsApp
                </a>
              </div>
            </div>
          </div>
        </div>

        {/* Tabs Section (matching reference golden header table) */}
        <div className="mt-14 space-y-6">
          <div className="flex items-center justify-center gap-6 sm:gap-10 border-b border-[#D8E2DB]">
            {[
              { id: 'description', label: 'Description' },
              { id: 'info', label: 'Additional Information' },
              { id: 'bulk', label: 'Bulk & Corporate' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id as typeof tab)}
                className={cn(
                  'pb-3 text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap border-b-2',
                  tab === t.id
                    ? 'border-[#143A28] text-[#143A28]'
                    : 'border-transparent text-[#5A6B60] hover:text-[#142019]'
                )}
              >
                {t.label}
              </button>
            ))}
          </div>

          {tab === 'description' && (
            <div className="max-w-3xl mx-auto text-sm leading-relaxed text-[#45564C] space-y-3">
              <p>
                {item.description || 'Grown and acclimatized at RS Landscaping Services nursery for healthy indoor and outdoor landscapes.'}
              </p>
              {item.plant?.careInstructions && (
                <p>
                  <strong className="text-[#142019]">Care Guide:</strong> {item.plant.careInstructions}
                </p>
              )}
            </div>
          )}

          {tab === 'info' && (
            <div className="max-w-4xl mx-auto rounded-xl overflow-hidden border border-[#E7F0EA]">
              <table className="w-full text-sm text-left">
                <thead className="bg-[#F5C52C] text-[#142019]">
                  <tr>
                    <th className="px-5 py-3 font-semibold w-48">Attribute</th>
                    <th className="px-5 py-3 font-semibold">Description</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E7F0EA]">
                  <tr className="bg-white">
                    <td className="px-5 py-3 font-medium text-[#142019]">Category</td>
                    <td className="px-5 py-3 text-[#45564C]">{item.category}</td>
                  </tr>
                  <tr className="bg-[#F8FAF8]">
                    <td className="px-5 py-3 font-medium text-[#142019]">Selected Size / Unit</td>
                    <td className="px-5 py-3 text-[#45564C]">{isPlantLike ? `${size} (${item.unit})` : item.unit}</td>
                  </tr>
                  <tr className="bg-white">
                    <td className="px-5 py-3 font-medium text-[#142019]">Light Requirements</td>
                    <td className="px-5 py-3 text-[#45564C]">{item.plant?.sunlight || 'Bright, indirect sunlight'}</td>
                  </tr>
                  <tr className="bg-[#F8FAF8]">
                    <td className="px-5 py-3 font-medium text-[#142019]">Watering Needs</td>
                    <td className="px-5 py-3 text-[#45564C]">{item.plant?.watering || 'Moderate; water when topsoil feels dry'}</td>
                  </tr>
                  <tr className="bg-white">
                    <td className="px-5 py-3 font-medium text-[#142019]">Pot & Finish</td>
                    <td className="px-5 py-3 text-[#45564C]">
                      {isPlantLike ? `${potMaterial} pot — ${potColor.name}` : 'Ready for garden or indoor use'}
                    </td>
                  </tr>
                  <tr className="bg-[#F8FAF8]">
                    <td className="px-5 py-3 font-medium text-[#142019]">Delivery & Payment</td>
                    <td className="px-5 py-3 text-[#45564C]">Free above {formatCurrency(1500, currencySymbol)} · Cashfree Online & COD available</td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}

          {tab === 'bulk' && (
            <div className="max-w-3xl mx-auto bg-[#F2F7F3] border border-[#D8E2DB] rounded-xl p-6 space-y-4 text-sm text-[#45564C]">
              <p className="font-semibold text-[#142019]">Wholesale & Corporate Gifting Pricing</p>
              <ul className="space-y-1.5 list-disc pl-5">
                <li>10–49 units: 10% volume discount, COD or Cashfree payment.</li>
                <li>50–199 units: 18% discount with optional GST tax invoice and custom planter branding.</li>
                <li>200+ units: Dedicated corporate quote and scheduled multi-drop delivery.</li>
              </ul>
              <button
                type="button"
                onClick={() => addCurrent('Bulk / Corporate', true)}
                className="px-5 py-2.5 rounded-lg bg-[#143A28] text-white text-xs font-semibold hover:bg-[#1B4D36] cursor-pointer"
              >
                Request Bulk / Corporate Order
              </button>
            </div>
          )}
        </div>

        {/* Related Products (Reference 4-column Strip) */}
        {relatedItems.length > 0 && (
          <div className="mt-16 pt-10 border-t border-[#E7F0EA]">
            <p className="text-center text-xs text-[#5A6B60] mb-1">Related Products</p>
            <h2 className="font-display text-2xl sm:text-3xl text-center text-[#142019] mb-8">
              Explore <span className="text-[#143A28]">Related Products</span>
            </h2>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
              {relatedItems.map((rel) => {
                const relHasPrice = rel.regularPrice > 0;
                const relHasDisc = relHasPrice && rel.discountPrice > 0 && rel.discountPrice < rel.regularPrice;
                const relPrice = relHasDisc ? rel.discountPrice : rel.regularPrice;
                const relPct = relHasDisc
                  ? Math.round(((rel.regularPrice - rel.discountPrice) / rel.regularPrice) * 100)
                  : 0;
                return (
                  <button
                    key={`${rel.itemType}-${rel.id}`}
                    type="button"
                    onClick={() => {
                      setActiveImg(0);
                      setViewMode('photo');
                      setQty(1);
                      onSelectRelated(rel);
                    }}
                    className="group text-left bg-white rounded-xl overflow-hidden border border-[#E7F0EA] hover:border-[#8AA391] cursor-pointer"
                  >
                    <div className="relative aspect-square bg-[#F4F6F4] overflow-hidden">
                      <MediaImage src={rel.images?.[0]} alt={rel.name} className="w-full h-full group-hover:scale-105 transition-transform duration-300" />
                      {relHasDisc && (
                        <span className="absolute top-2.5 left-2.5 bg-[#143A28] text-white text-[10px] font-semibold px-2 py-0.5 rounded-full">
                          {relPct}% off
                        </span>
                      )}
                    </div>
                    <div className="p-3.5 space-y-1">
                      <p className="text-[11px] text-[#5A6B60] truncate">{rel.category}</p>
                      <p className="text-sm font-semibold text-[#142019] truncate">{rel.name}</p>
                      {relHasPrice ? (
                        <div className="flex items-baseline gap-1.5">
                          <span className="font-mono text-sm font-semibold text-[#143A28] tabular-nums">
                            {formatCurrency(relPrice, currencySymbol)}
                          </span>
                          {relHasDisc && (
                            <span className="font-mono text-[11px] text-[#76877C] line-through tabular-nums">
                              {formatCurrency(rel.regularPrice, currencySymbol)}
                            </span>
                          )}
                        </div>
                      ) : (
                        <p className="text-xs text-[#5A6B60]">Price on Request</p>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {isPlantLike && fullscreen3D && (
        <PlantViewer3D
          plantName={item.name}
          scientificName={item.plant?.scientificName || item.subtitle}
          category={item.category}
          heightLabel={`${size} · ${potMaterial}`}
          potColorHex={potColor.hex}
          potMaterial={potMaterial as PotMaterialType}
          plantSize={size}
          onSizeChange={(s) => setSize(s)}
          onPotStyleChange={(hex, mat) => {
            const matched = POT_COLORS.find((c) => c.hex.toLowerCase() === hex.toLowerCase());
            if (matched) setPotColor(matched);
            if (mat === 'Ceramic' || mat === 'Terracotta' || mat === 'Fiber' || mat === 'Grow Bag') {
              setPotMaterial(mat);
            }
          }}
          isFullscreen
          onCloseFullscreen={() => setFullscreen3D(false)}
        />
      )}
    </motion.div>
  );
}
