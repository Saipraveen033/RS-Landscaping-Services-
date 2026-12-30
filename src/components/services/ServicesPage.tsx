import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CalendarCheck,
  CheckCircle2,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  Users,
  X,
} from 'lucide-react';
import { ServiceItem, SiteContent } from '../../types/crm';
import {
  CORE_SERVICE_CATEGORIES,
  INITIAL_STARTER_WORKERS,
  WorkerProfile,
  WorkerRole,
} from '../../types/serviceBooking';
import { cn, formatCurrency } from '../../lib/utils';
import { MediaImage } from '../MediaImage';
import { GlassTiltCard } from '../ui/LiquidGlass';

interface ServicesPageProps {
  content: SiteContent;
  services: ServiceItem[];
  workers: WorkerProfile[];
  onBackHome: () => void;
  onOpenStore: () => void;
  onOpenAccount: () => void;
  onOpenAdmin: () => void;
  onBookService: (serviceId?: string) => void;
  onBookWorker: (role?: WorkerRole) => void;
}

interface CatalogServiceCard {
  id: string;
  categoryId: string;
  categoryLabel: string;
  title: string;
  description: string;
  price: number;
  unit: string;
  imageUrl: string;
  rating: number;
  tag: string;
  isWorker?: boolean;
  workerRole?: WorkerRole;
  includedTasks: string[];
}

