import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useAuth } from './AuthContext';
import { fetchCustomerProfile, saveCustomerProfile } from '../lib/serviceBookingService';
import { CustomerProfile, SavedAddress } from '../types/serviceBooking';

export interface CustomerExtras {
  verifiedPhone: string;
  preferredServiceId: string;
  preferredTimeSlot: string;
  avatarUrl: string;
}

export interface GuestCustomerDetails {
  displayName: string;
  phone: string;
  email: string;
}

export interface RecentOrderSummary {
  orderNumber: string;
  date: string;
  itemCount: number;
  totalAmount: number;
  status: string;
}

interface UpdateProfileInput {
  displayName?: string;
  email?: string;
  phone?: string;
  savedAddresses?: SavedAddress[];
  extras?: Partial<CustomerExtras>;
}

interface CustomerProfileContextValue {
  profile: CustomerProfile | null;
  extras: CustomerExtras;
  guestDetails: GuestCustomerDetails;
  loading: boolean;
  needsOnboarding: boolean;
  defaultAddress: SavedAddress | null;
  recentOrders: RecentOrderSummary[];
  effectiveName: string;
  effectivePhone: string;
  effectiveEmail: string;
  refreshProfile: () => Promise<void>;
  updateProfile: (updates: UpdateProfileInput) => Promise<void>;
  saveDefaultAddress: (addr: SavedAddress) => Promise<void>;
  saveGuestDetails: (details: Partial<GuestCustomerDetails>) => void;
  rememberBookingPreference: (serviceId: string, timeSlot: string) => void;
}

const DEFAULT_EXTRAS: CustomerExtras = {
  verifiedPhone: '',
  preferredServiceId: '',
  preferredTimeSlot: '',
  avatarUrl: '',
};

const DEFAULT_GUEST: GuestCustomerDetails = {
  displayName: '',
  phone: '',
  email: '',
};

const GUEST_STORAGE_KEY = 'rs_guest_customer_v1';
const EXTRAS_KEY_PREFIX = 'rs_customer_extras_v1_';
const RECENT_ORDERS_KEY = 'rs_recent_orders_v1';

function safeReadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWriteJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota or privacy-mode errors
  }
}

const CustomerProfileContext = createContext<CustomerProfileContextValue | null>(null);

