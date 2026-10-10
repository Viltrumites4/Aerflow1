import React, { useState } from 'react';
import { Plus, GraduationCap, Trees, MapPin } from 'lucide-react';
import { Place } from '../types';

interface PlacesListProps {
  places: Place[];
  onSelectPlace?: (place: Place) => void;
}

const KIND = {
  hospital: { label: 'Hospital', icon: Plus, color: 'bg-[#ef4444] text-white' },
  school: { label: 'School', icon: GraduationCap, color: 'bg-[#3b82f6] text-white' },
  park: { label: 'Park', icon: Trees, color: 'bg-[#10b981] text-white' },
} as const;

const FILTERS: { label: string; kind?: string }[] = [
  { label: 'All' },
  { label: 'Hospitals', kind: 'hospital' },
  { label: 'Schools', kind: 'school' },
  { label: 'Parks', kind: 'park' },
];

export const PlacesList: React.FC<PlacesListProps> = ({ places, onSelectPlace }) => {
  const [active, setActive] = useState<string>('All');
  const kind = FILTERS.find((f) => f.label === active)?.kind;
  const shown = places.filter((p) => !kind || p.kind === kind);

  return (
    <div className="p-4 bg-white border border-[#e8ecf4] rounded-[24px] shadow-[0_4px_20px_rgba(0,0,0,0.03)] space-y-3.5 select-none">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-xs font-bold text-[#0f172a]">Places on the Map</h3>
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {FILTERS.map((f) => (
            <button
              key={f.label}
              type="button"
              onClick={() => setActive(f.label)}
              className={`px-3 py-1 text-[11px] font-semibold rounded-full transition-all cursor-pointer ${
                active === f.label ? 'bg-[#0f172a] text-white' : 'bg-[#f1f5f9] hover:bg-[#e2e8f0] text-[#64748b]'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {shown.length === 0 ? (
        <p className="text-[11px] text-[#64748b]">
          No named hospitals, schools or parks found near this area (from OpenStreetMap).
        </p>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {shown.map((p) => {
            const k = KIND[p.kind as keyof typeof KIND];
            const Icon = k?.icon ?? MapPin;
            return (
              <div
                key={`${p.name}-${p.lat}-${p.lon}`}
                onClick={() => onSelectPlace?.(p)}
                title="Click to add this place's coordinates to the current mode's list"
                className="p-3 bg-[#f8fafc] hover:bg-white border border-[#e2e8f0] hover:border-[#7c5cfc]/40 rounded-2xl transition-all cursor-pointer flex items-center gap-2.5 group"
              >
                <div className={`w-8 h-8 rounded-full ${k?.color ?? 'bg-[#7c5cfc] text-white'} flex items-center justify-center shrink-0`}>
                  <Icon className="w-4 h-4" />
                </div>
                <div className="overflow-hidden">
                  <div className="text-xs font-bold text-[#0f172a] truncate group-hover:text-[#7c5cfc]">{p.name}</div>
                  <div className="text-[10px] text-[#64748b] truncate">{k?.label ?? 'Place'}</div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
