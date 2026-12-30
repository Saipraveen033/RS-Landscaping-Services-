import React, { useEffect, useState } from 'react';
import { CheckCircle2, Loader2, ShieldCheck, UserCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useCustomerProfile } from '../../context/CustomerProfileContext';
import { useToast } from '../Toast';

interface OneTimeProfileSetupProps {
  onComplete?: () => void;
}

export function OneTimeProfileSetup({ onComplete }: OneTimeProfileSetupProps) {
  const { user } = useAuth();
  const { profile, extras, updateProfile } = useCustomerProfile();
  const { notify } = useToast();

  const [displayName, setDisplayName] = useState(profile?.displayName || user?.displayName || '');
  const [phone, setPhone] = useState(profile?.phone || extras.verifiedPhone || '');
  const [email, setEmail] = useState(profile?.email || user?.email || '');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!displayName && (profile?.displayName || user?.displayName)) {
      setDisplayName(profile?.displayName || user?.displayName || '');
    }
    if (!phone && (profile?.phone || extras.verifiedPhone)) {
      setPhone(profile?.phone || extras.verifiedPhone || '');
    }
    if (!email && (profile?.email || user?.email)) {
      setEmail(profile?.email || user?.email || '');
    }
  }, [profile, user, extras.verifiedPhone, displayName, phone, email]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = displayName.trim();
    const cleanPhone = phone.trim();
    const digits = cleanPhone.replace(/[^0-9]/g, '');

    if (cleanName.length < 2) {
      notify('Please enter your full name.', 'error');
      return;
    }
    if (digits.length < 7) {
      notify('Please enter a valid mobile number.', 'error');
      return;
    }

    setSaving(true);
    try {
      await updateProfile({
        displayName: cleanName,
        phone: cleanPhone,
        email: email.trim(),
        extras: { verifiedPhone: cleanPhone },
      });
      notify('Profile saved! We will auto-fill these details on future bookings.', 'success');
      onComplete?.();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not save your profile.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const isComplete = Boolean(profile?.displayName && profile?.phone);

  return (
    <form onSubmit={handleSave} className="glass-panel p-5 sm:p-6 space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-[#DDF2E2] text-[#174D35] flex items-center justify-center shrink-0">
            <UserCheck className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-[#174D35]">
              {isComplete ? 'Saved Customer Profile' : 'One-Time Profile Setup'}
            </h2>
            <p className="text-xs text-[#52665A]">
              Save your details once — they auto-fill across all bookings and orders.
            </p>
          </div>
        </div>
        {isComplete && (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#DDF2E2] text-[#258653] text-[11px] font-bold shrink-0">
            <ShieldCheck className="w-3.5 h-3.5" /> Saved
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <label className="block space-y-1">
          <span className="text-xs font-semibold text-[#174D35]">Full Name *</span>
          <input
            type="text"
            required
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="Your full name"
            className="w-full rounded-xl border border-[#D8E2DB] bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#174D35]"
          />
        </label>
        <label className="block space-y-1">
          <span className="text-xs font-semibold text-[#174D35]">Mobile Number *</span>
          <input
            type="tel"
            required
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+91 98765 43210"
            className="w-full rounded-xl border border-[#D8E2DB] bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#174D35]"
          />
        </label>
        <label className="block space-y-1">
          <span className="text-xs font-semibold text-[#174D35]">Email (optional)</span>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="w-full rounded-xl border border-[#D8E2DB] bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#174D35]"
          />
        </label>
      </div>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#174D35] text-white text-xs font-bold hover:bg-[#258653] disabled:opacity-60 cursor-pointer"
        >
          {saving ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <CheckCircle2 className="w-3.5 h-3.5" />
          )}
          {saving ? 'Saving…' : isComplete ? 'Update Profile' : 'Save Profile'}
        </button>
      </div>
    </form>
  );
}
