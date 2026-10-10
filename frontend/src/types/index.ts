export interface WindData {
  u: number;
  dir_from: number;
}

export interface RoadSegment {
  id: number;
  c: string; // road classification (trunk, primary, secondary, tertiary, etc.)
  r?: number;
  xy: [number, number][]; // [lon, lat] coordinates
}

export interface SnapshotResponse {
  key: string;
  time_ist: string;
  wind: WindData;
  cams_pm25: number;
  half_m: number;
  center: {
    lat: number;
    lon: number;
  };
  traffic_status?: 'live' | 'low_coverage' | string;
  traffic_note?: string;
  segments: RoadSegment[];
}

export interface Place {
  name: string;
  type: 'receptor' | 'road' | string;
  kind?: string;
  lat: number;
  lon: number;
}

export interface PlacesResponse {
  places: Place[];
}

export interface ReceptorResult {
  name: string;
  kind?: string;
  lat: number;
  lon: number;
  inside_area: boolean;
  pm_before: number;
  pm_after: number;
  delta: number;
  aqi_before: number;
  aqi_after: number;
  category_before?: string;
  category_after?: string;
}

export interface AreaImpact {
  mean_change: number;
  baseline_mean?: number;
  best: {
    delta: number;
    lat: number;
    lon: number;
  };
  worst: {
    delta: number;
    lat: number;
    lon: number;
  };
}

export interface ScenarioGeo {
  lat: number;
  lon: number;
  n: number;
  half_m: number;
}

export interface ScenarioResponse {
  snapshot_key?: string;
  time_ist?: string;
  mode?: string;
  vehicle_class?: string | null;
  closed_pieces: number;
  closed_m: number;
  moved_pct: number;
  receiving_pieces: number;
  closed_ids: number[];
  target_ids: number[];
  receiving_load_factor?: number | null;
  receptors: ReceptorResult[];
  pollutants?: {
    pm25?: { mean_change: number; unit: string };
    nox_index?: { mean_change: number; unit: string };
    co_index?: { mean_change: number; unit: string };
  };
  area: AreaImpact;
  geo: ScenarioGeo;
  grid: {
    delta: number[];
  };
  warnings: string[];
  notes: string[];
}

export type SelectionMode = 'close' | 'target';

export interface NominatimResult {
  lat: string;
  lon: string;
  display_name: string;
  type?: string;
}
