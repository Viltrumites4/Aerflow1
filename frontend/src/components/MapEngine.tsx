import React, { useEffect, useRef, useState, useCallback } from 'react';
import * as maplibregl from 'maplibre-gl';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import type { Feature, LineString, Polygon, FeatureCollection } from 'geojson';

// Fix for Vite worker loading in dev/preview environments
maplibregl.setWorkerUrl(maplibreWorkerUrl);
import { SnapshotResponse, Place, ScenarioResponse, SelectionMode } from '../types';
import { toLL } from '../services/api';
import {
  Wind,
  Layers,
  Compass,
  Plus,
  Minus,
  Crosshair,
  MinusCircle,
  GraduationCap,
  Trees,
  Landmark,
  Building2,
} from 'lucide-react';

const REGION = import.meta.env.VITE_AWS_REGION || 'ap-south-1';
const KEY = import.meta.env.VITE_AWS_LOCATION_KEY || '';
const BASE = `https://maps.geo.${REGION}.amazonaws.com/v2/styles`;

const OSM_STYLE: maplibregl.StyleSpecification = {
  version: 8,
  sources: {
    osm: {
      type: 'raster',
      tileSize: 256,
      tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
      attribution: '© OpenStreetMap contributors',
    },
  },
  layers: [
    {
      id: 'osm_layer',
      type: 'raster',
      source: 'osm',
      minzoom: 0,
      maxzoom: 20,
    },
  ],
};

const STYLES: Record<string, string | maplibregl.StyleSpecification> = {
  Map: OSM_STYLE,
  Satellite: `${BASE}/Hybrid/descriptor?key=${KEY}`,
  '3D': `${BASE}/Standard/descriptor?buildings=Buildings3D&key=${KEY}`,
};

interface MapEngineProps {
  snapshot: SnapshotResponse | null;
  places: Place[];
  scenarioResult: ScenarioResponse | null;
  closedRoads: Set<number>;
  targetRoads: Set<number>;
  onToggleRoad: (id: number) => void;
  mode: SelectionMode;
  onMapClickCoord?: (lat: number, lon: number) => void;
  gridOpacity: number;
  showHeatmap: boolean;
  onMapMoveCenter?: (lat: number, lon: number) => void;
}

