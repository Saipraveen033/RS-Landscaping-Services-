import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Loader2, LogIn, ShoppingBag, User, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useCustomerProfile } from '../../context/CustomerProfileContext';
import { getAuthErrorMessage } from '../../lib/firebase';
import { useToast } from '../Toast';

interface QuickLoginModalProps {
  onClose: () => void;
  onSuccess?: () => void;
}

export function QuickLoginModal({ onClose, onSuccess }: QuickLoginModalProps) {
  const { signInWithGoogle } = useAuth();
  const { effectiveName, effectivePhone, effectiveEmail, saveGuestDetails } = useCustomerProfile();
  const { notify } = useToast();

  const [name, setName] = useState(effectiveName);
  const [phone, setPhone] = useState(effectivePhone);
  const [email, setEmail] = useState(effectiveEmail);
  const [busyGoogle, setBusyGoogle] = useState(false);

  const handleGoogle = async () => {
    setBusyGoogle(true);
    try {
      // Save any details already typed so they merge automatically after Google sign-in
      if (name.trim() || phone.trim()) {
        saveGuestDetails({ displayName: name, phone, email });
      }
      await signInWithGoogle();
      notify('Signed in! Continue shopping.', 'success');
      onSuccess?.();
      onClose();
    } catch (err) {
      notify(getAuthErrorMessage(err), 'error');
    } finally {
      setBusyGoogle(false);
    }
  };

  const handleQuickContinue = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    const cleanPhone = phone.replace(/[^0-9]/g, '');
    if (cleanName.length < 2) {
      notify('Please enter your name.', 'error');
      return;
    }
    if (cleanPhone.length < 7) {
      notify('Please enter a valid mobile number.', 'error');
      return;
    }
    saveGuestDetails({
      displayName: cleanName,
      phone: phone.trim(),
      email: email.trim(),
    });
    notify(`Welcome, ${cleanName.split(/\s+/)[0]}! Continue shopping.`, 'success');
    onSuccess?.();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center p-0 sm:p-4">
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.14 }}
        onClick={onClose}
        className="absolute inset-0 bg-[#0C2218]/55 backdrop-blur-sm"
      />
      <motion.div
        initial={{ opacity: 0, y: 18, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.18, ease: 'easeOut' }}
        className="relative z-10 w-full max-w-sm bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl p-6 space-y-5 safe-bottom"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#DDF2E2] text-[#174D35] flex items-center justify-center shrink-0">
              <User className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-[#174D35] leading-tight">Quick Sign In</h2>
              <p className="text-xs text-[#52665A]">One quick step — then keep shopping.</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-8 h-8 rounded-xl bg-[#F5F8F4] text-[#174D35] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Single-step details form — no password, no redirect */}
        <form onSubmit={handleQuickContinue} className="space-y-3">
          <input
            type="text"
            required
            placeholder="Your Name *"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full px-4 py-3 rounded-xl border border-[#D8E2DB] bg-[#F5F8F4] text-sm text-[#14221A] outline-none focus:border-[#174D35]"
          />
          <input
            type="tel"
            required
            placeholder="Mobile Number *"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="w-full px-4 py-3 rounded-xl border border-[#D8E2DB] bg-[#F5F8F4] text-sm text-[#14221A] outline-none focus:border-[#174D35]"
          />
          <input
            type="email"
            placeholder="Email (optional)"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full px-4 py-3 rounded-xl border border-[#D8E2DB] bg-[#F5F8F4] text-sm text-[#14221A] outline-none focus:border-[#174D35]"
          />
          <button
            type="submit"
            className="w-full py-3.5 rounded-xl bg-[#174D35] text-white text-sm font-bold hover:bg-[#258653] transition-colors flex items-center justify-center gap-2 cursor-pointer shadow-md"
          >
            <ShoppingBag className="w-4 h-4" />
            Continue Shopping
          </button>
        </form>

        <div className="relative text-center">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-[#E3EBE5]" />
          </div>
          <span className="relative bg-white px-3 text-[11px] font-medium text-[#6B7F72]">
            or 1-tap sign in
          </span>
        </div>

        <button
          type="button"
          disabled={busyGoogle}
          onClick={() => void handleGoogle()}
          className="w-full py-3 rounded-xl border border-[#D8E2DB] bg-white text-[#174D35] text-sm font-semibold hover:bg-[#F5F8F4] disabled:opacity-60 flex items-center justify-center gap-2 cursor-pointer"
        >
          {busyGoogle ? <Loader2 className="w-4 h-4 animate-spin" /> : <LogIn className="w-4 h-4" />}
          Continue with Google
        </button>
      </motion.div>
    </div>
  );
}
