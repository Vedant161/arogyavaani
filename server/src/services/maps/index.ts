import { env } from '../../config/env.js';

export const AREA_COORDINATES: Record<string, { lat: number; lng: number; area: string }> = {
  thergaon: { lat: 18.6011, lng: 73.7641, area: 'Thergaon, Pune' },
  wakad: { lat: 18.5987, lng: 73.7582, area: 'Wakad, Pune' },
  'pimple saudagar': { lat: 18.5955, lng: 73.7924, area: 'Pimple Saudagar, Pune' },
  kalewadi: { lat: 18.6095, lng: 73.7810, area: 'Kalewadi, Pune' },
  hinjewadi: { lat: 18.5913, lng: 73.7389, area: 'Hinjewadi, Pune' },
  chinchwad: { lat: 18.6298, lng: 73.7997, area: 'Chinchwad, Pune' },
  aundh: { lat: 18.5580, lng: 73.8075, area: 'Aundh, Pune' },
  pune: { lat: 18.6011, lng: 73.7641, area: 'Pune, Maharashtra' }
};

export interface GeocodeResult {
  query: string;
  displayName: string;
  lat: number;
  lng: number;
  provider: 'nominatim' | 'cache' | 'local-fallback';
  cached: boolean;
}

export interface RouteResult {
  distanceKm: number;
  estimatedMinutes: number;
  isStraightLineEstimate: boolean;
  provider: 'osrm' | 'cache' | 'straight-line-fallback';
  distanceLabel: string;
  waypoints: Array<[number, number]>; // [lat, lng] ordering for Leaflet Polyline
}

// ponytail: in-memory TTL caches for Nominatim geocoding and OSRM road routing, upgrade to Redis if running multi-instance cluster.
const geocodeCache = new Map<string, { expiresAt: number; value: GeocodeResult }>();
const routeCache = new Map<string, { expiresAt: number; value: RouteResult }>();
const CACHE_TTL_MS = 30 * 60 * 1000;
let lastNominatimCallAt = 0;

export function resolveCoordinates(locationText: string, lat?: number, lng?: number): { lat: number; lng: number } {
  if (typeof lat === 'number' && typeof lng === 'number' && !Number.isNaN(lat) && !Number.isNaN(lng)) {
    return { lat, lng };
  }
  const lower = (locationText || '').toLowerCase();
  for (const [key, coords] of Object.entries(AREA_COORDINATES)) {
    if (lower.includes(key)) {
      return { lat: coords.lat, lng: coords.lng };
    }
  }
  return { lat: 18.6011, lng: 73.7641 };
}

export function calculateStraightLineDistanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((R * c).toFixed(2));
}

export async function geocodeAddress(queryText: string): Promise<GeocodeResult> {
  const normalized = queryText.trim().toLowerCase();
  const cached = geocodeCache.get(normalized);
  if (cached && cached.expiresAt > Date.now()) {
    return { ...cached.value, provider: 'cache', cached: true };
  }

  // Respect Nominatim 1 req/sec usage policy without blocking fast cached/fallback paths
  const now = Date.now();
  const elapsed = now - lastNominatimCallAt;
  if (env.GEOCODING_PROVIDER === 'nominatim' && elapsed >= 1000) {
    lastNominatimCallAt = now;
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 1500);
      const url = `${env.GEOCODING_BASE_URL}/search?format=jsonv2&limit=1&countrycodes=in&q=${encodeURIComponent(queryText)}`;
      const resp = await fetch(url, {
        headers: {
          'User-Agent': 'ArogyaVaani-Healthcare-Platform/1.0 (contact@arogyavaani.in)',
          Accept: 'application/json'
        },
        signal: controller.signal
      });
      clearTimeout(timeout);

      if (resp.ok) {
        const results = (await resp.json()) as Array<{ lat?: string; lon?: string; display_name?: string }>;
        if (Array.isArray(results) && results[0] && results[0].lat && results[0].lon) {
          const lat = Number(Number(results[0].lat).toFixed(6));
          const lng = Number(Number(results[0].lon).toFixed(6));
          if (!Number.isNaN(lat) && !Number.isNaN(lng)) {
            const result: GeocodeResult = {
              query: queryText,
              displayName: results[0].display_name || queryText,
              lat,
              lng,
              provider: 'nominatim',
              cached: false
            };
            geocodeCache.set(normalized, { expiresAt: Date.now() + CACHE_TTL_MS, value: result });
            return result;
          }
        }
      }
    } catch {
      // Fall through to deterministic local coordinate dictionary
    }
  }

  const fallbackCoords = resolveCoordinates(queryText);
  const matchedKey = Object.keys(AREA_COORDINATES).find((k) => normalized.includes(k));
  const fallbackResult: GeocodeResult = {
    query: queryText,
    displayName: matchedKey ? `${AREA_COORDINATES[matchedKey].area}, India` : `${queryText} (Pune Region Estimate)`,
    lat: fallbackCoords.lat,
    lng: fallbackCoords.lng,
    provider: 'local-fallback',
    cached: false
  };
  geocodeCache.set(normalized, { expiresAt: Date.now() + CACHE_TTL_MS, value: fallbackResult });
  return fallbackResult;
}

