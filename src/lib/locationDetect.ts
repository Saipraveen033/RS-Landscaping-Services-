export interface DetectedAddress {
  formattedAddress: string;
  area: string;
  city: string;
  district: string;
  state: string;
  pincode: string;
  lat: number;
  lng: number;
  distanceKm: number;
}

const DEFAULT_BASE_COORDS = { lat: 17.4319, lng: 78.4073 }; // Jubilee Hills, Hyderabad

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

function getCurrentPosition(): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      reject(new Error('Location detection is not supported on this device. Please enter your address manually.'));
      return;
    }
    navigator.geolocation.getCurrentPosition(resolve, (err) => {
      if (err.code === err.PERMISSION_DENIED) {
        reject(new Error('Location permission denied. Please allow location access or enter your address manually.'));
      } else if (err.code === err.TIMEOUT) {
        reject(new Error('Location request timed out. Please try again or enter your address manually.'));
      } else {
        reject(new Error('Unable to detect your location right now. Please enter your address manually.'));
      }
    }, {
      enableHighAccuracy: true,
      timeout: 12000,
      maximumAge: 60000,
    });
  });
}

const GEOCODE_CACHE_PREFIX = 'rs_geo_cache_v1_';
const MIN_GEOCODE_INTERVAL_MS = 1500;
const geocodeMemoryCache = new Map<string, Omit<DetectedAddress, 'distanceKm'>>();
let lastGeocodeRequestMs = 0;

function cacheKeyForCoords(lat: number, lng: number): string {
  return `${lat.toFixed(4)},${lng.toFixed(4)}`;
}

function readCachedAddress(key: string): Omit<DetectedAddress, 'distanceKm'> | null {
  const mem = geocodeMemoryCache.get(key);
  if (mem) return mem;
  try {
    const raw = sessionStorage.getItem(`${GEOCODE_CACHE_PREFIX}${key}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Omit<DetectedAddress, 'distanceKm'>;
    if (parsed && typeof parsed.formattedAddress === 'string') {
      geocodeMemoryCache.set(key, parsed);
      return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

function writeCachedAddress(key: string, value: Omit<DetectedAddress, 'distanceKm'>): void {
  geocodeMemoryCache.set(key, value);
  try {
    sessionStorage.setItem(`${GEOCODE_CACHE_PREFIX}${key}`, JSON.stringify(value));
  } catch {
    // ignore storage errors
  }
}

export async function detectCurrentAddress(
  baseLat = DEFAULT_BASE_COORDS.lat,
  baseLng = DEFAULT_BASE_COORDS.lng
): Promise<DetectedAddress> {
  const position = await getCurrentPosition();
  const lat = position.coords.latitude;
  const lng = position.coords.longitude;
  const distanceKm = haversineKm(baseLat, baseLng, lat, lng);
  const key = cacheKeyForCoords(lat, lng);

  const cached = readCachedAddress(key);
  if (cached) {
    return { ...cached, lat, lng, distanceKm };
  }

  const now = Date.now();
  if (now - lastGeocodeRequestMs < MIN_GEOCODE_INTERVAL_MS) {
    return {
      formattedAddress: `GPS Location (${lat.toFixed(5)}, ${lng.toFixed(5)})`,
      area: '',
      city: '',
      district: '',
      state: '',
      pincode: '',
      lat,
      lng,
      distanceKm,
    };
  }
  lastGeocodeRequestMs = now;

  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
      String(lat)
    )}&lon=${encodeURIComponent(String(lng))}&addressdetails=1`;
    const res = await fetch(url, {
      headers: { Accept: 'application/json' },
    });
    if (res.status === 429 || !res.ok) {
      throw new Error('Reverse geocoding rate-limited or unavailable');
    }
    const data = (await res.json()) as {
      display_name?: string;
      address?: Record<string, string | undefined>;
    };
    const addr = data.address || {};
    const area = addr.suburb || addr.neighbourhood || addr.residential || addr.locality || addr.quarter || '';
    const city = addr.city || addr.town || addr.village || addr.municipality || '';
    const district = addr.state_district || addr.county || addr.district || '';
    const state = addr.state || '';
    const pincode = (addr.postcode || '').trim();
    const parts = [
      addr.house_number,
      addr.road,
      area,
      city,
      district && district !== city ? district : '',
      state,
      pincode,
    ].filter(Boolean);
    const formattedAddress =
      (parts.length >= 2 ? parts.join(', ') : data.display_name || '').trim() ||
      `Lat ${lat.toFixed(5)}, Lng ${lng.toFixed(5)}`;

    const resolved: Omit<DetectedAddress, 'distanceKm'> = {
      formattedAddress,
      area,
      city,
      district,
      state,
      pincode,
      lat,
      lng,
    };
    writeCachedAddress(key, resolved);

    return {
      ...resolved,
      distanceKm,
    };
  } catch {
    return {
      formattedAddress: `GPS Location (${lat.toFixed(5)}, ${lng.toFixed(5)})`,
      area: '',
      city: '',
      district: '',
      state: '',
      pincode: '',
      lat,
      lng,
      distanceKm,
    };
  }
}
