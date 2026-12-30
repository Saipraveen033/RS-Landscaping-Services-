import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);

export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const storage = getStorage(app);

export const FIREBASE_CONFIG = firebaseConfig;

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
      return false;
    }
    // Permission denied still confirms live server connectivity.
    return true;
  }
}

void testConnection();

export function getAuthErrorMessage(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code || '')
      : '';
  const raw = error instanceof Error ? error.message : String(error || '');
  const key = code || raw;

  if (key.includes('auth/unauthorized-domain')) {
    const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
    return `Sign-in domain "${host}" is not authorized in Firebase Authentication. Add "${host}" under Authentication → Settings → Authorized domains in the Firebase Console.`;
  }
  if (key.includes('auth/popup-blocked')) {
    return 'Sign-in pop-up was blocked by your browser. Allow pop-ups for this site and try again.';
  }
  if (key.includes('auth/popup-closed-by-user') || key.includes('auth/cancelled-popup-request')) {
    return 'Sign-in was cancelled before completing.';
  }
  if (key.includes('auth/operation-not-allowed') || key.includes('auth/configuration-not-found')) {
    return 'This sign-in method is not enabled in Firebase Authentication. Please use Continue with Google or enable it in the Firebase Console.';
  }
  if (key.includes('auth/invalid-credential') || key.includes('auth/wrong-password') || key.includes('auth/user-not-found')) {
    return 'Invalid email or password.';
  }
  if (key.includes('auth/email-already-in-use')) {
    return 'An account with this email already exists. Try signing in instead.';
  }
  if (key.includes('auth/weak-password')) {
    return 'Please choose a stronger password (at least 6 characters).';
  }
  if (key.includes('auth/invalid-email')) {
    return 'Please enter a valid email address.';
  }
  if (
    key.includes('auth/too-many-requests') ||
    key.toLowerCase().includes('rate exceeded') ||
    key.toLowerCase().includes('resource-exhausted')
  ) {
    return 'Too many requests right now. Please wait a moment and try again.';
  }
  if (key.includes('auth/network-request-failed')) {
    return 'Network error during sign-in. Check your internet connection and try again.';
  }
  return raw || 'Authentication failed. Please try again.';
}

export function getStorageErrorMessage(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code || '')
      : '';
  const raw = error instanceof Error ? error.message : String(error || '');
  const key = code || raw;

  if (key.includes('storage/unauthorized')) {
    return 'You do not have permission to upload to Firebase Storage. Verify you are signed in and Storage rules are published.';
  }
  if (key.includes('storage/unauthenticated')) {
    return 'Please sign in before uploading images.';
  }
  if (key.includes('storage/bucket-not-found') || key.includes('storage/project-not-found')) {
    return 'Firebase Storage bucket is not initialized for this project. Enable Storage in the Firebase Console, or paste a direct image URL.';
  }
  if (key.includes('storage/quota-exceeded')) {
    return 'Firebase Storage quota exceeded. Paste a hosted image URL instead.';
  }
  if (key.includes('storage/retry-limit-exceeded')) {
    return 'Upload timed out due to network issues. Please try again or paste a direct image link.';
  }
  if (key.includes('storage/canceled')) {
    return 'Upload was cancelled.';
  }
  if (key.includes('storage/unknown')) {
    return 'Direct cloud file upload is unavailable because Firebase Storage is not enabled or its rules/CORS are not active yet. Paste a direct image link below (auto-uploads) or pick from the Studio Library.';
  }
  return raw || 'Could not upload file to cloud storage. Try pasting a direct image link.';
}
