import { SnapshotResponse, PlacesResponse, Place, ScenarioResponse, NominatimResult } from '../types';

const API_URL = (import.meta.env.VITE_API_URL as string | undefined) || '';
const API_TOKEN = (import.meta.env.VITE_API_TOKEN as string | undefined) || '';

async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = {
    'content-type': 'application/json',
    'x-api-token': API_TOKEN,
    ...options.headers,
  };

  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers,
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const errorMsg = data.error || data.message || `Request failed with status ${response.status}`;
    throw new Error(errorMsg);
  }

  return data as T;
}

export async function getSnapshot(lat?: number, lon?: number): Promise<SnapshotResponse> {
  const query = lat !== undefined && lon !== undefined ? `?lat=${lat}&lon=${lon}` : '';
  return apiRequest<SnapshotResponse>(`/snapshot${query}`, { method: 'GET' });
}

export async function getPlaces(): Promise<PlacesResponse> {
  return apiRequest<PlacesResponse>('/places', { method: 'GET' });
}

export interface ScenarioPayload {
  snapshot: string;
  close: (string | number)[];
  divert_to: (string | number)[];
  share: number;
  vehicle_class?: string | null;
  receptors?: { name: string; kind?: string; lat: number; lon: number }[];
  expand?: boolean;
}

export async function postScenario(payload: ScenarioPayload): Promise<ScenarioResponse> {
  return apiRequest<ScenarioResponse>('/scenario', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export interface InterpretPayload {
  text: string;
  lat: number;
  lon: number;
  selected_ids?: number[];
  places?: { name: string; kind?: string; lat: number; lon: number }[];
  landmark?: string;
}

export interface InterpretResponse {
  action: 'divert' | 'close';
  close_ids: number[];
  divert_to_ids: number[];
  share: number;
  vehicle_class?: string | null;
  receptors?: string[];
  question?: string | null;
  summary?: string;
  error?: string;
}

export async function postInterpret(payload: InterpretPayload): Promise<InterpretResponse> {
  return apiRequest<InterpretResponse>('/interpret', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export interface ExplainResponse {
  explanation: string;
}

export async function postExplain(scenario_result: ScenarioResponse): Promise<ExplainResponse> {
  return apiRequest<ExplainResponse>('/explain', {
    method: 'POST',
    body: JSON.stringify({ scenario_result }),
  });
}

/** Real hospitals, schools and parks around a point (OpenStreetMap via Nominatim & Overpass). */
export async function getNearbyPlaces(lat: number, lon: number, radiusM = 2000): Promise<Place[]> {
  const dLat = radiusM / 110540;
  const dLon = radiusM / (111320 * Math.cos((lat * Math.PI) / 180));
  const viewbox = `${lon - dLon},${lat + dLat},${lon + dLon},${lat - dLat}`;

  const queries = [
    { q: 'hospital', kind: 'hospital', max: 5 },
    { q: 'school', kind: 'school', max: 5 },
    { q: 'park', kind: 'park', max: 4 },
  ];

  try {
    const responses = await Promise.all(
      queries.map(async ({ q, kind, max }) => {
        try {
          const url = `https://nominatim.openstreetmap.org/search?format=json&bounded=1&viewbox=${viewbox}&q=${q}&limit=${max}`;
          const res = await fetch(url, {
            headers: {
              'Accept-Language': 'en',
              'User-Agent': 'AerFlowAirQuality/1.0',
            },
          });
          if (!res.ok) return [];
          const items: NominatimResult[] = await res.json();
          return items.map((it) => {
            const rawName = it.display_name.split(',')[0].trim();
            const pLat = parseFloat(it.lat);
            const pLon = parseFloat(it.lon);
            const dist = Math.hypot((pLat - lat) * 110540, (pLon - lon) * 111320 * Math.cos((lat * Math.PI) / 180));
            return {
              name: rawName,
              type: 'receptor',
              kind,
              lat: pLat,
              lon: pLon,
              dist,
            };
          });
        } catch {
          return [];
        }
      })
    );

    const seen = new Set<string>();
    const allPlaces: (Place & { dist: number })[] = [];
    for (const group of responses) {
      for (const p of group) {
        if (!p.name || seen.has(p.name.toLowerCase())) continue;
        seen.add(p.name.toLowerCase());
        allPlaces.push(p);
      }
    }

    if (allPlaces.length > 0) {
      allPlaces.sort((a, b) => a.dist - b.dist);
      return allPlaces.map(({ dist, ...p }) => p);
    }
  } catch (err) {
    console.warn('Nominatim places lookup failed, trying Overpass fallback:', err);
  }

  // Fallback: Overpass
  try {
    const around = `(around:${radiusM},${lat},${lon})`;
    const query =
      `[out:json][timeout:15];(` +
      `nwr["amenity"~"^(hospital|clinic|school|college|kindergarten)$"]["name"]${around};` +
      `nwr["leisure"="park"]["name"]${around};` +
      `);out center 30;`;
    const res = await fetch('https://overpass-api.de/api/interpreter', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'User-Agent': 'AerFlowAirQualityTwin/1.0',
      },
      body: 'data=' + encodeURIComponent(query),
    });
    if (res.ok) {
      const data = await res.json();
      const seen = new Set<string>();
      const items: (Place & { dist: number })[] = [];
      for (const el of data.elements ?? []) {
        const name: string | undefined = el.tags?.name;
        const pLat: number | undefined = el.lat ?? el.center?.lat;
        const pLon: number | undefined = el.lon ?? el.center?.lon;
        if (!name || pLat === undefined || pLon === undefined || seen.has(name.toLowerCase())) continue;
        seen.add(name.toLowerCase());
        const amenity: string = el.tags?.amenity ?? '';
        const kind = /hospital|clinic/.test(amenity) ? 'hospital' : el.tags?.leisure === 'park' ? 'park' : 'school';
        const dist = Math.hypot((pLat - lat) * 110540, (pLon - lon) * 111320 * Math.cos((lat * Math.PI) / 180));
        items.push({ name, type: 'receptor', kind, lat: pLat, lon: pLon, dist });
      }
      items.sort((a, b) => a.dist - b.dist);
      return items.map(({ dist, ...p }) => p);
    }
  } catch (err) {
    console.warn('Overpass fallback also failed:', err);
  }

  return [];
}

export async function searchNominatim(query: string): Promise<NominatimResult[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];
  const url = `https://nominatim.openstreetmap.org/search?format=json&limit=5&q=${encodeURIComponent(trimmed)}`;
  const res = await fetch(url, {
    headers: {
      'Accept-Language': 'en',
    },
  });
  if (!res.ok) throw new Error('Failed to search area coordinates');
  return res.json();
}

/**
 * Coordinate projection math from local meter offsets (x, y) around center c
 * to [longitude, latitude]
 */
export function toLL(x: number, y: number, c: { lat: number; lon: number }): [number, number] {
  const lon = c.lon + x / (111320 * Math.cos((c.lat * Math.PI) / 180));
  const lat = c.lat + y / 110540;
  return [lon, lat];
}
