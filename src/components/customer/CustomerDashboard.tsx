import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Bell,
  CalendarCheck,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  Headphones,
  Loader2,
  LogIn,
  LogOut,
  MapPin,
  MessageCircle,
  Package,
  Phone,
  Plus,
  RefreshCw,
  Send,
  Star,
  Trash2,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useCustomerProfile } from '../../context/CustomerProfileContext';
import { SiteContent } from '../../types/crm';
import {
  AppNotification,
  SavedAddress,
  ServiceBooking,
  ServiceReview,
} from '../../types/serviceBooking';
import {
  cancelCustomerBooking,
  fetchCustomerServiceBookings,
  fetchServiceReviews,
  fetchUserNotifications,
  markNotificationRead,
  submitServiceReview,
} from '../../lib/serviceBookingService';
import { submitPublicEnquiry } from '../../lib/dataService';
import { detectCurrentAddress } from '../../lib/locationDetect';
import { downloadServiceBookingReceipt } from '../../lib/serviceInvoicePdf';
import { buildWhatsAppUrl, cn, formatCurrency } from '../../lib/utils';
import { useToast } from '../Toast';
import { BookingStatusTracker } from '../booking/BookingStatusTracker';
import { OneTimeProfileSetup } from './OneTimeProfileSetup';

interface CustomerDashboardProps {
  content: SiteContent;
  onBackHome: () => void;
  onOpenBooking: (mode?: 'service' | 'worker') => void;
  onOpenStore: () => void;
}

type DashTab = 'bookings' | 'orders' | 'profile' | 'notifications' | 'support';

const FRIENDLY_STATUS: Record<string, string> = {
  'Booking Requested': 'Booking Received',
  'Booking Confirmed': 'Booking Confirmed',
  'Worker Assigned': 'Professional Assigned',
  'Worker on the Way': 'Professional On The Way',
  'Work Started': 'Arrived At Location',
  'Work in Progress': 'Service Started',
  'Work Completed': 'Service Completed',
  'Payment Completed': 'Payment Completed',
  Cancelled: 'Cancelled',
};

function readInitialTab(): DashTab {
  try {
    const saved = sessionStorage.getItem('rs_account_tab') as DashTab | null;
    if (saved) {
      sessionStorage.removeItem('rs_account_tab');
      if (['bookings', 'orders', 'profile', 'notifications', 'support'].includes(saved)) {
        return saved;
      }
    }
  } catch {
    // ignore
  }
  return 'bookings';
}

