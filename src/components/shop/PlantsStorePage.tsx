import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  MessageCircle,
  Search,
  ShieldCheck,
  ShoppingCart,
  Truck,
  Zap,
} from 'lucide-react';
import { Plant, Product, STUDIO_IMAGES, SiteContent } from '../../types/crm';
import { useCart } from '../../context/CartContext';
import { buildWhatsAppUrl, cn, formatCurrency } from '../../lib/utils';
import { MediaImage } from '../MediaImage';
import { useToast } from '../Toast';
import { CartDrawer } from './CartDrawer';
import { CheckoutModal } from './CheckoutModal';
import { StoreItemDetail } from './StoreItemDetail';
import { PWAInstallButton } from '../PWAInstallButton';
import { MobileBottomNav } from '../public/MobileBottomNav';
import { GlassTiltCard, ISOMETRIC_ASSETS, MorphAddButton } from '../ui/LiquidGlass';

export interface UnifiedStoreItem {
  id: string;
  itemType: 'Plant' | 'Product';
  name: string;
  subtitle: string;
  category: string;
  sku: string;
  description: string;
  regularPrice: number;
  discountPrice: number;
  stockQuantity: number;
  unit: string;
  images: string[];
  featured: boolean;
  availability: 'Available' | 'Out of Stock';
  plant?: Plant;
  product?: Product;
}

interface PlantsStorePageProps {
  content: SiteContent;
  plants: Plant[];
  products: Product[];
  onBackHome: () => void;
  onOpenAdmin: () => void;
}

const QUICK_TILES = [
  { label: 'Bestsellers', filter: 'Bestsellers', image: STUDIO_IMAGES.fiddleLeaf },
  { label: 'Indoor Foliage', filter: 'Indoor', image: STUDIO_IMAGES.monsteraFoliage },
  { label: 'Flowering', filter: 'Flowering', image: STUDIO_IMAGES.floweringHibiscus },
  { label: 'Colour Foliage', filter: 'Colour', image: STUDIO_IMAGES.aglaonemaColor },
  { label: 'Palms & Topiary', filter: 'Palms', image: STUDIO_IMAGES.palmsTopiary },
  { label: 'Succulents', filter: 'Succulents', image: STUDIO_IMAGES.succulentsAloe },
  { label: 'Herbs & Tulasi', filter: 'Herbs', image: STUDIO_IMAGES.herbsTulasi },
  { label: 'Pots & Soil', filter: 'Supplies', image: STUDIO_IMAGES.dripIrrigation },
] as const;

const BEST_PICKS = [
  { label: 'Live Plants', filter: 'All Plants', image: STUDIO_IMAGES.monsteraFoliage },
  { label: 'Garden Pots', filter: 'Garden Pots', image: STUDIO_IMAGES.fiddleLeaf },
  { label: 'Soil & Care', filter: 'Soil & Care', image: STUDIO_IMAGES.greenWall },
  { label: 'Irrigation Kits', filter: 'Irrigation Equipment', image: STUDIO_IMAGES.dripIrrigation },
] as const;

