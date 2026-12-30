import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  Map as GoogleMap,
  Pin,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Clock,
  Loader2,
  MapPin,
  MessageCircle,
  Navigation,
  Route as RouteIcon,
  Search,
  ShieldCheck,
} from 'lucide-react';
import {
  ServiceItem,
  SITE_VISIT_TIME_SLOTS,
  SiteContent,
  SiteVisitSettings,
} from '../../types/crm';
import { submitSiteVisitBooking } from '../../lib/dataService';
import { buildWhatsAppUrl, cn, formatCurrency, todayIsoDate } from '../../lib/utils';
import { useToast } from '../Toast';

interface SiteVisitSectionProps {
  content: SiteContent;
  settings: SiteVisitSettings;
  services: ServiceItem[];
}

interface LatLngPoint {
  lat: number;
  lng: number;
}

interface PlacePredictionLike {
  placeId?: string;
  mainText?: { toString(): string } | null;
  secondaryText?: { toString(): string } | null;
  text?: { toString(): string } | null;
  toPlace(): {
    formattedAddress?: string;
    location?: unknown;
    addressComponents?: Array<{ types?: string[]; longText?: string }>;
    fetchFields(opts: { fields: string[] }): Promise<unknown>;
  };
}

interface AutocompleteSuggestionItemLike {
  placePrediction?: PlacePredictionLike | null;
}

interface AutocompleteResponseLike {
  suggestions?: AutocompleteSuggestionItemLike[];
}

interface SearchByTextResponseLike {
  places?: Array<{ location?: unknown; formattedAddress?: string }>;
}

interface PlaceSuggestionItem {
  id: string;
  mainText: string;
  secondaryText: string;
  prediction: PlacePredictionLike;
}

interface DistanceResult {
  distanceKm: number;
  durationText: string;
  originPoint: LatLngPoint | null;
  destinationPoint: LatLngPoint | null;
  path: LatLngPoint[];
  isFreeVisit: boolean;
  calculatedCharge: number;
  extraKm: number;
  baseAddressUsed: string;
  destinationLabelUsed: string;
}

function isQuotaError(err: unknown): boolean {
  const raw = err instanceof Error ? `${err.name} ${err.message}` : String(err ?? '');
  const upper = raw.toUpperCase();
  return (
    upper.includes('429') ||
    upper.includes('RESOURCE_EXHAUSTED') ||
    upper.includes('OVER_QUERY_LIMIT') ||
    upper.includes('OVERQUOTA') ||
    upper.includes('QUOTA') ||
    upper.includes('RATE EXCEEDED') ||
    upper.includes('RATE_LIMIT') ||
    upper.includes('TOO MANY REQUESTS')
  );
}

function formatDurationMs(durationMillis: unknown): string {
  const ms = typeof durationMillis === 'number' ? durationMillis : 0;
  if (ms <= 0) return '';
  const totalMins = Math.max(1, Math.round(ms / 60000));
  if (totalMins < 60) return `${totalMins} min${totalMins === 1 ? '' : 's'}`;
  const hrs = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  return mins > 0 ? `${hrs} hr ${mins} min` : `${hrs} hr`;
}

function toLatLngPoint(value: unknown): LatLngPoint | null {
  if (!value || typeof value !== 'object') return null;
  const candidate = value as { lat?: number | (() => number); lng?: number | (() => number) };
  const lat = typeof candidate.lat === 'function' ? candidate.lat() : candidate.lat;
  const lng = typeof candidate.lng === 'function' ? candidate.lng() : candidate.lng;
  if (typeof lat === 'number' && typeof lng === 'number' && Number.isFinite(lat) && Number.isFinite(lng)) {
    return { lat, lng };
  }
  return null;
}

function computeChargeBreakdown(distanceKm: number, settings: SiteVisitSettings) {
  const freeRadius = Math.max(0, Number(settings.freeRadiusKm) || 0);
  const rate = Math.max(0, Number(settings.chargeRate) || 0);
  const isFreeVisit = distanceKm <= freeRadius;
  const extraKm = isFreeVisit ? 0 : Math.max(0, Math.round((distanceKm - freeRadius) * 100) / 100);
  let calculatedCharge = 0;
  if (!isFreeVisit && rate > 0) {
    calculatedCharge = settings.chargeMode === 'per_km' ? Math.round(extraKm * rate) : Math.round(rate);
  }
  return { isFreeVisit, extraKm, calculatedCharge };
}