export function CustomerDashboard({
  content,
  onBackHome,
  onOpenBooking,
  onOpenStore,
}: CustomerDashboardProps) {
  const { user, authReady, signInWithGoogle, signInWithEmail, registerWithEmail, logout } = useAuth();
  const {
    profile,
    extras,
    needsOnboarding,
    defaultAddress,
    recentOrders,
    refreshProfile,
    updateProfile,
  } = useCustomerProfile();
  const { notify } = useToast();
  const currency = content.currencySymbol || '₹';

  const [tab, setTab] = useState<DashTab>(() => readInitialTab());
  const [bookingFilter, setBookingFilter] = useState<'all' | 'upcoming' | 'completed'>('all');
  const [expandedBookingId, setExpandedBookingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const [bookings, setBookings] = useState<ServiceBooking[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [reviews, setReviews] = useState<ServiceReview[]>([]);

  // Auth form state
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [authName, setAuthName] = useState('');
  const [authEmail, setAuthEmail] = useState('');
  const [authPass, setAuthPass] = useState('');
  const [authBusy, setAuthBusy] = useState(false);

  // Add/Edit address state
  const [newAddrLabel, setNewAddrLabel] = useState('Home');
  const [newAddrText, setNewAddrText] = useState('');
  const [newAddrPin, setNewAddrPin] = useState('');
  const [detectingAddr, setDetectingAddr] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);

  // Review modal state
  const [reviewTarget, setReviewTarget] = useState<ServiceBooking | null>(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  // Complaint / Support form state
  const [supportType, setSupportType] = useState<'Report a Problem' | 'Raise a Complaint'>(
    'Report a Problem'
  );
  const [supportBookingNumber, setSupportBookingNumber] = useState('');
  const [supportMessage, setSupportMessage] = useState('');
  const [submittingSupport, setSubmittingSupport] = useState(false);

  const loadCustomerData = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const [bk, notifs, allRev] = await Promise.all([
        fetchCustomerServiceBookings(user.uid).catch(() => [] as ServiceBooking[]),
        fetchUserNotifications(user.uid).catch(() => [] as AppNotification[]),
        fetchServiceReviews(true).catch(() => [] as ServiceReview[]),
        refreshProfile().catch(() => {}),
      ]);
      setBookings(bk);
      setNotifications(notifs);
      setReviews(allRev.filter((r) => r.customerUid === user.uid));
      if (bk.length > 0 && !supportBookingNumber) {
        setSupportBookingNumber(bk[0].bookingNumber);
      }
    } finally {
      setLoading(false);
    }
  }, [user, refreshProfile, supportBookingNumber]);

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

  const reviewedBookingIds = useMemo(() => new Set(reviews.map((r) => r.bookingId)), [reviews]);

  const handleGoogleSignIn = async () => {
    setAuthBusy(true);
    try {
      await signInWithGoogle();
      notify('Welcome to RS Landscaping!', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Sign-in failed.', 'error');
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
          ? 'Please use Continue with Google to sign in quickly.'
          : msg,
        'error'
      );
    } finally {
      setAuthBusy(false);
    }
  };

  const handleCancel = async (b: ServiceBooking) => {
    try {
      await cancelCustomerBooking(b, 'Cancelled by customer.');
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

  const handleDetectAddress = async () => {
    setDetectingAddr(true);
    try {
      const detected = await detectCurrentAddress();
      setNewAddrText(detected.formattedAddress);
      if (detected.pincode) setNewAddrPin(detected.pincode);
      notify('Location detected! Tap Save Address to store it.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not detect location.', 'error');
    } finally {
      setDetectingAddr(false);
    }
  };

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || newAddrText.trim().length < 5) return;
    setSavingProfile(true);
    try {
      const current = profile?.savedAddresses || [];
      const next: SavedAddress[] = [
        {
          label: newAddrLabel.trim() || 'Home',
          address: newAddrText.trim(),
          pincode: newAddrPin.trim() || '500033',
          mapLocationLabel: newAddrText.trim(),
        },
        ...current.filter(
          (a) => a.address.trim().toLowerCase() !== newAddrText.trim().toLowerCase()
        ),
      ].slice(0, 6);
      await updateProfile({ savedAddresses: next });
      setNewAddrText('');
      setNewAddrPin('');
      notify('Saved as your default address.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not save address.', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleRemoveAddress = async (idx: number) => {
    if (!user) return;
    const next = (profile?.savedAddresses || []).filter((_, i) => i !== idx);
    try {
      await updateProfile({ savedAddresses: next });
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
      notify('Thank you for rating your service!', 'success');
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

  const handleSubmitSupportTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (supportMessage.trim().length < 5) {
      notify('Please briefly describe the issue.', 'info');
      return;
    }
    const contactPhone = (profile?.phone || extras.verifiedPhone || '').trim();
    if (contactPhone.replace(/[^0-9]/g, '').length < 7) {
      notify('Please save your mobile number in Profile first so we can call you back.', 'info');
      setTab('profile');
      return;
    }

    setSubmittingSupport(true);
    try {
      const bookingTag = supportBookingNumber ? ` (${supportBookingNumber})` : '';
      await submitPublicEnquiry({
        customerName: profile?.displayName || user.displayName || 'Customer',
        phone: contactPhone,
        email: profile?.email || user.email || '',
        location: (defaultAddress?.address || 'Saved customer address').slice(0, 155),
        requiredService: `${supportType}${bookingTag}`.slice(0, 135),
        projectDescription: `[Customer ID: ${user.uid.slice(0, 10)}]${supportBookingNumber ? ` [Booking: ${supportBookingNumber}]` : ''}\n${supportMessage.trim()}`,
      });
      setSupportMessage('');
      notify(
        `${supportType} submitted${bookingTag}. Our team will contact you shortly.`,
        'success'
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not submit ticket.', 'error');
    } finally {
      setSubmittingSupport(false);
    }
  };

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F5F8F4]">
        <Loader2 className="w-7 h-7 animate-spin text-[#174D35]" />
      </div>
    );
  }

  // Sign-in screen (also allow instant Customer Care / Support access without login!)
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
              <ArrowLeft className="w-4 h-4" /> Home
            </button>
            <span className="text-[11px] font-semibold text-[#258653]">Customer Portal</span>
          </div>

          <div>
            <h1 className="text-2xl font-bold text-[#174D35]">
              {authMode === 'login' ? 'Quick Sign In' : 'One-Time Sign Up'}
            </h1>
            <p className="text-sm text-[#52665A] mt-1">
              Register once — your name, mobile number, and address auto-fill on every future booking.
            </p>
          </div>

          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={authBusy}
            className="w-full py-3.5 rounded-xl bg-[#174D35] text-white font-bold text-sm hover:bg-[#258653] transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 shadow-md"
          >
            {authBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <LogIn className="w-4 h-4" />}
            Continue with Google
          </button>

          <div className="relative text-center">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-[#D8E2DB]" />
            </div>
            <span className="relative bg-white/90 px-3 text-[11px] font-medium text-[#6B7F72]">
              or email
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
              {authMode === 'register' ? 'Create Account' : 'Sign In'}
            </button>
          </form>

          <p className="text-center text-xs text-[#52665A]">
            {authMode === 'login' ? 'First time here?' : 'Already registered?'}{' '}
            <button
              type="button"
              onClick={() => setAuthMode((m) => (m === 'login' ? 'register' : 'login'))}
              className="font-bold text-[#174D35] underline cursor-pointer"
            >
              {authMode === 'login' ? 'Create account' : 'Sign in'}
            </button>
          </p>

          <div className="pt-3 border-t border-[#E3EBE5] flex items-center justify-center gap-3">
            <a
              href={`tel:${content.contactPhone}`}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#174D35] hover:underline"
            >
              <Phone className="w-3.5 h-3.5" /> Call Care
            </a>
            <span className="text-[#D8E2DB]">|</span>
            <a
              href={buildWhatsAppUrl(
                content.whatsappNumber,
                `Hello ${content.businessName}, I need help.`
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#258653] hover:underline"
            >
              <MessageCircle className="w-3.5 h-3.5" /> WhatsApp Support
            </a>
          </div>
        </div>
      </div>
    );
  }

  const tabs: {
    id: DashTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }[] = [
    { id: 'bookings', label: 'My Bookings', icon: CalendarCheck, badge: bookings.length || undefined },
    { id: 'orders', label: 'My Orders', icon: Package, badge: recentOrders.length || undefined },
    { id: 'profile', label: 'Profile', icon: UserCheck },
    { id: 'notifications', label: 'Updates', icon: Bell, badge: unreadCount || undefined },
    { id: 'support', label: 'Support', icon: Headphones },
  ];

  const displayName = profile?.displayName || user.displayName || 'Customer';

  return (
    <div className="min-h-screen bg-[#F5F8F4] pb-20">
      {/* Header */}
      <header className="sticky top-0 z-30 glass-nav px-4 sm:px-8 py-3.5">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-3">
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
                Hi, {displayName.split(/\s+/)[0]}
              </h1>
              <p className="text-xs text-[#52665A] truncate">
                {profile?.phone || user.email}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onOpenBooking('service')}
              className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#174D35] text-white text-xs font-bold hover:bg-[#258653] cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Book Service
            </button>
            <button
              type="button"
              onClick={() => void loadCustomerData()}
              className="w-9 h-9 rounded-xl bg-white border border-[#D8E2DB] flex items-center justify-center text-[#174D35] cursor-pointer"
              aria-label="Refresh"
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

      <div className="max-w-5xl mx-auto px-4 sm:px-8 pt-6 space-y-6">
        {/* Show one-time setup automatically if mobile/name missing */}
        {needsOnboarding && tab !== 'profile' && (
          <OneTimeProfileSetup onComplete={() => void refreshProfile()} />
        )}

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
                  'inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold whitespace-nowrap border transition-colors cursor-pointer shrink-0',
                  active
                    ? 'bg-[#174D35] text-white border-[#174D35]'
                    : 'bg-white text-[#174D35] border-[#D8E2DB] hover:border-[#72B879]'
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

        {/* MY BOOKINGS — Simple Cards + Track Service button */}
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
                      'px-3.5 py-1.5 rounded-lg text-xs font-semibold capitalize border cursor-pointer',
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
                onClick={() => onOpenBooking('service')}
                className="text-xs font-bold text-[#174D35] underline cursor-pointer"
              >
                + Book Another Service
              </button>
            </div>

            {filteredBookings.length === 0 ? (
              <div className="glass-panel p-10 text-center space-y-3">
                <CalendarCheck className="w-10 h-10 text-[#72B879] mx-auto" />
                <p className="font-bold text-[#174D35]">No service bookings yet</p>
                <p className="text-xs text-[#52665A] max-w-sm mx-auto">
                  Book your first garden maintenance, grass cutting, or landscaping visit in one minute.
                </p>
                <button
                  type="button"
                  onClick={() => onOpenBooking('service')}
                  className="px-6 py-3 rounded-xl bg-[#174D35] text-white text-sm font-bold cursor-pointer"
                >
                  Book a Service
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {filteredBookings.map((b) => {
                  const isExpanded = expandedBookingId === b.id;
                  const friendly = FRIENDLY_STATUS[b.status] || b.status;
                  return (
                    <div
                      key={b.id}
                      className={cn(
                        'glass-panel p-5 space-y-4 flex flex-col justify-between',
                        isExpanded && 'md:col-span-2'
                      )}
                    >
                      <div className="space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h3 className="text-base font-bold text-[#174D35]">{b.serviceTitle}</h3>
                            <p className="text-xs font-semibold text-[#258653] tabular-nums mt-0.5">
                              Booking ID: {b.bookingNumber}
                            </p>
                          </div>
                          <span className="px-2.5 py-1 rounded-lg bg-[#DDF2E2] text-[#174D35] text-[11px] font-bold shrink-0">
                            {friendly}
                          </span>
                        </div>

                        <div className="space-y-1 text-xs text-[#52665A]">
                          <p>
                            <strong className="text-[#174D35]">Service Date:</strong>{' '}
                            {b.scheduledDate} · {b.scheduledTime}
                          </p>
                          <p className="line-clamp-2">
                            <strong className="text-[#174D35]">Location:</strong> {b.address}
                          </p>
                          {b.assignedWorkerNames?.length > 0 && (
                            <p className="text-[#258653] font-semibold">
                              Assigned Team: {b.assignedWorkerNames.join(', ')}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="space-y-3 pt-2 border-t border-[#EDF3EE]">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-base font-bold text-[#174D35] tabular-nums">
                            {formatCurrency(b.finalAmount || b.estimatedAmount, currency)}
                          </span>
                          <div className="flex items-center gap-2 flex-wrap">
                            <button
                              type="button"
                              onClick={() => setExpandedBookingId(isExpanded ? null : b.id)}
                              className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-[#174D35] text-white text-xs font-bold hover:bg-[#258653] cursor-pointer"
                            >
                              Track Service
                              {isExpanded ? (
                                <ChevronUp className="w-3.5 h-3.5" />
                              ) : (
                                <ChevronDown className="w-3.5 h-3.5" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => downloadServiceBookingReceipt(b, content)}
                              className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl bg-white border border-[#D8E2DB] text-xs font-semibold text-[#174D35] cursor-pointer"
                            >
                              <Download className="w-3.5 h-3.5" />
                            </button>
                            {['Work Completed', 'Payment Completed'].includes(b.status) &&
                              !reviewedBookingIds.has(b.id) && (
                                <button
                                  type="button"
                                  onClick={() => setReviewTarget(b)}
                                  className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-[#258653] text-white text-xs font-bold cursor-pointer"
                                >
                                  <Star className="w-3.5 h-3.5" /> Rate
                                </button>
                              )}
                            {['Booking Requested', 'Booking Confirmed'].includes(b.status) && (
                              <button
                                type="button"
                                onClick={() => void handleCancel(b)}
                                className="px-2.5 py-2 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold cursor-pointer"
                              >
                                Cancel
                              </button>
                            )}
                          </div>
                        </div>

                        {isExpanded && (
                          <div className="pt-3 border-t border-[#EDF3EE]">
                            <BookingStatusTracker status={b.status} history={b.statusHistory} />
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* MY ORDERS */}
        {tab === 'orders' && (
          <div className="glass-panel p-6 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-[#174D35]">My Plant & Product Orders</h2>
                <p className="text-xs text-[#52665A]">Orders placed from this device</p>
              </div>
              <button
                type="button"
                onClick={onOpenStore}
                className="px-4 py-2 rounded-xl bg-[#174D35] text-white text-xs font-bold hover:bg-[#258653] cursor-pointer"
              >
                Shop Plants
              </button>
            </div>
            {recentOrders.length === 0 ? (
              <div className="py-10 text-center space-y-2">
                <Package className="w-10 h-10 text-[#72B879] mx-auto" />
                <p className="text-sm font-semibold text-[#174D35]">No plant orders yet</p>
                <p className="text-xs text-[#52665A]">
                  Your plant and gardening supply orders will show here automatically.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {recentOrders.map((ord) => (
                  <div
                    key={ord.orderNumber}
                    className="rounded-2xl bg-white border border-[#D8E2DB] p-4 flex items-center justify-between gap-3"
                  >
                    <div>
                      <p className="text-sm font-bold text-[#174D35] tabular-nums">
                        {ord.orderNumber}
                      </p>
                      <p className="text-xs text-[#52665A]">
                        {ord.date} · {ord.itemCount} item{ord.itemCount > 1 ? 's' : ''}
                      </p>
                      <span className="inline-block mt-1 px-2 py-0.5 rounded bg-[#DDF2E2] text-[#174D35] text-[10px] font-bold">
                        {ord.status}
                      </span>
                    </div>
                    <p className="text-base font-bold text-[#174D35] tabular-nums">
                      {formatCurrency(ord.totalAmount, currency)}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* INTELLIGENT CUSTOMER PROFILE */}
        {tab === 'profile' && (
          <div className="space-y-6">
            <OneTimeProfileSetup onComplete={() => void refreshProfile()} />

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="glass-panel p-5 space-y-3">
                <h2 className="text-base font-bold text-[#174D35]">Saved Addresses</h2>
                {!profile?.savedAddresses || profile.savedAddresses.length === 0 ? (
                  <p className="text-xs text-[#52665A]">No saved address yet. Detect or add one on the right.</p>
                ) : (
                  profile.savedAddresses.map((addr, idx) => (
                    <div
                      key={`${addr.label}-${idx}`}
                      className="rounded-xl bg-white border border-[#D8E2DB] p-3.5 flex items-start justify-between gap-3"
                    >
                      <div>
                        <p className="text-xs font-bold text-[#174D35]">
                          {addr.label}{' '}
                          {idx === 0 && (
                            <span className="ml-1 px-1.5 py-0.5 rounded bg-[#DDF2E2] text-[#258653] text-[10px]">
                              Default
                            </span>
                          )}
                        </p>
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
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-base font-bold text-[#174D35]">Update Default Address</h2>
                  <button
                    type="button"
                    disabled={detectingAddr}
                    onClick={() => void handleDetectAddress()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#DDF2E2] text-[#174D35] text-xs font-bold cursor-pointer"
                  >
                    {detectingAddr ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <MapPin className="w-3.5 h-3.5" />
                    )}
                    Detect Location
                  </button>
                </div>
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
                  placeholder="Area, street, city, district, state"
                  value={newAddrText}
                  onChange={(e) => setNewAddrText(e.target.value)}
                  className="w-full rounded-xl border border-[#D8E2DB] bg-white px-3 py-2 text-sm outline-none"
                />
                <input
                  type="text"
                  required
                  placeholder="PIN Code"
                  value={newAddrPin}
                  onChange={(e) => setNewAddrPin(e.target.value)}
                  className="w-full rounded-xl border border-[#D8E2DB] bg-white px-3 py-2 text-sm outline-none"
                />
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="w-full py-2.5 rounded-xl bg-[#174D35] text-white text-xs font-bold cursor-pointer"
                >
                  {savingProfile ? 'Saving…' : 'Save Default Address'}
                </button>
              </form>
            </div>
          </div>
        )}

        {/* NOTIFICATIONS */}
        {tab === 'notifications' && (
          <div className="glass-panel p-5 space-y-3">
            <h2 className="text-base font-bold text-[#174D35]">Service Updates</h2>
            {notifications.length === 0 ? (
              <p className="text-sm text-[#52665A] py-6 text-center">No updates yet.</p>
            ) : (
              notifications.map((n) => (
                <div
                  key={n.id}
                  onClick={() => void handleMarkRead(n)}
                  className={cn(
                    'rounded-xl border p-3.5 cursor-pointer transition-colors',
                    n.read ? 'bg-white/70 border-[#D8E2DB]' : 'bg-[#DDF2E2]/80 border-[#72B879]'
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-bold text-[#174D35] flex items-center gap-2">
                      {!n.read && <CheckCircle2 className="w-3.5 h-3.5 text-[#258653]" />}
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

        {/* AUTOMATIC CUSTOMER SUPPORT */}
        {tab === 'support' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="glass-panel p-6 space-y-4">
              <div>
                <h2 className="text-lg font-bold text-[#174D35]">Instant Support</h2>
                <p className="text-xs text-[#52665A] mt-1">
                  Reach our team directly — no waiting or long forms.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <a
                  href={`tel:${content.contactPhone}`}
                  className="py-3.5 px-4 rounded-2xl bg-[#174D35] text-white text-sm font-bold flex items-center justify-center gap-2 shadow-sm hover:bg-[#258653]"
                >
                  <Phone className="w-4 h-4" /> Call Customer Care
                </a>
                <a
                  href={buildWhatsAppUrl(
                    content.whatsappNumber,
                    `Hello ${content.businessName}, my name is ${displayName}${supportBookingNumber ? ` (Booking ID: ${supportBookingNumber})` : ''}. I need help with my service.`
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="py-3.5 px-4 rounded-2xl bg-[#258653] text-white text-sm font-bold flex items-center justify-center gap-2 shadow-sm hover:bg-[#174D35]"
                >
                  <MessageCircle className="w-4 h-4" /> WhatsApp Support
                </a>
              </div>
              <div className="rounded-2xl bg-[#DDF2E2]/60 border border-[#72B879]/40 p-4 text-xs text-[#174D35] space-y-1">
                <p className="font-bold">RS Landscaping Customer Care</p>
                <p>{content.businessAddress}</p>
                <p>Hours: Mon – Sun, 7:00 AM – 6:30 PM</p>
              </div>
            </div>

            <form onSubmit={handleSubmitSupportTicket} className="glass-panel p-6 space-y-3.5">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-5 h-5 text-[#174D35]" />
                <h2 className="text-base font-bold text-[#174D35]">Report a Problem / Complaint</h2>
              </div>
              <p className="text-[11px] text-[#52665A]">
                Your Customer ID and selected Booking ID are attached automatically.
              </p>

              <div className="grid grid-cols-2 gap-2">
                {(['Report a Problem', 'Raise a Complaint'] as const).map((type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setSupportType(type)}
                    className={cn(
                      'py-2 rounded-xl text-xs font-bold border cursor-pointer',
                      supportType === type
                        ? 'bg-[#174D35] text-white border-[#174D35]'
                        : 'bg-white text-[#174D35] border-[#D8E2DB]'
                    )}
                  >
                    {type}
                  </button>
                ))}
              </div>

              {bookings.length > 0 && (
                <select
                  value={supportBookingNumber}
                  onChange={(e) => setSupportBookingNumber(e.target.value)}
                  className="w-full rounded-xl border border-[#D8E2DB] bg-white px-3 py-2.5 text-xs font-semibold text-[#174D35] outline-none"
                >
                  <option value="">General Support (No Booking)</option>
                  {bookings.map((b) => (
                    <option key={b.id} value={b.bookingNumber}>
                      {b.bookingNumber} — {b.serviceTitle}
                    </option>
                  ))}
                </select>
              )}

              <textarea
                rows={3}
                required
                value={supportMessage}
                onChange={(e) => setSupportMessage(e.target.value)}
                placeholder="Tell us what happened in a line or two..."
                className="w-full rounded-xl border border-[#D8E2DB] bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#174D35]"
              />

              <button
                type="submit"
                disabled={submittingSupport}
                className="w-full py-3 rounded-xl bg-[#174D35] text-white text-xs font-bold hover:bg-[#258653] disabled:opacity-60 flex items-center justify-center gap-2 cursor-pointer"
              >
                {submittingSupport ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
                Submit to Support Team
              </button>
            </form>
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
              placeholder="How did our team do?"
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
                className="px-5 py-2 rounded-xl bg-[#174D35] text-white text-xs font-bold cursor-pointer"
              >
                {submittingReview ? 'Submitting…' : 'Submit Review'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
