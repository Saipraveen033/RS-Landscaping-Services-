import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Briefcase,
  Calendar,
  CheckCircle2,
  Clock,
  FileText,
  Loader2,
  LogIn,
  MapPin,
  Minus,
  Plus,
  Star,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { ServiceItem, SiteVisitSettings } from '../../types/crm';
import {
  BOOKING_DURATIONS,
  BOOKING_FREQUENCIES,
  BOOKING_TIME_SLOTS,
  BookingDuration,
  BookingFrequency,
  CORE_SERVICE_CATEGORIES,
  INITIAL_STARTER_WORKERS,
  SavedAddress,
  WORKER_ROLES,
  WorkerProfile,
  WorkerRole,
  estimateBookingPrice,
} from '../../types/serviceBooking';
import { createServiceBooking } from '../../lib/serviceBookingService';
import { cn, formatCurrency, todayIsoDate } from '../../lib/utils';
import { ImageUploader } from '../ImageUploader';
import { MediaImage } from '../MediaImage';
import { useToast } from '../Toast';

interface ServiceBookingModalProps {
  initialMode?: 'service' | 'worker';
  initialServiceId?: string;
  initialWorkerRole?: WorkerRole;
  services: ServiceItem[];
  workers: WorkerProfile[];
  siteVisitSettings: SiteVisitSettings;
  savedAddresses?: SavedAddress[];
  currencySymbol?: string;
  onClose: () => void;
  onBooked: (bookingNumber: string) => void;
}