export const MapEngine: React.FC<MapEngineProps> = ({
  snapshot,
  places,
  scenarioResult,
  closedRoads,
  targetRoads,
  onToggleRoad,
  mode,
  onMapClickCoord,
  gridOpacity,
  showHeatmap,
  onMapMoveCenter,
}) => {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<maplibregl.Marker[]>([]);
  const [mapLoaded, setMapLoaded] = useState(false);
  const [viewMode, setViewMode] = useState<'Map' | 'Satellite' | '3D'>('Map');
  const [styleReloadCounter, setStyleReloadCounter] = useState(0);
  const currentViewModeRef = useRef<'Map' | 'Satellite' | '3D'>('Map');

  const onToggleRoadRef = useRef(onToggleRoad);
  const onMapClickCoordRef = useRef(onMapClickCoord);
  const onMapMoveCenterRef = useRef(onMapMoveCenter);

  useEffect(() => {
    onToggleRoadRef.current = onToggleRoad;
    onMapClickCoordRef.current = onMapClickCoord;
    onMapMoveCenterRef.current = onMapMoveCenter;
  }, [onToggleRoad, onMapClickCoord, onMapMoveCenter]);


  // Restore custom application layers
  const restoreLayers = useCallback((map: maplibregl.Map) => {
    if (!map) return;
    
    // 1. Grid Heatmap layer (plumes)
    if (!map.getSource('grid-source')) {
      map.addSource('grid-source', {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      });
    }
    
    if (!map.getLayer('grid-layer')) {
      map.addLayer({
        id: 'grid-layer',
        type: 'fill',
        source: 'grid-source',
        paint: {
          'fill-opacity': gridOpacity,
          'fill-color': '#ffffff',
          'fill-outline-color': 'rgba(255,255,255,0.08)',
        },
      });
    }

    // 2. Road Casing / Halo layer
    if (!map.getSource('roads-source')) {
      map.addSource('roads-source', {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      });
    }

    if (!map.getLayer('roads-casing')) {
      map.addLayer({
        id: 'roads-casing',
        type: 'line',
        source: 'roads-source',
        paint: {
          'line-color': [
            'case',
            ['==', ['get', 'state'], 'closed'],
            '#ef4444',
            ['==', ['get', 'state'], 'target'],
            '#4f46e5',
            'rgba(0, 0, 0, 0)',
          ],
          'line-width': [
            'case',
            ['!=', ['get', 'state'], 'none'],
            9,
            0,
          ],
          'line-opacity': 0.85,
        },
      });
    }

    // 3. Roads main line layer
    if (!map.getLayer('roads-layer')) {
      map.addLayer({
        id: 'roads-layer',
        type: 'line',
        source: 'roads-source',
        layout: {
          'line-cap': 'round',
          'line-join': 'round',
        },
        paint: {
          'line-color': [
            'case',
            ['==', ['get', 'state'], 'closed'],
            '#0f172a',
            ['==', ['get', 'state'], 'target'],
            '#2563eb',
            [
              'match',
              ['get', 'c'],
              'trunk',
              '#f43f5e',
              'primary',
              '#fb923c',
              'secondary',
              '#64748b',
              'tertiary',
              '#94a3b8',
              '#cbd5e1',
            ],
          ],
          'line-width': [
            'case',
            ['!=', ['get', 'state'], 'none'],
            6,
            [
              'match',
              ['get', 'c'],
              'trunk',
              4.5,
              'primary',
              4.0,
              'secondary',
              3.0,
              'tertiary',
              2.0,
              1.4,
            ],
          ],
        },
      });
    }
  }, [gridOpacity]);

  // Initialize Map
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const initialCenter = snapshot
      ? [snapshot.center.lon, snapshot.center.lat]
      : [72.9761, 19.2322];

    const map = new maplibregl.Map({
      container: mapContainerRef.current,
      style: STYLES['Map'],
      center: initialCenter as [number, number],
      zoom: 14.3,
      maxZoom: 18,
      minZoom: 10,
      attributionControl: { compact: true },
    });

    map.on('load', () => {
      restoreLayers(map);
      setMapLoaded(true);
    });

    map.on('moveend', () => {
      const center = map.getCenter();
      onMapMoveCenterRef.current?.(center.lat, center.lng);
    });

    map.on('mousemove', 'roads-layer', () => {
      map.getCanvas().style.cursor = 'pointer';
    });

    map.on('mouseleave', 'roads-layer', () => {
      map.getCanvas().style.cursor = '';
    });

    map.on('click', (e) => {
      const bbox: [maplibregl.PointLike, maplibregl.PointLike] = [
        [e.point.x - 7, e.point.y - 7],
        [e.point.x + 7, e.point.y + 7],
      ];
      const hits = map.queryRenderedFeatures(bbox, { layers: ['roads-layer'] });

      if (hits.length > 0) {
        const roadId = hits[0].properties?.id;
        if (roadId !== undefined) onToggleRoadRef.current(Number(roadId));
      } else {
        // empty map: only report where you clicked (does not change the scenario)
        onMapClickCoordRef.current?.(
          parseFloat(e.lngLat.lat.toFixed(5)),
          parseFloat(e.lngLat.lng.toFixed(5))
        );
      }
    });

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);


  useEffect(() => {
    if (mapRef.current && mapLoaded && snapshot) {
      mapRef.current.flyTo({
        center: [snapshot.center.lon, snapshot.center.lat],
        zoom: 14.3,
        essential: true,
        duration: 1500
      });
    }
  }, [snapshot?.key, mapLoaded]);

  
  // Handle View Mode Switching
  useEffect(() => {
    if (!mapRef.current || !mapLoaded || currentViewModeRef.current === viewMode) return;
    const map = mapRef.current;
    currentViewModeRef.current = viewMode;
    
    map.setStyle(STYLES[viewMode] as maplibregl.StyleSpecification | string);
    
    if (viewMode === '3D') {
      map.easeTo({ pitch: 60, bearing: -20, duration: 1000 });
    } else {
      map.easeTo({ pitch: 0, duration: 1000 });
    }
    
    const onStyleLoad = () => {
      if (mapRef.current) {
        restoreLayers(mapRef.current);
        setStyleReloadCounter(c => c + 1);
      }
    };
    
    map.once('style.load', onStyleLoad);
  }, [viewMode, mapLoaded, restoreLayers]);


  // Update Road GeoJSON

  const updateRoadData = useCallback(() => {
    if (!mapRef.current || !mapLoaded || !snapshot) return;
    const source = mapRef.current.getSource('roads-source') as maplibregl.GeoJSONSource;
    if (!source) return;

    const features: Feature<LineString>[] = snapshot.segments.map((s) => {
      let state: 'closed' | 'target' | 'none' = 'none';
      if (closedRoads.has(s.id)) state = 'closed';
      else if (targetRoads.has(s.id)) state = 'target';

      return {
        type: 'Feature',
        properties: {
          id: s.id,
          c: s.c.replace('_link', ''),
          state,
        },
        geometry: {
          type: 'LineString',
          coordinates: s.xy,
        },
      };
    });

    source.setData({
      type: 'FeatureCollection',
      features,
    });
  }, [snapshot, closedRoads, targetRoads, mapLoaded]);

  useEffect(() => {
    updateRoadData();
  }, [updateRoadData, styleReloadCounter]);

  // Update Grid Heatmap Plume
  const updateGridData = useCallback(
    (res: ScenarioResponse) => {
      if (!mapRef.current || !mapLoaded) return;
      const source = mapRef.current.getSource('grid-source') as maplibregl.GeoJSONSource;
      if (!source) return;

      const n = res.geo.n;
      const half = res.geo.half_m;
      const cell = (2 * half) / (n - 1);
      const c = res.geo;
      const features: Feature<Polygon>[] = [];

      for (let j = 0; j < n; j++) {
        for (let i = 0; i < n; i++) {
          const x = -half + i * cell;
          const y = -half + j * cell;
          const a = toLL(x - cell / 2, y - cell / 2, c);
          const b = toLL(x + cell / 2, y + cell / 2, c);
          const v = res.grid.delta[j * n + i];

          features.push({
            type: 'Feature',
            properties: { v },
            geometry: {
              type: 'Polygon',
              coordinates: [
                [
                  [a[0], a[1]],
                  [b[0], a[1]],
                  [b[0], b[1]],
                  [a[0], b[1]],
                  [a[0], a[1]],
                ],
              ],
            },
          });
        }
      }

      source.setData({
        type: 'FeatureCollection',
        features,
      });

      const vmax = Math.max(0.01, ...res.grid.delta.map(Math.abs));

      // Color scale matching reference mockup:
      // Negative delta (Cleaner air) -> Soft blue/indigo plume (#3b82f6)
      // Zero -> transparent
      // Positive delta (Dirtier air) -> Coral/Red plume (#ef4444)
      mapRef.current.setPaintProperty('grid-layer', 'fill-color', [
        'interpolate',
        ['linear'],
        ['get', 'v'],
        -vmax,
        'rgba(37, 99, 235, 0.75)', // Deep blue
        -vmax * 0.4,
        'rgba(99, 102, 241, 0.5)', // Indigo
        0,
        'rgba(255, 255, 255, 0)',
        vmax * 0.4,
        'rgba(249, 115, 22, 0.5)', // Amber/orange
        vmax,
        'rgba(239, 68, 68, 0.75)', // Coral red
      ]);
    },
    [mapLoaded]
  );

  useEffect(() => {
    if (!mapRef.current || !mapLoaded) return;
    if (mapRef.current.getLayer('grid-layer')) {
      mapRef.current.setPaintProperty(
        'grid-layer',
        'fill-opacity',
        showHeatmap ? gridOpacity : 0
      );
    }
  }, [gridOpacity, showHeatmap, mapLoaded]);

  useEffect(() => {
    if (!mapRef.current || !mapLoaded) return;
    if (scenarioResult) {
      updateGridData(scenarioResult);
    } else {
      const source = mapRef.current.getSource('grid-source') as maplibregl.GeoJSONSource;
      if (source) {
        source.setData({ type: 'FeatureCollection', features: [] });
      }
    }
  }, [scenarioResult, updateGridData, mapLoaded, styleReloadCounter]);

  // Receptor markers: the real places the dashboard reports on
  useEffect(() => {
    if (!mapRef.current || !mapLoaded) return;

    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];

    const look: Record<string, { icon: string; color: string; label: string }> = {
      hospital: { icon: '+', color: 'bg-[#ef4444]', label: 'Hospital' },
      school: { icon: '🎓', color: 'bg-[#3b82f6]', label: 'School' },
      park: { icon: '🌲', color: 'bg-[#10b981]', label: 'Park' },
    };

    places.forEach((p) => {
      const l = look[p.kind ?? ''] ?? { icon: '📍', color: 'bg-[#7c5cfc]', label: 'Place' };
      const el = document.createElement('div');
      el.className = 'cursor-pointer group';
      el.innerHTML = `
        <div class="w-8 h-8 rounded-full ${l.color} text-white flex items-center justify-center font-bold text-xs shadow-md border-2 border-white transition-transform group-hover:scale-125">
          ${l.icon}
        </div>
      `;
      const popup = new maplibregl.Popup({ offset: 20, closeButton: false });
      const box = document.createElement('div');
      const nm = document.createElement('div');
      nm.className = 'text-xs font-semibold text-[#0f172a]';
      nm.textContent = p.name; // textContent: place names come from the internet
      const sub = document.createElement('div');
      sub.className = 'text-[10px] text-[#64748b]';
      sub.textContent = `${l.label} - air quality reported here`;
      box.append(nm, sub);
      popup.setDOMContent(box);

      markersRef.current.push(
        new maplibregl.Marker({ element: el }).setLngLat([p.lon, p.lat]).setPopup(popup).addTo(mapRef.current!)
      );
    });
  }, [places, mapLoaded]);

  // Navigation handlers
  const handleZoomIn = () => mapRef.current?.zoomIn();
  const handleZoomOut = () => mapRef.current?.zoomOut();
  const handleResetNorth = () => mapRef.current?.resetNorth();
  const handleReCenter = () => {
    if (snapshot) {
      mapRef.current?.flyTo({ center: [snapshot.center.lon, snapshot.center.lat], zoom: 14.3 });
    }
  };

  const windSpeed = snapshot?.wind?.u ?? 0;
  const windDir = snapshot?.wind?.dir_from ?? 0;
  const compass = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'][
    Math.round((((windDir % 360) + 360) % 360) / 22.5) % 16
  ];

  return (
    <div className="relative w-full h-[520px] lg:h-[580px] xl:h-[620px] rounded-[28px] overflow-hidden shadow-[0_8px_30px_rgba(0,0,0,0.06)] border border-[#e8ecf4] bg-white select-none">
      <div ref={mapContainerRef} className="w-full h-full" />

      {/* 1. Floating Top-Left Heatmap Legend */}
      <div className="absolute top-4 left-4 z-10 p-3 bg-white/95 backdrop-blur-md rounded-2xl border border-[#e2e8f0] shadow-[0_4px_16px_rgba(0,0,0,0.06)] space-y-2 pointer-events-auto w-48">
        <span className="text-[11px] font-bold text-[#0f172a] block">
          Change in PM2.5 (µg/m³)
        </span>
        <div className="h-2.5 w-full rounded-full bg-gradient-to-r from-[#3b82f6] via-white to-[#ef4444] border border-black/5" />
        <div className="flex justify-between text-[10px] font-medium text-[#64748b]">
          <span>Cleaner</span>
          <span>No change</span>
          <span>Dirtier</span>
        </div>
      </div>

      

      {/* 3. Floating Right Navigation Control Stack */}
      <div className="absolute right-4 top-24 z-10 flex flex-col gap-1.5 pointer-events-auto">
        <button
          type="button"
          onClick={handleResetNorth}
          className="w-8 h-8 rounded-full bg-white/95 backdrop-blur-md border border-[#e2e8f0] shadow-[0_4px_12px_rgba(0,0,0,0.06)] flex items-center justify-center text-[#475569] hover:text-[#0f172a] transition-colors cursor-pointer"
          title="Reset Bearing"
        >
          <Compass className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={handleZoomIn}
          className="w-8 h-8 rounded-full bg-white/95 backdrop-blur-md border border-[#e2e8f0] shadow-[0_4px_12px_rgba(0,0,0,0.06)] flex items-center justify-center text-[#475569] hover:text-[#0f172a] transition-colors cursor-pointer"
          title="Zoom In"
        >
          <Plus className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={handleZoomOut}
          className="w-8 h-8 rounded-full bg-white/95 backdrop-blur-md border border-[#e2e8f0] shadow-[0_4px_12px_rgba(0,0,0,0.06)] flex items-center justify-center text-[#475569] hover:text-[#0f172a] transition-colors cursor-pointer"
          title="Zoom Out"
        >
          <Minus className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={handleReCenter}
          className="w-8 h-8 rounded-full bg-white/95 backdrop-blur-md border border-[#e2e8f0] shadow-[0_4px_12px_rgba(0,0,0,0.06)] flex items-center justify-center text-[#475569] hover:text-[#0f172a] transition-colors cursor-pointer"
          title="Re-center View"
        >
          <Crosshair className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* 4. Floating Bottom-Left Wind Card matching mockup */}
      <div className="absolute bottom-4 left-4 z-10 p-3 bg-white/95 backdrop-blur-md rounded-2xl border border-[#e2e8f0] shadow-[0_4px_16px_rgba(0,0,0,0.06)] flex items-center gap-3 pointer-events-auto">
        <div className="w-8 h-8 rounded-full bg-[#eff6ff] flex items-center justify-center text-[#2563eb] shrink-0">
          <Wind className="w-4 h-4" />
        </div>
        <div>
          <div className="text-[10px] font-bold text-[#64748b] uppercase tracking-wider">Wind</div>
          <div className="text-xs font-bold text-[#0f172a] leading-tight">
            {windSpeed.toFixed(1)} m/s
          </div>
          <div className="text-[10px] text-[#64748b]">
            from {Math.round(windDir)}° ({compass})
          </div>
        </div>
      </div>
    </div>
  );
};