export async function calculateRouteDetails(
  pickupLat: number,
  pickupLng: number,
  destLat: number,
  destLng: number
): Promise<RouteResult> {
  const cacheKey = `${pickupLat.toFixed(4)},${pickupLng.toFixed(4)}->${destLat.toFixed(4)},${destLng.toFixed(4)}`;
  const cached = routeCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return { ...cached.value, provider: 'cache' };
  }

  const straightKm = calculateStraightLineDistanceKm(pickupLat, pickupLng, destLat, destLng);

  if (env.ROUTING_PROVIDER === 'osrm') {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 1500);
      // Note: OSRM URL takes longitude,latitude ordering; GeoJSON coordinates also return [lng, lat]
      const url = `${env.OSRM_BASE_URL}/route/v1/driving/${pickupLng},${pickupLat};${destLng},${destLat}?overview=full&geometries=geojson`;
      const resp = await fetch(url, { signal: controller.signal });
      clearTimeout(timeout);

      if (resp.ok) {
        const json = (await resp.json()) as {
          code?: string;
          routes?: Array<{
            distance: number;
            duration: number;
            geometry?: { coordinates?: Array<[number, number]> };
          }>;
        };

        const route = json.routes?.[0];
        if (route) {
          // Convert GeoJSON [lng, lat] pairs to Leaflet [lat, lng] pairs
          const rawCoords = route.geometry?.coordinates || [];
          const waypoints: Array<[number, number]> =
            rawCoords.length >= 2
              ? rawCoords.map(([lng, lat]) => [Number(lat), Number(lng)])
              : [
                  [pickupLat, pickupLng],
                  [destLat, destLng]
                ];

          const roadKm = Number((route.distance / 1000).toFixed(2));
          const roadMins = Math.max(3, Math.round(route.duration / 60));

          const result: RouteResult = {
            distanceKm: roadKm,
            estimatedMinutes: roadMins,
            isStraightLineEstimate: false,
            provider: 'osrm',
            distanceLabel: `Road route via OSRM (${roadKm} km • ~${roadMins} mins drive)`,
            waypoints
          };
          routeCache.set(cacheKey, { expiresAt: Date.now() + CACHE_TTL_MS, value: result });
          return result;
        }
      }
    } catch {
      // Fallback to clearly labelled straight-line estimate below
    }
  }

  const estMins = Math.max(8, Math.round(straightKm * 4 + 6));
  const fallbackResult: RouteResult = {
    distanceKm: straightKm,
    estimatedMinutes: estMins,
    isStraightLineEstimate: true,
    provider: 'straight-line-fallback',
    distanceLabel: `Straight-line distance estimate: ${straightKm} km (~${estMins} mins est. — OSRM offline fallback)`,
    waypoints: [
      [pickupLat, pickupLng],
      [destLat, destLng]
    ]
  };
  routeCache.set(cacheKey, { expiresAt: Date.now() + 5 * 60 * 1000, value: fallbackResult });
  return fallbackResult;
}
