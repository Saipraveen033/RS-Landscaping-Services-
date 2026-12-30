import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  CheckCircle2,
  Clock,
  Loader2,
  LogIn,
  MapPin,
  Minus,
  Plus,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useCustomerProfile } from '../../context/CustomerProfileContext';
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
  doesServiceMatchCategory,
  estimateBookingPrice,
} from '../../types/serviceBooking';
import { createServiceBooking } from '../../lib/serviceBookingService';
import { getAuthErrorMessage } from '../../lib/firebase';
import { detectCurrentAddress } from '../../lib/locationDetect';
import { cn, formatCurrency, todayIsoDate } from '../../lib/utils';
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

const STEPS = [
  { num: 1, label: 'Select Service' },
  { num: 2, label: 'Date & Time' },
  { num: 3, label: 'Confirm Location' },
  { num: 4, label: 'Confirm' },
] as const;

export function ServiceBookingModal({
  initialMode = 'service',
  initialServiceId,
  initialWorkerRole,
  services,
  workers,
  siteVisitSettings,
  currencySymbol = '₹',
  onClose,
  onBooked,
}: ServiceBookingModalProps) {
  const { user, signInWithGoogle } = useAuth();
  const {
    profile,
    extras,
    effectiveName,
    effectivePhone,
    defaultAddress,
    updateProfile,
    saveDefaultAddress,
    rememberBookingPreference,
  } = useCustomerProfile();
  const { notify } = useToast();

  // Merge core services with live CRM updates & custom services
  const mergedCategories = useMemo(() => {
    const matchedIds = new Set<string>();
    const core = CORE_SERVICE_CATEGORIES.map((cat) => {
      const liveMatch = services.find((s) => doesServiceMatchCategory(s.title, cat.id));
      if (!liveMatch) return cat;
      matchedIds.add(liveMatch.id);
      if (liveMatch.enabled === false) return null;
      return {
        ...cat,
        title: liveMatch.title || cat.title,
        startingPrice: liveMatch.startingPrice > 0 ? liveMatch.startingPrice : cat.startingPrice,
        pricingUnit: liveMatch.pricingUnit || cat.pricingUnit,
        imageUrl: liveMatch.imageUrl || cat.imageUrl,
        description: liveMatch.description || cat.description,
        subServices:
          liveMatch.packages && liveMatch.packages.length > 0
            ? liveMatch.packages
            : cat.subServices,
      };
    }).filter((c): c is (typeof CORE_SERVICE_CATEGORIES)[number] => c !== null);

    const custom = services
      .filter((s) => s.enabled !== false && !matchedIds.has(s.id))
      .map((s) => ({
        id: s.id,
        title: s.title,
        shortTitle: s.title,
        tagline: s.description || 'Custom landscaping service',
        description:
          s.description || 'Custom landscaping service by RS Landscaping Services.',
        imageUrl: s.imageUrl || CORE_SERVICE_CATEGORIES[0].imageUrl,
        startingPrice: Number(s.startingPrice) || 0,
        pricingUnit: s.pricingUnit || 'per project',
        subServices: s.packages && s.packages.length > 0 ? s.packages : ['Custom site visit'],
        recommendedWorkerRole: 'Garden Maintenance Pro' as WorkerRole,
        supportsRecurring: true,
        supportsWorkers: false,
      }));

    return [...core, ...custom];
  }, [services]);

  const availableWorkersList = useMemo(() => {
    if (workers.length > 0) return workers.filter((w) => w.available);
    return INITIAL_STARTER_WORKERS.map((w, i) => ({ ...w, id: `starter-worker-${i}` }));
  }, [workers]);

  // Step state: 1 -> Select Service, 2 -> Date & Time, 3 -> Location, 4 -> Confirm
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [mode, setMode] = useState<'service' | 'worker'>(initialMode);
  const [selectedCatId, setSelectedCatId] = useState<string>(
    initialServiceId || extras.preferredServiceId || mergedCategories[0]?.id || 'garden-maintenance'
  );
  const [workerRole, setWorkerRole] = useState<WorkerRole>(
    initialWorkerRole || 'Grass Cutting Worker'
  );
  const [workerCount, setWorkerCount] = useState<number>(1);
  const [durationType, setDurationType] = useState<BookingDuration>(
    initialMode === 'worker' ? 'Half-Day' : 'Package'
  );
  const [frequency, setFrequency] = useState<BookingFrequency>('One-time');
  const [scheduledDate, setScheduledDate] = useState<string>(todayIsoDate());
  const [scheduledTime, setScheduledTime] = useState<string>(
    extras.preferredTimeSlot || BOOKING_TIME_SLOTS[1]
  );

  // Auto-populated from saved profile or quick sign-in (never ask twice!)
  const [customerName, setCustomerName] = useState<string>(effectiveName || '');
  const [customerPhone, setCustomerPhone] = useState<string>(effectivePhone || '');
  const [address, setAddress] = useState<string>(defaultAddress?.address || '');
  const [pincode, setPincode] = useState<string>(defaultAddress?.pincode || '');
  const [areaSummary, setAreaSummary] = useState<string>('');
  const [editingAddress, setEditingAddress] = useState<boolean>(!defaultAddress);
  const [distanceKm, setDistanceKm] = useState<number>(3);
  const [detectingLoc, setDetectingLoc] = useState<boolean>(false);
  const [notes, setNotes] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [signingIn, setSigningIn] = useState<boolean>(false);
  const [confirmedBooking, setConfirmedBooking] = useState<{
    bookingNumber: string;
    serviceTitle: string;
    scheduledDate: string;
    scheduledTime: string;
    address: string;
    estimatedAmount: number;
  } | null>(null);

  // Keep auto-filled fields in sync once profile finishes loading
  useEffect(() => {
    if (!customerName && effectiveName) {
      setCustomerName(effectiveName);
    }
    if (!customerPhone && effectivePhone) {
      setCustomerPhone(effectivePhone);
    }
    if (!address && defaultAddress?.address) {
      setAddress(defaultAddress.address);
      setPincode(defaultAddress.pincode || '');
      setEditingAddress(false);
    }
  }, [effectiveName, effectivePhone, defaultAddress, customerName, customerPhone, address]);

  const activeCategory =
    mergedCategories.find((c) => c.id === selectedCatId) || mergedCategories[0];

  const matchingRoleWorkers = useMemo(
    () => availableWorkersList.filter((w) => w.role === workerRole),
    [availableWorkersList, workerRole]
  );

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

  const freeRadius = siteVisitSettings.freeRadiusKm ?? 5;
  const isFreeSiteVisit = distanceKm <= freeRadius;
  const siteVisitCharge = useMemo(() => {
    if (isFreeSiteVisit) return 0;
    if (siteVisitSettings.chargeRate <= 0) return 0;
    if (siteVisitSettings.chargeMode === 'fixed') return Math.round(siteVisitSettings.chargeRate);
    return Math.round((distanceKm - freeRadius) * siteVisitSettings.chargeRate);
  }, [isFreeSiteVisit, distanceKm, freeRadius, siteVisitSettings.chargeMode, siteVisitSettings.chargeRate]);

  const priceCalc = useMemo(
    () =>
      estimateBookingPrice({
        basePrice: activeCategory.startingPrice,
        bookingType: mode,
        workerCount,
        durationType,
        frequency,
        subServiceCount: 1,
        siteVisitCharge,
        workerRates: roleRate,
      }),
    [activeCategory.startingPrice, mode, workerCount, durationType, frequency, siteVisitCharge, roleRate]
  );

  const handleDetectLocation = async () => {
    setDetectingLoc(true);
    try {
      const detected = await detectCurrentAddress();
      setAddress(detected.formattedAddress);
      if (detected.pincode) setPincode(detected.pincode);
      setDistanceKm(detected.distanceKm);
      const summary = [detected.area, detected.city, detected.district, detected.state, detected.pincode]
        .filter((v, i, arr) => v && arr.indexOf(v) === i)
        .join(', ');
      setAreaSummary(summary);
      setEditingAddress(true);
      notify('Location detected! Please confirm or adjust if needed.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to detect location.', 'error');
    } finally {
      setDetectingLoc(false);
    }
  };

  const handleGoogleLogin = async () => {
    setSigningIn(true);
    try {
      await signInWithGoogle();
      notify('Signed in! Your booking details are ready.', 'success');
    } catch (err) {
      notify(getAuthErrorMessage(err), 'error');
    } finally {
      setSigningIn(false);
    }
  };

  const goNext = () => {
    if (step === 3 && address.trim().length < 5) {
      notify('Please tap "Detect My Location" or enter your address.', 'info');
      return;
    }
    if (step < 4) setStep((s) => (s + 1) as 1 | 2 | 3 | 4);
  };

  const handleConfirmBooking = async () => {
    if (!user) {
      notify('Please sign in once so we can track your booking.', 'info');
      return;
    }
    const cleanName = (customerName || user.displayName || 'Customer').trim();
    const cleanPhone = (customerPhone || '').trim();
    if (cleanPhone.replace(/[^0-9]/g, '').length < 7) {
      notify('Please enter your mobile number once to confirm.', 'error');
      return;
    }
    if (address.trim().length < 5) {
      setStep(3);
      notify('Please confirm your service address.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const effectiveTitle =
        mode === 'worker'
          ? `${workerRole} (${workerCount} ${workerCount > 1 ? 'Professionals' : 'Professional'})`
          : activeCategory.title;

      // Save customer details & default address once for all future bookings
      await saveDefaultAddress({
        label: defaultAddress?.label || 'Home',
        address: address.trim(),
        pincode: pincode.trim() || '500033',
        mapLocationLabel: areaSummary || address.trim(),
      }).catch(() => {});

      if (!profile?.phone || !profile?.displayName) {
        await updateProfile({
          displayName: cleanName,
          phone: cleanPhone,
          email: profile?.email || user.email || '',
          extras: { verifiedPhone: cleanPhone },
        }).catch(() => {});
      }

      rememberBookingPreference(activeCategory.id, scheduledTime);

      const res = await createServiceBooking({
        customerUid: user.uid,
        customerName: cleanName,
        customerPhone: cleanPhone,
        customerEmail: profile?.email || user.email || '',
        bookingType: mode,
        serviceId: mode === 'worker' ? workerRole : activeCategory.id,
        serviceTitle: effectiveTitle,
        selectedSubServices:
          mode === 'service'
            ? activeCategory.subServices.slice(0, 3)
            : [`${durationType} Shift`, frequency],
        workerRole: mode === 'worker' ? workerRole : activeCategory.recommendedWorkerRole,
        workerCount,
        durationType,
        frequency,
        scheduledDate,
        scheduledTime,
        address: address.trim(),
        pincode: pincode.trim() || '500033',
        mapLocationLabel: areaSummary || address.trim(),
        distanceKm,
        isFreeSiteVisit,
        siteVisitCharge,
        estimatedAmount: priceCalc.totalEstimate,
        paymentMethod: 'Pay After Service (UPI / Cash)',
        requestQuotation: false,
        photoUrls: [],
        notes: notes.trim(),
      });

      notify(`Confirmed! Booking ID: ${res.bookingNumber}`, 'success');
      setConfirmedBooking({
        bookingNumber: res.bookingNumber,
        serviceTitle: effectiveTitle,
        scheduledDate,
        scheduledTime,
        address: address.trim(),
        estimatedAmount: priceCalc.totalEstimate,
      });
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not complete booking.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const hasSavedContact = Boolean(profile?.displayName && profile?.phone);

  if (confirmedBooking) {
    return (
      <div className="fixed inset-0 z-[80] bg-[#F8FAF7] flex flex-col overflow-y-auto scroll-y-touch safe-bottom">
        {/* Top bar */}
        <div className="sticky top-0 z-10 px-5 sm:px-8 py-4 bg-white/90 backdrop-blur-md border-b border-[#E3EBE5] flex items-center justify-between gap-3 shrink-0">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#258653] tabular-nums">
              Booking ID: {confirmedBooking.bookingNumber}
            </p>
            <h2 className="text-lg sm:text-xl font-bold text-[#174D35]">
              Booking Confirmed
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onBooked(confirmedBooking.bookingNumber)}
            aria-label="Close confirmation"
            className="w-10 h-10 rounded-xl bg-[#F5F8F4] hover:bg-[#DDF2E2] text-[#174D35] flex items-center justify-center cursor-pointer transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Full-screen spacious stage */}
        <div className="flex-1 w-full max-w-5xl mx-auto px-5 sm:px-8 py-6 sm:py-10 flex items-center justify-center">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, ease: 'easeOut' }}
            className="w-full grid grid-cols-1 md:grid-cols-[1.05fr_0.95fr] gap-6 sm:gap-10 items-center"
          >
            {/* Large, crystal-clear animation hero */}
            <motion.div
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ type: 'spring', stiffness: 220, damping: 22 }}
              className="w-full rounded-3xl overflow-hidden bg-white border border-[#DCE7DE] shadow-xl flex items-center justify-center p-2 sm:p-4"
            >
              <img
                src="/assets/aistudio/From_Booking_to_Beautiful_Garden-gif_animation_after_the_booking_of_the_grass_cutting_84da055d.gif"
                alt="Booking Confirmed animation"
                className="w-full max-w-[460px] max-h-[60dvh] md:max-h-[72dvh] h-auto object-contain rounded-2xl block mx-auto"
              />
            </motion.div>

            {/* Clear confirmation summary & actions */}
            <div className="space-y-6 text-center md:text-left">
              <div className="space-y-2.5">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#DDF2E2] text-[#174D35] text-xs font-bold">
                  <CheckCircle2 className="w-4 h-4 text-[#258653]" />
                  Confirmed Successfully
                </span>
                <h3 className="text-2xl sm:text-4xl font-bold text-[#174D35] tracking-tight leading-tight">
                  We&rsquo;re on our way to a greener space!
                </h3>
                <p className="text-sm sm:text-base text-[#52665A] leading-relaxed">
                  Your request is confirmed. Our RS Landscaping team will assign a professional shortly and keep you updated.
                </p>
              </div>

              <div className="bg-white rounded-2xl border border-[#D8E2DB] shadow-sm p-5 text-left text-sm space-y-3">
                <div className="flex justify-between gap-4 pb-2.5 border-b border-[#EDF3EE]">
                  <span className="text-[#52665A]">Booking ID</span>
                  <span className="font-bold text-[#258653] tabular-nums">
                    {confirmedBooking.bookingNumber}
                  </span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-[#52665A]">Service</span>
                  <span className="font-bold text-[#174D35] text-right">
                    {confirmedBooking.serviceTitle}
                  </span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-[#52665A]">Date &amp; Time</span>
                  <span className="font-semibold text-[#174D35] text-right">
                    {confirmedBooking.scheduledDate} · {confirmedBooking.scheduledTime}
                  </span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-[#52665A] shrink-0">Location</span>
                  <span className="font-semibold text-[#174D35] text-right line-clamp-2 max-w-[65%]">
                    {confirmedBooking.address}
                  </span>
                </div>
                <div className="flex justify-between gap-4 pt-3 border-t border-[#EDF3EE]">
                  <span className="font-bold text-[#174D35]">Estimated Total</span>
                  <span className="text-lg font-bold text-[#258653] tabular-nums">
                    {formatCurrency(confirmedBooking.estimatedAmount, currencySymbol)}
                  </span>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-3">
                <button
                  type="button"
                  onClick={() => onBooked(confirmedBooking.bookingNumber)}
                  className="flex-1 py-3.5 px-6 rounded-2xl bg-[#174D35] text-white text-sm font-bold hover:bg-[#258653] transition-colors cursor-pointer shadow-lg"
                >
                  Track My Booking
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="py-3.5 px-6 rounded-2xl border border-[#D8E2DB] bg-white text-[#174D35] text-sm font-semibold hover:bg-[#F5F8F4] transition-colors cursor-pointer"
                >
                  Back to Home
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center p-0 sm:p-4">
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.14 }}
        onClick={onClose}
        className="absolute inset-0 bg-[#0C2218]/60 backdrop-blur-sm"
      />
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.18, ease: 'easeOut' }}
        className="relative z-10 w-full max-w-3xl max-h-[92dvh] bg-[#F5F8F4] rounded-t-3xl sm:rounded-3xl border border-white/85 shadow-2xl flex flex-col overflow-hidden safe-bottom"
      >
        {/* Top bar */}
        <div className="px-5 py-4 bg-white border-b border-[#E3EBE5] flex items-center justify-between gap-3 shrink-0">
          <div>
            <h2 className="text-lg font-bold text-[#174D35]">Book in 1 Minute</h2>
            <p className="text-xs text-[#52665A]">
              Step {step} of 4 — {STEPS[step - 1].label}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close booking"
            className="w-9 h-9 rounded-xl bg-[#F5F8F4] hover:bg-[#DDF2E2] text-[#174D35] flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Simple Progress Dots */}
        <div className="px-5 pt-3 pb-2 bg-white border-b border-[#EDF3EE] shrink-0">
          <div className="grid grid-cols-4 gap-2">
            {STEPS.map((s) => (
              <button
                key={s.num}
                type="button"
                onClick={() => {
                  if (s.num < step || (s.num === 4 && address.trim().length >= 5)) {
                    setStep(s.num as 1 | 2 | 3 | 4);
                  }
                }}
                className="text-left space-y-1 cursor-pointer"
              >
                <div
                  className={cn(
                    'h-1.5 rounded-full transition-colors',
                    s.num <= step ? 'bg-[#174D35]' : 'bg-[#DDF2E2]'
                  )}
                />
                <p
                  className={cn(
                    'text-[10px] font-semibold truncate',
                    s.num === step ? 'text-[#174D35]' : 'text-[#6B7F72]'
                  )}
                >
                  {s.num}. {s.label}
                </p>
              </button>
            ))}
          </div>
        </div>

        {/* Step Content */}
        <div className="flex-1 overflow-y-auto scroll-y-touch p-5 space-y-4">
          {step === 1 && (
            <div className="space-y-4">
              <div className="inline-flex p-1 rounded-xl bg-white border border-[#D8E2DB]">
                <button
                  type="button"
                  onClick={() => {
                    setMode('service');
                    setDurationType('Package');
                  }}
                  className={cn(
                    'px-4 py-2 rounded-lg text-xs font-bold cursor-pointer transition-colors',
                    mode === 'service' ? 'bg-[#174D35] text-white' : 'text-[#52665A]'
                  )}
                >
                  Landscaping Service
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('worker');
                    setDurationType('Half-Day');
                  }}
                  className={cn(
                    'px-4 py-2 rounded-lg text-xs font-bold cursor-pointer transition-colors inline-flex items-center gap-1.5',
                    mode === 'worker' ? 'bg-[#174D35] text-white' : 'text-[#52665A]'
                  )}
                >
                  <Users className="w-3.5 h-3.5" /> Hire Professionals
                </button>
              </div>

              {mode === 'service' ? (
                <div className="grid grid-cols-2 gap-3">
                  {mergedCategories.map((cat) => {
                    const active = selectedCatId === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setSelectedCatId(cat.id)}
                        className={cn(
                          'rounded-2xl overflow-hidden text-left border-2 transition-all bg-white cursor-pointer flex flex-col',
                          active
                            ? 'border-[#174D35] ring-2 ring-[#174D35]/15'
                            : 'border-[#E3EBE5] hover:border-[#72B879]'
                        )}
                      >
                        <div className="aspect-[16/10] w-full overflow-hidden bg-[#EDF3EE] relative">
                          <MediaImage
                            src={cat.imageUrl}
                            alt={cat.title}
                            className="w-full h-full object-cover"
                          />
                          {active && (
                            <span className="absolute top-2 right-2 w-6 h-6 rounded-full bg-[#174D35] text-white flex items-center justify-center shadow">
                              <CheckCircle2 className="w-4 h-4" />
                            </span>
                          )}
                        </div>
                        <div className="p-3 space-y-1 flex-1 flex flex-col justify-between">
                          <div>
                            <p className="text-xs sm:text-sm font-bold text-[#174D35] leading-snug">
                              {cat.title}
                            </p>
                            <p className="text-[11px] text-[#52665A] line-clamp-2 mt-0.5">
                              {cat.tagline || cat.description}
                            </p>
                          </div>
                          <p className="text-xs font-bold text-[#258653] tabular-nums pt-1">
                            From {formatCurrency(cat.startingPrice, currencySymbol)}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {WORKER_ROLES.map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setWorkerRole(r)}
                        className={cn(
                          'px-4 py-3 rounded-xl text-left text-sm font-semibold border transition-colors cursor-pointer flex items-center justify-between',
                          workerRole === r
                            ? 'bg-[#174D35] text-white border-[#174D35]'
                            : 'bg-white text-[#174D35] border-[#D8E2DB] hover:border-[#72B879]'
                        )}
                      >
                        <span>{r}</span>
                        {workerRole === r && <CheckCircle2 className="w-4 h-4" />}
                      </button>
                    ))}
                  </div>
                  <div className="bg-white rounded-2xl border border-[#D8E2DB] p-4 flex items-center justify-between gap-4">
                    <div>
                      <p className="text-sm font-bold text-[#174D35]">How many professionals?</p>
                      <p className="text-xs text-[#52665A]">
                        {formatCurrency(roleRate.halfDayRate, currencySymbol)} half-day ·{' '}
                        {formatCurrency(roleRate.fullDayRate, currencySymbol)} full-day
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => setWorkerCount((c) => Math.max(1, c - 1))}
                        className="w-9 h-9 rounded-xl bg-[#EDF3EE] text-[#174D35] flex items-center justify-center cursor-pointer"
                      >
                        <Minus className="w-4 h-4" />
                      </button>
                      <span className="text-lg font-bold text-[#174D35] w-6 text-center tabular-nums">
                        {workerCount}
                      </span>
                      <button
                        type="button"
                        onClick={() => setWorkerCount((c) => Math.min(10, c + 1))}
                        className="w-9 h-9 rounded-xl bg-[#174D35] text-white flex items-center justify-center cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {step === 2 && (
            <div className="space-y-5">
              <div className="bg-white rounded-2xl border border-[#D8E2DB] p-4 space-y-2">
                <label className="text-sm font-bold text-[#174D35] flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-[#258653]" /> Choose Service Date
                </label>
                <input
                  type="date"
                  min={todayIsoDate()}
                  value={scheduledDate}
                  onChange={(e) => setScheduledDate(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl border border-[#D8E2DB] bg-[#F5F8F4] text-sm font-semibold text-[#174D35] outline-none focus:border-[#174D35]"
                />
              </div>

              <div className="bg-white rounded-2xl border border-[#D8E2DB] p-4 space-y-3">
                <p className="text-sm font-bold text-[#174D35] flex items-center gap-2">
                  <Clock className="w-4 h-4 text-[#258653]" /> Select Time Slot
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {BOOKING_TIME_SLOTS.map((slot) => (
                    <button
                      key={slot}
                      type="button"
                      onClick={() => setScheduledTime(slot)}
                      className={cn(
                        'py-3 px-4 rounded-xl text-sm font-semibold border transition-colors cursor-pointer',
                        scheduledTime === slot
                          ? 'bg-[#174D35] text-white border-[#174D35]'
                          : 'bg-[#F5F8F4] text-[#174D35] border-[#D8E2DB] hover:border-[#72B879]'
                      )}
                    >
                      {slot}
                    </button>
                  ))}
                </div>
              </div>

              {mode === 'worker' && (
                <div className="bg-white rounded-2xl border border-[#D8E2DB] p-4 space-y-2">
                  <p className="text-sm font-bold text-[#174D35]">Shift Duration</p>
                  <div className="grid grid-cols-3 gap-2">
                    {BOOKING_DURATIONS.filter((d) => d !== 'Package').map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => setDurationType(d)}
                        className={cn(
                          'py-2.5 rounded-xl text-xs font-bold border cursor-pointer',
                          durationType === d
                            ? 'bg-[#174D35] text-white border-[#174D35]'
                            : 'bg-[#F5F8F4] text-[#174D35] border-[#D8E2DB]'
                        )}
                      >
                        {d}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="bg-white rounded-2xl border border-[#D8E2DB] p-4 space-y-2">
                <p className="text-sm font-bold text-[#174D35]">How Often?</p>
                <div className="grid grid-cols-3 gap-2">
                  {BOOKING_FREQUENCIES.map((freq) => (
                    <button
                      key={freq}
                      type="button"
                      onClick={() => setFrequency(freq)}
                      className={cn(
                        'py-2.5 px-2 rounded-xl text-xs font-bold border cursor-pointer',
                        frequency === freq
                          ? 'bg-[#174D35] text-white border-[#174D35]'
                          : 'bg-[#F5F8F4] text-[#174D35] border-[#D8E2DB]'
                      )}
                    >
                      {freq}
                      {freq === 'Weekly' ? ' (-10%)' : freq === 'Monthly' ? ' (-15%)' : ''}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <button
                type="button"
                disabled={detectingLoc}
                onClick={() => void handleDetectLocation()}
                className="w-full py-4 px-5 rounded-2xl bg-[#174D35] text-white text-sm font-bold hover:bg-[#258653] disabled:opacity-60 flex items-center justify-center gap-2 shadow-md cursor-pointer"
              >
                {detectingLoc ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <MapPin className="w-5 h-5" />
                )}
                {detectingLoc ? 'Detecting Your Location…' : 'Detect My Location'}
              </button>

              {defaultAddress && !editingAddress ? (
                <div className="bg-white rounded-2xl border-2 border-[#72B879] p-4 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-[#258653]">
                        Saved Default Address
                      </p>
                      <p className="text-sm font-semibold text-[#174D35] mt-1 leading-relaxed">
                        {address}
                      </p>
                      {pincode && (
                        <p className="text-xs text-[#52665A] mt-0.5">PIN: {pincode}</p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setEditingAddress(true)}
                      className="text-xs font-bold text-[#174D35] underline shrink-0 cursor-pointer"
                    >
                      Change
                    </button>
                  </div>
                </div>
              ) : (
                <div className="bg-white rounded-2xl border border-[#D8E2DB] p-4 space-y-3">
                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-[#174D35]">
                      Complete Service Address *
                    </span>
                    <textarea
                      rows={3}
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="House/Flat no., street, landmark, area, city, state"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#D8E2DB] bg-[#F5F8F4] text-sm outline-none focus:border-[#174D35]"
                    />
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    <label className="block space-y-1">
                      <span className="text-xs font-semibold text-[#174D35]">PIN Code</span>
                      <input
                        value={pincode}
                        onChange={(e) => setPincode(e.target.value)}
                        placeholder="500033"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[#D8E2DB] bg-[#F5F8F4] text-sm outline-none focus:border-[#174D35]"
                      />
                    </label>
                    <div className="flex items-end">
                      <div className="w-full px-3 py-2.5 rounded-xl bg-[#DDF2E2]/70 text-[11px] font-semibold text-[#174D35]">
                        {isFreeSiteVisit
                          ? `FREE visit (within ${freeRadius} km)`
                          : `${distanceKm} km away · +${formatCurrency(siteVisitCharge, currencySymbol)}`}
                      </div>
                    </div>
                  </div>
                  {areaSummary && (
                    <p className="text-[11px] text-[#258653] font-medium">
                      Detected area: {areaSummary}
                    </p>
                  )}
                </div>
              )}

              {profile?.savedAddresses && profile.savedAddresses.length > 1 && (
                <div className="space-y-1.5">
                  <p className="text-xs font-semibold text-[#52665A]">Other Saved Addresses</p>
                  <div className="flex flex-wrap gap-2">
                    {profile.savedAddresses.map((addr, idx) => (
                      <button
                        key={`${addr.label}-${idx}`}
                        type="button"
                        onClick={() => {
                          setAddress(addr.address);
                          setPincode(addr.pincode);
                          setEditingAddress(false);
                        }}
                        className="px-3 py-1.5 rounded-xl bg-white border border-[#D8E2DB] text-xs font-semibold text-[#174D35] hover:border-[#72B879] cursor-pointer"
                      >
                        {addr.label} · {addr.pincode}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#52665A]">
                  Quick note for our team (optional)
                </span>
                <input
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Gate code, lawn size, pet inside..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#D8E2DB] bg-white text-sm outline-none focus:border-[#174D35]"
                />
              </label>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-4">
              {!user && (
                <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="text-xs text-amber-900">
                    <p className="font-bold">Sign in once to confirm & track live</p>
                    <p className="mt-0.5">We remember your details for every future booking.</p>
                  </div>
                  <button
                    type="button"
                    disabled={signingIn}
                    onClick={() => void handleGoogleLogin()}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#174D35] text-white text-xs font-bold hover:bg-[#258653] cursor-pointer shrink-0"
                  >
                    {signingIn ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <LogIn className="w-4 h-4" />
                    )}
                    Continue with Google
                  </button>
                </div>
              )}

              <div className="bg-white rounded-2xl border border-[#D8E2DB] p-5 space-y-3 text-sm">
                <div className="flex justify-between gap-3 pb-3 border-b border-[#EDF3EE]">
                  <span className="text-[#52665A]">Service</span>
                  <span className="font-bold text-[#174D35] text-right">
                    {mode === 'worker'
                      ? `${workerRole} × ${workerCount}`
                      : activeCategory.title}
                  </span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-[#52665A]">Customer</span>
                  <span className="font-semibold text-[#174D35] text-right">
                    {customerName || user?.displayName || 'Customer'}
                  </span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-[#52665A]">Mobile</span>
                  <span className="font-semibold text-[#174D35] text-right tabular-nums">
                    {customerPhone || 'Add below'}
                  </span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-[#52665A]">Date & Time</span>
                  <span className="font-semibold text-[#174D35] text-right">
                    {scheduledDate} · {scheduledTime}
                  </span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-[#52665A] shrink-0">Address</span>
                  <span className="font-semibold text-[#174D35] text-right text-xs max-w-[65%]">
                    {address}
                  </span>
                </div>
                <div className="flex justify-between gap-3 pt-3 border-t border-[#EDF3EE]">
                  <span className="font-bold text-[#174D35]">Estimated Charge</span>
                  <span className="text-lg font-bold text-[#258653] tabular-nums">
                    {formatCurrency(priceCalc.totalEstimate, currencySymbol)}
                  </span>
                </div>
                <p className="text-[11px] text-[#6B7F72]">
                  Pay after service completion (UPI / Cash). No advance required.
                </p>
              </div>

              {/* Ask for name/phone ONLY if not already saved in profile */}
              {(!hasSavedContact || !customerPhone) && (
                <div className="bg-white rounded-2xl border border-[#72B879] p-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {!profile?.displayName && (
                    <label className="block space-y-1">
                      <span className="text-xs font-semibold text-[#174D35]">Full Name *</span>
                      <input
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        placeholder="Your full name"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[#D8E2DB] bg-[#F5F8F4] text-sm outline-none"
                      />
                    </label>
                  )}
                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-[#174D35]">Mobile Number *</span>
                    <input
                      type="tel"
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="+91 98765 43210"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#D8E2DB] bg-[#F5F8F4] text-sm outline-none"
                    />
                  </label>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Sticky Footer Controls */}
        <div className="px-5 py-4 bg-white border-t border-[#E3EBE5] flex items-center justify-between gap-3 shrink-0">
          {step > 1 ? (
            <button
              type="button"
              onClick={() => setStep((s) => (s - 1) as 1 | 2 | 3 | 4)}
              className="inline-flex items-center gap-1.5 px-4 py-3 rounded-xl border border-[#D8E2DB] text-[#174D35] text-sm font-semibold hover:bg-[#F5F8F4] cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" /> Back
            </button>
          ) : (
            <div className="text-xs text-[#52665A] tabular-nums">
              Est. <strong className="text-[#174D35]">{formatCurrency(priceCalc.totalEstimate, currencySymbol)}</strong>
            </div>
          )}

          {step < 4 ? (
            <button
              type="button"
              onClick={goNext}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#174D35] text-white text-sm font-bold hover:bg-[#258653] cursor-pointer ml-auto"
            >
              Continue <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              disabled={submitting || !user}
              onClick={() => void handleConfirmBooking()}
              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-8 py-3.5 rounded-xl bg-[#174D35] text-white text-sm font-bold hover:bg-[#258653] disabled:opacity-50 cursor-pointer shadow-lg ml-auto"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              CONFIRM BOOKING
            </button>
          )}
        </div>
      </motion.div>
    </div>
  );
}