export function CustomerProfileProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [profile, setProfile] = useState<CustomerProfile | null>(null);
  const [extras, setExtras] = useState<CustomerExtras>(DEFAULT_EXTRAS);
  const [guestDetails, setGuestDetails] = useState<GuestCustomerDetails>(() =>
    safeReadJson<GuestCustomerDetails>(GUEST_STORAGE_KEY, DEFAULT_GUEST)
  );
  const [recentOrders, setRecentOrders] = useState<RecentOrderSummary[]>(() =>
    safeReadJson<RecentOrderSummary[]>(RECENT_ORDERS_KEY, [])
  );
  const [loading, setLoading] = useState<boolean>(false);

  const loadExtrasForUid = useCallback((uid?: string) => {
    const key = uid ? `${EXTRAS_KEY_PREFIX}${uid}` : `${EXTRAS_KEY_PREFIX}guest`;
    return { ...DEFAULT_EXTRAS, ...safeReadJson<Partial<CustomerExtras>>(key, {}) };
  }, []);

  const persistExtras = useCallback((next: CustomerExtras, uid?: string) => {
    const key = uid ? `${EXTRAS_KEY_PREFIX}${uid}` : `${EXTRAS_KEY_PREFIX}guest`;
    safeWriteJson(key, next);
  }, []);

  const refreshProfile = useCallback(async () => {
    setRecentOrders(safeReadJson<RecentOrderSummary[]>(RECENT_ORDERS_KEY, []));
    if (!user) {
      setProfile(null);
      setExtras(loadExtrasForUid(undefined));
      return;
    }

    setLoading(true);
    try {
      const storedExtras = loadExtrasForUid(user.uid);
      setExtras(storedExtras);
      const remote = await fetchCustomerProfile(user.uid);
      setProfile(remote);
    } catch {
      // Keep current local state if offline or permission-restricted
    } finally {
      setLoading(false);
    }
  }, [user, loadExtrasForUid]);

  useEffect(() => {
    void refreshProfile();
  }, [refreshProfile]);

  const updateProfile = useCallback(
    async (updates: UpdateProfileInput) => {
      if (updates.extras) {
        const nextExtras = { ...extras, ...updates.extras };
        setExtras(nextExtras);
        persistExtras(nextExtras, user?.uid);
      }

      if (!user) {
        const nextGuest: GuestCustomerDetails = {
          displayName: updates.displayName ?? guestDetails.displayName,
          phone: updates.phone ?? guestDetails.phone,
          email: updates.email ?? guestDetails.email,
        };
        setGuestDetails(nextGuest);
        safeWriteJson(GUEST_STORAGE_KEY, nextGuest);
        return;
      }

      const merged: CustomerProfile = {
        uid: user.uid,
        displayName: (updates.displayName ?? profile?.displayName ?? user.displayName ?? '').trim(),
        email: (updates.email ?? profile?.email ?? user.email ?? '').trim(),
        phone: (updates.phone ?? profile?.phone ?? guestDetails.phone ?? '').trim(),
        savedAddresses: updates.savedAddresses ?? profile?.savedAddresses ?? [],
      };

      await saveCustomerProfile({
        uid: merged.uid,
        displayName: merged.displayName,
        email: merged.email,
        phone: merged.phone,
        savedAddresses: merged.savedAddresses,
      });

      setProfile(merged);
    },
    [user, profile, extras, guestDetails, persistExtras]
  );

  const saveDefaultAddress = useCallback(
    async (addr: SavedAddress) => {
      const cleanAddr: SavedAddress = {
        label: addr.label.trim() || 'Home',
        address: addr.address.trim(),
        pincode: addr.pincode.trim() || '500033',
        mapLocationLabel: (addr.mapLocationLabel || addr.address).trim(),
      };
      if (!cleanAddr.address) return;
      const existing = profile?.savedAddresses || [];
      const next = [
        cleanAddr,
        ...existing.filter(
          (a) => a.address.trim().toLowerCase() !== cleanAddr.address.toLowerCase()
        ),
      ].slice(0, 6);
      await updateProfile({ savedAddresses: next });
    },
    [profile?.savedAddresses, updateProfile]
  );

  const saveGuestDetails = useCallback((details: Partial<GuestCustomerDetails>) => {
    setGuestDetails((prev) => {
      const next: GuestCustomerDetails = {
        displayName: (details.displayName ?? prev.displayName).trim(),
        phone: (details.phone ?? prev.phone).trim(),
        email: (details.email ?? prev.email).trim(),
      };
      safeWriteJson(GUEST_STORAGE_KEY, next);
      return next;
    });
  }, []);

  const rememberBookingPreference = useCallback(
    (serviceId: string, timeSlot: string) => {
      setExtras((prev) => {
        const next: CustomerExtras = {
          ...prev,
          preferredServiceId: serviceId,
          preferredTimeSlot: timeSlot,
        };
        persistExtras(next, user?.uid);
        return next;
      });
    },
    [persistExtras, user?.uid]
  );

  const defaultAddress = useMemo(
    () => (profile?.savedAddresses && profile.savedAddresses.length > 0 ? profile.savedAddresses[0] : null),
    [profile?.savedAddresses]
  );

  const effectiveName = (profile?.displayName || user?.displayName || guestDetails.displayName || '').trim();
  const effectivePhone = (profile?.phone || extras.verifiedPhone || guestDetails.phone || '').trim();
  const effectiveEmail = (profile?.email || user?.email || guestDetails.email || '').trim();

  const needsOnboarding = Boolean(user && !loading && (!profile?.displayName || !profile?.phone));

  const value = useMemo<CustomerProfileContextValue>(
    () => ({
      profile,
      extras,
      guestDetails,
      loading,
      needsOnboarding,
      defaultAddress,
      recentOrders,
      effectiveName,
      effectivePhone,
      effectiveEmail,
      refreshProfile,
      updateProfile,
      saveDefaultAddress,
      saveGuestDetails,
      rememberBookingPreference,
    }),
    [
      profile,
      extras,
      guestDetails,
      loading,
      needsOnboarding,
      defaultAddress,
      recentOrders,
      effectiveName,
      effectivePhone,
      effectiveEmail,
      refreshProfile,
      updateProfile,
      saveDefaultAddress,
      saveGuestDetails,
      rememberBookingPreference,
    ]
  );

  return (
    <CustomerProfileContext.Provider value={value}>{children}</CustomerProfileContext.Provider>
  );
}

export function useCustomerProfile(): CustomerProfileContextValue {
  const ctx = useContext(CustomerProfileContext);
  if (!ctx) {
    throw new Error('useCustomerProfile must be used inside CustomerProfileProvider');
  }
  return ctx;
}
