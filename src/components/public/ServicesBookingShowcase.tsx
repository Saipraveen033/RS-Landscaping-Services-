import React, { useMemo } from 'react';
import {
  ArrowRight,
  CalendarCheck,
  CheckCircle2,
  ClipboardList,
  Clock,
  ShieldCheck,
  Sparkles,
  Star,
  UserCheck,
  Users,
} from 'lucide-react';
import { ServiceItem } from '../../types/crm';
import {
  CORE_SERVICE_CATEGORIES,
  doesServiceMatchCategory,
  INITIAL_STARTER_WORKERS,
  SERVICE_IMAGES,
  ServiceCatalogCategory,
  WorkerProfile,
  WorkerRole,
} from '../../types/serviceBooking';
import { formatCurrency } from '../../lib/utils';
import { MediaImage } from '../MediaImage';
import { GlassTiltCard } from '../ui/LiquidGlass';

interface ServicesBookingShowcaseProps {
  services: ServiceItem[];
  workers: WorkerProfile[];
  currencySymbol: string;
  onBookService: (serviceId: string) => void;
  onBookWorker: (role?: WorkerRole) => void;
  onOpenAccount: () => void;
  onOpenServices?: () => void;
}

export function ServicesBookingShowcase({
  services,
  workers,
  currencySymbol,
  onBookService,
  onBookWorker,
  onOpenAccount,
  onOpenServices,
}: ServicesBookingShowcaseProps) {
  const categories = useMemo<ServiceCatalogCategory[]>(() => {
    const matchedIds = new Set<string>();
    const core = CORE_SERVICE_CATEGORIES.map((cat) => {
      const live = services.find((s) => doesServiceMatchCategory(s.title, cat.id));
      if (!live) return cat;
      matchedIds.add(live.id);
      if (live.enabled === false) return null;
      return {
        ...cat,
        title: live.title || cat.title,
        startingPrice: live.startingPrice > 0 ? live.startingPrice : cat.startingPrice,
        pricingUnit: live.pricingUnit || cat.pricingUnit,
        imageUrl: live.imageUrl || cat.imageUrl,
        description: live.description || cat.description,
        subServices:
          live.packages && live.packages.length > 0 ? live.packages : cat.subServices,
      };
    }).filter((c): c is ServiceCatalogCategory => c !== null);

    const custom = services
      .filter((s) => s.enabled !== false && !matchedIds.has(s.id))
      .map<ServiceCatalogCategory>((s) => ({
        id: s.id,
        title: s.title,
        shortTitle: s.title,
        tagline: s.description || 'Custom landscaping service',
        description:
          s.description || 'Custom landscaping service managed directly by RS Landscaping Services.',
        imageUrl: s.imageUrl || SERVICE_IMAGES.gardenMaintenance,
        startingPrice: Number(s.startingPrice) || 0,
        pricingUnit: s.pricingUnit || 'per project',
        subServices: s.packages && s.packages.length > 0 ? s.packages : ['Custom site quotation'],
        recommendedWorkerRole: 'Garden Maintenance Pro',
        supportsRecurring: true,
        supportsWorkers: false,
      }));

    return [...core, ...custom];
  }, [services]);

  const displayedWorkers = useMemo(() => {
    if (workers.length > 0) return workers.slice(0, 6);
    return INITIAL_STARTER_WORKERS.map((w, i) => ({ ...w, id: `starter-w-${i}` }));
  }, [workers]);

  return (
    <div className="space-y-16 py-16">
      {/* 2. Explore Our Services */}
      <section id="book-services" className="max-w-[1280px] mx-auto px-5 sm:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#258653] mb-2">
              On-Demand Home & Garden Services
            </p>
            <h2 className="text-3xl sm:text-4xl font-bold text-[#174D35] tracking-tight">
              Explore Our Services
            </h2>
            <p className="text-sm text-[#52665A] mt-2 max-w-2xl">
              Transparent pricing managed directly by RS Landscaping Services. Select a service, upload garden photos, schedule your slot, and track your team live.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {onOpenServices && (
              <button
                type="button"
                onClick={onOpenServices}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#174D35] text-white text-xs font-semibold hover:bg-[#258653] cursor-pointer"
              >
                View All Services <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={onOpenAccount}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-[#D8E2DB] text-[#174D35] text-xs font-semibold hover:border-[#72B879] cursor-pointer"
            >
              <CalendarCheck className="w-4 h-4 text-[#258653]" /> Track My Bookings
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-5">
          {categories.map((cat) => (
            <GlassTiltCard key={cat.id} className="flex flex-col overflow-hidden p-0">
              <div className="aspect-[4/3] w-full overflow-hidden bg-[#EDF3EE] relative">
                <MediaImage
                  src={cat.imageUrl}
                  alt={cat.title}
                  className="w-full h-full object-cover transition-transform duration-500 hover:scale-105"
                />
                <div className="absolute top-2 left-2 sm:top-3 sm:left-3 px-2 sm:px-2.5 py-0.5 sm:py-1 rounded-lg bg-[#174D35]/90 backdrop-blur-sm text-white text-[9px] sm:text-[11px] font-semibold tabular-nums max-w-[90%] truncate">
                  From {formatCurrency(cat.startingPrice, currencySymbol)} {cat.pricingUnit}
                </div>
              </div>
              <div className="p-3 sm:p-5 flex-1 flex flex-col">
                <h3 className="text-sm sm:text-lg font-bold text-[#174D35] leading-snug">{cat.title}</h3>
                <p className="text-[11px] sm:text-xs text-[#52665A] mt-1 sm:mt-1.5 leading-relaxed line-clamp-2 sm:line-clamp-none">
                  {cat.description}
                </p>
                <ul className="mt-2.5 sm:mt-3.5 space-y-1 sm:space-y-1.5 flex-1">
                  {cat.subServices.slice(0, 5).map((sub) => (
                    <li key={sub} className="flex items-start gap-1.5 sm:gap-2 text-[10px] sm:text-xs text-[#2E4C3B]">
                      <CheckCircle2 className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#258653] shrink-0 mt-0.5" />
                      <span className="leading-snug">{sub}</span>
                    </li>
                  ))}
                  {cat.subServices.length > 5 && (
                    <li className="text-[10px] sm:text-[11px] font-semibold text-[#258653] pl-4 sm:pl-5">
                      +{cat.subServices.length - 5} more tasks included
                    </li>
                  )}
                </ul>
                <button
                  type="button"
                  onClick={() => onBookService(cat.id)}
                  className="mt-3 sm:mt-5 w-full py-2 sm:py-2.5 px-2.5 sm:px-4 rounded-xl bg-[#174D35] text-white text-[11px] sm:text-xs font-bold hover:bg-[#258653] transition-colors flex items-center justify-center gap-1.5 sm:gap-2 cursor-pointer"
                >
                  Book Now <ArrowRight className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                </button>
              </div>
            </GlassTiltCard>
          ))}

          {/* 4. Dedicated Grass Cutting & Lawn Care Promo Card */}
          <div className="rounded-[20px] bg-gradient-to-br from-[#174D35] via-[#1E6344] to-[#258653] text-white p-3.5 sm:p-6 flex flex-col justify-between shadow-xl overflow-hidden relative">
            <div className="space-y-2 sm:space-y-3 relative z-10">
              <span className="inline-flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-0.5 sm:py-1 rounded-lg bg-white/15 text-[#DDF2E2] text-[9px] sm:text-[11px] font-semibold">
                <Sparkles className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" /> Grass Cutting & Lawn Care
              </span>
              <h3 className="text-base sm:text-2xl font-bold leading-snug">
                Need Gardening Workers Today?
              </h3>
              <p className="text-[11px] sm:text-xs text-[#DDF2E2] leading-relaxed line-clamp-3 sm:line-clamp-none">
                Hire trained grass cutters, lawn levellers, cleaners, and plant trimmers by the hour, half-day, or full-day — one-time or recurring weekly/monthly savings up to 15%.
              </p>
              <div className="flex flex-wrap gap-1.5 sm:grid sm:grid-cols-3 sm:gap-2 pt-1 sm:pt-2 text-center">
                <div className="rounded-lg sm:rounded-xl bg-white/12 px-2 py-1.5 sm:p-2.5 border border-white/15 flex-1 min-w-[60px]">
                  <p className="text-[10px] sm:text-xs font-bold">Hourly</p>
                  <p className="text-[9px] sm:text-[10px] text-[#DDF2E2]">Flexible</p>
                </div>
                <div className="rounded-lg sm:rounded-xl bg-white/12 px-2 py-1.5 sm:p-2.5 border border-white/15 flex-1 min-w-[60px]">
                  <p className="text-[10px] sm:text-xs font-bold">Weekly</p>
                  <p className="text-[9px] sm:text-[10px] text-[#DDF2E2]">Save 10%</p>
                </div>
                <div className="rounded-lg sm:rounded-xl bg-white/12 px-2 py-1.5 sm:p-2.5 border border-white/15 flex-1 min-w-[60px]">
                  <p className="text-[10px] sm:text-xs font-bold">Monthly</p>
                  <p className="text-[9px] sm:text-[10px] text-[#DDF2E2]">Save 15%</p>
                </div>
              </div>
            </div>
            <div className="pt-3 sm:pt-5 space-y-2 relative z-10">
              <button
                type="button"
                onClick={() => onBookWorker('Grass Cutting Worker')}
                className="w-full py-2 sm:py-3 rounded-xl bg-white text-[#174D35] text-[11px] sm:text-xs font-bold hover:bg-[#DDF2E2] transition-colors flex items-center justify-center gap-1.5 sm:gap-2 cursor-pointer"
              >
                <Users className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" /> Book Workers
              </button>
              <div className="rounded-xl overflow-hidden h-16 sm:h-24 border border-white/15">
                <MediaImage
                  src={SERVICE_IMAGES.grassCutting}
                  alt="Grass cutting lawn maintenance"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Book a Gardening Professional */}
      <section id="professionals" className="max-w-[1280px] mx-auto px-5 sm:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-7">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#258653] mb-2">
              Verified In-House Crew
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold text-[#174D35]">
              Book a Gardening Professional
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onBookWorker()}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#174D35] text-white text-xs font-semibold hover:bg-[#258653] cursor-pointer w-fit"
          >
            Choose Multiple Workers <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
          {displayedWorkers.map((w) => (
            <div key={w.id} className="glass-card p-3 sm:p-4 flex flex-col gap-2.5 sm:gap-3">
              <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-3.5">
                <div className="w-12 h-12 sm:w-16 sm:h-16 rounded-2xl overflow-hidden bg-[#EDF3EE] shrink-0">
                  <MediaImage src={w.avatarUrl} alt={w.name} className="w-full h-full object-cover" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1.5 sm:gap-2">
                    <h3 className="text-xs sm:text-sm font-bold text-[#174D35] truncate">{w.name}</h3>
                    <span className="inline-flex items-center gap-0.5 sm:gap-1 text-[10px] sm:text-xs font-bold text-amber-600 shrink-0">
                      <Star className="w-3 h-3 sm:w-3.5 sm:h-3.5 fill-amber-400 text-amber-400" />
                      {w.rating.toFixed(1)}
                    </span>
                  </div>
                  <p className="text-[11px] sm:text-xs font-medium text-[#258653] truncate">{w.role}</p>
                  <p className="text-[10px] sm:text-[11px] text-[#52665A] truncate">
                    {w.experienceYears} yrs exp · {w.completedJobs} jobs done
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-1 sm:gap-1.5">
                {(w.skills || []).slice(0, 3).map((sk) => (
                  <span
                    key={sk}
                    className="px-1.5 sm:px-2 py-0.5 rounded-md bg-[#DDF2E2]/80 text-[#174D35] text-[9px] sm:text-[10px] font-semibold"
                  >
                    {sk}
                  </span>
                ))}
              </div>
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pt-2 border-t border-[#EDF3EE] mt-auto">
                <div className="text-[10px] sm:text-[11px] text-[#52665A] tabular-nums leading-tight">
                  <span className="font-bold text-[#174D35]">{formatCurrency(w.halfDayRate, currencySymbol)}</span> half-day ·{' '}
                  <span className="font-bold text-[#174D35]">{formatCurrency(w.fullDayRate, currencySymbol)}</span> full-day
                </div>
                <button
                  type="button"
                  onClick={() => onBookWorker(w.role)}
                  className="px-3 py-1.5 rounded-lg bg-[#174D35] text-white text-[11px] font-bold hover:bg-[#258653] cursor-pointer w-full sm:w-auto"
                >
                  Hire
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 5 & 6. How Booking Works + Why Choose RS Landscaping */}
      <section className="max-w-[1280px] mx-auto px-5 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 glass-panel p-6 sm:p-8 space-y-5">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#258653]">
              Simple 4-Step Experience
            </p>
            <h2 className="text-2xl font-bold text-[#174D35] mt-1">How Our Booking Works</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {[
              { icon: ClipboardList, step: '01', title: 'Select Service or Crew', desc: 'Pick garden care, grass cutting, green walls, irrigation, pest control, or workers.' },
              { icon: Clock, step: '02', title: 'Choose Slot & Photos', desc: 'Upload lawn photos, pick one-time or recurring care, and see transparent estimates.' },
              { icon: UserCheck, step: '03', title: '8-Stage Live Tracking', desc: 'Get notifications from confirmation and worker dispatch through completion.' },
              { icon: ShieldCheck, step: '04', title: 'Pay, Receipt & Review', desc: 'Download PDF invoices instantly and rate your assigned landscaping crew.' },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.step} className="rounded-2xl bg-white/85 border border-[#D8E2DB] p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="w-9 h-9 rounded-xl bg-[#DDF2E2] text-[#174D35] flex items-center justify-center">
                      <Icon className="w-4 h-4" />
                    </div>
                    <span className="text-xs font-bold text-[#72B879] tabular-nums">{item.step}</span>
                  </div>
                  <h3 className="text-sm font-bold text-[#174D35]">{item.title}</h3>
                  <p className="text-xs text-[#52665A] leading-relaxed">{item.desc}</p>
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-5 glass-dark text-white rounded-[22px] p-6 sm:p-8 flex flex-col justify-between space-y-5">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#72B879]">
              Why RS Landscaping?
            </p>
            <h2 className="text-2xl font-bold mt-1">Trusted Local Horticulture Team</h2>
          </div>
          <ul className="space-y-3 text-xs sm:text-sm text-[#DDF2E2]">
            {[
              'Trained, background-verified in-house gardeners & lawn specialists',
              'FREE site visit within 5 km with transparent distance pricing beyond',
              'Eco-safe organic pest treatments safe for pets & families',
              'Commercial-grade cordless mowers, pruners & drip tooling',
              'Dedicated Customer Dashboard with PDF invoices & photo history',
            ].map((point) => (
              <li key={point} className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#72B879] shrink-0 mt-0.5" />
                <span>{point}</span>
              </li>
            ))}
          </ul>
          <button
            type="button"
            onClick={() => onBookService('garden-maintenance')}
            className="w-full py-3 rounded-xl bg-white text-[#174D35] text-xs font-bold hover:bg-[#DDF2E2] transition-colors cursor-pointer"
          >
            Schedule Your First Service
          </button>
        </div>
      </section>
    </div>
  );
}
