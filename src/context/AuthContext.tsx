import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  GoogleAuthProvider,
  User,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import { ADMIN_OWNER_EMAIL } from '../types/crm';

interface AuthContextValue {
  user: User | null;
  authReady: boolean;
  isAdmin: boolean;
  adminRole: 'Owner' | 'Manager' | 'Staff' | null;
  checkingRole: boolean;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (name: string, email: string, password: string) => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminRole, setAdminRole] = useState<'Owner' | 'Manager' | 'Staff' | null>(null);
  const [checkingRole, setCheckingRole] = useState(false);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (!currentUser) {
        setIsAdmin(false);
        setAdminRole(null);
        setAuthReady(true);
        setCheckingRole(false);
        return;
      }

      setCheckingRole(true);
      try {
        if (currentUser.emailVerified && currentUser.email === ADMIN_OWNER_EMAIL) {
          setIsAdmin(true);
          setAdminRole('Owner');
        } else if (currentUser.emailVerified) {
          const snap = await getDoc(doc(db, 'admins', currentUser.uid));
          if (snap.exists()) {
            const data = snap.data() as { role?: 'Owner' | 'Manager' | 'Staff' };
            setIsAdmin(true);
            setAdminRole(data.role || 'Staff');
          } else {
            setIsAdmin(false);
            setAdminRole(null);
          }
        } else {
          setIsAdmin(false);
          setAdminRole(null);
        }
      } catch (err) {
        console.warn('Role check error:', err);
        setIsAdmin(false);
        setAdminRole(null);
      } finally {
        setCheckingRole(false);
        setAuthReady(true);
      }
    });
    return unsub;
  }, []);

  const signInWithGoogle = async () => {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    await signInWithPopup(auth, provider);
  };

  const signInWithEmail = async (email: string, password: string) => {
    await signInWithEmailAndPassword(auth, email.trim(), password);
  };

  const registerWithEmail = async (name: string, email: string, password: string) => {
    const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
    if (name.trim()) {
      await updateProfile(cred.user, { displayName: name.trim().slice(0, 80) });
    }
  };

  const resetPassword = async (email: string) => {
    await sendPasswordResetEmail(auth, email.trim());
  };

  const logout = async () => {
    await signOut(auth);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        authReady,
        isAdmin,
        adminRole,
        checkingRole,
        signInWithGoogle,
        signInWithEmail,
        registerWithEmail,
        resetPassword,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
