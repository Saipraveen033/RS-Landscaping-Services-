import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Bell,
  CalendarCheck,
  CreditCard,
  Download,
  Image as ImageIcon,
  Loader2,
  LogIn,
  LogOut,
  MapPin,
  MessageCircle,
  Phone,
  Plus,
  RefreshCw,
  Star,
  Trash2,
  UserPlus,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { SiteContent } from '../../types/crm';
import {
  AppNotification,
  SavedAddress,
  ServiceBooking,
  ServiceReview,
} from '../../types/serviceBooking';
import {
  cancelCustomerBooking,
  fetchCustomerProfile,
  fetchCustomerServiceBookings,
  fetchServiceReviews,
  fetchUserNotifications,
  markNotificationRead,
  saveCustomerProfile,
  submitServiceReview,
} from '../../lib/serviceBookingService';
import { downloadServiceBookingReceipt } from '../../lib/serviceInvoicePdf';
import { buildWhatsAppUrl, cn, formatCurrency } from '../../lib/utils';
import { MediaImage } from '../MediaImage';
import { useToast } from '../Toast';
import { BookingStatusTracker } from '../booking/BookingStatusTracker';

interface CustomerDashboardProps {
  content: SiteContent;
  onBackHome: () => void;
  onOpenBooking: (mode?: 'service' | 'worker') => void;
  onOpenStore: () => void;
}

type DashTab = 'bookings' | 'payments' | 'addresses' | 'photos' | 'reviews' | 'notifications' | 'support';