export function PlantsStorePage({
  content,
  plants,
  products,
  onBackHome,
  onOpenAdmin,
}: PlantsStorePageProps) {
  const { notify } = useToast();
  const { itemCount, openCart, openCheckout, addPlant, addProduct } = useCart();

  const [search, setSearch] = useState('');
  const [activeFilter, setActiveFilter] = useState<string>('All');
  const [sortBy, setSortBy] = useState<'featured' | 'price-asc' | 'price-desc' | 'name'>('featured');
  const [selectedItem, setSelectedItem] = useState<UnifiedStoreItem | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const currency = content.currencySymbol || '₹';

  const allItems: UnifiedStoreItem[] = useMemo(() => {
    const plantItems: UnifiedStoreItem[] = plants.map((p) => ({
      id: p.id,
      itemType: 'Plant',
      name: p.name,
      subtitle: p.scientificName || p.category,
      category: p.category,
      sku: `RS-PLT-${p.id.slice(-4).toUpperCase()}`,
      description: p.description,
      regularPrice: p.regularPrice,
      discountPrice: p.discountPrice,
      stockQuantity: p.stockQuantity,
      unit: p.size || 'Pot',
      images: p.images || [],
      featured: p.featured,
      availability: p.availability,
      plant: p,
    }));

    const productItems: UnifiedStoreItem[] = products.map((pr) => ({
      id: pr.id,
      itemType: 'Product',
      name: pr.name,
      subtitle: pr.sku || pr.category,
      category: pr.category,
      sku: pr.sku || `RS-PRD-${pr.id.slice(-4).toUpperCase()}`,
      description: pr.description,
      regularPrice: pr.regularPrice,
      discountPrice: pr.discountPrice,
      stockQuantity: pr.stockQuantity,
      unit: pr.unit || 'Unit',
      images: pr.images || [],
      featured: pr.featured,
      availability: pr.availability,
      product: pr,
    }));

    return [...plantItems, ...productItems];
  }, [plants, products]);

  const bestsellers = useMemo(
    () => allItems.filter((it) => it.featured && it.regularPrice > 0).slice(0, 4),
    [allItems]
  );

  const getEffPrice = (it: UnifiedStoreItem) =>
    it.regularPrice > 0
      ? it.discountPrice > 0 && it.discountPrice < it.regularPrice
        ? it.discountPrice
        : it.regularPrice
      : 0;

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = allItems.filter((it) => {
      const hay = `${it.name} ${it.subtitle} ${it.category} ${it.description} ${it.sku}`.toLowerCase();
      const qOk = !q || hay.includes(q);
      if (!qOk) return false;
      if (activeFilter === 'All') return true;
      if (activeFilter === 'Bestsellers') return it.featured;
      if (activeFilter === 'All Plants') return it.itemType === 'Plant' || it.category === 'Plants';
      if (activeFilter === 'Indoor') return hay.includes('indoor') || hay.includes('monstera') || hay.includes('pothos') || hay.includes('philodendron');
      if (activeFilter === 'Flowering') return hay.includes('flower') || hay.includes('hibiscus') || hay.includes('ixora') || hay.includes('rose') || hay.includes('jasmine') || hay.includes('petunia');
      if (activeFilter === 'Colour') return hay.includes('aglaonema') || hay.includes('croton') || hay.includes('syngonium') || hay.includes('anthurium') || hay.includes('colour');
      if (activeFilter === 'Palms') return hay.includes('palm') || hay.includes('bamboo') || hay.includes('topiary') || hay.includes('ficus') || hay.includes('hedge');
      if (activeFilter === 'Succulents') return hay.includes('succulent') || hay.includes('aloe') || hay.includes('jade') || hay.includes('snake') || hay.includes('agave');
      if (activeFilter === 'Herbs') return hay.includes('herb') || hay.includes('tulasi') || hay.includes('tulsi') || hay.includes('pudina') || hay.includes('mint') || hay.includes('medicinal');
      if (activeFilter === 'Supplies') return it.itemType === 'Product' && it.category !== 'Plants';
      if (activeFilter === 'Soil & Care') return it.category === 'Soil & Potting Mixtures' || it.category === 'Fertilizers';
      return it.category === activeFilter;
    });

    return [...list].sort((a, b) => {
      const pa = getEffPrice(a);
      const pb = getEffPrice(b);
      if (sortBy === 'price-asc') {
        if (pa === 0 && pb > 0) return 1;
        if (pb === 0 && pa > 0) return -1;
        return pa - pb;
      }
      if (sortBy === 'price-desc') return pb - pa;
      if (sortBy === 'name') return a.name.localeCompare(b.name);
      return Number(b.featured) - Number(a.featured);
    });
  }, [allItems, search, activeFilter, sortBy]);

  const visibleItems = useMemo(() => {
    if (showAll || search.trim() !== '') return filteredItems;
    return filteredItems.slice(0, 16);
  }, [filteredItems, showAll, search]);

  const quickAdd = (it: UnifiedStoreItem, goCheckout = false) => {
    if (it.plant) addPlant(it.plant, 1);
    else if (it.product) addProduct(it.product, 1);
    if (goCheckout) {
      openCheckout('Retail');
    } else {
      notify(`Added ${it.name} to cart.`, 'success');
    }
  };

  const applyFilterAndScroll = (filter: string) => {
    setActiveFilter(filter);
    setShowAll(false);
    document.getElementById('store-catalog')?.scrollIntoView({ behavior: 'smooth' });
  };

  const renderCard = (it: UnifiedStoreItem) => {
    const hasPrice = it.regularPrice > 0;
    const hasDiscount = hasPrice && it.discountPrice > 0 && it.discountPrice < it.regularPrice;
    const price = hasDiscount ? it.discountPrice : it.regularPrice;
    const pctOff = hasDiscount
      ? Math.round(((it.regularPrice - it.discountPrice) / it.regularPrice) * 100)
      : 0;
    const inStock = it.availability === 'Available' && it.stockQuantity > 0;

    return (
      <GlassTiltCard
        key={`${it.itemType}-${it.id}`}
        className="flex flex-col"
      >
        <div
          onClick={() => setSelectedItem(it)}
          className="relative aspect-square bg-[#F5F8F4] overflow-hidden cursor-pointer rounded-t-[19px]"
        >
          <MediaImage
            src={it.images?.[0]}
            alt={it.name}
            fallbackLabel={it.name}
            className="w-full h-full group-hover:scale-[1.06] transition-transform duration-500 ease-out"
          />
          {hasDiscount && (
            <span className="absolute top-2.5 left-2.5 bg-[#174D35]/90 backdrop-blur-sm text-white text-[11px] font-semibold px-2.5 py-0.5 rounded-lg">
              {pctOff}% OFF
            </span>
          )}
          {it.featured && (
            <span className="absolute bottom-2.5 right-2.5 bg-white/85 backdrop-blur-sm text-[#174D35] border border-white/90 text-[10px] font-semibold px-2 py-0.5 rounded-md">
              Bestseller
            </span>
          )}
          {(it.itemType === 'Plant' || it.category === 'Plants') && (
            <span className="absolute bottom-2.5 left-2.5 bg-[#143A28] text-white text-[10px] font-semibold px-2 py-0.5 rounded-md">
              3D
            </span>
          )}
        </div>

        <div className="p-4 flex flex-col flex-1 justify-between gap-3">
          <div onClick={() => setSelectedItem(it)} className="cursor-pointer space-y-1">
            <p className="text-[11px] text-[#52665A] truncate">
              {it.category}
              <span aria-hidden="true" className="mx-1">·</span>
              <span className={inStock ? 'text-[#258653] font-medium' : 'text-red-700'}>
                {inStock ? 'In Stock' : 'Out of Stock'}
              </span>
            </p>
            <h3 className="text-sm font-semibold text-[#14221A] leading-snug line-clamp-2 group-hover:text-[#174D35] transition-colors">
              {it.name}
            </h3>
          </div>

          <div className="space-y-2.5">
            {hasPrice ? (
              <div className="flex items-baseline gap-2 flex-wrap">
                <span className="font-mono text-sm font-semibold text-[#174D35] tabular-nums">
                  From {formatCurrency(price, currency)}
                </span>
                {hasDiscount && (
                  <span className="font-mono text-xs text-[#73867B] line-through tabular-nums">
                    {formatCurrency(it.regularPrice, currency)}
                  </span>
                )}
              </div>
            ) : (
              <p className="text-xs font-medium text-[#52665A]">Price on Request</p>
            )}

            <button
              type="button"
              onClick={() => setSelectedItem(it)}
              className="liquid-btn w-full py-2 rounded-xl bg-[#174D35] text-white text-xs font-semibold uppercase tracking-wide hover:bg-[#1E6344] transition-colors cursor-pointer"
            >
              View Product
            </button>
            <div className="grid grid-cols-2 gap-1.5">
              <MorphAddButton
                disabled={!inStock}
                onAdd={() => quickAdd(it, false)}
                label="Add"
                className="py-1.5 text-[11px]"
              />
              <button
                type="button"
                disabled={!inStock}
                onClick={() => quickAdd(it, true)}
                className="liquid-btn inline-flex items-center justify-center gap-1 py-1.5 rounded-xl bg-[#F5C52C] text-[#14221A] text-[11px] font-semibold hover:bg-[#E7B61E] disabled:opacity-50 cursor-pointer"
              >
                <Zap className="w-3 h-3" />
                Buy Now
              </button>
            </div>
          </div>
        </div>
      </GlassTiltCard>
    );
  };

  return (
    <div className="min-h-screen bg-transparent text-[#14221A] pb-24 md:pb-0">
      {/* Top Announcement Strip */}
      <div className="bg-[#174D35] text-white text-[11px] sm:text-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2 flex items-center justify-between gap-4 overflow-x-auto whitespace-nowrap">
          <span>Free Delivery Above {formatCurrency(1500, currency)}</span>
          <span className="hidden md:inline text-[#DDF2E2]">|</span>
          <span className="hidden md:inline">Cashfree Online Payment & Cash on Delivery (COD) Available</span>
          <span className="hidden lg:inline text-[#DDF2E2]">|</span>
          <a href="#bulk-orders" className="text-[#F5C52C] font-semibold hover:underline">
            Bulk & Corporate Orders
          </a>
        </div>
      </div>

      {/* Store Header — Morphing Liquid Glass */}
      <header
        className={cn(
          'sticky top-0 z-40 transition-all duration-300 safe-top',
          scrolled ? 'glass-nav-scrolled' : 'glass-nav'
        )}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onBackHome}
              className="p-2 rounded-lg text-[#143A28] hover:bg-[#F2F7F3] cursor-pointer"
              aria-label="Back to main website"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveFilter('All');
                setSearch('');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="flex items-center gap-2.5 cursor-pointer"
            >
              <img
                src="/assets/aistudio/Premium_RS_Landscaping_Logo_e2586ade.png"
                alt="RS Landscaping Plants"
                className="h-10 w-auto object-contain mix-blend-multiply"
              />
              <span className="hidden sm:inline font-display text-lg text-[#143A28] whitespace-nowrap">
                RS Landscaping Plants
              </span>
            </button>
          </div>

          <nav className="hidden lg:flex items-center gap-5 text-sm font-medium text-[#45564C]">
            <button type="button" onClick={() => applyFilterAndScroll('All Plants')} className="hover:text-[#143A28] cursor-pointer whitespace-nowrap">
              Plants
            </button>
            <button type="button" onClick={() => applyFilterAndScroll('Garden Pots')} className="hover:text-[#143A28] cursor-pointer whitespace-nowrap">
              Pots & Planters
            </button>
            <button type="button" onClick={() => applyFilterAndScroll('Soil & Care')} className="hover:text-[#143A28] cursor-pointer whitespace-nowrap">
              Plant Care
            </button>
            <a href="#bulk-orders" className="hover:text-[#143A28] whitespace-nowrap">
              Bulk & Corporate
            </a>
          </nav>

          <div className="flex items-center gap-2.5 flex-1 lg:flex-none justify-end">
            <div className="relative hidden md:block w-52 xl:w-64">
              <Search className="w-4 h-4 text-[#5A6B60] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search plants, pots..."
                className="w-full pl-9 pr-3 py-1.5 text-sm border border-[#D8E2DB] rounded-full bg-[#F8FAF8] focus:outline-none focus:ring-2 focus:ring-[#143A28]/20 focus:border-[#143A28]"
              />
            </div>

            <PWAInstallButton compact className="hidden sm:inline-flex" />

            <button
              type="button"
              onClick={openCart}
              aria-label={`Open cart with ${itemCount} items`}
              className="liquid-btn relative inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-white/80 bg-white/75 text-[#174D35] text-sm font-semibold hover:bg-white cursor-pointer whitespace-nowrap shrink-0"
            >
              <ShoppingCart className="w-4 h-4" />
              <span className="hidden sm:inline">Cart</span>
              {itemCount > 0 && (
                <motion.span
                  key={itemCount}
                  initial={{ scale: 0.55 }}
                  animate={{ scale: 1 }}
                  transition={{ type: 'spring', stiffness: 520, damping: 22 }}
                  className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-[#174D35] text-white text-[11px] font-mono tabular-nums"
                >
                  {itemCount}
                </motion.span>
              )}
            </button>

            <button
              type="button"
              onClick={onOpenAdmin}
              className="hidden sm:inline-flex px-3 py-2 rounded-lg text-xs font-medium text-[#5A6B60] hover:text-[#143A28] cursor-pointer whitespace-nowrap"
            >
              Admin
            </button>
          </div>
        </div>
      </header>

      <main>
        {/* Full-Width Store Hero Banner (Ugaoo reference feel) */}
        <section className="relative overflow-hidden bg-[#1D402C] text-white">
          <div className="absolute inset-0">
            <img
              src={STUDIO_IMAGES.monsteraFoliage}
              alt="RS Landscaping Plants studio collection"
              className="w-full h-full object-cover object-center opacity-50"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#10291B]/95 via-[#183C28]/75 to-transparent" />
          </div>

          <div className="relative max-w-7xl mx-auto px-6 py-16 md:py-24">
            <div className="max-w-xl space-y-5">
              <p className="text-xs font-semibold uppercase tracking-widest text-[#F5C52C]">
                RS Landscaping Plants · Official Online Store
              </p>
              <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl leading-[1.06] tracking-tight text-white">
                Nature at your doorstep.
              </h1>
              <p className="text-[15px] leading-relaxed text-white/90">
                Order acclimatized nursery plants, ceramic planters, organic soil, and irrigation kits directly online with Cashfree, UPI, or Cash on Delivery.
              </p>
              <div className="flex flex-wrap gap-3 pt-2">
                <a
                  href="#store-catalog"
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#F5C52C] text-[#142019] text-sm font-semibold hover:bg-[#E7B61E] transition-colors"
                >
                  Shop All Plants
                  <ArrowRight className="w-4 h-4" />
                </a>
                <a
                  href="#bulk-orders"
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-white/10 border border-white/30 text-white text-sm font-medium hover:bg-white/20 transition-colors"
                >
                  <Building2 className="w-4 h-4" />
                  Bulk / Corporate Order
                </a>
              </div>
            </div>
          </div>
        </section>

        {/* Quick Category Tile Strip */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
          <div className="grid grid-cols-4 lg:grid-cols-8 gap-3 sm:gap-4">
            {QUICK_TILES.map((tile) => (
              <button
                key={tile.label}
                type="button"
                onClick={() => applyFilterAndScroll(tile.filter)}
                className="group flex flex-col items-center gap-2 cursor-pointer"
              >
                <div className={cn(
                  'w-full aspect-square rounded-xl overflow-hidden border bg-white transition-all',
                  activeFilter === tile.filter
                    ? 'border-[#143A28] ring-2 ring-[#143A28]/20'
                    : 'border-[#D8E2DB] group-hover:border-[#8AA391]'
                )}>
                  <img
                    src={tile.image}
                    alt={tile.label}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                </div>
                <span className="text-[11px] sm:text-xs font-medium text-[#142019] text-center leading-tight">
                  {tile.label}
                </span>
              </button>
            ))}
          </div>
        </section>

        {/* YOUR BEST PICKS (4-Column Visual Cards) */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
          <h2 className="font-display text-2xl sm:text-3xl text-center text-[#143A28] tracking-wide mb-7">
            Your Best Picks
          </h2>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
            {BEST_PICKS.map((pick) => (
              <button
                key={pick.label}
                type="button"
                onClick={() => applyFilterAndScroll(pick.filter)}
                className="group rounded-xl overflow-hidden border border-[#D8E2DB] bg-white text-left cursor-pointer hover:shadow-md transition-shadow"
              >
                <div className="aspect-[4/3] overflow-hidden bg-[#EDF3EE]">
                  <img
                    src={pick.image}
                    alt={pick.label}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                </div>
                <div className="bg-[#143A28] text-white py-2.5 px-4 text-center text-sm font-semibold">
                  {pick.label}
                </div>
              </button>
            ))}
          </div>
        </section>

        {/* BESTSELLERS Row */}
        {bestsellers.length > 0 && (
          <section className="max-w-7xl mx-auto px-4 sm:px-6 py-12">
            <div className="flex items-end justify-between mb-7">
              <h2 className="font-display text-2xl sm:text-3xl text-[#143A28]">Bestsellers</h2>
              <button
                type="button"
                onClick={() => applyFilterAndScroll('Bestsellers')}
                className="text-xs font-semibold uppercase tracking-wider text-[#143A28] hover:underline cursor-pointer"
              >
                View All
              </button>
            </div>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
              {bestsellers.map(renderCard)}
            </div>
          </section>
        )}

        {/* Full Searchable Storefront Catalog */}
        <section id="store-catalog" className="bg-white border-y border-[#D8E2DB] py-14">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-[#1B4D36] uppercase tracking-wider mb-1">
                  All Nursery & Garden Stock
                </p>
                <h2 className="font-display text-3xl text-[#142019]">
                  {activeFilter === 'All' ? 'Shop Plants & Supplies' : activeFilter}
                  <span className="font-sans text-sm font-normal text-[#5A6B60] ml-2 tabular-nums">
                    ({filteredItems.length} items)
                  </span>
                </h2>
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5">
                <div className="relative md:hidden">
                  <Search className="w-4 h-4 text-[#5A6B60] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search plants, SKU..."
                    className="w-full pl-9 pr-3 py-2 text-sm border border-[#D8E2DB] rounded-lg bg-[#F8FAF8]"
                  />
                </div>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                  aria-label="Sort catalog"
                  className="px-3 py-2 text-sm border border-[#D8E2DB] rounded-lg bg-[#F8FAF8]"
                >
                  <option value="featured">Sort: Featured</option>
                  <option value="price-asc">Price: Low to High</option>
                  <option value="price-desc">Price: High to Low</option>
                  <option value="name">Name: A to Z</option>
                </select>
              </div>
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-2">
              {['All', 'Bestsellers', 'All Plants', 'Indoor', 'Flowering', 'Colour', 'Palms', 'Succulents', 'Herbs', 'Garden Pots', 'Soil & Care', 'Irrigation Equipment'].map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => {
                    setActiveFilter(f);
                    setShowAll(false);
                  }}
                  className={cn(
                    'px-3.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors',
                    activeFilter === f
                      ? 'bg-[#143A28] text-white'
                      : 'bg-[#F8FAF8] border border-[#D8E2DB] text-[#45564C] hover:text-[#142019]'
                  )}
                >
                  {f}
                </button>
              ))}
            </div>

            {filteredItems.length === 0 ? (
              <div className="py-16 text-center bg-[#F8FAF8] rounded-xl border border-[#D8E2DB]">
                <p className="text-sm text-[#5A6B60]">No plants or products match your search.</p>
                <button
                  type="button"
                  onClick={() => {
                    setSearch('');
                    setActiveFilter('All');
                  }}
                  className="mt-3 text-xs font-semibold text-[#143A28] hover:underline cursor-pointer"
                >
                  Reset filters
                </button>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
                  {visibleItems.map(renderCard)}
                </div>

                {search.trim() === '' && filteredItems.length > 16 && (
                  <div className="text-center pt-4">
                    <button
                      type="button"
                      onClick={() => setShowAll((v) => !v)}
                      className="px-6 py-2.5 rounded-lg border border-[#143A28] text-[#143A28] text-sm font-semibold hover:bg-[#F2F7F3] cursor-pointer"
                    >
                      {showAll ? 'Show fewer items' : `Show all ${filteredItems.length} items`}
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </section>

        {/* Bulk & Corporate Orders Section */}
        <section id="bulk-orders" className="max-w-7xl mx-auto px-4 sm:px-6 py-16">
          <div className="rounded-2xl overflow-hidden bg-[#143A28] text-white grid grid-cols-1 lg:grid-cols-12">
            <div className="lg:col-span-7 p-8 sm:p-12 space-y-5">
              <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-[#F5C52C]">
                <Building2 className="w-4 h-4" />
                Bulk & Corporate Orders
              </div>
              <h2 className="font-display text-3xl sm:text-4xl leading-tight">
                Gifting, offices, apartments & commercial landscaping supply.
              </h2>
              <p className="text-sm leading-relaxed text-[#CBE4D3] max-w-xl">
                Need plants for corporate desks, festive gifting, gated communities, hotels, or villa projects? Order in bulk with GST invoicing, custom branded planters, scheduled delivery, and dedicated account pricing.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
                <div className="bg-white/10 rounded-xl p-4">
                  <p className="font-mono text-lg font-semibold text-[#F5C52C]">10–49 units</p>
                  <p className="text-xs text-white/90 mt-1">10% Bulk Discount · COD or Cashfree</p>
                </div>
                <div className="bg-white/10 rounded-xl p-4">
                  <p className="font-mono text-lg font-semibold text-[#F5C52C]">50–199 units</p>
                  <p className="text-xs text-white/90 mt-1">18% Off · GST Invoice & Branding</p>
                </div>
                <div className="bg-white/10 rounded-xl p-4">
                  <p className="font-mono text-lg font-semibold text-[#F5C52C]">200+ units</p>
                  <p className="text-xs text-white/90 mt-1">Custom Corporate Contract Quote</p>
                </div>
              </div>

              <div className="flex flex-wrap gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => openCheckout('Bulk / Corporate')}
                  className="px-6 py-3 rounded-lg bg-[#F5C52C] text-[#142019] text-sm font-semibold hover:bg-[#E7B61E] cursor-pointer"
                >
                  Start Bulk / Corporate Order
                </button>
                <a
                  href={buildWhatsAppUrl(
                    content.whatsappNumber,
                    'Hello RS Landscaping Plants, I would like to place a Bulk / Corporate plant order. Please share wholesale pricing.'
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-lg border border-white/30 text-white text-sm font-medium hover:bg-white/10"
                >
                  <MessageCircle className="w-4 h-4" />
                  WhatsApp Corporate Desk
                </a>
              </div>
            </div>

            <div className="lg:col-span-5 min-h-[280px] bg-[#F5F8F4] flex items-center justify-center p-6">
              <img
                src={ISOMETRIC_ASSETS.deliveryTruck}
                alt="RS Landscaping isometric delivery truck loaded with potted plants and kraft boxes"
                className="w-full h-full max-h-[340px] object-contain iso-float rounded-2xl"
                loading="lazy"
                decoding="async"
              />
            </div>
          </div>
        </section>

        {/* Store Trust Strip */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-10">
          <div className="glass-panel px-6 py-7 grid grid-cols-1 sm:grid-cols-3 gap-6 text-sm text-[#45564C]">
            <div className="flex items-center gap-3">
              <Truck className="w-5 h-5 text-[#143A28] shrink-0" />
              <div>
                <p className="font-semibold text-[#142019]">Fast Local Delivery</p>
                <p className="text-xs text-[#5A6B60]">Free delivery on orders above {formatCurrency(1500, currency)}</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <ShieldCheck className="w-5 h-5 text-[#143A28] shrink-0" />
              <div>
                <p className="font-semibold text-[#142019]">Cashfree & COD Payments</p>
                <p className="text-xs text-[#5A6B60]">UPI, cards, netbanking, or pay cash at delivery</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Building2 className="w-5 h-5 text-[#143A28] shrink-0" />
              <div>
                <p className="font-semibold text-[#142019]">GST Bulk Invoicing</p>
                <p className="text-xs text-[#5A6B60]">Corporate gifting & residential project supply</p>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#D8E2DB] bg-[#FAF9F5]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#5A6B60]">
          <p>© {new Date().getFullYear()} {content.businessName} · RS Landscaping Plants</p>
          <div className="flex items-center gap-5">
            <button type="button" onClick={onBackHome} className="hover:text-[#143A28] cursor-pointer">
              Main Website
            </button>
            <button type="button" onClick={onOpenAdmin} className="font-medium text-[#143A28] hover:underline cursor-pointer">
              Admin CRM
            </button>
          </div>
        </div>
      </footer>

      {/* Product Detail Overlay (Plant Shop Reference Layout) */}
      <AnimatePresence>
        {selectedItem && (
          <StoreItemDetail
            item={selectedItem}
            relatedItems={allItems
              .filter((x) => x.id !== selectedItem.id && (x.category === selectedItem.category || x.featured))
              .slice(0, 4)}
            currencySymbol={currency}
            whatsappNumber={content.whatsappNumber}
            onSelectRelated={(next) => setSelectedItem(next)}
            onClose={() => setSelectedItem(null)}
          />
        )}
      </AnimatePresence>

      <CartDrawer currencySymbol={currency} />
      <CheckoutModal
        currencySymbol={currency}
        whatsappNumber={content.whatsappNumber}
        siteContent={content}
      />

      <MobileBottomNav
        active="plants"
        cartCount={itemCount}
        onGoHome={onBackHome}
        onGoPlants={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
        onGoSiteVisit={() => {
          onBackHome();
          setTimeout(() => document.getElementById('site-visit')?.scrollIntoView({ behavior: 'smooth' }), 40);
        }}
        onOpenCart={openCart}
        onOpenAdmin={onOpenAdmin}
      />
    </div>
  );
}