export function ServiceBookingModal({
  initialMode = 'service',
  initialServiceId,
  initialWorkerRole,
  services,
  workers,
  siteVisitSettings,
  savedAddresses = [],
  currencySymbol = '₹',
  onClose,
  onBooked,
}: ServiceBookingModalProps) {
  const { user, signInWithGoogle } = useAuth();
  const { notify } = useToast();

  // Combine core categories with any live admin-updated starting prices
  const mergedCategories = useMemo(() => {
    return CORE_SERVICE_CATEGORIES.map((cat) => {
      const liveMatch = services.find(
        (s) =>
          s.enabled &&
          (s.title.toLowerCase().includes(cat.shortTitle.toLowerCase()) ||
            cat.title.toLowerCase().includes(s.title.toLowerCase()))
      );
      if (!liveMatch) return cat;
      return {
        ...cat,
        startingPrice: liveMatch.startingPrice > 0 ? liveMatch.startingPrice : cat.startingPrice,
        pricingUnit: liveMatch.pricingUnit || cat.pricingUnit,
        imageUrl: liveMatch.imageUrl || cat.imageUrl,
        description: liveMatch.description || cat.description,
      };
    });
  }, [services]);

  const availableWorkersList = useMemo(() => {
    if (workers.length > 0) return workers.filter((w) => w.available);
    return INITIAL_STARTER_WORKERS.map((w, i) => ({ ...w, id: `starter-worker-${i}` }));
  }, [workers]);

  const [mode, setMode] = useState<'service' | 'worker'>(initialMode);
  const [selectedCatId, setSelectedCatId] = useState<string>(
    initialServiceId || mergedCategories[0].id
  );
  const [selectedSubs, setSelectedSubs] = useState<string[]>([]);
  const [workerRole, setWorkerRole] = useState<WorkerRole>(
    initialWorkerRole || 'Grass Cutting Worker'
  );
  const [workerCount, setWorkerCount] = useState<number>(1);
  const [durationType, setDurationType] = useState<BookingDuration>(
    initialMode === 'worker' ? 'Half-Day' : 'Package'
  );
  const [frequency, setFrequency] = useState<BookingFrequency>('One-time');
  const [scheduledDate, setScheduledDate] = useState<string>(todayIsoDate());
  const [scheduledTime, setScheduledTime] = useState<string>(BOOKING_TIME_SLOTS[1]);
  const [customerName, setCustomerName] = useState<string>(user?.displayName || '');
  const [customerPhone, setCustomerPhone] = useState<string>('');
  const [customerEmail, setCustomerEmail] = useState<string>(user?.email || '');
  const [address, setAddress] = useState<string>(savedAddresses[0]?.address || '');
  const [pincode, setPincode] = useState<string>(savedAddresses[0]?.pincode || '');
  const [distanceKm, setDistanceKm] = useState<string>('3');
  const [requestQuotation, setRequestQuotation] = useState<boolean>(false);
  const [paymentMethod, setPaymentMethod] = useState<string>('Pay After Service (UPI / Cash)');
  const [photoUrls, setPhotoUrls] = useState<string[]>([]);
  const [notes, setNotes] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [signingIn, setSigningIn] = useState(false);

  const activeCategory =
    mergedCategories.find((c) => c.id === selectedCatId) || mergedCategories[0];

  const matchingRoleWorkers = useMemo(() => {
    return availableWorkersList.filter((w) => w.role === workerRole);
  }, [availableWorkersList, workerRole]);

  const roleRate = useMemo(() => {
    const sample = matchingRoleWorkers[0];
    return sample
      ? {
          hourlyRate: sample.hourlyRate,
          halfDayRate: sample.halfDayRate,
          fullDayRate: sample.fullDayRate,
        }
      : { hourlyRate: 249, halfDayRate: 699, fullDayRate: 1199 };
  }, [matchingRoleWorkers]);

  const numericDist = Math.max(0, Number(distanceKm) || 0);
  const freeRadius = siteVisitSettings.freeRadiusKm ?? 5;
  const isFreeSiteVisit = numericDist <= freeRadius;
  const siteVisitCharge = useMemo(() => {
    if (isFreeSiteVisit) return 0;
    if (siteVisitSettings.chargeRate <= 0) return 0;
    if (siteVisitSettings.chargeMode === 'fixed') return Math.round(siteVisitSettings.chargeRate);
    return Math.round((numericDist - freeRadius) * siteVisitSettings.chargeRate);
  }, [isFreeSiteVisit, numericDist, freeRadius, siteVisitSettings.chargeMode, siteVisitSettings.chargeRate]);

  const priceCalc = useMemo(() => {
    return estimateBookingPrice({
      basePrice: activeCategory.startingPrice,
      bookingType: mode,
      workerCount,
      durationType,
      frequency,
      subServiceCount: selectedSubs.length || 1,
      siteVisitCharge,
      workerRates: roleRate,
    });
  }, [activeCategory.startingPrice, mode, workerCount, durationType, frequency, selectedSubs.length, siteVisitCharge, roleRate]);

  const toggleSub = (sub: string) => {
    setSelectedSubs((prev) =>
      prev.includes(sub) ? prev.filter((item) => item !== sub) : prev.length < 8 ? [...prev, sub] : prev
    );
  };

  const applySavedAddress = (addr: SavedAddress) => {
    setAddress(addr.address);
    setPincode(addr.pincode);
    notify(`Applied saved address "${addr.label}".`, 'info');
  };

  const handleGoogleLogin = async () => {
    setSigningIn(true);
    try {
      await signInWithGoogle();
      notify('Signed in! You can now confirm your booking.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Sign-in cancelled.', 'error');
    } finally {
      setSigningIn(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      notify('Please sign in first to track your booking & receipts.', 'info');
      return;
    }
    setSubmitting(true);
    try {
      const effectiveTitle =
        mode === 'worker' ? `${workerRole} (${workerCount} ${workerCount > 1 ? 'Workers' : 'Worker'})` : activeCategory.title;

      const res = await createServiceBooking({
        customerUid: user.uid,
        customerName: customerName || user.displayName || 'Customer',
        customerPhone,
        customerEmail: customerEmail || user.email || '',
        bookingType: mode,
        serviceId: mode === 'worker' ? workerRole : activeCategory.id,
        serviceTitle: effectiveTitle,
        selectedSubServices: mode === 'service' ? selectedSubs : [`${durationType} Shift`, `${frequency}`],
        workerRole: mode === 'worker' ? workerRole : activeCategory.recommendedWorkerRole,
        workerCount,
        durationType,
        frequency,
        scheduledDate,
        scheduledTime,
        address,
        pincode,
        mapLocationLabel: address,
        distanceKm: numericDist,
        isFreeSiteVisit,
        siteVisitCharge,
        estimatedAmount: requestQuotation ? 0 : priceCalc.totalEstimate,
        paymentMethod,
        requestQuotation,
        photoUrls,
        notes,
      });
      notify(`Booking ${res.bookingNumber} requested!`, 'success');
      onBooked(res.bookingNumber);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not submit booking. Check required fields.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center p-0 sm:p-4">
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.16 }}
        onClick={onClose}
        className="absolute inset-0 bg-[#0C2218]/60 backdrop-blur-sm"
      />
      <motion.div
        initial={{ opacity: 0, y: 18, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 12 }}
        transition={{ duration: 0.2, ease: 'easeOut' }}
        className="relative z-10 w-full max-w-4xl max-h-[92dvh] bg-[#F5F8F4] rounded-t-3xl sm:rounded-3xl border border-white/85 shadow-2xl flex flex-col overflow-hidden safe-bottom"
      >
        {/* Top bar */}
        <div className="flex items-center justify-between px-5 sm:px-7 py-4 bg-white/80 backdrop-blur-xl border-b border-[#D8E2DB]">
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-[#174D35]">
              {mode === 'worker' ? 'Book Gardening Workers' : 'Book a Landscaping Service'}
            </h2>
            <p className="text-xs text-[#52665A]">
              Transparent pricing · FREE site visit within {freeRadius} km · Live 8-stage tracking
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-[#EDF3EE] hover:bg-[#DDF2E2] flex items-center justify-center text-[#174D35] cursor-pointer"
            aria-label="Close booking dialog"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode toggle */}
        <div className="px-5 sm:px-7 pt-4">
          <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-white border border-[#D8E2DB]">
            <button
              type="button"
              onClick={() => {
                setMode('service');
                setDurationType('Package');
              }}
              className={cn(
                'flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer',
                mode === 'service'
                  ? 'bg-[#174D35] text-white shadow-sm'
                  : 'text-[#52665A] hover:text-[#174D35]'
              )}
            >
              <Briefcase className="w-4 h-4" />
              Landscaping Service
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('worker');
                if (durationType === 'Package') setDurationType('Half-Day');
              }}
              className={cn(
                'flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer',
                mode === 'worker'
                  ? 'bg-[#174D35] text-white shadow-sm'
                  : 'text-[#52665A] hover:text-[#174D35]'
              )}
            >
              <Users className="w-4 h-4" />
              Grass & Garden Workers
            </button>
          </div>
        </div>

        {/* Scrollable body */}
        <form onSubmit={handleSubmit} className="flex-1 min-h-0 overflow-y-auto scroll-y-touch p-5 sm:p-7 space-y-6">
          {!user && (
            <div className="rounded-2xl border border-[#72B879]/60 bg-[#DDF2E2]/70 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-sm font-bold text-[#174D35]">Sign in to book & track live status</p>
                <p className="text-xs text-[#2E4C3B]">
                  Your bookings, status notifications, receipts, and garden photos are saved securely to your account.
                </p>
              </div>
              <button
                type="button"
                onClick={handleGoogleLogin}
                disabled={signingIn}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#174D35] text-white text-xs font-semibold hover:bg-[#258653] shrink-0 cursor-pointer disabled:opacity-60"
              >
                {signingIn ? <Loader2 className="w-4 h-4 animate-spin" /> : <LogIn className="w-4 h-4" />}
                Continue with Google
              </button>
            </div>
          )}

          {mode === 'service' ? (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#52665A] mb-2">
                  1. Select Service Category
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {mergedCategories.map((cat) => {
                    const active = cat.id === selectedCatId;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => {
                          setSelectedCatId(cat.id);
                          setSelectedSubs([]);
                        }}
                        className={cn(
                          'flex items-center gap-3 p-2.5 rounded-xl border text-left transition-all cursor-pointer',
                          active
                            ? 'bg-[#174D35] text-white border-[#174D35] shadow-sm'
                            : 'bg-white border-[#D8E2DB] text-[#174D35] hover:border-[#72B879]'
                        )}
                      >
                        <div className="w-12 h-12 rounded-lg overflow-hidden shrink-0 bg-[#EDF3EE]">
                          <MediaImage src={cat.imageUrl} alt={cat.title} className="w-full h-full object-cover" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-bold leading-snug line-clamp-1">{cat.shortTitle}</p>
                          <p className={cn('text-[11px] tabular-nums', active ? 'text-[#DDF2E2]' : 'text-[#52665A]')}>
                            From {formatCurrency(cat.startingPrice, currencySymbol)}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#52665A] mb-2">
                  2. Choose Tasks Needed (optional)
                </label>
                <div className="flex flex-wrap gap-2">
                  {activeCategory.subServices.map((sub) => {
                    const picked = selectedSubs.includes(sub);
                    return (
                      <button
                        key={sub}
                        type="button"
                        onClick={() => toggleSub(sub)}
                        className={cn(
                          'px-3 py-1.5 rounded-full text-xs font-medium border transition-colors cursor-pointer',
                          picked
                            ? 'bg-[#258653] text-white border-[#258653]'
                            : 'bg-white text-[#174D35] border-[#D8E2DB] hover:border-[#72B879]'
                        )}
                      >
                        {picked ? '✓ ' : '+ '}
                        {sub}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#52665A] mb-2">
                  1. Select Worker Specialty
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {WORKER_ROLES.slice(0, 6).map((role) => (
                    <button
                      key={role}
                      type="button"
                      onClick={() => setWorkerRole(role)}
                      className={cn(
                        'px-3 py-2.5 rounded-xl border text-xs font-semibold text-left transition-all cursor-pointer',
                        workerRole === role
                          ? 'bg-[#174D35] text-white border-[#174D35]'
                          : 'bg-white text-[#174D35] border-[#D8E2DB] hover:border-[#72B879]'
                      )}
                    >
                      {role}
                    </button>
                  ))}
                </div>
              </div>

              {/* Available professionals matching role */}
              {matchingRoleWorkers.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {matchingRoleWorkers.slice(0, 4).map((w) => (
                    <div
                      key={w.id}
                      className="rounded-xl bg-white border border-[#D8E2DB] p-3 flex items-center gap-3"
                    >
                      <div className="w-12 h-12 rounded-xl overflow-hidden shrink-0 bg-[#EDF3EE]">
                        <MediaImage src={w.avatarUrl} alt={w.name} className="w-full h-full object-cover" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-sm font-bold text-[#174D35] truncate">{w.name}</p>
                          <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-amber-600 shrink-0">
                            <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                            {w.rating.toFixed(1)}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#52665A] truncate">
                          {w.experienceYears} yrs exp · {w.locationArea}
                        </p>
                        <p className="text-[11px] font-semibold text-[#258653] mt-0.5 tabular-nums">
                          {formatCurrency(w.halfDayRate, currencySymbol)} half-day · {formatCurrency(w.fullDayRate, currencySymbol)} full-day
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Duration & Worker Count */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#52665A] mb-2">
                    Booking Duration
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {BOOKING_DURATIONS.filter((d) => d !== 'Package').map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => setDurationType(d)}
                        className={cn(
                          'py-2 px-2 rounded-xl border text-xs font-semibold cursor-pointer',
                          durationType === d
                            ? 'bg-[#258653] text-white border-[#258653]'
                            : 'bg-white text-[#174D35] border-[#D8E2DB]'
                        )}
                      >
                        {d}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#52665A] mb-2">
                    Number of Workers
                  </label>
                  <div className="flex items-center gap-3 bg-white border border-[#D8E2DB] rounded-xl p-1.5 w-fit">
                    <button
                      type="button"
                      onClick={() => setWorkerCount((c) => Math.max(1, c - 1))}
                      className="w-8 h-8 rounded-lg bg-[#EDF3EE] text-[#174D35] flex items-center justify-center cursor-pointer"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <span className="w-8 text-center font-bold text-[#174D35] tabular-nums">{workerCount}</span>
                    <button
                      type="button"
                      onClick={() => setWorkerCount((c) => Math.min(10, c + 1))}
                      className="w-8 h-8 rounded-lg bg-[#174D35] text-white flex items-center justify-center cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Frequency & Schedule */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#52665A] mb-1.5">
                Maintenance Plan
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {BOOKING_FREQUENCIES.map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setFrequency(f)}
                    className={cn(
                      'py-2 px-1 rounded-xl border text-[11px] font-semibold cursor-pointer',
                      frequency === f
                        ? 'bg-[#174D35] text-white border-[#174D35]'
                        : 'bg-white text-[#174D35] border-[#D8E2DB]'
                    )}
                  >
                    {f === 'Weekly' ? 'Weekly -10%' : f === 'Monthly' ? 'Monthly -15%' : 'One-time'}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#52665A] mb-1.5 flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5" /> Preferred Date
              </label>
              <input
                type="date"
                required
                min={todayIsoDate()}
                value={scheduledDate}
                onChange={(e) => setScheduledDate(e.target.value)}
                className="w-full rounded-xl border border-[#D8E2DB] bg-white px-3 py-2 text-sm text-[#174D35] outline-none focus:border-[#258653]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#52665A] mb-1.5 flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" /> Time Slot
              </label>
              <select
                value={scheduledTime}
                onChange={(e) => setScheduledTime(e.target.value)}
                className="w-full rounded-xl border border-[#D8E2DB] bg-white px-3 py-2 text-sm text-[#174D35] outline-none focus:border-[#258653]"
              >
                {BOOKING_TIME_SLOTS.map((slot) => (
                  <option key={slot} value={slot}>
                    {slot}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Customer Contact & Address */}
          <div className="rounded-2xl bg-white border border-[#D8E2DB] p-4 space-y-4">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <p className="text-xs font-bold uppercase tracking-wider text-[#174D35] flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5" /> Service Location & Contact
              </p>
              {savedAddresses.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {savedAddresses.map((addr, idx) => (
                    <button
                      key={`${addr.label}-${idx}`}
                      type="button"
                      onClick={() => applySavedAddress(addr)}
                      className="text-[11px] px-2.5 py-1 rounded-full bg-[#DDF2E2] text-[#174D35] font-semibold cursor-pointer"
                    >
                      Use: {addr.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                required
                placeholder="Full Name *"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                className="rounded-xl border border-[#D8E2DB] px-3 py-2.5 text-sm outline-none focus:border-[#258653]"
              />
              <input
                type="tel"
                required
                placeholder="Mobile Number *"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                className="rounded-xl border border-[#D8E2DB] px-3 py-2.5 text-sm outline-none focus:border-[#258653]"
              />
              <input
                type="email"
                placeholder="Email (optional)"
                value={customerEmail}
                onChange={(e) => setCustomerEmail(e.target.value)}
                className="rounded-xl border border-[#D8E2DB] px-3 py-2.5 text-sm outline-none focus:border-[#258653]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <input
                type="text"
                required
                placeholder="House / Villa / Street Address *"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="sm:col-span-2 rounded-xl border border-[#D8E2DB] px-3 py-2.5 text-sm outline-none focus:border-[#258653]"
              />
              <input
                type="text"
                required
                placeholder="Pincode *"
                value={pincode}
                onChange={(e) => setPincode(e.target.value)}
                className="rounded-xl border border-[#D8E2DB] px-3 py-2.5 text-sm outline-none focus:border-[#258653]"
              />
              <div>
                <input
                  type="number"
                  min={0}
                  max={500}
                  step="0.5"
                  placeholder="Approx km"
                  value={distanceKm}
                  onChange={(e) => setDistanceKm(e.target.value)}
                  className="w-full rounded-xl border border-[#D8E2DB] px-3 py-2.5 text-sm outline-none focus:border-[#258653]"
                />
                <span className="text-[10px] text-[#52665A] block mt-0.5">
                  {isFreeSiteVisit ? `≤ ${freeRadius} km: FREE Visit` : `> ${freeRadius} km: ${siteVisitCharge > 0 ? `+${formatCurrency(siteVisitCharge, currencySymbol)}` : 'As quoted'}`}
                </span>
              </div>
            </div>
          </div>

          {/* Photo upload & notes */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-2xl bg-white border border-[#D8E2DB] p-4">
              <ImageUploader
                folder="booking_photos"
                images={photoUrls}
                onChange={setPhotoUrls}
                maxImages={4}
                label="Upload Garden / Lawn Photos (Optional)"
              />
            </div>

            <div className="rounded-2xl bg-white border border-[#D8E2DB] p-4 space-y-3">
              <label className="block text-xs font-bold uppercase tracking-wider text-[#174D35]">
                Notes & Payment Preference
              </label>
              <textarea
                rows={3}
                placeholder="Approximate lawn area (sq. ft.), gate instructions, or special care notes..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full rounded-xl border border-[#D8E2DB] px-3 py-2 text-sm outline-none focus:border-[#258653]"
              />
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className="w-full rounded-xl border border-[#D8E2DB] px-3 py-2 text-xs font-medium text-[#174D35] outline-none"
              >
                <option>Pay After Service (UPI / Cash)</option>
                <option>Cashfree Online (UPI / Card / NetBanking)</option>
                <option>Bank Transfer / Corporate Invoice</option>
              </select>
              <label className="flex items-start gap-2.5 text-xs text-[#2E4C3B] cursor-pointer">
                <input
                  type="checkbox"
                  checked={requestQuotation}
                  onChange={(e) => setRequestQuotation(e.target.checked)}
                  className="mt-0.5 accent-[#174D35]"
                />
                <span>
                  <span className="font-semibold text-[#174D35]">Request Custom Quotation First</span> — Ideal for large landscaping, green walls, or full lawn projects.
                </span>
              </label>
            </div>
          </div>

          {/* Transparent Cost Summary */}
          <div className="rounded-2xl bg-gradient-to-br from-[#174D35] to-[#258653] text-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1 text-xs sm:text-sm">
              <p className="font-bold text-base flex items-center gap-2">
                {requestQuotation ? <FileText className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />}
                {requestQuotation ? 'Custom Quotation Requested' : 'Estimated Service Total'}
              </p>
              {!requestQuotation && (
                <p className="text-[#DDF2E2] text-xs">
                  Base: {formatCurrency(priceCalc.serviceBase, currencySymbol)}
                  {priceCalc.frequencyMultiplier > 1 ? ` × ${priceCalc.frequencyMultiplier} visits` : ''}
                  {priceCalc.discountPercent > 0 ? ` (−${priceCalc.discountPercent}% plan savings)` : ''}
                  {isFreeSiteVisit ? ' · Site Visit: FREE' : ` · Inspection: ${formatCurrency(siteVisitCharge, currencySymbol)}`}
                </p>
              )}
              <p className="text-xs text-[#DDF2E2]/90">
                No advance charge required — final bill issued after inspection or completion.
              </p>
            </div>

            <div className="flex items-center gap-4 shrink-0">
              {!requestQuotation && (
                <div className="text-right">
                  <p className="text-[10px] uppercase tracking-wider text-[#DDF2E2]">Estimate</p>
                  <p className="text-2xl font-bold tabular-nums">
                    {formatCurrency(priceCalc.totalEstimate, currencySymbol)}
                  </p>
                </div>
              )}
              <button
                type="submit"
                disabled={submitting || !user}
                className="px-6 py-3 rounded-xl bg-white text-[#174D35] font-bold text-sm hover:bg-[#DDF2E2] transition-colors cursor-pointer disabled:opacity-50 inline-flex items-center gap-2"
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                {requestQuotation ? 'Request Quote' : 'Confirm Booking'}
              </button>
            </div>
          </div>
        </form>
      </motion.div>
    </div>
  );
}
