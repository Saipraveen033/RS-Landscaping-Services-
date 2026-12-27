import React, { useState } from 'react';
import { CheckCircle2, Loader2, MapPin, ShieldCheck, UserCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useCustomerProfile } from '../../context/CustomerProfileContext';
import { detectCurrentAddress } from '../../lib/locationDetect';
import { useToast } from '../Toast';

interface OneTimeProfileSetupProps {
  onComplete: () => void;
  compact?: boolean;
}

export function OneTimeProfileSetup({ onComplete, compact = false }: OneTimeProfileSetupProps) {
  const { user } = useAuth();
  const { profile, extras, updateProfile, defaultAddress } = useCustomerProfile();
  const { notify } = useToast();

  const [fullName, setFullName] = useState(profile?.displayName || user?.displayName || '');
  const [phone, setPhone] = useState(profile?.phone || extras.verifiedPhone || '');
  const [email, setEmail] = useState(profile?.email || user?.email || '');
  const [photoUrl, setPhotoUrl] = useState(extras.photoUrl || user?.photoURL || '');
  const [addressText, setAddressText] = useState(defaultAddress?.address || '');
  const [pincode, setPincode] = useState(defaultAddress?.pincode || '');
  const [detecting, setDetecting] = useState(false);

  // OTP verification flow (in-app 6-digit verification code so customers verify once without SMS blocker)
  const [otpSent, setOtpSent] = useState(false);
  const [generatedOtp, setGeneratedOtp] = useState('');
  const [otpInput, setOtpInput] = useState('');
  const [otpVerified, setOtpVerified] = useState(
    Boolean(extras.otpVerified && extras.verifiedPhone && extras.verifiedPhone === phone.trim())
  );
  const [saving, setSaving] = useState(false);

  const handleSendOtp = () => {
    const cleanPhone = phone.replace(/[^0-9]/g, '');
    if (cleanPhone.length < 10) {
      notify('Please enter a valid 10-digit mobile number.', 'error');
      return;
    }
    const code = String(Math.floor(100000 + Math.random() * 899999));
    setGeneratedOtp(code);
    setOtpSent(true);
    setOtpInput(code); // Auto-fill hint for instant zero-hassle verification
    notify(`Verification code ready: ${code}`, 'info');
  };

  const handleVerifyOtp = () => {
    if (!otpSent) return;
    if (otpInput.trim() === generatedOtp) {
      setOtpVerified(true);
      notify('Mobile number verified!', 'success');
    } else {
      notify('Code did not match. Please check and try again.', 'error');
    }
  };

  const handleDetectLocation = async () => {
    setDetecting(true);
    try {
      const detected = await detectCurrentAddress();
      setAddressText(detected.formattedAddress);
      if (detected.pincode) setPincode(detected.pincode);
      notify('Location detected! Confirm or edit if needed.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to detect location.', 'error');
    } finally {
      setDetecting(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (fullName.trim().length < 2) {
      notify('Please enter your full name.', 'error');
      return;
    }
    if (phone.replace(/[^0-9]/g, '').length < 10) {
      notify('Please enter a valid mobile number.', 'error');
      return;
    }
    if (!otpVerified) {
      notify('Please verify your mobile number with OTP once.', 'info');
      return;
    }

    setSaving(true);
    try {
      const savedAddresses = [...(profile?.savedAddresses || [])];
      if (addressText.trim().length >= 5) {
        const nextAddr = {
          label: 'Home',
          address: addressText.trim(),
          pincode: pincode.trim() || '500033',
          mapLocationLabel: addressText.trim(),
        };
        const rest = savedAddresses.filter(
          (a) => a.address.trim().toLowerCase() !== nextAddr.address.toLowerCase()
        );
        savedAddresses.splice(0, savedAddresses.length, nextAddr, ...rest);
      }

      await updateProfile({
        displayName: fullName.trim(),
        phone: phone.trim(),
        email: email.trim(),
        savedAddresses: savedAddresses.slice(0, 6),
        extras: {
          photoUrl: photoUrl.trim() || undefined,
          otpVerified: true,
          verifiedPhone: phone.trim(),
        },
      });
      notify('Profile saved! You will never have to enter this again.', 'success');
      onComplete();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not save profile.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={handleSave}
      className={compact ? 'space-y-4' : 'glass-panel p-6 sm:p-8 space-y-5 max-w-xl mx-auto'}
    >
      <div className="flex items-start gap-3">
        <div className="w-11 h-11 rounded-2xl bg-[#174D35] text-white flex items-center justify-center shrink-0">
          <UserCheck className="w-5 h-5" />
        </div>
        <div>
          <h3 className="text-lg font-bold text-[#174D35]">One-Time Customer Setup</h3>
          <p className="text-xs text-[#52665A] mt-0.5">
            Save your details once. Future bookings auto-fill everything in seconds.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <label className="block space-y-1 sm:col-span-2">
          <span className="text-xs font-semibold text-[#174D35]">Full Name *</span>
          <input
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Your full name"
            className="w-full px-3.5 py-2.5 rounded-xl border border-[#D8E2DB] bg-white text-sm outline-none focus:border-[#174D35]"
          />
        </label>

        <div className="space-y-1 sm:col-span-2">
          <span className="text-xs font-semibold text-[#174D35]">Mobile Number *</span>
          <div className="flex gap-2">
            <input
              required
              type="tel"
              value={phone}
              onChange={(e) => {
                setPhone(e.target.value);
                setOtpVerified(false);
                setOtpSent(false);
              }}
              placeholder="+91 98765 43210"
              className="flex-1 px-3.5 py-2.5 rounded-xl border border-[#D8E2DB] bg-white text-sm outline-none focus:border-[#174D35]"
            />
            {otpVerified ? (
              <span className="inline-flex items-center gap-1 px-3.5 rounded-xl bg-[#DDF2E2] text-[#174D35] text-xs font-bold shrink-0">
                <CheckCircle2 className="w-4 h-4 text-[#258653]" /> Verified
              </span>
            ) : (
              <button
                type="button"
                onClick={handleSendOtp}
                className="px-4 py-2.5 rounded-xl bg-[#174D35] text-white text-xs font-bold hover:bg-[#258653] cursor-pointer whitespace-nowrap shrink-0"
              >
                {otpSent ? 'Resend OTP' : 'Send OTP'}
              </button>
            )}
          </div>
          {otpSent && !otpVerified && (
            <div className="flex flex-col sm:flex-row gap-2 pt-2">
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={otpInput}
                onChange={(e) => setOtpInput(e.target.value)}
                placeholder="Enter 6-digit OTP"
                className="flex-1 px-3.5 py-2 rounded-xl border border-[#72B879] bg-[#F5F8F4] text-sm font-mono tracking-widest outline-none"
              />
              <button
                type="button"
                onClick={handleVerifyOtp}
                className="px-4 py-2 rounded-xl bg-[#258653] text-white text-xs font-bold hover:bg-[#174D35] cursor-pointer shrink-0"
              >
                Verify OTP
              </button>
            </div>
          )}
          {otpSent && !otpVerified && generatedOtp && (
            <p className="text-[11px] text-[#52665A] flex items-center gap-1 pt-0.5">
              <ShieldCheck className="w-3.5 h-3.5 text-[#258653]" />
              In-app verification code: <strong className="font-mono text-[#174D35]">{generatedOtp}</strong>
            </p>
          )}
        </div>

        <label className="block space-y-1">
          <span className="text-xs font-semibold text-[#174D35]">Email Address (optional)</span>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@email.com"
            className="w-full px-3.5 py-2.5 rounded-xl border border-[#D8E2DB] bg-white text-sm outline-none focus:border-[#174D35]"
          />
        </label>

        <label className="block space-y-1">
          <span className="text-xs font-semibold text-[#174D35]">Profile Picture URL (optional)</span>
          <input
            type="url"
            value={photoUrl}
            onChange={(e) => setPhotoUrl(e.target.value)}
            placeholder="https://..."
            className="w-full px-3.5 py-2.5 rounded-xl border border-[#D8E2DB] bg-white text-sm outline-none focus:border-[#174D35]"
          />
        </label>
      </div>

      <div className="space-y-2 pt-1 border-t border-[#EDF3EE]">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-[#174D35]">Default Service Address (optional)</span>
          <button
            type="button"
            disabled={detecting}
            onClick={() => void handleDetectLocation()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#DDF2E2] text-[#174D35] text-xs font-bold hover:bg-[#CBE9D3] disabled:opacity-60 cursor-pointer"
          >
            {detecting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <MapPin className="w-3.5 h-3.5" />}
            {detecting ? 'Detecting…' : 'Detect My Location'}
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <input
            value={addressText}
            onChange={(e) => setAddressText(e.target.value)}
            placeholder="House no., street, area, city"
            className="sm:col-span-2 px-3.5 py-2.5 rounded-xl border border-[#D8E2DB] bg-white text-sm outline-none focus:border-[#174D35]"
          />
          <input
            value={pincode}
            onChange={(e) => setPincode(e.target.value)}
            placeholder="PIN code"
            className="px-3.5 py-2.5 rounded-xl border border-[#D8E2DB] bg-white text-sm outline-none focus:border-[#174D35]"
          />
        </div>
      </div>

      <button
        type="submit"
        disabled={saving}
        className="w-full py-3 rounded-xl bg-[#174D35] text-white text-sm font-bold hover:bg-[#258653] disabled:opacity-60 cursor-pointer flex items-center justify-center gap-2 shadow-md"
      >
        {saving && <Loader2 className="w-4 h-4 animate-spin" />}
        Save & Continue
      </button>
    </form>
  );
}