export function CustomerDashboard({
  content,
  onBackHome,
  onOpenBooking,
  onOpenStore,
}: CustomerDashboardProps) {
  const { user, authReady, signInWithGoogle, signInWithEmail, registerWithEmail, logout } = useAuth();
  const { notify } = useToast();
  const currency = content.currencySymbol || '₹';

  const [tab, setTab] = useState<DashTab>('bookings');
  const [bookingFilter, setBookingFilter] = useState<'all' | 'upcoming' | 'completed'>('all');
  const [loading, setLoading] = useState(false);

  const [bookings, setBookings] = useState<ServiceBooking[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [reviews, setReviews] = useState<ServiceReview[]>([]);
  const [savedAddresses, setSavedAddresses] = useState<SavedAddress[]>([]);
  const [profilePhone, setProfilePhone] = useState('');

  // Auth form state
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [authName, setAuthName] = useState('');
  const [authEmail, setAuthEmail] = useState('');
  const [authPass, setAuthPass] = useState('');
  const [authBusy, setAuthBusy] = useState(false);

  // Add address state
  const [newAddrLabel, setNewAddrLabel] = useState('Home');
  const [newAddrText, setNewAddrText] = useState('');
  const [newAddrPin, setNewAddrPin] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  // Review modal state
  const [reviewTarget, setReviewTarget] = useState<ServiceBooking | null>(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  const loadCustomerData = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const [bk, notifs, allRev, prof] = await Promise.all([
        fetchCustomerServiceBookings(user.uid).catch(() => [] as ServiceBooking[]),
        fetchUserNotifications(user.uid).catch(() => [] as AppNotification[]),
        fetchServiceReviews(true).catch(() => [] as ServiceReview[]),
        fetchCustomerProfile(user.uid).catch(() => null),
      ]);
      setBookings(bk);
      setNotifications(notifs);
      setReviews(allRev.filter((r) => r.customerUid === user.uid));
      if (prof) {
        setSavedAddresses(prof.savedAddresses || []);
        setProfilePhone(prof.phone || '');
      }
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void loadCustomerData();
  }, [loadCustomerData]);

  const unreadCount = useMemo(() => notifications.filter((n) => !n.read).length, [notifications]);

  const filteredBookings = useMemo(() => {
    if (bookingFilter === 'upcoming') {
      return bookings.filter(
        (b) => !['Work Completed', 'Payment Completed', 'Cancelled'].includes(b.status)
      );
    }
    if (bookingFilter === 'completed') {
      return bookings.filter((b) =>
        ['Work Completed', 'Payment Completed', 'Cancelled'].includes(b.status)
      );
    }
    return bookings;
  }, [bookings, bookingFilter]);

  const allPhotos = useMemo(() => {
    return bookings.flatMap((b) =>
      (b.photoUrls || []).map((url) => ({
        url,
        bookingNumber: b.bookingNumber,
        serviceTitle: b.serviceTitle,
        date: b.scheduledDate,
      }))
    );
  }, [bookings]);

  const reviewedBookingIds = useMemo(() => new Set(reviews.map((r) => r.bookingId)), [reviews]);

  const handleGoogleSignIn = async () => {
    setAuthBusy(true);
    try {
      await signInWithGoogle();
      notify('Welcome to RS Landscaping!', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Google sign-in failed.', 'error');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthBusy(true);
    try {
      if (authMode === 'register') {
        await registerWithEmail(authName, authEmail, authPass);
        notify('Account created! Welcome to RS Landscaping.', 'success');
      } else {
        await signInWithEmail(authEmail, authPass);
        notify('Signed in successfully.', 'success');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Authentication failed.';
      notify(
        msg.includes('operation-not-allowed')
          ? 'Email/password sign-in is disabled in Firebase Console. Please use Google Sign-In.'
          : msg,
        'error'
      );
    } finally {
      setAuthBusy(false);
    }
  };

  const handleCancel = async (b: ServiceBooking) => {
    try {
      await cancelCustomerBooking(b, 'Cancelled by customer from dashboard.');
      notify(`Booking ${b.bookingNumber} cancelled.`, 'info');
      await loadCustomerData();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not cancel booking.', 'error');
    }
  };

  const handleMarkRead = async (n: AppNotification) => {
    if (n.read) return;
    try {
      await markNotificationRead(n.id);
      setNotifications((prev) => prev.map((x) => (x.id === n.id ? { ...x, read: true } : x)));
    } catch {
      // ignore
    }
  };

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || newAddrText.trim().length < 5) return;
    setSavingProfile(true);
    try {
      const next: SavedAddress[] = [
        ...savedAddresses.slice(0, 5),
        {
          label: newAddrLabel.trim() || 'Home',
          address: newAddrText.trim(),
          pincode: newAddrPin.trim() || '500033',
          mapLocationLabel: newAddrText.trim(),
        },
      ];
      await saveCustomerProfile({
        uid: user.uid,
        displayName: user.displayName || 'Customer',
        email: user.email || '',
        phone: profilePhone,
        savedAddresses: next,
      });
      setSavedAddresses(next);
      setNewAddrText('');
      setNewAddrPin('');
      notify('Address saved.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not save address.', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleRemoveAddress = async (idx: number) => {
    if (!user) return;
    const next = savedAddresses.filter((_, i) => i !== idx);
    try {
      await saveCustomerProfile({
        uid: user.uid,
        displayName: user.displayName || 'Customer',
        email: user.email || '',
        phone: profilePhone,
        savedAddresses: next,
      });
      setSavedAddresses(next);
      notify('Address removed.', 'info');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not remove address.', 'error');
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewTarget) return;
    setSubmittingReview(true);
    try {
      await submitServiceReview({
        booking: reviewTarget,
        rating: reviewRating,
        comment: reviewComment,
      });
      notify('Thank you for your review!', 'success');
      setReviewTarget(null);
      setReviewComment('');
      setReviewRating(5);
      await loadCustomerData();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not submit review.', 'error');
    } finally {
      setSubmittingReview(false);
    }
  };

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F5F8F4]">
        <Loader2 className="w-7 h-7 animate-spin text-[#174D35]" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-[#F5F8F4] px-4 py-10 flex items-center justify-center">
        <div className="w-full max-w-md glass-panel-strong p-6 sm:p-8 space-y-6">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={onBackHome}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#174D35] hover:text-[#258653] cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" /> Back to Home
            </button>
            <span className="text-[11px] font-semibold text-[#258653]">Customer Portal</span>
          </div>

          <div>
            <h1 className="text-2xl font-bold text-[#174D35]">
              {authMode === 'login' ? 'Welcome Back' : 'Create Account'}
            </h1>
            <p className="text-sm text-[#52665A] mt-1">
              Manage your gardening bookings, live worker tracking, payments, receipts, and saved addresses.
            </p>
          </div>

          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={authBusy}
            className="w-full py-3 rounded-xl bg-[#174D35] text-white font-semibold text-sm hover:bg-[#258653] transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            {authBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <LogIn className="w-4 h-4" />}
            Continue with Google
          </button>

          <div className="relative text-center">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-[#D8E2DB]" />
            </div>
            <span className="relative bg-white/90 px-3 text-[11px] font-medium text-[#6B7F72]">
              or use email
            </span>
          </div>

          <form onSubmit={handleEmailAuth} className="space-y-3">
            {authMode === 'register' && (
              <input
                type="text"
                required
                placeholder="Full Name"
                value={authName}
                onChange={(e) => setAuthName(e.target.value)}
                className="w-full rounded-xl border border-[#D8E2DB] bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#258653]"
              />
            )}
            <input
              type="email"
              required
              placeholder="Email Address"
              value={authEmail}
              onChange={(e) => setAuthEmail(e.target.value)}
              className="w-full rounded-xl border border-[#D8E2DB] bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#258653]"
            />
            <input
              type="password"
              required
              minLength={6}
              placeholder="Password (min 6 chars)"
              value={authPass}
              onChange={(e) => setAuthPass(e.target.value)}
              className="w-full rounded-xl border border-[#D8E2DB] bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#258653]"
            />
            <button
              type="submit"
              disabled={authBusy}
              className="w-full py-2.5 rounded-xl border border-[#174D35] text-[#174D35] font-semibold text-sm hover:bg-[#DDF2E2]/60 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              {authMode === 'register' ? <UserPlus className="w-4 h-4" /> : <LogIn className="w-4 h-4" />}
              {authMode === 'register' ? 'Register Account' : 'Sign In'}
            </button>
          </form>

          <p className="text-center text-xs text-[#52665A]">
            {authMode === 'login' ? 'New to RS Landscaping?' : 'Already have an account?'}{' '}
            <button
              type="button"
              onClick={() => setAuthMode((m) => (m === 'login' ? 'register' : 'login'))}
              className="font-bold text-[#174D35] underline cursor-pointer"
            >
              {authMode === 'login' ? 'Create an account' : 'Sign in'}
            </button>
          </p>
        </div>
      </div>
    );
  }

  const tabs: { id: DashTab; label: string; icon: React.ComponentType<{ className?: string }>; badge?: number }[] = [
    { id: 'bookings', label: 'My Bookings', icon: CalendarCheck, badge: bookings.length || undefined },
    { id: 'notifications', label: 'Notifications', icon: Bell, badge: unreadCount || undefined },
    { id: 'payments', label: 'Payments & Receipts', icon: CreditCard },
    { id: 'addresses', label: 'Saved Addresses', icon: MapPin },
    { id: 'photos', label: 'Garden Photos', icon: ImageIcon },
    { id: 'reviews', label: 'My Reviews', icon: Star },
    { id: 'support', label: 'Support', icon: MessageCircle },
  ];

  return (
    <div className="min-h-screen bg-[#F5F8F4] pb-16">
      {/* Header */}
      <header className="sticky top-0 z-30 glass-nav px-4 sm:px-8 py-3.5">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onBackHome}
              className="w-9 h-9 rounded-xl bg-white border border-[#D8E2DB] flex items-center justify-center text-[#174D35] cursor-pointer shrink-0"
              aria-label="Back to home"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-bold text-[#174D35] truncate">
                My RS Landscaping Account
              </h1>
              <p className="text-xs text-[#52665A] truncate">
                {user.displayName || user.email}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onOpenBooking('service')}
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#174D35] text-white text-xs font-semibold hover:bg-[#258653] cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> New Booking
            </button>
            <button
              type="button"
              onClick={() => void loadCustomerData()}
              className="w-9 h-9 rounded-xl bg-white border border-[#D8E2DB] flex items-center justify-center text-[#174D35] cursor-pointer"
              aria-label="Refresh dashboard"
            >
              <RefreshCw className={cn('w-4 h-4', loading && 'animate-spin')} />
            </button>
            <button
              type="button"
              onClick={() => {
                void logout();
                onBackHome();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-[#D8E2DB] text-xs font-semibold text-[#174D35] cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      <div className="max-w-6xl mx-auto px-4 sm:px-8 pt-6 space-y-6">
        {/* Summary KPIs */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            { label: 'Total Bookings', value: bookings.length },
            {
              label: 'Upcoming Services',
              value: bookings.filter(
                (b) => !['Work Completed', 'Payment Completed', 'Cancelled'].includes(b.status)
              ).length,
            },
            {
              label: 'Completed Visits',
              value: bookings.filter((b) =>
                ['Work Completed', 'Payment Completed'].includes(b.status)
              ).length,
            },
            { label: 'Unread Updates', value: unreadCount },
          ].map((kpi) => (
            <div key={kpi.label} className="glass-card p-4">
              <p className="text-[11px] font-medium text-[#52665A]">{kpi.label}</p>
              <p className="text-2xl font-bold text-[#174D35] tabular-nums mt-1">{kpi.value}</p>
            </div>
          ))}
        </div>

        {/* Tab Bar */}
        <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
          {tabs.map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={cn(
                  'inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold whitespace-nowrap border transition-colors cursor-pointer shrink-0',
                  active
                    ? 'bg-[#174D35] text-white border-[#174D35]'
                    : 'bg-white/80 text-[#174D35] border-[#D8E2DB] hover:border-[#72B879]'
                )}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
                {t.badge !== undefined && t.badge > 0 && (
                  <span
                    className={cn(
                      'px-1.5 py-0.5 rounded-full text-[10px] font-bold tabular-nums',
                      active ? 'bg-white/25 text-white' : 'bg-[#DDF2E2] text-[#174D35]'
                    )}
                  >
                    {t.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Tab Content */}
        {tab === 'bookings' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex gap-2">
                {(['all', 'upcoming', 'completed'] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setBookingFilter(f)}
                    className={cn(
                      'px-3 py-1.5 rounded-lg text-xs font-semibold capitalize border cursor-pointer',
                      bookingFilter === f
                        ? 'bg-[#258653] text-white border-[#258653]'
                        : 'bg-white text-[#52665A] border-[#D8E2DB]'
                    )}
                  >
                    {f}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => onOpenBooking('worker')}
                className="text-xs font-semibold text-[#174D35] underline cursor-pointer"
              >
                + Book Grass / Garden Workers
              </button>
            </div>

            {filteredBookings.length === 0 ? (
              <div className="glass-panel p-10 text-center space-y-3">
                <CalendarCheck className="w-10 h-10 text-[#72B879] mx-auto" />
                <p className="font-bold text-[#174D35]">No service bookings yet</p>
                <p className="text-xs text-[#52665A] max-w-sm mx-auto">
                  Book lawn grass cutting, garden maintenance, green wall installation, drip irrigation, or pest control in under a minute.
                </p>
                <div className="flex justify-center gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => onOpenBooking('service')}
                    className="px-5 py-2.5 rounded-xl bg-[#174D35] text-white text-xs font-semibold cursor-pointer"
                  >
                    Book a Service
                  </button>
                  <button
                    type="button"
                    onClick={onOpenStore}
                    className="px-5 py-2.5 rounded-xl bg-white border border-[#D8E2DB] text-[#174D35] text-xs font-semibold cursor-pointer"
                  >
                    Shop Plants
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                {filteredBookings.map((b) => (
                  <div key={b.id} className="glass-panel p-5 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-bold text-[#258653] tabular-nums">
                            {b.bookingNumber}
                          </span>
                          <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-[#DDF2E2] text-[#174D35]">
                            {b.frequency} · {b.durationType}
                          </span>
                          <span
                            className={cn(
                              'text-[11px] font-semibold px-2 py-0.5 rounded-md',
                              b.paymentStatus === 'Paid'
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-amber-100 text-amber-800'
                            )}
                          >
                            {b.paymentStatus}
                          </span>
                        </div>
                        <h3 className="text-base font-bold text-[#174D35] mt-1">{b.serviceTitle}</h3>
                        <p className="text-xs text-[#52665A] mt-0.5">
                          {b.scheduledDate} · {b.scheduledTime} · {b.address} ({b.pincode})
                        </p>
                        {b.assignedWorkerNames?.length > 0 && (
                          <p className="text-xs font-semibold text-[#258653] mt-1">
                            Assigned Team: {b.assignedWorkerNames.join(', ')}
                          </p>
                        )}
                      </div>

                      <div className="flex sm:flex-col items-end justify-between gap-2 shrink-0">
                        <p className="text-lg font-bold text-[#174D35] tabular-nums">
                          {b.requestQuotation && (b.finalAmount || b.estimatedAmount) === 0
                            ? 'Custom Quote'
                            : formatCurrency(b.finalAmount || b.estimatedAmount, currency)}
                        </p>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <button
                            type="button"
                            onClick={() => downloadServiceBookingReceipt(b, content)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-[#D8E2DB] text-[11px] font-semibold text-[#174D35] cursor-pointer"
                          >
                            <Download className="w-3 h-3" /> Receipt
                          </button>
                          {['Work Completed', 'Payment Completed'].includes(b.status) &&
                            !reviewedBookingIds.has(b.id) && (
                              <button
                                type="button"
                                onClick={() => setReviewTarget(b)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#258653] text-white text-[11px] font-semibold cursor-pointer"
                              >
                                <Star className="w-3 h-3" /> Rate Service
                              </button>
                            )}
                          {['Booking Requested', 'Booking Confirmed'].includes(b.status) && (
                            <button
                              type="button"
                              onClick={() => handleCancel(b)}
                              className="px-2.5 py-1.5 rounded-lg bg-red-50 border border-red-200 text-red-700 text-[11px] font-semibold cursor-pointer"
                            >
                              Cancel
                            </button>
                          )}
                        </div>
                      </div>
                    </div>

                    <BookingStatusTracker status={b.status} history={b.statusHistory} />
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'notifications' && (
          <div className="glass-panel p-5 space-y-3">
            <h2 className="text-base font-bold text-[#174D35]">Booking Status Updates</h2>
            {notifications.length === 0 ? (
              <p className="text-sm text-[#52665A] py-6 text-center">No notifications yet.</p>
            ) : (
              notifications.map((n) => (
                <div
                  key={n.id}
                  onClick={() => void handleMarkRead(n)}
                  className={cn(
                    'rounded-xl border p-3.5 cursor-pointer transition-colors',
                    n.read
                      ? 'bg-white/60 border-[#D8E2DB]'
                      : 'bg-[#DDF2E2]/80 border-[#72B879]'
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-bold text-[#174D35]">
                      {!n.read && <span className="inline-block w-2 h-2 rounded-full bg-[#258653] mr-2" />}
                      {n.title}
                    </p>
                    <span className="text-[11px] font-semibold text-[#52665A]">{n.bookingNumber}</span>
                  </div>
                  <p className="text-xs text-[#2E4C3B] mt-1">{n.message}</p>
                </div>
              ))
            )}
          </div>
        )}

        {tab === 'payments' && (
          <div className="glass-panel p-5 space-y-3 overflow-x-auto">
            <h2 className="text-base font-bold text-[#174D35]">Payment History & Invoices</h2>
            {bookings.length === 0 ? (
              <p className="text-sm text-[#52665A] py-6 text-center">No payments recorded yet.</p>
            ) : (
              <table className="w-full text-left text-xs min-w-[600px]">
                <thead>
                  <tr className="border-b border-[#D8E2DB] text-[#52665A]">
                    <th className="py-2.5 pr-3">Booking ID</th>
                    <th className="py-2.5 pr-3">Service</th>
                    <th className="py-2.5 pr-3">Date</th>
                    <th className="py-2.5 pr-3">Method</th>
                    <th className="py-2.5 pr-3">Amount</th>
                    <th className="py-2.5 pr-3">Status</th>
                    <th className="py-2.5 text-right">Invoice</th>
                  </tr>
                </thead>
                <tbody>
                  {bookings.map((b) => (
                    <tr key={b.id} className="border-b border-[#EDF3EE]">
                      <td className="py-3 pr-3 font-semibold text-[#174D35] tabular-nums">{b.bookingNumber}</td>
                      <td className="py-3 pr-3">{b.serviceTitle}</td>
                      <td className="py-3 pr-3 tabular-nums">{b.scheduledDate}</td>
                      <td className="py-3 pr-3 text-[#52665A]">{b.paymentMethod}</td>
                      <td className="py-3 pr-3 font-bold tabular-nums">
                        {formatCurrency(b.finalAmount || b.estimatedAmount, currency)}
                      </td>
                      <td className="py-3 pr-3">
                        <span className="px-2 py-0.5 rounded bg-[#DDF2E2] text-[#174D35] font-semibold">
                          {b.paymentStatus}
                        </span>
                      </td>
                      <td className="py-3 text-right">
                        <button
                          type="button"
                          onClick={() => downloadServiceBookingReceipt(b, content)}
                          className="inline-flex items-center gap-1 text-[#174D35] font-semibold underline cursor-pointer"
                        >
                          <Download className="w-3 h-3" /> PDF
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        {tab === 'addresses' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="glass-panel p-5 space-y-3">
              <h2 className="text-base font-bold text-[#174D35]">Saved Addresses</h2>
              {savedAddresses.length === 0 ? (
                <p className="text-xs text-[#52665A]">No saved addresses yet. Add one for faster bookings.</p>
              ) : (
                savedAddresses.map((addr, idx) => (
                  <div
                    key={`${addr.label}-${idx}`}
                    className="rounded-xl bg-white border border-[#D8E2DB] p-3.5 flex items-start justify-between gap-3"
                  >
                    <div>
                      <p className="text-xs font-bold text-[#174D35]">{addr.label}</p>
                      <p className="text-xs text-[#52665A] mt-0.5">{addr.address}</p>
                      <p className="text-[11px] text-[#6B7F72] mt-0.5">PIN: {addr.pincode}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleRemoveAddress(idx)}
                      className="text-red-500 hover:text-red-700 cursor-pointer"
                      aria-label="Delete address"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))
              )}
            </div>

            <form onSubmit={handleAddAddress} className="glass-panel p-5 space-y-3">
              <h2 className="text-base font-bold text-[#174D35]">Add New Address</h2>
              <input
                type="text"
                placeholder="Label (Home, Villa, Office)"
                value={newAddrLabel}
                onChange={(e) => setNewAddrLabel(e.target.value)}
                className="w-full rounded-xl border border-[#D8E2DB] bg-white px-3 py-2 text-sm outline-none"
              />
              <textarea
                rows={3}
                required
                placeholder="Complete Street Address"
                value={newAddrText}
                onChange={(e) => setNewAddrText(e.target.value)}
                className="w-full rounded-xl border border-[#D8E2DB] bg-white px-3 py-2 text-sm outline-none"
              />
              <input
                type="text"
                required
                placeholder="Pincode"
                value={newAddrPin}
                onChange={(e) => setNewAddrPin(e.target.value)}
                className="w-full rounded-xl border border-[#D8E2DB] bg-white px-3 py-2 text-sm outline-none"
              />
              <input
                type="tel"
                placeholder="Default Mobile Number"
                value={profilePhone}
                onChange={(e) => setProfilePhone(e.target.value)}
                className="w-full rounded-xl border border-[#D8E2DB] bg-white px-3 py-2 text-sm outline-none"
              />
              <button
                type="submit"
                disabled={savingProfile}
                className="w-full py-2.5 rounded-xl bg-[#174D35] text-white text-xs font-semibold cursor-pointer"
              >
                {savingProfile ? 'Saving...' : 'Save Address'}
              </button>
            </form>
          </div>
        )}

        {tab === 'photos' && (
          <div className="glass-panel p-5 space-y-4">
            <h2 className="text-base font-bold text-[#174D35]">Uploaded Garden Photos</h2>
            {allPhotos.length === 0 ? (
              <p className="text-sm text-[#52665A] py-8 text-center">
                Photos you attach when booking a service will appear here.
              </p>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {allPhotos.map((p, i) => (
                  <div key={`${p.url}-${i}`} className="rounded-xl overflow-hidden border border-[#D8E2DB] bg-white">
                    <div className="aspect-square bg-[#EDF3EE]">
                      <MediaImage src={p.url} alt={p.serviceTitle} className="w-full h-full object-cover" />
                    </div>
                    <div className="p-2">
                      <p className="text-[11px] font-bold text-[#174D35] truncate">{p.serviceTitle}</p>
                      <p className="text-[10px] text-[#52665A]">{p.bookingNumber}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'reviews' && (
          <div className="glass-panel p-5 space-y-4">
            <h2 className="text-base font-bold text-[#174D35]">My Reviews & Feedback</h2>
            {reviews.length === 0 ? (
              <p className="text-sm text-[#52665A] py-6 text-center">
                After your service is completed, rate it directly from the My Bookings tab.
              </p>
            ) : (
              reviews.map((r) => (
                <div key={r.id} className="rounded-xl bg-white border border-[#D8E2DB] p-4 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-bold text-[#174D35]">{r.serviceTitle}</p>
                    <span className="inline-flex items-center gap-0.5 text-amber-500">
                      {Array.from({ length: r.rating }).map((_, i) => (
                        <Star key={i} className="w-3.5 h-3.5 fill-amber-400" />
                      ))}
                    </span>
                  </div>
                  <p className="text-xs text-[#2E4C3B]">{r.comment}</p>
                  <p className="text-[10px] text-[#6B7F72]">{r.bookingNumber}</p>
                </div>
              ))
            )}
          </div>
        )}

        {tab === 'support' && (
          <div className="glass-panel p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-3">
              <h2 className="text-lg font-bold text-[#174D35]">Need Help With a Booking?</h2>
              <p className="text-sm text-[#52665A]">
                Our dispatch team assists with worker rescheduling, custom landscaping quotations, bulk society maintenance, and urgent pest treatment.
              </p>
              <div className="flex flex-wrap gap-2 pt-2">
                <a
                  href={`tel:${content.contactPhone}`}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#174D35] text-white text-xs font-semibold"
                >
                  <Phone className="w-4 h-4" /> Call {content.contactPhone}
                </a>
                <a
                  href={buildWhatsAppUrl(
                    content.whatsappNumber,
                    `Hello ${content.businessName}, I need support with my service booking.`
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#258653] text-white text-xs font-semibold"
                >
                  <MessageCircle className="w-4 h-4" /> WhatsApp Support
                </a>
              </div>
            </div>
            <div className="rounded-2xl bg-[#DDF2E2]/60 border border-[#72B879]/40 p-5 text-xs text-[#174D35] space-y-2">
              <p className="font-bold text-sm">RS Landscaping Nursery & Dispatch</p>
              <p>{content.businessAddress}</p>
              <p>Email: {content.contactEmail}</p>
              <p>Service Hours: Mon – Sun, 7:00 AM to 6:30 PM</p>
            </div>
          </div>
        )}
      </div>

      {/* Review Modal */}
      {reviewTarget && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-[#0C2218]/60 backdrop-blur-sm">
          <form
            onSubmit={handleSubmitReview}
            className="w-full max-w-md bg-white rounded-3xl p-6 space-y-4 shadow-2xl"
          >
            <h3 className="text-lg font-bold text-[#174D35]">Rate {reviewTarget.serviceTitle}</h3>
            <div className="flex gap-2">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setReviewRating(star)}
                  className="p-1 cursor-pointer"
                >
                  <Star
                    className={cn(
                      'w-7 h-7',
                      star <= reviewRating ? 'fill-amber-400 text-amber-400' : 'text-[#D8E2DB]'
                    )}
                  />
                </button>
              ))}
            </div>
            <textarea
              rows={3}
              required
              minLength={3}
              placeholder="Share how our gardening crew did..."
              value={reviewComment}
              onChange={(e) => setReviewComment(e.target.value)}
              className="w-full rounded-xl border border-[#D8E2DB] p-3 text-sm outline-none focus:border-[#258653]"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReviewTarget(null)}
                className="px-4 py-2 rounded-xl border border-[#D8E2DB] text-xs font-semibold text-[#52665A] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submittingReview}
                className="px-5 py-2 rounded-xl bg-[#174D35] text-white text-xs font-semibold cursor-pointer"
              >
                {submittingReview ? 'Submitting...' : 'Submit Review'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