export function ServicesPage({
  content,
  services,
  workers,
  onBackHome,
  onOpenStore,
  onOpenAccount,
  onOpenAdmin,
  onBookService,
  onBookWorker,
}: ServicesPageProps) {
  const currency = content.currencySymbol || '₹';
  const [activeCat, setActiveCat] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<'popular' | 'price-asc' | 'price-desc'>('popular');
  const [detailItem, setDetailItem] = useState<CatalogServiceCard | null>(null);

  const workerPool = useMemo(() => {
    if (workers.length > 0) return workers;
    return INITIAL_STARTER_WORKERS.map((w, i) => ({ ...w, id: `starter-w-${i}` }));
  }, [workers]);

  // Build product-style catalog cards for every service category, sub-service, and worker role
  const catalogItems = useMemo<CatalogServiceCard[]>(() => {
    const items: CatalogServiceCard[] = [];

    CORE_SERVICE_CATEGORIES.forEach((cat) => {
      const liveMatch = services.find(
        (s) =>
          s.enabled &&
          (s.title.toLowerCase().includes(cat.shortTitle.toLowerCase()) ||
            cat.title.toLowerCase().includes(s.title.toLowerCase()))
      );
      const basePrice = liveMatch && liveMatch.startingPrice > 0 ? liveMatch.startingPrice : cat.startingPrice;
      const baseUnit = liveMatch?.pricingUnit || cat.pricingUnit;
      const baseImg = liveMatch?.imageUrl || cat.imageUrl;

      // Primary full-package card for the category
      items.push({
        id: `pkg-${cat.id}`,
        categoryId: cat.id,
        categoryLabel: cat.shortTitle,
        title: `${cat.title} (Complete Package)`,
        description: liveMatch?.description || cat.description,
        price: basePrice,
        unit: baseUnit,
        imageUrl: baseImg,
        rating: 4.9,
        tag: 'Complete Package',
        includedTasks: cat.subServices,
      });

      // Individual product-style cards for every sub-service
      cat.subServices.forEach((sub, idx) => {
        const scaledPrice = Math.max(
          299,
          Math.round((basePrice * (0.45 + ((idx % 4) * 0.16))) / 50) * 50
        );
        items.push({
          id: `${cat.id}-sub-${idx}`,
          categoryId: cat.id,
          categoryLabel: cat.shortTitle,
          title: sub,
          description: `Professional ${sub.toLowerCase()} delivered by RS Landscaping specialists with commercial-grade tools and clean wrap-up.`,
          price: scaledPrice,
          unit: cat.id === 'green-wall' ? 'per sq. ft.' : 'per visit',
          imageUrl: baseImg,
          rating: 4.7 + ((idx % 3) * 0.1),
          tag: cat.supportsRecurring ? 'One-time / Recurring' : 'On-Demand',
          includedTasks: [
            sub,
            'Site inspection & preparation',
            'Professional tools & equipment included',
            'Post-work garden cleanup',
          ],
        });
      });
    });

    // Dedicated worker cards
    workerPool.forEach((w) => {
      items.push({
        id: `worker-${w.id}`,
        categoryId: 'workers',
        categoryLabel: 'Workers',
        title: `${w.name} — ${w.role}`,
        description: `${w.experienceYears} years experience · Serving ${w.locationArea}. Available for hourly, half-day, full-day, weekly, or monthly schedules.`,
        price: w.halfDayRate,
        unit: 'half-day',
        imageUrl: w.avatarUrl,
        rating: w.rating,
        tag: w.available ? 'Available Now' : 'On Assignment',
        isWorker: true,
        workerRole: w.role,
        includedTasks: w.skills || [],
      });
    });

    return items;
  }, [services, workerPool]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    let list = catalogItems.filter((item) => {
      if (activeCat !== 'all' && item.categoryId !== activeCat) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.categoryLabel.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q)
      );
    });
    if (sort === 'price-asc') list = [...list].sort((a, b) => a.price - b.price);
    else if (sort === 'price-desc') list = [...list].sort((a, b) => b.price - a.price);
    return list;
  }, [catalogItems, activeCat, search, sort]);

  const categoryTabs = [
    { id: 'all', label: 'All Services' },
    ...CORE_SERVICE_CATEGORIES.map((c) => ({ id: c.id, label: c.shortTitle })),
    { id: 'workers', label: 'Gardening Workers' },
  ];

  return (
    <div className="min-h-screen bg-[#F5F8F4] pb-20">
      {/* Header matching store & main site */}
      <header className="sticky top-0 z-40 glass-nav px-4 sm:px-8 h-16 flex items-center">
        <div className="max-w-7xl mx-auto w-full flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onBackHome}
              className="w-9 h-9 rounded-xl bg-white/80 border border-[#D8E2DB] flex items-center justify-center text-[#174D35] hover:bg-[#DDF2E2] cursor-pointer shrink-0"
              aria-label="Back to home"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <p className="text-sm sm:text-base font-bold text-[#174D35] truncate">
                RS Landscaping Services
              </p>
              <p className="text-[11px] text-[#52665A] truncate hidden sm:block">
                On-demand garden care, lawn mowing & professionals
              </p>
            </div>
          </div>

          <nav className="hidden md:flex items-center gap-5 text-sm font-medium text-[#45564C]">
            <button type="button" onClick={onBackHome} className="hover:text-[#174D35] cursor-pointer whitespace-nowrap">
              Home
            </button>
            <span className="text-[#174D35] font-bold border-b-2 border-[#174D35] pb-0.5 whitespace-nowrap">
              Services
            </span>
            <button type="button" onClick={() => onBookWorker()} className="hover:text-[#174D35] cursor-pointer whitespace-nowrap">
              Book Workers
            </button>
            <button type="button" onClick={onOpenStore} className="hover:text-[#174D35] cursor-pointer whitespace-nowrap">
              Plants Store
            </button>
            <button type="button" onClick={onOpenAccount} className="hover:text-[#174D35] cursor-pointer whitespace-nowrap">
              My Bookings
            </button>
            <button type="button" onClick={onOpenAdmin} className="hover:text-[#174D35] cursor-pointer whitespace-nowrap">
              Admin
            </button>
          </nav>

          <button
            type="button"
            onClick={() => onBookService()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#174D35] text-white text-xs sm:text-sm font-semibold hover:bg-[#258653] cursor-pointer shrink-0 whitespace-nowrap"
          >
            Book Service
          </button>
        </div>
      </header>

      {/* Banner */}
      <section className="max-w-7xl mx-auto px-4 sm:px-8 pt-6">
        <div className="rounded-3xl bg-gradient-to-r from-[#174D35] via-[#1E6344] to-[#258653] text-white p-6 sm:p-10 flex flex-col md:flex-row md:items-center justify-between gap-6 shadow-xl">
          <div className="space-y-2.5 max-w-2xl">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-[#DDF2E2] text-[11px] font-semibold">
              <Sparkles className="w-3.5 h-3.5" /> Product-Style Service Catalog
            </span>
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight">
              Explore Our Services
            </h1>
            <p className="text-sm text-[#DDF2E2] leading-relaxed">
              Browse every gardening task, lawn service, irrigation setup, pest control plan, and worker specialty with upfront starting rates — pick what you need and book in seconds.
            </p>
            <div className="flex flex-wrap gap-3 pt-1 text-xs text-[#DDF2E2]">
              <span className="inline-flex items-center gap-1">
                <ShieldCheck className="w-4 h-4 text-[#72B879]" /> FREE site visit within 5 km
              </span>
              <span className="inline-flex items-center gap-1">
                <CalendarCheck className="w-4 h-4 text-[#72B879]" /> One-time, Weekly (-10%) & Monthly (-15%)
              </span>
            </div>
          </div>

          <div className="w-full md:w-80 space-y-2">
            <div className="relative">
              <Search className="w-4 h-4 text-[#174D35] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search grass cutting, pruning, drip..."
                className="w-full pl-10 pr-4 py-3 rounded-2xl bg-white text-[#142019] text-sm outline-none shadow-md"
              />
            </div>
            <button
              type="button"
              onClick={() => onBookWorker('Grass Cutting Worker')}
              className="w-full py-2.5 rounded-xl bg-[#F5C52C] text-[#142019] text-xs font-bold hover:bg-[#E7B61E] transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              <Users className="w-4 h-4" /> Hire Grass Cutting / Garden Workers
            </button>
          </div>
        </div>
      </section>

      {/* Filter bar */}
      <section className="max-w-7xl mx-auto px-4 sm:px-8 pt-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
            {categoryTabs.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveCat(t.id)}
                className={cn(
                  'px-4 py-2 rounded-xl text-xs font-semibold border whitespace-nowrap shrink-0 transition-colors cursor-pointer',
                  activeCat === t.id
                    ? 'bg-[#174D35] text-white border-[#174D35]'
                    : 'bg-white text-[#174D35] border-[#D8E2DB] hover:border-[#72B879]'
                )}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="text-xs text-[#52665A] tabular-nums">{filtered.length} options</span>
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as 'popular' | 'price-asc' | 'price-desc')}
              className="rounded-xl border border-[#D8E2DB] bg-white px-3 py-2 text-xs font-semibold text-[#174D35] outline-none"
            >
              <option value="popular">Sort: Popular</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
            </select>
          </div>
        </div>

        {/* Product-style Grid */}
        {filtered.length === 0 ? (
          <div className="glass-panel p-12 text-center space-y-2">
            <p className="text-base font-bold text-[#174D35]">No services match "{search}"</p>
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setActiveCat('all');
              }}
              className="text-xs font-semibold text-[#258653] underline cursor-pointer"
            >
              Show all services
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {filtered.map((item) => (
              <GlassTiltCard key={item.id} className="flex flex-col overflow-hidden p-0">
                <div
                  onClick={() => setDetailItem(item)}
                  className="aspect-[4/3] w-full overflow-hidden bg-[#EDF3EE] relative cursor-pointer"
                >
                  <MediaImage
                    src={item.imageUrl}
                    alt={item.title}
                    className="w-full h-full object-cover transition-transform duration-300 hover:scale-105"
                  />
                  <span className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-lg bg-[#174D35]/90 backdrop-blur-sm text-white text-[10px] font-semibold">
                    {item.categoryLabel}
                  </span>
                  <span className="absolute bottom-2.5 right-2.5 px-2 py-0.5 rounded-md bg-white/90 text-[#174D35] text-[10px] font-semibold">
                    {item.tag}
                  </span>
                </div>

                <div className="p-4 flex-1 flex flex-col gap-2">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-sm font-bold text-[#174D35] leading-snug line-clamp-2">
                      {item.title}
                    </h3>
                    <span className="inline-flex items-center gap-0.5 text-[11px] font-bold text-amber-600 shrink-0">
                      <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                      {item.rating.toFixed(1)}
                    </span>
                  </div>

                  <p className="text-xs text-[#52665A] line-clamp-2 flex-1">{item.description}</p>

                  <div className="pt-2 border-t border-[#EDF3EE] flex items-center justify-between gap-2">
                    <div className="tabular-nums">
                      <p className="text-[10px] text-[#6B7F72]">Starting at</p>
                      <p className="text-base font-bold text-[#174D35]">
                        {formatCurrency(item.price, currency)}
                        <span className="text-[10px] font-normal text-[#52665A]"> /{item.unit}</span>
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setDetailItem(item)}
                      className="py-2 rounded-xl border border-[#D8E2DB] bg-white text-[#174D35] text-xs font-semibold hover:bg-[#F5F8F4] cursor-pointer"
                    >
                      Details
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        item.isWorker ? onBookWorker(item.workerRole) : onBookService(item.categoryId)
                      }
                      className="py-2 rounded-xl bg-[#174D35] text-white text-xs font-bold hover:bg-[#258653] flex items-center justify-center gap-1 cursor-pointer"
                    >
                      Book <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              </GlassTiltCard>
            ))}
          </div>
        )}
      </section>

      {/* Quick Detail Modal */}
      {detailItem && (
        <div className="fixed inset-0 z-[75] flex items-center justify-center p-4 bg-[#0C2218]/60 backdrop-blur-sm">
          <div className="w-full max-w-lg bg-white rounded-3xl overflow-hidden shadow-2xl max-h-[90dvh] flex flex-col">
            <div className="relative aspect-[16/9] bg-[#EDF3EE]">
              <MediaImage src={detailItem.imageUrl} alt={detailItem.title} className="w-full h-full object-cover" />
              <button
                type="button"
                onClick={() => setDetailItem(null)}
                className="absolute top-3 right-3 w-9 h-9 rounded-full bg-white/90 text-[#174D35] flex items-center justify-center cursor-pointer shadow"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4 overflow-y-auto scroll-y-touch">
              <div>
                <p className="text-xs font-semibold text-[#258653]">{detailItem.categoryLabel}</p>
                <h2 className="text-xl font-bold text-[#174D35] mt-0.5">{detailItem.title}</h2>
                <p className="text-sm text-[#52665A] mt-2 leading-relaxed">{detailItem.description}</p>
              </div>
              <div className="space-y-2">
                <p className="text-xs font-bold uppercase tracking-wider text-[#174D35]">What's Included</p>
                <ul className="space-y-1.5">
                  {detailItem.includedTasks.map((task) => (
                    <li key={task} className="flex items-start gap-2 text-xs text-[#2E4C3B]">
                      <CheckCircle2 className="w-4 h-4 text-[#258653] shrink-0 mt-0.5" />
                      <span>{task}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="flex items-center justify-between pt-3 border-t border-[#EDF3EE]">
                <div>
                  <p className="text-[10px] text-[#6B7F72]">Starting price</p>
                  <p className="text-xl font-bold text-[#174D35] tabular-nums">
                    {formatCurrency(detailItem.price, currency)}
                    <span className="text-xs font-normal text-[#52665A]"> /{detailItem.unit}</span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const target = detailItem;
                    setDetailItem(null);
                    if (target.isWorker) onBookWorker(target.workerRole);
                    else onBookService(target.categoryId);
                  }}
                  className="px-6 py-3 rounded-xl bg-[#174D35] text-white text-sm font-bold hover:bg-[#258653] cursor-pointer"
                >
                  Book Now
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
