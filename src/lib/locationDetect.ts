export interface DetectedAddress {
  lat: number;
  lng: number;
  formattedAddress: string;
  area: string;
  city: string;
  district: string;
  state: string;
  pincode: string;
  distanceKm: number;
}

const DEFAULT_OFFICE_LAT = 17.4326;
const DEFAULT_OFFICE_LNG = 78.4071;

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

function getGoogleComponent(
  components: Array<{ long_name: string; types: string[] }>,
  ...types: string[]
): string {
  for (const type of types) {
    const match = components.find((c) => c.types.includes(type));
    if (match?.long_name) return match.long_name;
  }
  return '';
}

export async function detectCurrentAddress(options?: {
  officeLat?: number;
  officeLng?: number;
}): Promise<DetectedAddress> {
  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    throw new Error('Location detection is not supported on this browser. Please enter your address manually.');
  }

  const pos = await new Promise<GeolocationPosition>((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: true,
      timeout: 12000,
      maximumAge: 30000,
    });
  }).catch((err: GeolocationPositionError) => {
    if (err?.code === 1) {
      throw new Error('Location permission was denied. Please allow location access or type your address.');
    }
    if (err?.code === 3) {
      throw new Error('Location request timed out. Please try again or enter your address.');
    }
    throw new Error('Unable to detect your GPS location right now.');
  });

  const lat = pos.coords.latitude;
  const lng = pos.coords.longitude;
  const officeLat = options?.officeLat ?? DEFAULT_OFFICE_LAT;
  const officeLng = options?.officeLng ?? DEFAULT_OFFICE_LNG;
  const distanceKm = haversineKm(officeLat, officeLng, lat, lng);

  // 1. Try Google Maps Geocoding REST API when key is configured
  const apiKey = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '').trim();
  if (apiKey) {
    try {
      const res = await fetch(
        `https://maps.googleapis.com/maps/api/geocode/json?latlng=${lat},${lng}&key=${encodeURIComponent(apiKey)}`
      );
      if (res.ok) {
        const data = (await res.json()) as {
          status: string;
          results?: Array<{
            formatted_address: string;
            address_components: Array<{ long_name: string; types: string[] }>;
          }>;
        };
        if (data.status === 'OK' && data.results && data.results[0]) {
          const top = data.results[0];
          const comps = top.address_components || [];
          const area = getGoogleComponent(comps, 'sublocality_level_1', 'sublocality', 'neighborhood', 'route');
          const city = getGoogleComponent(comps, 'locality', 'administrative_area_level_3');
          const district = getGoogleComponent(comps, 'administrative_area_level_2');
          const state = getGoogleComponent(comps, 'administrative_area_level_1');
          const pincode = getGoogleComponent(comps, 'postal_code');
          return {
            lat,
            lng,
            formattedAddress: top.formatted_address,
            area,
            city,
            district,
            state,
            pincode,
            distanceKm,
          };
        }
      }
    } catch {
      // Fall through to Nominatim reverse geocoding
    }
  }

  // 2. Fallback: OpenStreetMap Nominatim reverse geocoding (no API key required)
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&addressdetails=1`,
      { headers: { Accept: 'application/json' } }
    );
    if (res.ok) {
      const data = (await res.json()) as {
        display_name?: string;
        address?: Record<string, string | undefined>;
      };
      const addr = data.address || {};
      const area = addr.suburb || addr.neighbourhood || addr.road || addr.quarter || addr.village || '';
      const city = addr.city || addr.town || addr.municipality || addr.village || '';
      const district = addr.state_district || addr.county || '';
      const state = addr.state || '';
      const pincode = addr.postcode || '';
      const builtParts = [area, city, district, state].filter(
        (v, i, arr) => v && arr.indexOf(v) === i
      );
      const formattedAddress =
        data.display_name || (builtParts.length > 0 ? builtParts.join(', ') : `${lat.toFixed(5)}, ${lng.toFixed(5)}`);
      return {
        lat,
        lng,
        formattedAddress,
        area,
        city,
        district,
        state,
        pincode,
        distanceKm,
      };
    }
  } catch {
    // Fall through to coordinate label
  }

  return {
    lat,
    lng,
    formattedAddress: `GPS Location (${lat.toFixed(5)}, ${lng.toFixed(5)})`,
    area: '',
    city: '',
    district: '',
    state: '',
    pincode: '',
    distanceKm,
  };
}