function RouteOverlay({
  origin,
  destination,
  path,
}: {
  origin: LatLngPoint | null;
  destination: LatLngPoint | null;
  path: LatLngPoint[];
}) {
  const map = useMap();
  const coreLib = useMapsLibrary('core');
  const mapsLib = useMapsLibrary('maps');

  useEffect(() => {
    if (!map || !mapsLib || path.length < 2) return;
    const line = new mapsLib.Polyline({
      path,
      geodesic: true,
      strokeColor: '#143A28',
      strokeOpacity: 0.9,
      strokeWeight: 5,
      map,
    });
    return () => {
      line.setMap(null);
    };
  }, [map, mapsLib, path]);

  useEffect(() => {
    if (!map || !coreLib) return;
    const points: LatLngPoint[] = [...path];
    if (origin) points.push(origin);
    if (destination) points.push(destination);
    if (points.length === 0) return;

    if (points.length === 1) {
      map.panTo(points[0]);
      map.setZoom(14);
      return;
    }

    const bounds = new coreLib.LatLngBounds();
    points.forEach((pt) => bounds.extend(pt));
    map.fitBounds(bounds, { top: 48, right: 48, bottom: 48, left: 48 });
  }, [map, coreLib, origin, destination, path]);

  return null;
}

interface SiteVisitInnerProps extends SiteVisitSectionProps {
  hasApiKey: boolean;
}

