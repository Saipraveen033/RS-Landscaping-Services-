/**
 * Web Crypto helpers for Workforce CRM:
 * - Salted SHA-256 passcode hashing (never stores plaintext PINs).
 * - AES-GCM encryption for registered biometric face templates.
 * - Multi-frame live face liveness check & normalized 8x8 perceptual face vector matching.
 * - Secure random feedback token generation.
 */

function toHex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

export async function sha256Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const hash = await crypto.subtle.digest('SHA-256', data);
  return toHex(hash);
}

/** Formats as `salt:hash` using a random 12-byte salt. */
export async function hashPasscode(passcode: string): Promise<string> {
  const saltBytes = new Uint8Array(12);
  crypto.getRandomValues(saltBytes);
  const salt = toHex(saltBytes.buffer);
  const digest = await sha256Hex(`${salt}:${passcode.trim()}`);
  return `${salt}:${digest}`;
}

export async function verifyPasscode(passcode: string, stored: string): Promise<boolean> {
  if (!stored || !stored.includes(':')) return false;
  const [salt, expected] = stored.split(':');
  if (!salt || !expected) return false;
  const actual = await sha256Hex(`${salt}:${passcode.trim()}`);
  if (actual.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < actual.length; i++) {
    diff |= actual.charCodeAt(i) ^ expected.charCodeAt(i);
  }
  return diff === 0;
}

export function generateSecureToken(bytesLen = 16): string {
  const arr = new Uint8Array(bytesLen);
  crypto.getRandomValues(arr);
  return toHex(arr.buffer);
}

/**
 * Derives a per-worker AES-GCM key from the worker ID & app domain salt,
 * encrypting the biometric vector JSON so raw descriptors are not stored in plaintext.
 */
async function deriveBiometricKey(workerCode: string): Promise<CryptoKey> {
  const raw = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(`rs-landscaping-bio-v1:${workerCode}`)
  );
  return crypto.subtle.importKey('raw', raw, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
}

export async function encryptBiometricTemplate(
  workerCode: string,
  vector: number[]
): Promise<{ encryptedTemplate: string; iv: string; descriptorDigest: string }> {
  const payload = JSON.stringify({ v: 1, workerCode, vector, t: Date.now() });
  const key = await deriveBiometricKey(workerCode);
  const ivBytes = new Uint8Array(12);
  crypto.getRandomValues(ivBytes);
  const cipher = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: ivBytes },
    key,
    new TextEncoder().encode(payload)
  );
  const descriptorDigest = await sha256Hex(payload);
  return {
    encryptedTemplate: toBase64(new Uint8Array(cipher)),
    iv: toBase64(ivBytes),
    descriptorDigest,
  };
}

/**
 * Extracts a normalized 64-element (8x8) grayscale face structure vector from the center
 * oval of a live video frame canvas. Normalizes mean/variance for lighting invariance.
 */
export function extractFaceVectorFromCanvas(canvas: HTMLCanvasElement): number[] {
  const sample = document.createElement('canvas');
  sample.width = 8;
  sample.height = 8;
  const sCtx = sample.getContext('2d');
  if (!sCtx) return new Array(64).fill(0);

  // Crop center square (approx face region inside camera guide oval)
  const size = Math.min(canvas.width, canvas.height) * 0.62;
  const sx = (canvas.width - size) / 2;
  const sy = (canvas.height - size) / 2;
  sCtx.drawImage(canvas, sx, sy, size, size, 0, 0, 8, 8);
  const data = sCtx.getImageData(0, 0, 8, 8).data;

  const vals: number[] = [];
  let sum = 0;
  for (let i = 0; i < data.length; i += 4) {
    const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    vals.push(lum);
    sum += lum;
  }
  const mean = sum / vals.length;
  let sq = 0;
  for (let i = 0; i < vals.length; i++) {
    sq += (vals[i] - mean) * (vals[i] - mean);
  }
  const std = Math.sqrt(sq / vals.length) || 1;
  return vals.map((v) => Math.round(((v - mean) / std) * 1000) / 1000);
}

/**
 * Compares two live camera frames captured ~650ms apart for subtle natural motion /
 * micro-expression shift (liveness signal), rejecting perfectly static printed photos.
 */
export function computeFrameLivenessScore(
  frameA: Uint8ClampedArray,
  frameB: Uint8ClampedArray
): number {
  if (frameA.length !== frameB.length || frameA.length === 0) return 0;
  let diffSum = 0;
  let brightness = 0;
  const step = 16; // sample every 4th pixel for speed on low-end Android
  let samples = 0;
  for (let i = 0; i < frameA.length; i += step) {
    const lA = 0.299 * frameA[i] + 0.587 * frameA[i + 1] + 0.114 * frameA[i + 2];
    const lB = 0.299 * frameB[i] + 0.587 * frameB[i + 1] + 0.114 * frameB[i + 2];
    diffSum += Math.abs(lA - lB);
    brightness += lB;
    samples++;
  }
  const avgDiff = diffSum / Math.max(1, samples);
  const avgBright = brightness / Math.max(1, samples);

  // Too dark or completely frozen frame fails liveness
  if (avgBright < 22 || avgBright > 248) return 28;
  if (avgDiff < 0.8) return 35; // Static photo suspected
  if (avgDiff > 65) return 58; // Too much shake/cut
  // Natural live head/blink motion lands cleanly in 1.5..24 range
  const normalized = 76 + Math.min(22, avgDiff * 1.4);
  return Math.round(normalized);
}

/** Cosine similarity mapped to 0..100 confidence score. */
export function compareFaceVectors(a: number[], b: number[]): number {
  if (!a.length || a.length !== b.length) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  if (!denom) return 0;
  const cos = dot / denom; // -1..1
  return Math.round(Math.max(0, Math.min(100, ((cos + 1) / 2) * 100)));
}
