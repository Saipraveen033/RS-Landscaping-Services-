import React, { useEffect, useMemo, useRef, useState } from 'react';
import { APIProvider, useMapsLibrary } from '@vis.gl/react-google-maps';
import {
  CheckCircle2,
  ExternalLink,
  Loader2,
  MapPin,
  MessageCircle,
  Save,
  Search,
  Settings2,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import {
  DEFAULT_SITE_VISIT_SETTINGS,
  SITE_VISIT_STATUSES,
  SITE_VISIT_TIME_SLOTS,
  SiteContent,
  SiteVisitBooking,
  SiteVisitChargeMode,
  SiteVisitSettings,
  SiteVisitStatus,
} from '../../types/crm';
import {
  deleteSiteVisitBooking,
  saveSiteVisitSettings,
  updateSiteVisitBooking,
} from '../../lib/dataService';
import { buildWhatsAppUrl, cn, formatCurrency } from '../../lib/utils';
import { useToast } from '../Toast';

interface SiteVisitsModuleProps {
  bookings: SiteVisitBooking[];
  settings: SiteVisitSettings | null;
  content: SiteContent;
  currencySymbol: string;
  onRefresh: () => Promise<void>;
}

interface PlacePredictionLike {
  placeId?: string;
  mainText?: { toString(): string } | null;
  secondaryText?: { toString(): string } | null;
  text?: { toString(): string } | null;
  toPlace(): {
    formattedAddress?: string;
    location?: unknown;
    fetchFields(opts: { fields: string[] }): Promise<unknown>;
  };
}

interface AutocompleteSuggestionItemLike {
  placePrediction?: PlacePredictionLike | null;
}

interface AutocompleteResponseLike {
  suggestions?: AutocompleteSuggestionItemLike[];
}

interface PlaceSuggestionItem {
  id: string;
  mainText: string;
  secondaryText: string;
  prediction: PlacePredictionLike;
}

function isQuotaError(err: unknown): boolean {
  const raw = err instanceof Error ? `${err.name} ${err.message}` : String(err ?? '');
  const upper = raw.toUpperCase();
  return (
    upper.includes('429') ||
    upper.includes('RESOURCE_EXHAUSTED') ||
    upper.includes('OVER_QUERY_LIMIT') ||
    upper.includes('OVERQUOTA') ||
    upper.includes('QUOTA') ||
    upper.includes('RATE EXCEEDED') ||
    upper.includes('RATE_LIMIT') ||
    upper.includes('TOO MANY REQUESTS')
  );
}

function BaseLocationPicker({
  value,
  onChangeAddress,
  onSelectPlace,
}: {
  value: string;
  onChangeAddress: (val: string) => void;
  onSelectPlace: (address: string, lat: number, lng: number) => void;
}) {
  const placesLib = useMapsLibrary('places');
  const [suggestions, setSuggestions] = useState<PlaceSuggestionItem[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const sessionTokenRef = useRef<unknown>(null);
  const lastQueryRef = useRef('');
  const selectingRef = useRef(false);

  useEffect(() => {
    if (!placesLib) return;
    const q = value.trim();
    if (selectingRef.current) {
      selectingRef.current = false;
      return;
    }
    if (q.length < 3 || q === lastQueryRef.current) {
      setSuggestions([]);
      setOpen(false);
      return;
    }

    const timer = window.setTimeout(() => {
      lastQueryRef.current = q;
      setLoading(true);
      if (!sessionTokenRef.current) {
        sessionTokenRef.current = new placesLib.AutocompleteSessionToken();
      }
      placesLib.AutocompleteSuggestion.fetchAutocompleteSuggestions({
        input: q,
        sessionToken: sessionTokenRef.current,
        includedRegionCodes: ['in'],
      })
        .then((res: AutocompleteResponseLike) => {
          const items: PlaceSuggestionItem[] = (res?.suggestions || [])
            .map((s: AutocompleteSuggestionItemLike, idx: number) => {
              const pred = s.placePrediction;
              if (!pred) return null;
              return {
                id: pred.placeId || `${idx}`,
                mainText: pred.mainText?.toString() || pred.text?.toString() || '',
                secondaryText: pred.secondaryText?.toString() || '',
                prediction: pred,
              };
            })
            .filter((item): item is PlaceSuggestionItem => item !== null);
          setSuggestions(items);
          setOpen(items.length > 0);
        })
        .catch((err: unknown) => {
          setSuggestions([]);
          setOpen(false);
          if (isQuotaError(err)) {
            window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
          }
        })
        .finally(() => setLoading(false));
    }, 350);

    return () => window.clearTimeout(timer);
  }, [placesLib, value]);

  const pick = async (item: PlaceSuggestionItem) => {
    setOpen(false);
    setSuggestions([]);
    selectingRef.current = true;
    const label = item.secondaryText ? `${item.mainText}, ${item.secondaryText}` : item.mainText;
    try {
      const place = item.prediction.toPlace();
      await place.fetchFields({ fields: ['formattedAddress', 'location'] });
      const formatted = place.formattedAddress || label;
      const loc = place.location as { lat?: number | (() => number); lng?: number | (() => number) } | undefined;
      const lat = loc ? (typeof loc.lat === 'function' ? loc.lat() : Number(loc.lat)) : 0;
      const lng = loc ? (typeof loc.lng === 'function' ? loc.lng() : Number(loc.lng)) : 0;
      lastQueryRef.current = formatted;
      onSelectPlace(formatted, Number.isFinite(lat) ? lat : 0, Number.isFinite(lng) ? lng : 0);
      sessionTokenRef.current = null;
    } catch {
      sessionTokenRef.current = null;
      onChangeAddress(label);
    }
  };

  return (
    <div className="relative">
      <div className="relative">
        <MapPin className="w-4 h-4 text-[#143A28] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={value}
          onChange={(e) => onChangeAddress(e.target.value)}
          placeholder="Search nursery / office address on Google Maps..."
          className="w-full pl-9 pr-9 py-2.5 text-sm border border-[#D8E2DB] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#143A28]/20 focus:border-[#143A28]"
        />
        {loading && (
          <Loader2 className="w-4 h-4 text-[#143A28] animate-spin absolute right-3 top-1/2 -translate-y-1/2" />
        )}
      </div>
      {open && suggestions.length > 0 && (
        <ul className="absolute left-0 right-0 top-full mt-1 z-30 bg-white border border-[#D8E2DB] rounded-xl shadow-lg max-h-56 overflow-y-auto divide-y divide-[#EEF3EF]">
          {suggestions.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => void pick(item)}
                className="w-full text-left px-3.5 py-2 hover:bg-[#F2F7F3] flex items-start gap-2 cursor-pointer"
              >
                <MapPin className="w-3.5 h-3.5 text-[#143A28] mt-0.5 shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-medium text-[#142019] truncate">{item.mainText}</p>
                  {item.secondaryText && (
                    <p className="text-[11px] text-[#5A6B60] truncate">{item.secondaryText}</p>
                  )}
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

const STATUS_BADGE: Record<SiteVisitStatus, string> = {
  Pending: 'bg-amber-50 text-amber-800 border-amber-200',
  Approved: 'bg-blue-50 text-blue-800 border-blue-200',
  Scheduled: 'bg-[#E7F0EA] text-[#143A28] border-[#B9D4C2]',
  Completed: 'bg-[#143A28] text-white border-[#143A28]',
  Cancelled: 'bg-red-50 text-red-700 border-red-200',
};

export function SiteVisitsModule({
  bookings,
  settings,
  content,
  currencySymbol,
  onRefresh,
}: SiteVisitsModuleProps) {
  const { notify } = useToast();
  const apiKey = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '').trim();
  const hasApiKey = Boolean(apiKey && apiKey !== 'MY_GOOGLE_MAPS_API_KEY');

  const [subTab, setSubTab] = useState<'bookings' | 'settings'>('bookings');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [selected, setSelected] = useState<SiteVisitBooking | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Settings Form State
  const [formSettings, setFormSettings] = useState<SiteVisitSettings>(() => ({
    ...DEFAULT_SITE_VISIT_SETTINGS,
    baseLocationAddress: content.businessAddress || DEFAULT_SITE_VISIT_SETTINGS.baseLocationAddress,
    ...(settings || {}),
  }));
  const [savingSettings, setSavingSettings] = useState(false);

  useEffect(() => {
    if (settings) {
      setFormSettings({ ...DEFAULT_SITE_VISIT_SETTINGS, ...settings });
    } else if (content.businessAddress) {
      setFormSettings((prev) => ({
        ...prev,
        baseLocationAddress: prev.baseLocationAddress || content.businessAddress,
      }));
    }
  }, [settings, content.businessAddress]);

  // Selected Booking Edit State
  const [editState, setEditState] = useState({
    finalCharge: 0,
    manualOverride: false,
    chargeApproved: false,
    status: 'Pending' as SiteVisitStatus,
    adminNotes: '',
    preferredDate: '',
    preferredTime: '',
  });
  const [savingBooking, setSavingBooking] = useState(false);

  const openBooking = (b: SiteVisitBooking) => {
    setSelected(b);
    setConfirmDeleteId(null);
    setEditState({
      finalCharge: b.finalCharge,
      manualOverride: b.manualOverride,
      chargeApproved: b.chargeApproved,
      status: b.status,
      adminNotes: b.adminNotes || '',
      preferredDate: b.preferredDate,
      preferredTime: b.preferredTime,
    });
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      await saveSiteVisitSettings({
        enabled: formSettings.enabled,
        baseLocationAddress: formSettings.baseLocationAddress,
        baseLocationLat: Number(formSettings.baseLocationLat) || 0,
        baseLocationLng: Number(formSettings.baseLocationLng) || 0,
        freeRadiusKm: Number(formSettings.freeRadiusKm) || 0,
        chargeMode: formSettings.chargeMode,
        chargeRate: Number(formSettings.chargeRate) || 0,
        allowManualOverride: formSettings.allowManualOverride,
        policyNote: formSettings.policyNote,
      });
      notify('Site visit settings saved and live on website.', 'success');
      await onRefresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to save site visit settings.', 'error');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleSaveBooking = async () => {
    if (!selected) return;
    setSavingBooking(true);
    try {
      await updateSiteVisitBooking(selected.id, selected.bookingNumber, {
        finalCharge: Number(editState.finalCharge) || 0,
        manualOverride: editState.manualOverride,
        chargeApproved: editState.chargeApproved,
        status: editState.status,
        adminNotes: editState.adminNotes,
        preferredDate: editState.preferredDate,
        preferredTime: editState.preferredTime,
      });
      notify(`Updated site visit ${selected.bookingNumber}.`, 'success');
      setSelected(null);
      await onRefresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to update site visit booking.', 'error');
    } finally {
      setSavingBooking(false);
    }
  };

  const handleDeleteBooking = async (b: SiteVisitBooking) => {
    try {
      await deleteSiteVisitBooking(b.id, b.bookingNumber);
      notify(`Deleted site visit ${b.bookingNumber}.`, 'success');
      if (selected?.id === b.id) setSelected(null);
      setConfirmDeleteId(null);
      await onRefresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to delete booking.', 'error');
    }
  };

  const filteredBookings = useMemo(() => {
    const q = search.trim().toLowerCase();
    return bookings.filter((b) => {
      const okStatus = statusFilter === 'All' || b.status === statusFilter;
      const okSearch =
        !q ||
        b.bookingNumber.toLowerCase().includes(q) ||
        b.customerName.toLowerCase().includes(q) ||
        b.phone.toLowerCase().includes(q) ||
        b.pincode.toLowerCase().includes(q) ||
        b.siteAddress.toLowerCase().includes(q);
      return okStatus && okSearch;
    });
  }, [bookings, search, statusFilter]);

  const stats = useMemo(() => {
    const pending = bookings.filter((b) => b.status === 'Pending').length;
    const freeCount = bookings.filter((b) => b.isFreeVisit).length;
    const paidCount = bookings.filter((b) => !b.isFreeVisit).length;
    return { total: bookings.length, pending, freeCount, paidCount };
  }, [bookings]);

  const directionsUrl = (b: SiteVisitBooking) => {
    const origin = encodeURIComponent(b.baseAddressUsed || formSettings.baseLocationAddress);
    const dest =
      b.mapLat !== 0 || b.mapLng !== 0
        ? `${b.mapLat},${b.mapLng}`
        : encodeURIComponent(b.mapLocationLabel || b.siteAddress);
    return `https://www.google.com/maps/dir/?api=1&origin=${origin}&destination=${dest}&travelmode=driving`;
  };

  return (
    <div className="space-y-6">
      {/* Header & Sub-tab Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl text-[#142019]">Site Visits & Distance Pricing</h1>
          <p className="text-sm text-[#5A6B60]">
            Manage free radius rules, extra-distance charges, and customer site visit approvals.
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-[#D8E2DB] bg-white p-1 self-start">
          <button
            type="button"
            onClick={() => setSubTab('bookings')}
            className={cn(
              'px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer',
              subTab === 'bookings' ? 'bg-[#143A28] text-white' : 'text-[#45564C] hover:text-[#142019]'
            )}
          >
            Bookings ({bookings.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('settings')}
            className={cn(
              'inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer',
              subTab === 'settings' ? 'bg-[#143A28] text-white' : 'text-[#45564C] hover:text-[#142019]'
            )}
          >
            <Settings2 className="w-3.5 h-3.5" />
            Site Visit Settings
          </button>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#D8E2DB] rounded-xl p-4">
          <p className="text-xs text-[#5A6B60]">Total Requests</p>
          <p className="font-mono text-2xl font-semibold text-[#142019] mt-1 tabular-nums">{stats.total}</p>
        </div>
        <div className="bg-white border border-[#D8E2DB] rounded-xl p-4">
          <p className="text-xs text-[#5A6B60]">Pending Approval</p>
          <p className="font-mono text-2xl font-semibold text-amber-700 mt-1 tabular-nums">{stats.pending}</p>
        </div>
        <div className="bg-white border border-[#D8E2DB] rounded-xl p-4">
          <p className="text-xs text-[#5A6B60]">Free Visits (≤ {formSettings.freeRadiusKm} km)</p>
          <p className="font-mono text-2xl font-semibold text-[#143A28] mt-1 tabular-nums">{stats.freeCount}</p>
        </div>
        <div className="bg-white border border-[#D8E2DB] rounded-xl p-4">
          <p className="text-xs text-[#5A6B60]">Chargeable (&gt; {formSettings.freeRadiusKm} km)</p>
          <p className="font-mono text-2xl font-semibold text-[#142019] mt-1 tabular-nums">{stats.paidCount}</p>
        </div>
      </div>

      {subTab === 'settings' ? (
        <form
          onSubmit={handleSaveSettings}
          className="bg-white border border-[#D8E2DB] rounded-2xl p-6 sm:p-8 space-y-6 max-w-3xl"
        >
          <div className="flex items-start justify-between gap-4 border-b border-[#E7F0EA] pb-4">
            <div>
              <h2 className="text-lg font-semibold text-[#142019]">Site Visit Settings</h2>
              <p className="text-xs text-[#5A6B60] mt-0.5">
                Changes apply immediately to distance calculations on the public &ldquo;Book a Free Site Visit&rdquo; form.
              </p>
            </div>
            <label className="inline-flex items-center gap-2 cursor-pointer shrink-0">
              <span className="text-xs font-medium text-[#142019]">
                {formSettings.enabled ? 'Booking Enabled' : 'Booking Disabled'}
              </span>
              <input
                type="checkbox"
                checked={formSettings.enabled}
                onChange={(e) => setFormSettings({ ...formSettings, enabled: e.target.checked })}
                className="w-4 h-4 accent-[#143A28]"
              />
            </label>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[#142019]">
              Business Base Location (Origin for Road Distance) *
            </label>
            {hasApiKey ? (
              <APIProvider apiKey={apiKey} language="en" region="IN">
                <BaseLocationPicker
                  value={formSettings.baseLocationAddress}
                  onChangeAddress={(val) =>
                    setFormSettings((prev) => ({
                      ...prev,
                      baseLocationAddress: val,
                      baseLocationLat: 0,
                      baseLocationLng: 0,
                    }))
                  }
                  onSelectPlace={(address, lat, lng) =>
                    setFormSettings((prev) => ({
                      ...prev,
                      baseLocationAddress: address,
                      baseLocationLat: lat,
                      baseLocationLng: lng,
                    }))
                  }
                />
              </APIProvider>
            ) : (
              <input
                required
                type="text"
                value={formSettings.baseLocationAddress}
                onChange={(e) =>
                  setFormSettings({ ...formSettings, baseLocationAddress: e.target.value })
                }
                placeholder="Enter full nursery / office address"
                className="w-full px-3.5 py-2.5 text-sm border border-[#D8E2DB] rounded-lg"
              />
            )}
            <p className="text-[11px] text-[#5A6B60]">
              {formSettings.baseLocationLat !== 0 || formSettings.baseLocationLng !== 0
                ? `Pinned coordinates: ${formSettings.baseLocationLat.toFixed(5)}, ${formSettings.baseLocationLng.toFixed(5)}`
                : 'Select from Google Maps suggestions to pin exact coordinates for faster routing.'}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[#142019]">Free Site Visit Radius (km) *</span>
              <input
                required
                type="number"
                min="0"
                step="0.5"
                value={formSettings.freeRadiusKm}
                onChange={(e) =>
                  setFormSettings({
                    ...formSettings,
                    freeRadiusKm: Math.max(0, Number(e.target.value) || 0),
                  })
                }
                className="w-full px-3.5 py-2.5 text-sm font-mono border border-[#D8E2DB] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#143A28]/20 focus:border-[#143A28]"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[#142019]">Charge Option Beyond Radius *</span>
              <select
                value={formSettings.chargeMode}
                onChange={(e) =>
                  setFormSettings({
                    ...formSettings,
                    chargeMode: e.target.value as SiteVisitChargeMode,
                  })
                }
                className="w-full px-3 py-2.5 text-sm border border-[#D8E2DB] rounded-lg bg-white"
              >
                <option value="per_km">Per Kilometre (extra km)</option>
                <option value="fixed">Fixed Charge (flat fee)</option>
              </select>
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[#142019]">
                Charges Beyond {formSettings.freeRadiusKm} km ({currencySymbol}
                {formSettings.chargeMode === 'per_km' ? '/km' : ' flat'}) *
              </span>
              <input
                required
                type="number"
                min="0"
                step="1"
                value={formSettings.chargeRate}
                onChange={(e) =>
                  setFormSettings({
                    ...formSettings,
                    chargeRate: Math.max(0, Number(e.target.value) || 0),
                  })
                }
                className="w-full px-3.5 py-2.5 text-sm font-mono border border-[#D8E2DB] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#143A28]/20 focus:border-[#143A28]"
              />
            </label>
          </div>

          {formSettings.chargeRate === 0 && (
            <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-xs text-amber-900">
              Your extra-distance rate is currently <strong>{formatCurrency(0, currencySymbol)}</strong>. Customers outside{' '}
              {formSettings.freeRadiusKm} km will see &ldquo;To be confirmed by team&rdquo; until you enter a rate above.
            </div>
          )}

          <label className="flex items-center gap-2.5 text-xs font-medium text-[#142019] cursor-pointer">
            <input
              type="checkbox"
              checked={formSettings.allowManualOverride}
              onChange={(e) =>
                setFormSettings({ ...formSettings, allowManualOverride: e.target.checked })
              }
              className="w-4 h-4 accent-[#143A28]"
            />
            Allow Manual Charge Override when approving individual site visit bookings
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-[#142019]">Customer Policy Summary</span>
            <textarea
              rows={3}
              value={formSettings.policyNote}
              onChange={(e) => setFormSettings({ ...formSettings, policyNote: e.target.value })}
              placeholder="Explain the free radius and distance charge policy clearly to customers..."
              className="w-full px-3.5 py-2.5 text-sm border border-[#D8E2DB] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#143A28]/20 focus:border-[#143A28]"
            />
          </label>

          <div className="pt-2">
            <button
              type="submit"
              disabled={savingSettings}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-[#143A28] text-white text-sm font-semibold hover:bg-[#1B4D36] disabled:opacity-60 cursor-pointer"
            >
              {savingSettings ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              {savingSettings ? 'Saving Settings...' : 'Save Site Visit Settings'}
            </button>
          </div>
        </form>
      ) : (
        <div className="space-y-4">
          {/* Filters */}
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-[#5A6B60] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search booking #, name, phone, pincode..."
                className="w-full pl-9 pr-3 py-2 text-sm border border-[#D8E2DB] rounded-lg bg-white"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 text-sm border border-[#D8E2DB] rounded-lg bg-white"
            >
              <option value="All">All Statuses</option>
              {SITE_VISIT_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>

          {/* Bookings Table */}
          <div className="bg-white border border-[#D8E2DB] rounded-2xl overflow-hidden">
            {filteredBookings.length === 0 ? (
              <div className="py-14 text-center text-sm text-[#5A6B60]">
                No site visit bookings match your filters yet.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="bg-[#F8FAF8] border-b border-[#D8E2DB] text-[11px] uppercase tracking-wider text-[#5A6B60]">
                      <th className="py-3 px-4">Booking</th>
                      <th className="py-3 px-4">Customer</th>
                      <th className="py-3 px-4">Service & Slot</th>
                      <th className="py-3 px-4">Distance</th>
                      <th className="py-3 px-4">Visit Fee</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EEF3EF]">
                    {filteredBookings.map((b) => (
                      <tr key={b.id} className="hover:bg-[#F8FAF8]/80">
                        <td className="py-3.5 px-4">
                          <p className="font-mono text-xs font-semibold text-[#143A28]">{b.bookingNumber}</p>
                          <p className="text-[11px] text-[#5A6B60]">PIN {b.pincode}</p>
                        </td>
                        <td className="py-3.5 px-4">
                          <p className="font-medium text-[#142019]">{b.customerName}</p>
                          <p className="text-xs text-[#5A6B60]">{b.phone}</p>
                        </td>
                        <td className="py-3.5 px-4">
                          <p className="text-xs font-medium text-[#142019]">{b.requiredService}</p>
                          <p className="text-[11px] text-[#5A6B60]">
                            {b.preferredDate} · {b.preferredTime}
                          </p>
                        </td>
                        <td className="py-3.5 px-4">
                          <p className="font-mono text-xs font-semibold text-[#142019] tabular-nums">
                            {b.distanceKm.toFixed(2)} km
                          </p>
                          <p className={cn('text-[11px] font-medium', b.isFreeVisit ? 'text-[#1B4D36]' : 'text-amber-700')}>
                            {b.isFreeVisit ? 'Within free radius' : 'Outside free radius'}
                          </p>
                        </td>
                        <td className="py-3.5 px-4">
                          <p className="font-mono text-xs font-semibold text-[#142019] tabular-nums">
                            {b.finalCharge === 0 && b.isFreeVisit
                              ? 'FREE'
                              : b.finalCharge > 0
                              ? formatCurrency(b.finalCharge, currencySymbol)
                              : 'TBC'}
                          </p>
                          {b.manualOverride && (
                            <p className="text-[10px] text-blue-700 font-medium">Override</p>
                          )}
                          {b.chargeApproved && (
                            <p className="text-[10px] text-[#1B4D36] font-medium">Approved</p>
                          )}
                        </td>
                        <td className="py-3.5 px-4">
                          <span
                            className={cn(
                              'inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-medium border whitespace-nowrap',
                              STATUS_BADGE[b.status]
                            )}
                          >
                            {b.status}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => openBooking(b)}
                            className="px-3 py-1.5 rounded-lg border border-[#D8E2DB] bg-white text-xs font-medium text-[#143A28] hover:bg-[#E7F0EA] cursor-pointer"
                          >
                            Manage
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Booking Detail & Charge Override Drawer */}
      {selected && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div className="fixed inset-0 bg-black/40" onClick={() => setSelected(null)} />
          <aside className="relative w-full max-w-lg bg-white h-[100dvh] overflow-y-auto scroll-y-touch safe-top safe-bottom shadow-2xl border-l border-[#D8E2DB] flex flex-col">
            <div className="sticky top-0 bg-white z-10 px-6 py-4 border-b border-[#D8E2DB] flex items-center justify-between gap-3">
              <div>
                <p className="font-mono text-xs font-semibold text-[#1B4D36]">{selected.bookingNumber}</p>
                <h3 className="text-lg font-semibold text-[#142019]">{selected.customerName}</h3>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="p-2 rounded-lg hover:bg-[#F2F7F3] cursor-pointer"
                aria-label="Close booking details"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-5 flex-1">
              {/* Customer & Route Info */}
              <div className="bg-[#F8FAF8] border border-[#D8E2DB] rounded-xl p-4 space-y-2.5 text-xs">
                <p>
                  <span className="text-[#5A6B60]">Phone:</span>{' '}
                  <span className="font-medium text-[#142019]">{selected.phone}</span>
                </p>
                <p>
                  <span className="text-[#5A6B60]">Service:</span>{' '}
                  <span className="font-medium text-[#142019]">{selected.requiredService}</span>
                </p>
                <p>
                  <span className="text-[#5A6B60]">Site Address:</span>{' '}
                  <span className="text-[#142019]">{selected.siteAddress}</span> (PIN: {selected.pincode})
                </p>
                {selected.mapLocationLabel && selected.mapLocationLabel !== selected.siteAddress && (
                  <p>
                    <span className="text-[#5A6B60]">Google Maps Pin:</span>{' '}
                    <span className="text-[#142019]">{selected.mapLocationLabel}</span>
                  </p>
                )}
                <div className="pt-2 flex flex-wrap gap-2">
                  <a
                    href={directionsUrl(selected)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-[#D8E2DB] text-xs font-medium text-[#143A28] hover:bg-[#E7F0EA]"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    Directions
                  </a>
                  <a
                    href={buildWhatsAppUrl(
                      selected.phone,
                      `Hello ${selected.customerName}, regarding your RS Landscaping site visit ${selected.bookingNumber} (${selected.distanceKm.toFixed(2)} km, Fee: ${editState.finalCharge === 0 && selected.isFreeVisit ? 'FREE' : formatCurrency(editState.finalCharge, currencySymbol)}). Status: ${editState.status}. Slot: ${editState.preferredDate} ${editState.preferredTime}.`
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#143A28] text-white text-xs font-medium hover:bg-[#1B4D36]"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    WhatsApp Customer
                  </a>
                </div>
              </div>

              {/* Distance & Policy Breakdown */}
              <div
                className={cn(
                  'rounded-xl border p-4 space-y-2 text-xs',
                  selected.isFreeVisit
                    ? 'bg-[#EDF5EF] border-[#B9D4C2]'
                    : 'bg-amber-50 border-amber-200'
                )}
              >
                <div className="flex items-center gap-2 font-semibold text-[#142019]">
                  <ShieldCheck className={cn('w-4 h-4', selected.isFreeVisit ? 'text-[#143A28]' : 'text-amber-800')} />
                  <span>
                    {selected.isFreeVisit
                      ? 'Eligible for FREE Site Visit'
                      : 'Outside Free Radius — Chargeable'}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <div>
                    <p className="text-[#5A6B60]">Road Distance</p>
                    <p className="font-mono font-semibold tabular-nums">
                      {selected.distanceKm.toFixed(2)} km {selected.durationText ? `(${selected.durationText})` : ''}
                    </p>
                  </div>
                  <div>
                    <p className="text-[#5A6B60]">Policy at Booking</p>
                    <p className="font-mono font-medium tabular-nums">
                      Free ≤ {selected.freeRadiusKm} km · {selected.chargeMode === 'per_km' ? `${formatCurrency(selected.chargeRate, currencySymbol)}/km` : `${formatCurrency(selected.chargeRate, currencySymbol)} flat`}
                    </p>
                  </div>
                  <div>
                    <p className="text-[#5A6B60]">Auto-Calculated Fee</p>
                    <p className="font-mono font-semibold tabular-nums">
                      {selected.isFreeVisit ? 'FREE' : formatCurrency(selected.calculatedCharge, currencySymbol)}
                    </p>
                  </div>
                </div>
              </div>

              {/* Admin Approval & Manual Charge Override Controls */}
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-[#142019]">Status</span>
                    <select
                      value={editState.status}
                      onChange={(e) => setEditState({ ...editState, status: e.target.value as SiteVisitStatus })}
                      className="w-full px-3 py-2 text-sm border border-[#D8E2DB] rounded-lg bg-white"
                    >
                      {SITE_VISIT_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-[#142019]">Final Charge ({currencySymbol})</span>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      disabled={!formSettings.allowManualOverride && !editState.manualOverride}
                      value={editState.finalCharge}
                      onChange={(e) =>
                        setEditState({
                          ...editState,
                          finalCharge: Math.max(0, Number(e.target.value) || 0),
                          manualOverride: true,
                        })
                      }
                      className="w-full px-3 py-2 text-sm font-mono border border-[#D8E2DB] rounded-lg disabled:bg-[#F2F7F3]"
                    />
                  </label>
                </div>

                <div className="flex flex-wrap gap-4">
                  <label className="inline-flex items-center gap-2 text-xs font-medium text-[#142019] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editState.manualOverride}
                      onChange={(e) =>
                        setEditState((prev) => ({
                          ...prev,
                          manualOverride: e.target.checked,
                          finalCharge: e.target.checked ? prev.finalCharge : selected.calculatedCharge,
                        }))
                      }
                      className="w-4 h-4 accent-[#143A28]"
                    />
                    Manual Charge Override
                  </label>

                  <label className="inline-flex items-center gap-2 text-xs font-medium text-[#142019] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editState.chargeApproved}
                      onChange={(e) => setEditState({ ...editState, chargeApproved: e.target.checked })}
                      className="w-4 h-4 accent-[#143A28]"
                    />
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#143A28]" />
                    Charge Approved
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-[#142019]">Visit Date</span>
                    <input
                      type="date"
                      value={editState.preferredDate}
                      onChange={(e) => setEditState({ ...editState, preferredDate: e.target.value })}
                      className="w-full px-3 py-2 text-sm border border-[#D8E2DB] rounded-lg"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-[#142019]">Time Slot</span>
                    <select
                      value={editState.preferredTime}
                      onChange={(e) => setEditState({ ...editState, preferredTime: e.target.value })}
                      className="w-full px-3 py-2 text-sm border border-[#D8E2DB] rounded-lg bg-white"
                    >
                      {SITE_VISIT_TIME_SLOTS.map((slot) => (
                        <option key={slot} value={slot}>
                          {slot}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[#142019]">Admin Notes</span>
                  <textarea
                    rows={3}
                    value={editState.adminNotes}
                    onChange={(e) => setEditState({ ...editState, adminNotes: e.target.value })}
                    placeholder="Site access notes, fee justification, technician assigned..."
                    className="w-full px-3 py-2 text-sm border border-[#D8E2DB] rounded-lg"
                  />
                </label>
              </div>
            </div>

            <div className="sticky bottom-0 bg-white border-t border-[#D8E2DB] px-6 py-4 flex items-center justify-between gap-3">
              {confirmDeleteId === selected.id ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleDeleteBooking(selected)}
                    className="px-3 py-2 rounded-lg bg-red-600 text-white text-xs font-semibold hover:bg-red-700 cursor-pointer"
                  >
                    Confirm Delete
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(null)}
                    className="px-3 py-2 rounded-lg border border-[#D8E2DB] text-xs font-medium cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteId(selected.id)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium text-red-700 hover:bg-red-50 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete
                </button>
              )}

              <button
                type="button"
                disabled={savingBooking}
                onClick={() => void handleSaveBooking()}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#143A28] text-white text-sm font-semibold hover:bg-[#1B4D36] disabled:opacity-60 cursor-pointer"
              >
                {savingBooking && <Loader2 className="w-4 h-4 animate-spin" />}
                Save Changes
              </button>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
