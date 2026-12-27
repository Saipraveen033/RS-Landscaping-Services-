import React, { useState } from 'react';
import { ArrowLeft, KeyRound, Loader2, LogOut, ShieldAlert } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { ADMIN_OWNER_EMAIL } from '../../types/crm';

interface AdminLoginProps {
  onBackToSite: () => void;
}

export function AdminLogin({ onBackToSite }: AdminLoginProps) {
  const { user, isAdmin, checkingRole, signInWithGoogle, signInWithEmail, resetPassword, logout } = useAuth();
  const [mode, setMode] = useState<'login' | 'forgot'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  const handleGoogle = async () => {
    setError('');
    setInfo('');
    setSubmitting(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google sign-in failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setSubmitting(true);
    try {
      if (mode === 'forgot') {
        await resetPassword(email);
        setInfo('Password reset link sent if an account exists for that email.');
      } else {
        await signInWithEmail(email, password);
      }
    } catch (err) {
      const raw = err instanceof Error ? err.message : 'Authentication failed.';
      if (raw.includes('operation-not-allowed') || raw.includes('configuration-not-found')) {
        setError(
          'Email/Password sign-in is not yet enabled in Firebase Console (Authentication → Sign-in method → Email/Password). Use Google Sign-In above, or enable Email/Password in the console.'
        );
      } else if (raw.includes('invalid-credential') || raw.includes('wrong-password')) {
        setError('Invalid email or password.');
      } else {
        setError(raw);
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (checkingRole) {
    return (
      <div className="min-h-screen bg-[#F8FAF8] flex items-center justify-center p-6">
        <div className="flex items-center gap-3 text-sm text-[#143A28]">
          <Loader2 className="w-5 h-5 animate-spin" />
          <span>Verifying administrator access...</span>
        </div>
      </div>
    );
  }

  // Signed in, but not an authorized admin
  if (user && !isAdmin) {
    return (
      <div className="min-h-screen bg-[#F8FAF8] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-[#D8E2DB] rounded-xl p-8 space-y-5 text-center">
          <div className="mx-auto w-12 h-12 rounded-full bg-amber-50 text-amber-700 flex items-center justify-center">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <h1 className="font-display text-2xl text-[#142019]">Access Restricted</h1>
          <p className="text-sm text-[#5A6B60] leading-relaxed">
            You are signed in as <span className="font-medium text-[#142019]">{user.email}</span>
            {!user.emailVerified ? ' (email not yet verified)' : ''}. This account does not have CRM administrator access.
          </p>
          <p className="text-xs text-[#5A6B60]">
            Primary owner account: <span className="font-mono">{ADMIN_OWNER_EMAIL}</span>. Owners can grant additional team members access in CRM Settings.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
            <button
              type="button"
              onClick={() => void logout()}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#143A28] text-white text-sm font-medium hover:bg-[#1B4D36] cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              Sign Out
            </button>
            <button
              type="button"
              onClick={onBackToSite}
              className="px-5 py-2.5 rounded-lg border border-[#D8E2DB] text-sm font-medium text-[#142019] hover:bg-[#F2F7F3] cursor-pointer"
            >
              Back to Website
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8FAF8] flex flex-col">
      <div className="p-6">
        <button
          type="button"
          onClick={onBackToSite}
          className="inline-flex items-center gap-2 text-sm font-medium text-[#143A28] hover:underline cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Public Website
        </button>
      </div>

      <div className="flex-1 flex items-center justify-center px-6 pb-16">
        <div className="w-full max-w-md bg-white border border-[#D8E2DB] rounded-xl p-8 space-y-6">
          <div className="space-y-3 text-center">
            <img
              src="/assets/aistudio/Premium_RS_Landscaping_Logo_e2586ade.png"
              alt="RS Landscaping Services"
              className="h-24 w-auto mx-auto object-contain"
            />
            <h1 className="font-display text-2xl text-[#142019]">Admin CRM Portal</h1>
            <p className="text-sm text-[#5A6B60]">
              {mode === 'login'
                ? 'Sign in with an authorized administrator account.'
                : 'Request a password reset link for your admin email.'}
            </p>
          </div>

          {error && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 leading-relaxed">
              {error}
            </div>
          )}
          {info && (
            <div className="p-3 rounded-lg bg-[#E7F0EA] border border-[#B6D4BE] text-xs text-[#143A28] leading-relaxed">
              {info}
            </div>
          )}

          {mode === 'login' && (
            <>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleGoogle()}
                className="w-full flex items-center justify-center gap-3 px-4 py-2.5 rounded-lg bg-[#143A28] text-white text-sm font-medium hover:bg-[#1B4D36] transition-colors disabled:opacity-60 cursor-pointer"
              >
                {submitting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="currentColor"
                      d="M21.35 11.1h-9.18v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27c3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10c5.35 0 9.25-3.67 9.25-9.09c0-1.15-.15-1.81-.15-1.81Z"
                    />
                  </svg>
                )}
                Continue with Google
              </button>

              <div className="relative flex items-center justify-center">
                <span className="w-full border-t border-[#E7F0EA]" />
                <span className="bg-white px-3 text-xs text-[#76877C] absolute">or email & password</span>
              </div>
            </>
          )}

          <form onSubmit={handleEmailSubmit} className="space-y-4">
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[#142019]">Admin Email</span>
              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@company.com"
                className="w-full px-3.5 py-2.5 text-sm border border-[#D8E2DB] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#143A28]/20 focus:border-[#143A28]"
              />
            </label>

            {mode === 'login' && (
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[#142019]">Password</span>
                <input
                  required
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
                  className="w-full px-3.5 py-2.5 text-sm border border-[#D8E2DB] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#143A28]/20 focus:border-[#143A28]"
                />
              </label>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-[#D8E2DB] bg-[#F8FAF8] text-sm font-medium text-[#142019] hover:bg-[#E7F0EA] transition-colors disabled:opacity-60 cursor-pointer"
            >
              <KeyRound className="w-4 h-4 text-[#143A28]" />
              {mode === 'login' ? 'Sign In with Email' : 'Send Reset Link'}
            </button>
          </form>

          <div className="text-center">
            <button
              type="button"
              onClick={() => {
                setMode(mode === 'login' ? 'forgot' : 'login');
                setError('');
                setInfo('');
              }}
              className="text-xs font-medium text-[#143A28] hover:underline cursor-pointer"
            >
              {mode === 'login' ? 'Forgot password?' : 'Back to sign in'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
