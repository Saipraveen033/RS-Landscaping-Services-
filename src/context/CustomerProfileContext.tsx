import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useAuth } from './AuthContext';
import { CustomerProfile, SavedAddress } from '../types/serviceBooking';
import { fetchCustomerProfile, saveCustomerProfile } from '../lib/serviceBookingService';

export interface LocalOrderSummary {
  orderNumber: string;
  totalAmount: number;
  itemCount: number;
  date: string;
  status: string;
}

interface CustomerProfileExtras {
  photoUrl?: string;
  otpVerified?: boolean;
  verifiedPhone?: string;
  preferredServiceId?: string;
  preferredTimeSlot?: string;
}

interface CustomerProfileContextValue {
  profile: CustomerProfile | null;
  extras: CustomerProfileExtras;
  loadingProfile: boolean;
  needsOnboarding: boolean;
  defaultAddress: SavedAddress | null;
  recentOrders: LocalOrderSummary[];
  refreshProfile: () => Promise<void>;
  updateProfile: (params: {
    displayName?: string;
    email?: string;
    phone?: string;
    savedAddresses?: SavedAddress[];
    extras?: Partial<CustomerProfileExtras>;
  }) => Promise<void>;
  saveDefaultAddress: (addr: SavedAddress) => Promise<void>;
  rememberBookingPreference: (serviceId: string, timeSlot: string) => void;
  recordLocalOrder: (order: LocalOrderSummary) => void;
}

const CustomerProfileContext = createContext<CustomerProfileContextValue | null>(null);

const EXTRAS_KEY_PREFIX = 'rs_customer_extras_';
const ORDERS_KEY = 'rs_customer_recent_orders';

function readExtras(uid: string): CustomerProfileExtras {
  try {
    const raw = localStorage.getItem(`${EXTRAS_KEY_PREFIX}${uid}`);
    return raw ? (JSON.parse(raw) as CustomerProfileExtras) : {};
  } catch {
    return {};
  }
}

function writeExtras(uid: string, extras: CustomerProfileExtras): void {
  try {
    localStorage.setItem(`${EXTRAS_KEY_PREFIX}${uid}`, JSON.stringify(extras));
  } catch {
    // ignore storage quota errors
  }
}

function readRecentOrders(): LocalOrderSummary[] {
  try {
    const raw = localStorage.getItem(ORDERS_KEY);
    return raw ? (JSON.parse(raw) as LocalOrderSummary[]) : [];
  } catch {
    return [];
  }
}

export function CustomerProfileProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [profile, setProfile] = useState<CustomerProfile | null>(null);
  const [extras, setExtras] = useState<CustomerProfileExtras>({});
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [recentOrders, setRecentOrders] = useState<LocalOrderSummary[]>(() => readRecentOrders());

  const refreshProfile = useCallback(async () => {
    if (!user) {
      setProfile(null);
      setExtras({});
      return;
    }
    setLoadingProfile(true);
    try {
      const storedExtras = readExtras(user.uid);
      setExtras(storedExtras);
      const prof = await fetchCustomerProfile(user.uid).catch(() => null);
      if (prof) {
        setProfile(prof);
      } else {
        setProfile({
          uid: user.uid,
          displayName: user.displayName || '',
          email: user.email || '',
          phone: storedExtras.verifiedPhone || '',
          savedAddresses: [],
        });
      }
    } finally {
      setLoadingProfile(false);
    }
  }, [user]);

  useEffect(() => {
    void refreshProfile();
  }, [refreshProfile]);

  const updateProfile = useCallback(
    async (params: {
      displayName?: string;
      email?: string;
      phone?: string;
      savedAddresses?: SavedAddress[];
      extras?: Partial<CustomerProfileExtras>;
    }) => {
      if (!user) return;
      const nextDisplayName = (params.displayName ?? profile?.displayName ?? user.displayName ?? 'Customer').trim();
      const nextEmail = (params.email ?? profile?.email ?? user.email ?? '').trim();
      const nextPhone = (params.phone ?? profile?.phone ?? '').trim();
      const nextAddresses = params.savedAddresses ?? profile?.savedAddresses ?? [];

      await saveCustomerProfile({
        uid: user.uid,
        displayName: nextDisplayName,
        email: nextEmail,
        phone: nextPhone,
        savedAddresses: nextAddresses,
      });

      const nextProfile: CustomerProfile = {
        uid: user.uid,
        displayName: nextDisplayName,
        email: nextEmail,
        phone: nextPhone,
        savedAddresses: nextAddresses,
      };
      setProfile(nextProfile);

      if (params.extras) {
        const merged = { ...extras, ...params.extras };
        setExtras(merged);
        writeExtras(user.uid, merged);
      }
    },
    [user, profile, extras]
  );

  const saveDefaultAddress = useCallback(
    async (addr: SavedAddress) => {
      if (!user) return;
      const existing = profile?.savedAddresses ?? [];
      const deduped = existing.filter(
        (a) => a.address.trim().toLowerCase() !== addr.address.trim().toLowerCase()
      );
      const nextAddresses = [addr, ...deduped].slice(0, 6);
      await updateProfile({ savedAddresses: nextAddresses });
    },
    [user, profile, updateProfile]
  );

  const rememberBookingPreference = useCallback(
    (serviceId: string, timeSlot: string) => {
      if (!user) return;
      const merged = {
        ...extras,
        preferredServiceId: serviceId,
        preferredTimeSlot: timeSlot,
      };
      setExtras(merged);
      writeExtras(user.uid, merged);
    },
    [user, extras]
  );

  const recordLocalOrder = useCallback((order: LocalOrderSummary) => {
    setRecentOrders((prev) => {
      const next = [order, ...prev.filter((o) => o.orderNumber !== order.orderNumber)].slice(0, 20);
      try {
        localStorage.setItem(ORDERS_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const defaultAddress =
    profile?.savedAddresses && profile.savedAddresses.length > 0 ? profile.savedAddresses[0] : null;

  const needsOnboarding = Boolean(
    user && !loadingProfile && (!profile?.displayName?.trim() || !profile?.phone?.trim())
  );

  return (
    <CustomerProfileContext.Provider
      value={{
        profile,
        extras,
        loadingProfile,
        needsOnboarding,
        defaultAddress,
        recentOrders,
        refreshProfile,
        updateProfile,
        saveDefaultAddress,
        rememberBookingPreference,
        recordLocalOrder,
      }}
    >
      {children}
    </CustomerProfileContext.Provider>
  );
}

export function useCustomerProfile(): CustomerProfileContextValue {
  const ctx = useContext(CustomerProfileContext);
  if (!ctx) throw new Error('useCustomerProfile must be used inside CustomerProfileProvider');
  return ctx;
}