function SiteVisitInner({ content, settings, services, hasApiKey }: SiteVisitInnerProps) {
  const { notify } = useToast();
  const placesLib = useMapsLibrary('places');
  const routesLib = useMapsLibrary('routes');

  const currency = content.currencySymbol || '₹';
  const baseAddress = settings.baseLocationAddress?.trim() || content.businessAddress?.trim() || '';
  const enabledServices = useMemo(() => services.filter((s) => s.enabled !== false), [services]);

  const [basePoint, setBasePoint] = useState<LatLngPoint | null>(() => {
    if (settings.baseLocationLat !== 0 || settings.baseLocationLng !== 0) {
      return { lat: settings.baseLocationLat, lng: settings.baseLocationLng };
    }
    return null;
  });

  // Sync basePoint if admin coordinates update
  useEffect(() => {
    if (settings.baseLocationLat !== 0 || settings.baseLocationLng !== 0) {
      setBasePoint({ lat: settings.baseLocationLat, lng: settings.baseLocationLng });
    }
  }, [settings.baseLocationLat, settings.baseLocationLng]);

  // Resolve base address once via Places API (New) if no lat/lng stored yet
  const resolvedBaseRef = useRef<string>('');
  useEffect(() => {
    if (!hasApiKey || !placesLib || !baseAddress) return;
    if (settings.baseLocationLat !== 0 || settings.baseLocationLng !== 0) return;
    if (resolvedBaseRef.current === baseAddress) return;
    resolvedBaseRef.current = baseAddress;

    placesLib.Place.searchByText({
      textQuery: baseAddress,
      fields: ['location', 'formattedAddress'],
      maxResultCount: 1,
    })
      .then((res: SearchByTextResponseLike) => {
        const pt = toLatLngPoint(res?.places?.[0]?.location);
        if (pt) setBasePoint(pt);
      })
      .catch((err: unknown) => {
        if (isQuotaError(err)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
      });
  }, [hasApiKey, placesLib, baseAddress, settings.baseLocationLat, settings.baseLocationLng]);

  const [form, setForm] = useState({
    customerName: '',
    phone: '',
    siteAddress: '',
    pincode: '',
    requiredService: enabledServices[0]?.title || 'Green Wall Installation',
    preferredDate: todayIsoDate(),
    preferredTime: SITE_VISIT_TIME_SLOTS[0] as string,
  });

  const [locationQuery, setLocationQuery] = useState('');
  const [selectedPlaceLabel, setSelectedPlaceLabel] = useState('');
  const [selectedSitePoint, setSelectedSitePoint] = useState<LatLngPoint | null>(null);
  const [suggestions, setSuggestions] = useState<PlaceSuggestionItem[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);
  const sessionTokenRef = useRef<unknown>(null);
  const lastQueryRef = useRef<string>('');
  const selectingRef = useRef(false);

  const [calculating, setCalculating] = useState(false);
  const [calcError, setCalcError] = useState<string | null>(null);
  const [distanceResult, setDistanceResult] = useState<DistanceResult | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [confirmation, setConfirmation] = useState<{
    bookingNumber: string;
    distanceKm: number;
    isFreeVisit: boolean;
    finalCharge: number;
    preferredDate: string;
    preferredTime: string;
  } | null>(null);

  // Debounced Places API (New) AutocompleteSuggestion lookup
  useEffect(() => {
    if (!hasApiKey || !placesLib) return;
    const q = locationQuery.trim();
    if (selectingRef.current) {
      selectingRef.current = false;
      return;
    }
    if (q.length < 3) {
      setSuggestions([]);
      setShowSuggestions(false);
      return;
    }
    if (q === lastQueryRef.current) return;

    const timer = window.setTimeout(() => {
      lastQueryRef.current = q;
      setLoadingSuggestions(true);
      if (!sessionTokenRef.current) {
        sessionTokenRef.current = new placesLib.AutocompleteSessionToken();
      }
      placesLib.AutocompleteSuggestion.fetchAutocompleteSuggestions({
        input: q,
        sessionToken: sessionTokenRef.current,
        includedRegionCodes: ['in'],
      })
        .then((res: AutocompleteResponseLike) => {
          const items: PlaceSuggestionItem[] = (res?.suggestions || [])
            .map((s: AutocompleteSuggestionItemLike, idx: number) => {
              const pred = s.placePrediction;
              if (!pred) return null;
              return {
                id: pred.placeId || `${idx}-${pred.text?.toString() || ''}`,
                mainText: pred.mainText?.toString() || pred.text?.toString() || '',
                secondaryText: pred.secondaryText?.toString() || '',
                prediction: pred,
              };
            })
            .filter((item): item is PlaceSuggestionItem => item !== null);
          setSuggestions(items);
          setShowSuggestions(items.length > 0);
        })
        .catch((err: unknown) => {
          setSuggestions([]);
          setShowSuggestions(false);
          if (isQuotaError(err)) {
            window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
            setCalcError('Google Maps location search quota reached. Please contact us to confirm your visit.');
          }
        })
        .finally(() => {
          setLoadingSuggestions(false);
        });
    }, 350);

    return () => window.clearTimeout(timer);
  }, [hasApiKey, placesLib, locationQuery]);

  const computeRoadDistance = useCallback(
    async (destPoint: LatLngPoint | null, destLabel: string) => {
      if (!hasApiKey || !routesLib) {
        setCalcError('Google Maps distance calculation is not ready yet. Please try again in a moment.');
        return;
      }
      if (!baseAddress && !basePoint) {
        setCalcError('Business base location is not configured in CRM yet.');
        return;
      }
      if (!destPoint && destLabel.trim().length < 5) {
        setCalcError('Please select a Google Maps location or enter a complete site address.');
        return;
      }

      setCalculating(true);
      setCalcError(null);
      try {
        const originInput = basePoint ? basePoint : baseAddress;
        const destinationInput = destPoint ? destPoint : destLabel.trim();

        const response = await routesLib.Route.computeRoutes({
          origin: originInput,
          destination: destinationInput,
          travelMode: 'DRIVING',
          fields: ['distanceMeters', 'durationMillis', 'path'],
        });

        const route = response?.routes?.[0];
        if (!route || typeof route.distanceMeters !== 'number') {
          setDistanceResult(null);
          setCalcError('Could not find a driving route to that location. Try selecting a nearby landmark from suggestions.');
          return;
        }

        const distanceKm = Math.round((route.distanceMeters / 1000) * 100) / 100;
        const durationText = formatDurationMs(route.durationMillis);
        const pathPoints = Array.isArray(route.path)
          ? route.path
              .map((pt: unknown) => toLatLngPoint(pt))
              .filter((pt: LatLngPoint | null): pt is LatLngPoint => pt !== null)
          : [];

        const originPt = basePoint || pathPoints[0] || null;
        const finalDestPt = destPoint || pathPoints[pathPoints.length - 1] || null;
        if (finalDestPt && !destPoint) {
          setSelectedSitePoint(finalDestPt);
        }
        if (originPt && !basePoint) {
          setBasePoint(originPt);
        }

        const breakdown = computeChargeBreakdown(distanceKm, settings);
        setDistanceResult({
          distanceKm,
          durationText,
          originPoint: originPt,
          destinationPoint: finalDestPt,
          path: pathPoints,
          isFreeVisit: breakdown.isFreeVisit,
          calculatedCharge: breakdown.calculatedCharge,
          extraKm: breakdown.extraKm,
          baseAddressUsed: baseAddress,
          destinationLabelUsed: destLabel.trim(),
        });
      } catch (err) {
        setDistanceResult(null);
        if (isQuotaError(err)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
          setCalcError('Google Maps distance quota reached. Please try again later or message us on WhatsApp.');
        } else {
          setCalcError('Unable to compute driving distance right now. Please refine the address and try again.');
        }
      } finally {
        setCalculating(false);
      }
    },
    [hasApiKey, routesLib, baseAddress, basePoint, settings]
  );

  const handleSelectSuggestion = async (item: PlaceSuggestionItem) => {
    setShowSuggestions(false);
    setSuggestions([]);
    selectingRef.current = true;
    const displayLabel = item.secondaryText ? `${item.mainText}, ${item.secondaryText}` : item.mainText;
    setLocationQuery(displayLabel);
    lastQueryRef.current = displayLabel;

    try {
      const place = item.prediction.toPlace();
      await place.fetchFields({
        fields: ['formattedAddress', 'location', 'displayName', 'addressComponents'],
      });
      const pt = toLatLngPoint(place.location);
      const formatted = place.formattedAddress || displayLabel;
      setSelectedPlaceLabel(formatted);
      setSelectedSitePoint(pt);

      // Pull pincode from address components when available
      let detectedPincode = '';
      if (Array.isArray(place.addressComponents)) {
        const postal = place.addressComponents.find((c: { types?: string[]; longText?: string }) =>
          c.types?.includes('postal_code')
        );
        if (postal?.longText) detectedPincode = postal.longText;
      }

      setForm((prev) => ({
        ...prev,
        siteAddress: prev.siteAddress.trim() ? prev.siteAddress : formatted,
        pincode: prev.pincode.trim() ? prev.pincode : detectedPincode,
      }));

      sessionTokenRef.current = null;
      await computeRoadDistance(pt, formatted);
    } catch (err) {
      sessionTokenRef.current = null;
      if (isQuotaError(err)) {
        window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        setCalcError('Google Maps quota reached while fetching location details.');
      } else {
        setCalcError('Could not read details for that location. Try another suggestion.');
      }
    }
  };

  const handleCalculateManual = () => {
    const label = locationQuery.trim() || form.siteAddress.trim();
    if (selectedPlaceLabel && selectedSitePoint && label === locationQuery.trim()) {
      void computeRoadDistance(selectedSitePoint, selectedPlaceLabel);
    } else {
      void computeRoadDistance(null, label);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!distanceResult) {
      setCalcError('Please calculate your road distance and review any applicable visit charge before confirming.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await submitSiteVisitBooking({
        customerName: form.customerName,
        phone: form.phone,
        siteAddress: form.siteAddress,
        mapLocationLabel: selectedPlaceLabel || locationQuery || form.siteAddress,
        mapLat: selectedSitePoint?.lat || distanceResult.destinationPoint?.lat || 0,
        mapLng: selectedSitePoint?.lng || distanceResult.destinationPoint?.lng || 0,
        pincode: form.pincode,
        requiredService: form.requiredService,
        preferredDate: form.preferredDate,
        preferredTime: form.preferredTime,
        baseAddressUsed: distanceResult.baseAddressUsed,
        distanceKm: distanceResult.distanceKm,
        durationText: distanceResult.durationText,
        freeRadiusKm: settings.freeRadiusKm,
        isFreeVisit: distanceResult.isFreeVisit,
        chargeMode: settings.chargeMode,
        chargeRate: settings.chargeRate,
        calculatedCharge: distanceResult.calculatedCharge,
        finalCharge: distanceResult.calculatedCharge,
      });

      setConfirmation({
        bookingNumber: res.bookingNumber,
        distanceKm: distanceResult.distanceKm,
        isFreeVisit: distanceResult.isFreeVisit,
        finalCharge: distanceResult.calculatedCharge,
        preferredDate: form.preferredDate,
        preferredTime: form.preferredTime,
      });
      notify(`Site visit ${res.bookingNumber} booked successfully.`, 'success');
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message.includes('{')
            ? 'Could not save your site visit booking. Please verify your details and try again.'
            : err.message
          : 'Failed to confirm site visit booking.';
      notify(msg, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const mapCenter = distanceResult?.destinationPoint || selectedSitePoint || basePoint;

  if (!settings.enabled) {
    return (
      <section id="site-visit" className="bg-[#F2F7F3] border-y border-[#D8E2DB] py-14">
        <div className="max-w-4xl mx-auto px-6 text-center space-y-3">
          <p className="text-xs font-medium text-[#1B4D36]">Site Visit Booking</p>
          <h2 className="font-display text-3xl text-[#142019]">Book a Free Site Visit</h2>
          <p className="text-sm text-[#45564C]">
            Online site visit booking is temporarily paused. Please contact our team directly on WhatsApp or phone to schedule a consultation.
          </p>
          <div className="pt-2">
            <a
              href={buildWhatsAppUrl(
                content.whatsappNumber,
                'Hello RS Landscaping Services, I would like to schedule a site visit.'
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#143A28] text-white text-sm font-medium hover:bg-[#1B4D36]"
            >
              <MessageCircle className="w-4 h-4" />
              Message on WhatsApp
            </a>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section id="site-visit" className="bg-[#F2F7F3] border-y border-[#D8E2DB] py-16 md:py-20">
      <div className="max-w-7xl mx-auto px-6">
        {/* Section Heading & Clear Policy Summary */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
          <div className="max-w-2xl space-y-2.5">
            <p className="text-xs font-medium text-[#1B4D36]">Transparent Distance-Based Pricing</p>
            <h2 className="font-display text-3xl sm:text-4xl text-[#142019] tracking-tight">
              Book a Free Site Visit
            </h2>
            <p className="text-sm text-[#45564C] leading-relaxed">
              {settings.policyNote ||
                `Site visits within ${settings.freeRadiusKm} km of our nursery are FREE. Beyond ${settings.freeRadiusKm} km, additional charges apply based on driving distance.`}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 shrink-0">
            <div className="rounded-xl border border-[#C6D8CC] bg-white px-4 py-3">
              <p className="text-[11px] font-medium text-[#1B4D36]">0 – {settings.freeRadiusKm} km</p>
              <p className="font-mono text-lg font-semibold text-[#143A28] mt-0.5">FREE</p>
            </div>
            <div className="rounded-xl border border-[#D8E2DB] bg-white px-4 py-3">
              <p className="text-[11px] font-medium text-[#5A6B60]">Above {settings.freeRadiusKm} km</p>
              <p className="font-mono text-sm font-semibold text-[#142019] mt-1 tabular-nums">
                {settings.chargeRate > 0
                  ? settings.chargeMode === 'per_km'
                    ? `${formatCurrency(settings.chargeRate, currency)} / km`
                    : `${formatCurrency(settings.chargeRate, currency)} flat`
                  : 'Admin rate'}
              </p>
            </div>
          </div>
        </div>

        {confirmation ? (
          <div className="bg-white border border-[#D8E2DB] rounded-3xl p-6 sm:p-10 max-w-5xl mx-auto shadow-sm">
            <div className="grid grid-cols-1 md:grid-cols-[1fr_1.05fr] gap-8 items-center">
              <div className="w-full rounded-2xl overflow-hidden bg-[#FAFBF9] border border-[#E3EBE5] shadow-md p-2 sm:p-3 flex items-center justify-center">
                <img
                  src="/assets/aistudio/From_Booking_to_Beautiful_Garden-gif_animation_after_the_booking_of_the_grass_cutting_84da055d.gif"
                  alt="Booking Confirmed animation"
                  className="w-full max-w-[400px] max-h-[60dvh] h-auto object-contain rounded-xl block mx-auto"
                />
              </div>

              <div className="space-y-5 text-center md:text-left">
                <div className="space-y-2">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#E7F0EA] text-[#143A28] text-xs font-mono font-semibold">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Booking Ref: {confirmation.bookingNumber}
                  </span>
                  <h3 className="font-display text-3xl sm:text-4xl text-[#142019] leading-tight">
                    Site visit request confirmed
                  </h3>
                  <p className="text-sm sm:text-base text-[#45564C]">
                    {confirmation.isFreeVisit
                      ? 'GOOD NEWS! Your site visit is FREE.'
                      : 'Our coordinator will approve the visit fee and confirm your appointment.'}
                  </p>
                </div>

                <div className="grid grid-cols-3 gap-3 text-left bg-[#F8FAF8] border border-[#D8E2DB] rounded-2xl p-4 text-xs sm:text-sm">
                  <div>
                    <p className="text-[#5A6B60] text-xs">Road Distance</p>
                    <p className="font-mono font-semibold text-[#142019] mt-1 tabular-nums">
                      {confirmation.distanceKm.toFixed(2)} km
                    </p>
                  </div>
                  <div>
                    <p className="text-[#5A6B60] text-xs">Visit Fee</p>
                    <p className="font-mono font-semibold text-[#143A28] mt-1 tabular-nums">
                      {confirmation.isFreeVisit
                        ? 'FREE'
                        : confirmation.finalCharge > 0
                        ? formatCurrency(confirmation.finalCharge, currency)
                        : 'To be confirmed'}
                    </p>
                  </div>
                  <div>
                    <p className="text-[#5A6B60] text-xs">Slot</p>
                    <p className="font-medium text-[#142019] mt-1">
                      {confirmation.preferredDate}
                    </p>
                    <p className="text-[11px] text-[#5A6B60]">{confirmation.preferredTime}</p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-center md:justify-start gap-3 pt-1">
                  <a
                    href={buildWhatsAppUrl(
                      content.whatsappNumber,
                      `Hello RS Landscaping Services, I just booked Site Visit ${confirmation.bookingNumber} (${confirmation.distanceKm.toFixed(2)} km, ${confirmation.isFreeVisit ? 'FREE' : confirmation.finalCharge > 0 ? formatCurrency(confirmation.finalCharge, currency) : 'Charge TBC'}) for ${confirmation.preferredDate} (${confirmation.preferredTime}).`
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#143A28] text-white text-sm font-medium hover:bg-[#1B4D36]"
                  >
                    <MessageCircle className="w-4 h-4" />
                    Share on WhatsApp
                  </a>
              <button
                type="button"
                onClick={() => {
                  setConfirmation(null);
                  setDistanceResult(null);
                  setLocationQuery('');
                  setSelectedPlaceLabel('');
                  setSelectedSitePoint(null);
                  setForm({
                    customerName: '',
                    phone: '',
                    siteAddress: '',
                    pincode: '',
                    requiredService: enabledServices[0]?.title || 'Green Wall Installation',
                    preferredDate: todayIsoDate(),
                    preferredTime: SITE_VISIT_TIME_SLOTS[0] as string,
                  });
                }}
                  className="px-5 py-3 rounded-xl border border-[#D8E2DB] bg-white text-sm font-medium text-[#143A28] hover:bg-[#F8FAF8] cursor-pointer"
                >
                  Book Another Visit
                </button>
              </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left: Booking Form */}
            <form
              onSubmit={handleSubmit}
              className="lg:col-span-7 bg-white border border-[#D8E2DB] rounded-2xl p-6 sm:p-8 space-y-5"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-[#142019]">Customer Name *</span>
                  <input
                    required
                    type="text"
                    value={form.customerName}
                    onChange={(e) => setForm({ ...form, customerName: e.target.value })}
                    placeholder="e.g. Suresh Reddy"
                    className="w-full px-3.5 py-2.5 text-sm border border-[#D8E2DB] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#143A28]/20 focus:border-[#143A28]"
                  />
                </label>
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-[#142019]">Mobile Number *</span>
                  <input
                    required
                    type="tel"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    placeholder="+91 98765 43210"
                    className="w-full px-3.5 py-2.5 text-sm border border-[#D8E2DB] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#143A28]/20 focus:border-[#143A28]"
                  />
                </label>
              </div>

              {/* Google Maps Location Search */}
              <div className="space-y-1.5 relative">
                <label htmlFor="sv-map-search" className="text-xs font-medium text-[#142019] flex items-center gap-1.5">
                  <Navigation className="w-3.5 h-3.5 text-[#143A28]" />
                  Location / Google Maps Location *
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-[#5A6B60] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="sv-map-search"
                      type="text"
                      value={locationQuery}
                      onChange={(e) => {
                        setLocationQuery(e.target.value);
                        setSelectedPlaceLabel('');
                        setSelectedSitePoint(null);
                        setDistanceResult(null);
                        setCalcError(null);
                      }}
                      onFocus={() => {
                        if (suggestions.length > 0) setShowSuggestions(true);
                      }}
                      placeholder="Search area, street, or landmark on Google Maps..."
                      autoComplete="off"
                      className="w-full pl-9 pr-9 py-2.5 text-sm border border-[#D8E2DB] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#143A28]/20 focus:border-[#143A28]"
                    />
                    {loadingSuggestions && (
                      <Loader2 className="w-4 h-4 text-[#143A28] animate-spin absolute right-3 top-1/2 -translate-y-1/2" />
                    )}
                  </div>
                  <button
                    type="button"
                    disabled={calculating || !hasApiKey}
                    onClick={handleCalculateManual}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#E7F0EA] text-[#143A28] border border-[#C6D8CC] text-xs font-semibold hover:bg-[#D8E8DD] disabled:opacity-50 whitespace-nowrap cursor-pointer"
                  >
                    {calculating ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <RouteIcon className="w-3.5 h-3.5" />
                    )}
                    Calculate Distance
                  </button>
                </div>

                {showSuggestions && suggestions.length > 0 && (
                  <ul className="absolute left-0 right-0 top-full mt-1 z-30 bg-white border border-[#D8E2DB] rounded-xl shadow-lg max-h-60 overflow-y-auto divide-y divide-[#EEF3EF]">
                    {suggestions.map((item) => (
                      <li key={item.id}>
                        <button
                          type="button"
                          onClick={() => void handleSelectSuggestion(item)}
                          className="w-full text-left px-3.5 py-2.5 hover:bg-[#F2F7F3] flex items-start gap-2.5 cursor-pointer"
                        >
                          <MapPin className="w-4 h-4 text-[#143A28] mt-0.5 shrink-0" />
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-[#142019] truncate">{item.mainText}</p>
                            {item.secondaryText && (
                              <p className="text-xs text-[#5A6B60] truncate">{item.secondaryText}</p>
                            )}
                          </div>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                {!hasApiKey && (
                  <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                    Google Maps API key is not configured. Distance calculation requires a valid key.
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <label className="sm:col-span-2 block space-y-1.5">
                  <span className="text-xs font-medium text-[#142019]">Full Site Address *</span>
                  <input
                    required
                    type="text"
                    value={form.siteAddress}
                    onChange={(e) => setForm({ ...form, siteAddress: e.target.value })}
                    placeholder="House / Plot No., Street, Landmark"
                    className="w-full px-3.5 py-2.5 text-sm border border-[#D8E2DB] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#143A28]/20 focus:border-[#143A28]"
                  />
                </label>
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-[#142019]">Pincode *</span>
                  <input
                    required
                    type="text"
                    value={form.pincode}
                    onChange={(e) => setForm({ ...form, pincode: e.target.value })}
                    placeholder="500033"
                    className="w-full px-3.5 py-2.5 text-sm border border-[#D8E2DB] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#143A28]/20 focus:border-[#143A28]"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-[#142019]">Service Required *</span>
                  <select
                    required
                    value={form.requiredService}
                    onChange={(e) => setForm({ ...form, requiredService: e.target.value })}
                    className="w-full px-3 py-2.5 text-sm border border-[#D8E2DB] rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#143A28]/20 focus:border-[#143A28]"
                  >
                    {enabledServices.map((s) => (
                      <option key={s.id} value={s.title}>
                        {s.title}
                      </option>
                    ))}
                    <option value="Full Landscape Design & Execution">Full Landscape Design</option>
                    <option value="Plant Supply & Installation">Plant Supply & Installation</option>
                    <option value="Garden Maintenance Assessment">Garden Maintenance</option>
                  </select>
                </label>
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-[#142019] flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-[#143A28]" /> Preferred Date *
                  </span>
                  <input
                    required
                    type="date"
                    min={todayIsoDate()}
                    value={form.preferredDate}
                    onChange={(e) => setForm({ ...form, preferredDate: e.target.value })}
                    className="w-full px-3 py-2.5 text-sm border border-[#D8E2DB] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#143A28]/20 focus:border-[#143A28]"
                  />
                </label>
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-[#142019] flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-[#143A28]" /> Preferred Time *
                  </span>
                  <select
                    required
                    value={form.preferredTime}
                    onChange={(e) => setForm({ ...form, preferredTime: e.target.value })}
                    className="w-full px-3 py-2.5 text-sm border border-[#D8E2DB] rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#143A28]/20 focus:border-[#143A28]"
                  >
                    {SITE_VISIT_TIME_SLOTS.map((slot) => (
                      <option key={slot} value={slot}>
                        {slot}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {calcError && (
                <div className="flex items-start gap-2.5 rounded-xl bg-amber-50 border border-amber-200 p-3.5 text-xs text-amber-900">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
                  <span>{calcError}</span>
                </div>
              )}

              {/* Distance & Charge Policy Banner shown transparently BEFORE confirming */}
              {distanceResult && (
                <div
                  className={cn(
                    'rounded-xl border p-4 space-y-3',
                    distanceResult.isFreeVisit
                      ? 'bg-[#EDF5EF] border-[#B9D4C2]'
                      : 'bg-amber-50 border-amber-300'
                  )}
                >
                  <div className="flex items-start gap-3">
                    {distanceResult.isFreeVisit ? (
                      <ShieldCheck className="w-5 h-5 text-[#143A28] shrink-0 mt-0.5" />
                    ) : (
                      <AlertCircle className="w-5 h-5 text-amber-800 shrink-0 mt-0.5" />
                    )}
                    <div className="space-y-1">
                      <p
                        className={cn(
                          'text-sm font-semibold',
                          distanceResult.isFreeVisit ? 'text-[#143A28]' : 'text-amber-950'
                        )}
                      >
                        {distanceResult.isFreeVisit
                          ? 'GOOD NEWS! Your site visit is FREE.'
                          : 'Your location is outside our free site visit area. Additional site visit charges apply.'}
                      </p>
                      <p className="text-xs text-[#45564C]">
                        Road distance from {distanceResult.baseAddressUsed}:{' '}
                        <span className="font-mono font-semibold text-[#142019] tabular-nums">
                          {distanceResult.distanceKm.toFixed(2)} km
                        </span>
                        {distanceResult.durationText ? ` (${distanceResult.durationText} drive)` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-2 border-t border-black/10 text-xs">
                    <div>
                      <p className="text-[#5A6B60]">Free Radius</p>
                      <p className="font-mono font-medium text-[#142019] tabular-nums">
                        {settings.freeRadiusKm} km
                      </p>
                    </div>
                    {!distanceResult.isFreeVisit && (
                      <div>
                        <p className="text-[#5A6B60]">
                          {settings.chargeMode === 'per_km' ? 'Extra Distance' : 'Charge Type'}
                        </p>
                        <p className="font-mono font-medium text-[#142019] tabular-nums">
                          {settings.chargeMode === 'per_km'
                            ? `${distanceResult.extraKm.toFixed(2)} km × ${
                                settings.chargeRate > 0 ? formatCurrency(settings.chargeRate, currency) : 'Rate TBC'
                              }`
                            : 'Fixed beyond radius'}
                        </p>
                      </div>
                    )}
                    <div>
                      <p className="text-[#5A6B60]">Applicable Visit Fee</p>
                      <p
                        className={cn(
                          'font-mono text-sm font-bold tabular-nums',
                          distanceResult.isFreeVisit ? 'text-[#143A28]' : 'text-amber-950'
                        )}
                      >
                        {distanceResult.isFreeVisit
                          ? 'FREE'
                          : distanceResult.calculatedCharge > 0
                          ? formatCurrency(distanceResult.calculatedCharge, currency)
                          : 'To be confirmed by team'}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                <p className="text-[11px] text-[#5A6B60]">
                  No payment is collected online. Any applicable fee is shown above before confirmation.
                </p>
                <button
                  type="submit"
                  disabled={submitting || calculating || !distanceResult}
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-[#143A28] text-white text-sm font-semibold hover:bg-[#1B4D36] disabled:opacity-50 whitespace-nowrap cursor-pointer"
                >
                  {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  {submitting
                    ? 'Confirming...'
                    : distanceResult
                    ? distanceResult.isFreeVisit
                      ? 'Confirm Free Site Visit'
                      : 'Confirm Site Visit Request'
                    : 'Calculate Distance to Continue'}
                </button>
              </div>
            </form>

            {/* Right: Interactive Route Map & Origin Details */}
            <div className="lg:col-span-5 space-y-4">
              <div className="bg-white border border-[#D8E2DB] rounded-2xl overflow-hidden">
                <div className="px-4 py-3 border-b border-[#E7F0EA] flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#142019] flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-[#143A28]" />
                    Driving Route Preview
                  </span>
                  {distanceResult && (
                    <span className="font-mono text-xs font-semibold text-[#143A28] tabular-nums">
                      {distanceResult.distanceKm.toFixed(2)} km
                    </span>
                  )}
                </div>

                <div className="h-[300px] w-full bg-[#E7F0EA] relative">
                  {hasApiKey && mapCenter ? (
                    <GoogleMap
                      mapId="DEMO_MAP_ID"
                      internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
                      defaultCenter={mapCenter}
                      defaultZoom={12}
                      gestureHandling="cooperative"
                      disableDefaultUI={false}
                      className="w-full h-full"
                    >
                      {(distanceResult?.originPoint || basePoint) && (
                        <AdvancedMarker
                          position={(distanceResult?.originPoint || basePoint)!}
                          title="RS Landscaping Services Base Location"
                        >
                          <Pin background="#143A28" borderColor="#FFFFFF" glyphColor="#FFFFFF" />
                        </AdvancedMarker>
                      )}
                      {(distanceResult?.destinationPoint || selectedSitePoint) && (
                        <AdvancedMarker
                          position={(distanceResult?.destinationPoint || selectedSitePoint)!}
                          title="Customer Site Location"
                        >
                          <Pin background="#D97706" borderColor="#FFFFFF" glyphColor="#FFFFFF" />
                        </AdvancedMarker>
                      )}
                      <RouteOverlay
                        origin={distanceResult?.originPoint || basePoint}
                        destination={distanceResult?.destinationPoint || selectedSitePoint}
                        path={distanceResult?.path || []}
                      />
                    </GoogleMap>
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center space-y-2">
                      <MapPin className="w-8 h-8 text-[#143A28]/50" />
                      <p className="text-sm font-medium text-[#142019]">
                        {hasApiKey ? 'Select your site location' : 'Interactive map unavailable'}
                      </p>
                      <p className="text-xs text-[#5A6B60] max-w-xs">
                        {hasApiKey
                          ? 'Search your area or landmark to preview the driving route and calculate exact road distance.'
                          : 'Configure your Google Maps API key to preview routes and calculate distance.'}
                      </p>
                    </div>
                  )}
                </div>
              </div>

              <div className="bg-white border border-[#D8E2DB] rounded-2xl p-5 space-y-3 text-xs">
                <p className="font-semibold text-[#142019]">Base Dispatch Location</p>
                <p className="text-[#45564C] leading-relaxed flex items-start gap-2">
                  <MapPin className="w-3.5 h-3.5 text-[#143A28] mt-0.5 shrink-0" />
                  <span>{baseAddress || 'Configure base location in CRM Site Visits settings.'}</span>
                </p>
                <div className="pt-2 border-t border-[#E7F0EA] space-y-1.5 text-[#5A6B60]">
                  <p>• Green pin marks our nursery base location.</p>
                  <p>• Amber pin marks your selected site location.</p>
                  <p>• Distance uses live Google Maps driving road routes.</p>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

export function SiteVisitSection(props: SiteVisitSectionProps) {
  const apiKey = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '').trim();
  const hasApiKey = Boolean(apiKey && apiKey !== 'MY_GOOGLE_MAPS_API_KEY');

  if (!hasApiKey) {
    return <SiteVisitInner {...props} hasApiKey={false} />;
  }

  return (
    <APIProvider apiKey={apiKey} language="en" region="IN">
      <SiteVisitInner {...props} hasApiKey={true} />
    </APIProvider>
  );
}
